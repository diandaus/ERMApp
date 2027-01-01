package main

import (
	"database/sql"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// peruri_perlu_diproses_handler.go — submenu Peruri "Lihat Dokumen / Perlu
// Diproses": daftar dokumen yang BELUM di-TTE dalam rentang tanggal
// registrasi, dikelompokkan per dokter di frontend:
//   1. Ringkasan Perawatan: semua pasien (reg_periksa, bukan Batal)
//      - Ralan → reg_periksa.kd_dokter
//      - Ranap → DPJP dari dpjp_ranap (fallback ke reg_periksa.kd_dokter)
//      - Sudah TTE jika di tracking_dokumen_ttd ada status_ttd='Sudah' utk
//        Ringkasan_Perawatan_<no_rawat_tanpa_slash>_<kd_dokter>.pdf atau
//        RiwayatPerawatan_<no_rawat_underscore>.pdf (format Khanza Desktop).
//   2. Triase IGD: pasien yg sudah diisi data_triase_igdprimer /
//      data_triase_igdsekunder. Penandatangan = nik petugas/dokter pengisi
//      triase. Nama dokumen Khanza Desktop: Triase_<no_rawat_underscore>.pdf.
//   3. Awal Medis IGD: pasien yg sudah diisi penilaian_medis_igd.
//      Penandatangan = penilaian_medis_igd.kd_dokter. Nama dokumen Khanza
//      Desktop: Penilaian_IGD_<no_rawat_underscore>.pdf.
//
// Status TTE diambil dari tracking_dokumen_ttd KALAU tabelnya ada (tabel ini
// ada di produksi tapi TIDAK ada di DB dev — lihat peruri_tracking_handler.go),
// kalau tidak ada kolom jumlah dokumen dikembalikan 0 dan tte_tersedia=false.

type peruriPerluDiprosesRow struct {
	NoRawat       string `json:"no_rawat"`
	NoRkmMedis    string `json:"no_rkm_medis"`
	NmPasien      string `json:"nm_pasien"`
	TglLahir      string `json:"tgl_lahir"`
	Jk            string `json:"jk"`
	Umur          string `json:"umur"`
	TglRegistrasi string `json:"tgl_registrasi"`
	JamReg        string `json:"jam_reg"`
	StatusLanjut  string `json:"status_lanjut"`
	KdDokter      string `json:"kd_dokter"`
	NmDokter      string `json:"nm_dokter"`
	NmPoli        string `json:"nm_poli"`
	PngJawab      string `json:"png_jawab"`
	JenisDokumen  string `json:"jenis_dokumen"`
	TriaseJenis   string `json:"triase_jenis,omitempty"`
	DokSudah      int    `json:"dok_sudah"`
	DokBelum      int    `json:"dok_belum"`
}

func tableExistsInDB(db *sql.DB, tableName string) bool {
	var n int
	err := db.QueryRow(`SELECT COUNT(*) FROM information_schema.tables
		WHERE table_schema = DATABASE() AND table_name = ?`, tableName).Scan(&n)
	return err == nil && n > 0
}

func trackingDokumenTtdExists(db *sql.DB) bool {
	return tableExistsInDB(db, "tracking_dokumen_ttd")
}

// GET /api/peruri/perlu-diproses?tgl_awal=YYYY-MM-DD&tgl_akhir=YYYY-MM-DD
//
//	&jenis=Semua|Ralan|Ranap&jenis_dokumen=Semua|Ringkasan Perawatan|Triase IGD|Awal Medis IGD
//	&kd_dokter=...&kd_pj=...&status_bayar=Sudah Bayar|Belum Bayar&search=...
func getPeruriPerluDiproses(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tglAwal := c.Query("tgl_awal")
		tglAkhir := c.Query("tgl_akhir")
		if _, err := time.Parse("2006-01-02", tglAwal); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "tgl_awal tidak valid (format YYYY-MM-DD)"})
			return
		}
		if _, err := time.Parse("2006-01-02", tglAkhir); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "tgl_akhir tidak valid (format YYYY-MM-DD)"})
			return
		}
		jenis := c.DefaultQuery("jenis", "Semua")
		jenisDokumen := strings.TrimSpace(c.DefaultQuery("jenis_dokumen", "Semua"))
		kdDokter := strings.TrimSpace(c.Query("kd_dokter"))
		kdPj := strings.TrimSpace(c.Query("kd_pj"))
		statusBayar := c.Query("status_bayar")
		search := strings.TrimSpace(c.Query("search"))

		tteTersedia := trackingDokumenTtdExists(db)
		hasTriasePrimer := tableExistsInDB(db, "data_triase_igdprimer")
		hasTriaseSekunder := tableExistsInDB(db, "data_triase_igdsekunder")
		hasAwalMedis := tableExistsInDB(db, "penilaian_medis_igd")

		// appendCommonFilters menambahkan filter umum per cabang UNION supaya
		// setiap cabang memanfaatkan index tgl_registrasi / no_rawat.
		appendCommonFilters := func(baseSQL string, baseArgs []interface{}, kdDokterExpr string) (string, []interface{}) {
			q := baseSQL
			a := baseArgs
			if jenis == "Ralan" || jenis == "Ranap" {
				q += ` AND r.status_lanjut = ?`
				a = append(a, jenis)
			}
			if kdDokter != "" {
				q += ` AND ` + kdDokterExpr + ` = ?`
				a = append(a, kdDokter)
			}
			if kdPj != "" {
				q += ` AND r.kd_pj = ?`
				a = append(a, kdPj)
			}
			if statusBayar == "Sudah Bayar" || statusBayar == "Belum Bayar" {
				q += ` AND r.status_bayar = ?`
				a = append(a, statusBayar)
			}
			if search != "" {
				like := "%" + search + "%"
				q += ` AND (r.no_rawat LIKE ? OR r.no_rkm_medis LIKE ? OR p.nm_pasien LIKE ?)`
				a = append(a, like, like, like)
			}
			return q, a
		}

		branches := []string{}
		args := []interface{}{}

		// ── 1. Ringkasan Perawatan (hanya Rawat Jalan; Rawat Inap tidak ditampilkan) ──
		if jenis != "Ranap" && (jenisDokumen == "" || jenisDokumen == "Semua" || jenisDokumen == "Ringkasan Perawatan") {
			tteCols := `0 AS dok_sudah, 0 AS dok_belum`
			sudahTteFilter := ``
			if tteTersedia {
				namaDok := `CONCAT('Ringkasan_Perawatan_', REPLACE(r.no_rawat, '/', ''), '_', IFNULL(dp.kd_dokter, r.kd_dokter), '.pdf')`
				namaRiwayat := `CONCAT('RiwayatPerawatan_', REPLACE(r.no_rawat, '/', '_'), '.pdf')`
				matchDok := `(t.nama_dokumen = ` + namaDok + ` OR (t.nama_dokumen = ` + namaRiwayat + ` AND (r.status_lanjut = 'Ralan' OR (IFNULL(d.email, '') <> '' AND t.email_ttd = d.email))))`
				sudahTteFilter = ` AND NOT EXISTS (SELECT 1 FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND t.status_ttd = 'Sudah' AND ` + matchDok + `)`
				tteCols = `
					(SELECT COUNT(*) FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND ` + matchDok + ` AND t.status_ttd = 'Sudah') AS dok_sudah,
					(SELECT COUNT(*) FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND ` + matchDok + ` AND t.status_ttd <> 'Sudah') AS dok_belum`
			}
			q := `
				SELECT r.no_rawat, r.no_rkm_medis, IFNULL(p.nm_pasien, '') AS nm_pasien,
					IFNULL(DATE_FORMAT(p.tgl_lahir, '%Y-%m-%d'), '') AS tgl_lahir,
					IFNULL(p.jk, '') AS jk,
					TRIM(CONCAT(IFNULL(r.umurdaftar, ''), ' ', IFNULL(r.sttsumur, ''))) AS umur,
					DATE_FORMAT(r.tgl_registrasi, '%Y-%m-%d') AS tgl_registrasi,
					IFNULL(TIME_FORMAT(r.jam_reg, '%H:%i:%s'), '') AS jam_reg,
					r.status_lanjut,
					IFNULL(dp.kd_dokter, r.kd_dokter) AS kd_dokter,
					IFNULL(d.nm_dokter, '') AS nm_dokter,
					IFNULL(pl.nm_poli, '') AS nm_poli,
					IFNULL(pj.png_jawab, '') AS png_jawab,
					'Ringkasan Perawatan' AS jenis_dokumen,
					'' AS triase_jenis,
					` + tteCols + `
				FROM reg_periksa r
				LEFT JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
				LEFT JOIN dpjp_ranap dp ON dp.no_rawat = r.no_rawat AND r.status_lanjut = 'Ranap'
				LEFT JOIN dokter d ON d.kd_dokter = IFNULL(dp.kd_dokter, r.kd_dokter)
				LEFT JOIN poliklinik pl ON pl.kd_poli = r.kd_poli
				LEFT JOIN penjab pj ON pj.kd_pj = r.kd_pj
				WHERE r.tgl_registrasi BETWEEN ? AND ? AND r.stts <> 'Batal' AND r.status_lanjut <> 'Ranap'` + sudahTteFilter
			bq, ba := appendCommonFilters(q, []interface{}{tglAwal, tglAkhir}, `IFNULL(dp.kd_dokter, r.kd_dokter)`)
			branches = append(branches, bq)
			args = append(args, ba...)
		}

		// ── 2. Triase IGD (Primer & Sekunder) ───────────────────────────────
		if jenisDokumen == "" || jenisDokumen == "Semua" || jenisDokumen == "Triase IGD" {
			triaseTteCols := `0 AS dok_sudah, 0 AS dok_belum`
			triaseSudahFilter := ``
			if tteTersedia {
				triaseMatch := `t.nama_dokumen LIKE 'Triase\_%'`
				triaseSudahFilter = ` AND NOT EXISTS (SELECT 1 FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND t.status_ttd = 'Sudah' AND ` + triaseMatch + `)`
				triaseTteCols = `
					(SELECT COUNT(*) FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND ` + triaseMatch + ` AND t.status_ttd = 'Sudah') AS dok_sudah,
					(SELECT COUNT(*) FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND ` + triaseMatch + ` AND t.status_ttd <> 'Sudah') AS dok_belum`
			}

			if hasTriasePrimer {
				q := `
					SELECT r.no_rawat, r.no_rkm_medis, IFNULL(p.nm_pasien, '') AS nm_pasien,
						IFNULL(DATE_FORMAT(p.tgl_lahir, '%Y-%m-%d'), '') AS tgl_lahir,
						IFNULL(p.jk, '') AS jk,
						TRIM(CONCAT(IFNULL(r.umurdaftar, ''), ' ', IFNULL(r.sttsumur, ''))) AS umur,
						DATE_FORMAT(r.tgl_registrasi, '%Y-%m-%d') AS tgl_registrasi,
						IFNULL(TIME_FORMAT(r.jam_reg, '%H:%i:%s'), '') AS jam_reg,
						r.status_lanjut,
						IFNULL(tp.nik, '') AS kd_dokter,
						COALESCE(NULLIF(d.nm_dokter, ''), NULLIF(pg.nama, ''), IFNULL(tp.nik, '')) AS nm_dokter,
						IFNULL(pl.nm_poli, '') AS nm_poli,
						IFNULL(pj.png_jawab, '') AS png_jawab,
						'Triase IGD' AS jenis_dokumen,
						'primer' AS triase_jenis,
						` + triaseTteCols + `
					FROM data_triase_igdprimer tp
					INNER JOIN reg_periksa r ON r.no_rawat = tp.no_rawat
					LEFT JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
					LEFT JOIN dokter d ON d.kd_dokter = tp.nik
					LEFT JOIN pegawai pg ON pg.nik = tp.nik
					LEFT JOIN poliklinik pl ON pl.kd_poli = r.kd_poli
					LEFT JOIN penjab pj ON pj.kd_pj = r.kd_pj
					WHERE r.tgl_registrasi BETWEEN ? AND ? AND r.stts <> 'Batal'` + triaseSudahFilter
				bq, ba := appendCommonFilters(q, []interface{}{tglAwal, tglAkhir}, `IFNULL(tp.nik, '')`)
				branches = append(branches, bq)
				args = append(args, ba...)
			}

			if hasTriaseSekunder {
				noPrimerFilter := ``
				if hasTriasePrimer {
					noPrimerFilter = ` AND NOT EXISTS (SELECT 1 FROM data_triase_igdprimer tp2 WHERE tp2.no_rawat = ts_tbl.no_rawat)`
				}
				q := `
					SELECT r.no_rawat, r.no_rkm_medis, IFNULL(p.nm_pasien, '') AS nm_pasien,
						IFNULL(DATE_FORMAT(p.tgl_lahir, '%Y-%m-%d'), '') AS tgl_lahir,
						IFNULL(p.jk, '') AS jk,
						TRIM(CONCAT(IFNULL(r.umurdaftar, ''), ' ', IFNULL(r.sttsumur, ''))) AS umur,
						DATE_FORMAT(r.tgl_registrasi, '%Y-%m-%d') AS tgl_registrasi,
						IFNULL(TIME_FORMAT(r.jam_reg, '%H:%i:%s'), '') AS jam_reg,
						r.status_lanjut,
						IFNULL(ts_tbl.nik, '') AS kd_dokter,
						COALESCE(NULLIF(d.nm_dokter, ''), NULLIF(pg.nama, ''), IFNULL(ts_tbl.nik, '')) AS nm_dokter,
						IFNULL(pl.nm_poli, '') AS nm_poli,
						IFNULL(pj.png_jawab, '') AS png_jawab,
						'Triase IGD' AS jenis_dokumen,
						'sekunder' AS triase_jenis,
						` + triaseTteCols + `
					FROM data_triase_igdsekunder ts_tbl
					INNER JOIN reg_periksa r ON r.no_rawat = ts_tbl.no_rawat
					LEFT JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
					LEFT JOIN dokter d ON d.kd_dokter = ts_tbl.nik
					LEFT JOIN pegawai pg ON pg.nik = ts_tbl.nik
					LEFT JOIN poliklinik pl ON pl.kd_poli = r.kd_poli
					LEFT JOIN penjab pj ON pj.kd_pj = r.kd_pj
					WHERE r.tgl_registrasi BETWEEN ? AND ? AND r.stts <> 'Batal'` + noPrimerFilter + triaseSudahFilter
				bq, ba := appendCommonFilters(q, []interface{}{tglAwal, tglAkhir}, `IFNULL(ts_tbl.nik, '')`)
				branches = append(branches, bq)
				args = append(args, ba...)
			}
		}

		// ── 3. Penilaian Awal Medis IGD ─────────────────────────────────────
		if (jenisDokumen == "" || jenisDokumen == "Semua" || jenisDokumen == "Awal Medis IGD") && hasAwalMedis {
			medisTteCols := `0 AS dok_sudah, 0 AS dok_belum`
			medisSudahFilter := ``
			if tteTersedia {
				medisMatch := `(t.nama_dokumen LIKE 'Penilaian\_IGD\_%' OR t.nama_dokumen LIKE 'Penilaian\_Awal\_Medis\_%' OR t.nama_dokumen LIKE 'AwalMedis\_%' OR t.nama_dokumen LIKE 'Awal\_Medis\_IGD\_%')`
				medisSudahFilter = ` AND NOT EXISTS (SELECT 1 FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND t.status_ttd = 'Sudah' AND ` + medisMatch + `)`
				medisTteCols = `
					(SELECT COUNT(*) FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND ` + medisMatch + ` AND t.status_ttd = 'Sudah') AS dok_sudah,
					(SELECT COUNT(*) FROM tracking_dokumen_ttd t WHERE t.no_rawat = r.no_rawat AND ` + medisMatch + ` AND t.status_ttd <> 'Sudah') AS dok_belum`
			}
			q := `
				SELECT r.no_rawat, r.no_rkm_medis, IFNULL(p.nm_pasien, '') AS nm_pasien,
					IFNULL(DATE_FORMAT(p.tgl_lahir, '%Y-%m-%d'), '') AS tgl_lahir,
					IFNULL(p.jk, '') AS jk,
					TRIM(CONCAT(IFNULL(r.umurdaftar, ''), ' ', IFNULL(r.sttsumur, ''))) AS umur,
					DATE_FORMAT(r.tgl_registrasi, '%Y-%m-%d') AS tgl_registrasi,
					IFNULL(TIME_FORMAT(r.jam_reg, '%H:%i:%s'), '') AS jam_reg,
					r.status_lanjut,
					IFNULL(pm.kd_dokter, '') AS kd_dokter,
					COALESCE(NULLIF(d.nm_dokter, ''), IFNULL(pm.kd_dokter, '')) AS nm_dokter,
					IFNULL(pl.nm_poli, '') AS nm_poli,
					IFNULL(pj.png_jawab, '') AS png_jawab,
					'Awal Medis IGD' AS jenis_dokumen,
					'' AS triase_jenis,
					` + medisTteCols + `
				FROM penilaian_medis_igd pm
				INNER JOIN reg_periksa r ON r.no_rawat = pm.no_rawat
				LEFT JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
				LEFT JOIN dokter d ON d.kd_dokter = pm.kd_dokter
				LEFT JOIN poliklinik pl ON pl.kd_poli = r.kd_poli
				LEFT JOIN penjab pj ON pj.kd_pj = r.kd_pj
				WHERE r.tgl_registrasi BETWEEN ? AND ? AND r.stts <> 'Batal'` + medisSudahFilter
			bq, ba := appendCommonFilters(q, []interface{}{tglAwal, tglAkhir}, `IFNULL(pm.kd_dokter, '')`)
			branches = append(branches, bq)
			args = append(args, ba...)
		}

		if len(branches) == 0 {
			c.JSON(http.StatusOK, gin.H{"data": []peruriPerluDiprosesRow{}, "tte_tersedia": tteTersedia})
			return
		}

		query := `SELECT u.no_rawat, u.no_rkm_medis, u.nm_pasien, u.tgl_lahir, u.jk, u.umur,
				u.tgl_registrasi, u.jam_reg, u.status_lanjut, u.kd_dokter, u.nm_dokter,
				u.nm_poli, u.png_jawab, u.jenis_dokumen, u.triase_jenis, u.dok_sudah, u.dok_belum
			FROM (` + strings.Join(branches, ` UNION ALL `) + `) u
			ORDER BY u.nm_dokter, u.tgl_registrasi, u.jam_reg, u.no_rawat,
				FIELD(u.jenis_dokumen, 'Ringkasan Perawatan', 'Triase IGD', 'Awal Medis IGD')
			LIMIT 5000`

		rows, err := db.Query(query, args...)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat data: " + err.Error()})
			return
		}
		defer rows.Close()

		data := []peruriPerluDiprosesRow{}
		for rows.Next() {
			var r peruriPerluDiprosesRow
			if err := rows.Scan(&r.NoRawat, &r.NoRkmMedis, &r.NmPasien, &r.TglLahir, &r.Jk, &r.Umur,
				&r.TglRegistrasi, &r.JamReg, &r.StatusLanjut, &r.KdDokter, &r.NmDokter,
				&r.NmPoli, &r.PngJawab, &r.JenisDokumen, &r.TriaseJenis, &r.DokSudah, &r.DokBelum); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca data: " + err.Error()})
				return
			}
			data = append(data, r)
		}
		c.JSON(http.StatusOK, gin.H{"data": data, "tte_tersedia": tteTersedia})
	}
}
