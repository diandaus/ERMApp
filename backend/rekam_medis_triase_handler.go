package main

import (
	"database/sql"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// ============================================================================
// rekam_medis_triase_handler.go — Laporan Data Triase IGD untuk modul Rekam
// Medis (GET /api/rekam-medis/laporan-triase). Menggabungkan data_triase_igd,
// data_triase_igdprimer, data_triase_igdsekunder, detail skala 1-5, serta
// kepatuhan triase terhadap kunjungan IGD (reg_periksa kd_poli='IGDK').
// ============================================================================

type laporanTriaseItem struct {
	NoRawat              string `json:"no_rawat"`
	NoRkmMedis           string `json:"no_rkm_medis"`
	NmPasien             string `json:"nm_pasien"`
	Jk                   string `json:"jk"`
	Umur                 string `json:"umur"`
	TglKunjungan         string `json:"tgl_kunjungan"`
	TanggalTriase        string `json:"tanggaltriase"`
	Jalur                string `json:"jalur"` // primer | sekunder | lainnya
	Zona                 string `json:"zona"`  // merah | oranye | kuning | hijau | putih_hitam
	Plan                 string `json:"plan"`
	Skala                int    `json:"skala"` // 1..5 atau 0
	SkalaLabel           string `json:"skala_label"`
	KodeKasus            string `json:"kode_kasus"`
	MacamKasus           string `json:"macam_kasus"`
	CaraMasuk            string `json:"cara_masuk"`
	AlatTransportasi     string `json:"alat_transportasi"`
	AlasanKedatangan     string `json:"alasan_kedatangan"`
	KeteranganKedatangan string `json:"keterangan_kedatangan"`
	Keluhan              string `json:"keluhan"`
	KebutuhanKhusus      string `json:"kebutuhan_khusus"`
	Catatan              string `json:"catatan"`
	TekananDarah         string `json:"tekanan_darah"`
	Nadi                 string `json:"nadi"`
	Pernapasan           string `json:"pernapasan"`
	Suhu                 string `json:"suhu"`
	SaturasiO2           string `json:"saturasi_o2"`
	Nyeri                string `json:"nyeri"`
	NikPetugas           string `json:"nik_petugas"`
	NamaPetugas          string `json:"nama_petugas"`
	KdDokter             string `json:"kd_dokter"`
	NmDokter             string `json:"nm_dokter"`
	KdPj                 string `json:"kd_pj"`
	PngJawab             string `json:"png_jawab"`
	StatusLanjut         string `json:"status_lanjut"`
	Stts                 string `json:"stts"`
}

type laporanTriaseRingkasan struct {
	TotalTriase       int `json:"total_triase"`
	Merah             int `json:"merah"`
	Oranye            int `json:"oranye"`
	MerahResusitasi   int `json:"merah_resusitasi"`
	MerahKritis       int `json:"merah_kritis"`
	Kuning            int `json:"kuning"`
	Hijau             int `json:"hijau"`
	PutihHitam        int `json:"putih_hitam"`
	Primer            int `json:"primer"`
	Sekunder          int `json:"sekunder"`
	Skala1            int `json:"skala1"`
	Skala2            int `json:"skala2"`
	Skala3            int `json:"skala3"`
	Skala4            int `json:"skala4"`
	Skala5            int `json:"skala5"`
	TotalKunjunganIGD int `json:"total_kunjungan_igd"`
	BelumTriase       int `json:"belum_triase"`
	LanjutRanap       int `json:"lanjut_ranap"`
	PulangRalan       int `json:"pulang_ralan"`
}

type laporanTriaseKasusRow struct {
	KodeKasus  string `json:"kode_kasus"`
	MacamKasus string `json:"macam_kasus"`
	Total      int    `json:"total"`
	Merah      int    `json:"merah"`
	Oranye     int    `json:"oranye"`
	Kuning     int    `json:"kuning"`
	Hijau      int    `json:"hijau"`
	PutihHitam int    `json:"putih_hitam"`
}

type laporanTriaseLabelCount struct {
	Label string `json:"label"`
	Total int    `json:"total"`
}

type laporanTriaseTanggalRow struct {
	Tanggal    string `json:"tanggal"`
	Total      int    `json:"total"`
	Merah      int    `json:"merah"`
	Oranye     int    `json:"oranye"`
	Kuning     int    `json:"kuning"`
	Hijau      int    `json:"hijau"`
	PutihHitam int    `json:"putih_hitam"`
}

type laporanTriaseCaraBayarOpsi struct {
	KdPj     string `json:"kd_pj"`
	PngJawab string `json:"png_jawab"`
}

func skalaTriaseLabel(skala int) string {
	switch skala {
	case 1:
		return "Skala 1 — Merah (Immediate)"
	case 2:
		return "Skala 2 — Oranye (Emergensi)"
	case 3:
		return "Skala 3 — Kuning (Urgensi)"
	case 4:
		return "Skala 4 — Hijau (Semi Urgensi)"
	case 5:
		return "Skala 5 — Putih/Hitam (Non Urgensi)"
	default:
		return "-"
	}
}

// GET /api/rekam-medis/laporan-triase
func getLaporanTriaseRekamMedis(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		now := time.Now()
		defaultDari := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location()).Format("2006-01-02")
		defaultSampai := now.Format("2006-01-02")

		tglDari := strings.TrimSpace(c.DefaultQuery("tgl_dari", defaultDari))
		tglSampai := strings.TrimSpace(c.DefaultQuery("tgl_sampai", defaultSampai))
		filterZona := strings.ToLower(strings.TrimSpace(c.DefaultQuery("zona", "semua")))
		filterJalur := strings.ToLower(strings.TrimSpace(c.DefaultQuery("jalur", "semua")))
		filterSkalaStr := strings.TrimSpace(c.DefaultQuery("skala", "semua"))
		filterCaraBayar := strings.TrimSpace(c.DefaultQuery("cara_bayar", ""))
		search := strings.ToLower(strings.TrimSpace(c.DefaultQuery("search", "")))

		filterSkala := 0
		if filterSkalaStr != "" && strings.ToLower(filterSkalaStr) != "semua" {
			if n, err := strconv.Atoi(filterSkalaStr); err == nil && n >= 1 && n <= 5 {
				filterSkala = n
			}
		}

		query := `
			SELECT
				dt.no_rawat,
				COALESCE(r.no_rkm_medis, ''),
				COALESCE(p.nm_pasien, ''),
				COALESCE(p.jk, ''),
				COALESCE(CONCAT(r.umurdaftar, ' ', r.sttsumur), ''),
				COALESCE(DATE_FORMAT(dt.tgl_kunjungan, '%Y-%m-%d %H:%i:%s'), ''),
				COALESCE(DATE_FORMAT(dt.tgl_kunjungan, '%Y-%m-%d'), ''),
				COALESCE(dt.cara_masuk, ''),
				COALESCE(dt.alat_transportasi, ''),
				COALESCE(dt.alasan_kedatangan, ''),
				COALESCE(dt.keterangan_kedatangan, ''),
				COALESCE(dt.kode_kasus, ''),
				COALESCE(mk.macam_kasus, ''),
				COALESCE(dt.tekanan_darah, ''),
				COALESCE(dt.nadi, ''),
				COALESCE(dt.pernapasan, ''),
				COALESCE(dt.suhu, ''),
				COALESCE(dt.saturasi_o2, ''),
				COALESCE(dt.nyeri, ''),
				CASE WHEN tp.no_rawat IS NOT NULL THEN 1 ELSE 0 END AS has_primer,
				COALESCE(tp.keluhan_utama, ''),
				COALESCE(tp.kebutuhan_khusus, ''),
				COALESCE(tp.plan, ''),
				COALESCE(tp.catatan, ''),
				COALESCE(DATE_FORMAT(tp.tanggaltriase, '%Y-%m-%d %H:%i:%s'), ''),
				COALESCE(tp.nik, ''),
				COALESCE(pg1.nama, ''),
				CASE WHEN ts.no_rawat IS NOT NULL THEN 1 ELSE 0 END AS has_sekunder,
				COALESCE(ts.anamnesa_singkat, ''),
				COALESCE(ts.plan, ''),
				COALESCE(ts.catatan, ''),
				COALESCE(DATE_FORMAT(ts.tanggaltriase, '%Y-%m-%d %H:%i:%s'), ''),
				COALESCE(ts.nik, ''),
				COALESCE(pg2.nama, ''),
				EXISTS(SELECT 1 FROM data_triase_igddetail_skala1 s1 WHERE s1.no_rawat = dt.no_rawat) AS has_s1,
				EXISTS(SELECT 1 FROM data_triase_igddetail_skala2 s2 WHERE s2.no_rawat = dt.no_rawat) AS has_s2,
				EXISTS(SELECT 1 FROM data_triase_igddetail_skala3 s3 WHERE s3.no_rawat = dt.no_rawat) AS has_s3,
				EXISTS(SELECT 1 FROM data_triase_igddetail_skala4 s4 WHERE s4.no_rawat = dt.no_rawat) AS has_s4,
				EXISTS(SELECT 1 FROM data_triase_igddetail_skala5 s5 WHERE s5.no_rawat = dt.no_rawat) AS has_s5,
				COALESCE(r.kd_dokter, ''),
				COALESCE(d.nm_dokter, ''),
				COALESCE(r.kd_pj, ''),
				COALESCE(pj.png_jawab, ''),
				COALESCE(r.status_lanjut, ''),
				COALESCE(r.stts, '')
			FROM data_triase_igd dt
			LEFT JOIN data_triase_igdprimer tp ON tp.no_rawat = dt.no_rawat
			LEFT JOIN data_triase_igdsekunder ts ON ts.no_rawat = dt.no_rawat
			LEFT JOIN master_triase_macam_kasus mk ON mk.kode_kasus = dt.kode_kasus
			LEFT JOIN reg_periksa r ON r.no_rawat = dt.no_rawat
			LEFT JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
			LEFT JOIN dokter d ON d.kd_dokter = r.kd_dokter
			LEFT JOIN penjab pj ON pj.kd_pj = r.kd_pj
			LEFT JOIN pegawai pg1 ON pg1.nik = tp.nik
			LEFT JOIN pegawai pg2 ON pg2.nik = ts.nik
			WHERE DATE(dt.tgl_kunjungan) BETWEEN ? AND ?
		`
		args := []any{tglDari, tglSampai}
		if filterCaraBayar != "" {
			query += ` AND r.kd_pj = ?`
			args = append(args, filterCaraBayar)
		}
		query += ` ORDER BY dt.tgl_kunjungan DESC, dt.no_rawat DESC`

		rows, err := db.Query(query, args...)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat laporan triase: " + err.Error()})
			return
		}
		defer rows.Close()

		ringkasan := laporanTriaseRingkasan{}
		kasusMap := make(map[string]*laporanTriaseKasusRow)
		caraMasukMap := make(map[string]int)
		tanggalMap := make(map[string]*laporanTriaseTanggalRow)
		items := make([]laporanTriaseItem, 0)

		for rows.Next() {
			var (
				it                                                              laporanTriaseItem
				tglOnly                                                         string
				hasPrimer, hasSekunder                                          int
				pKeluhan, pKebKhusus, pPlan, pCatatan, pTgl, pNik, pNama        string
				sAnamnesa, sPlan, sCatatan, sTgl, sNik, sNama                   string
				hasS1, hasS2, hasS3, hasS4, hasS5                               bool
			)
			if err := rows.Scan(
				&it.NoRawat, &it.NoRkmMedis, &it.NmPasien, &it.Jk, &it.Umur,
				&it.TglKunjungan, &tglOnly,
				&it.CaraMasuk, &it.AlatTransportasi, &it.AlasanKedatangan, &it.KeteranganKedatangan,
				&it.KodeKasus, &it.MacamKasus,
				&it.TekananDarah, &it.Nadi, &it.Pernapasan, &it.Suhu, &it.SaturasiO2, &it.Nyeri,
				&hasPrimer, &pKeluhan, &pKebKhusus, &pPlan, &pCatatan, &pTgl, &pNik, &pNama,
				&hasSekunder, &sAnamnesa, &sPlan, &sCatatan, &sTgl, &sNik, &sNama,
				&hasS1, &hasS2, &hasS3, &hasS4, &hasS5,
				&it.KdDokter, &it.NmDokter, &it.KdPj, &it.PngJawab, &it.StatusLanjut, &it.Stts,
			); err != nil {
				continue
			}

			// Tentukan skala (prioritas kegawatan tertinggi bila ada >1)
			switch {
			case hasS1:
				it.Skala = 1
			case hasS2:
				it.Skala = 2
			case hasS3:
				it.Skala = 3
			case hasS4:
				it.Skala = 4
			case hasS5:
				it.Skala = 5
			default:
				it.Skala = 0
			}
			it.SkalaLabel = skalaTriaseLabel(it.Skala)

			// Isi field spesifik jalur (Primer vs Sekunder)
			if hasPrimer == 1 {
				it.Jalur = "primer"
				it.Plan = pPlan
				it.Keluhan = pKeluhan
				it.KebutuhanKhusus = pKebKhusus
				it.Catatan = pCatatan
				it.TanggalTriase = pTgl
				it.NikPetugas = pNik
				it.NamaPetugas = pNama
			} else if hasSekunder == 1 {
				it.Jalur = "sekunder"
				it.Plan = sPlan
				it.Keluhan = sAnamnesa
				it.Catatan = sCatatan
				it.TanggalTriase = sTgl
				it.NikPetugas = sNik
				it.NamaPetugas = sNama
			} else {
				it.Jalur = "lainnya"
			}

			// Kategori warna sesuai petunjuk:
			//   - Triase Primer (Skala 1-2): Merah (1) & Oranye (2)
			//   - Triase Sekunder (Skala 3-5): Kuning (3), Hijau (4), Putih/Hitam (5)
			switch it.Skala {
			case 1:
				it.Zona = "merah"
			case 2:
				it.Zona = "oranye"
			case 3:
				it.Zona = "kuning"
			case 4:
				it.Zona = "hijau"
			case 5:
				it.Zona = "putih_hitam"
			default:
				if hasPrimer == 1 {
					if strings.EqualFold(strings.TrimSpace(pPlan), "Ruang Kritis") {
						it.Zona = "oranye"
					} else {
						it.Zona = "merah"
					}
				} else if hasSekunder == 1 {
					planLower := strings.ToLower(strings.TrimSpace(sPlan))
					switch {
					case strings.Contains(planLower, "kuning"):
						it.Zona = "kuning"
					case strings.Contains(planLower, "hijau"):
						it.Zona = "hijau"
					default:
						it.Zona = "putih_hitam"
					}
				} else {
					it.Zona = "putih_hitam"
				}
			}

			// Akumulasi ringkasan (sebelum filter zona/skala/jalur/search supaya
			// kartu ringkasan tetap menampilkan distribusi lengkap periode tsb).
			ringkasan.TotalTriase++
			switch it.Zona {
			case "merah":
				ringkasan.Merah++
			case "oranye":
				ringkasan.Oranye++
			case "kuning":
				ringkasan.Kuning++
			case "hijau":
				ringkasan.Hijau++
			default:
				ringkasan.PutihHitam++
			}
			if it.Jalur == "primer" {
				ringkasan.Primer++
				if strings.EqualFold(it.Plan, "Ruang Resusitasi") {
					ringkasan.MerahResusitasi++
				} else if strings.EqualFold(it.Plan, "Ruang Kritis") {
					ringkasan.MerahKritis++
				}
			} else if it.Jalur == "sekunder" {
				ringkasan.Sekunder++
			}
			switch it.Skala {
			case 1:
				ringkasan.Skala1++
			case 2:
				ringkasan.Skala2++
			case 3:
				ringkasan.Skala3++
			case 4:
				ringkasan.Skala4++
			case 5:
				ringkasan.Skala5++
			}
			if strings.EqualFold(it.StatusLanjut, "Ranap") {
				ringkasan.LanjutRanap++
			} else {
				ringkasan.PulangRalan++
			}

			// Rekap per Macam Kasus
			kKey := it.KodeKasus
			kName := it.MacamKasus
			if kName == "" {
				kKey = "-"
				kName = "Tidak Dikategorikan"
			}
			kr, ok := kasusMap[kKey]
			if !ok {
				kr = &laporanTriaseKasusRow{KodeKasus: kKey, MacamKasus: kName}
				kasusMap[kKey] = kr
			}
			kr.Total++
			switch it.Zona {
			case "merah":
				kr.Merah++
			case "oranye":
				kr.Oranye++
			case "kuning":
				kr.Kuning++
			case "hijau":
				kr.Hijau++
			default:
				kr.PutihHitam++
			}

			// Rekap per Cara Masuk
			cm := strings.TrimSpace(it.CaraMasuk)
			if cm == "" {
				cm = "Lainnya"
			}
			caraMasukMap[cm]++

			// Rekap per Tanggal
			if tglOnly != "" {
				tr, ok := tanggalMap[tglOnly]
				if !ok {
					tr = &laporanTriaseTanggalRow{Tanggal: tglOnly}
					tanggalMap[tglOnly] = tr
				}
				tr.Total++
				switch it.Zona {
				case "merah":
					tr.Merah++
				case "oranye":
					tr.Oranye++
				case "kuning":
					tr.Kuning++
				case "hijau":
					tr.Hijau++
				default:
					tr.PutihHitam++
				}
			}

			// Terapkan filter tabel
			if filterZona != "" && filterZona != "semua" && it.Zona != filterZona {
				continue
			}
			if filterJalur != "" && filterJalur != "semua" && it.Jalur != filterJalur {
				continue
			}
			if filterSkala > 0 && it.Skala != filterSkala {
				continue
			}
			if search != "" {
				haystack := strings.ToLower(strings.Join([]string{
					it.NoRawat, it.NoRkmMedis, it.NmPasien, it.MacamKasus,
					it.Keluhan, it.Plan, it.NamaPetugas, it.NmDokter, it.PngJawab,
				}, " "))
				if !strings.Contains(haystack, search) {
					continue
				}
			}
			items = append(items, it)
		}

		// Kepatuhan triase: total kunjungan IGD & belum triase di periode yg sama
		igdQuery := `
			SELECT
				COUNT(*) AS total_igd,
				COALESCE(SUM(CASE WHEN dt.no_rawat IS NULL THEN 1 ELSE 0 END), 0) AS belum_triase
			FROM reg_periksa r
			LEFT JOIN data_triase_igd dt ON dt.no_rawat = r.no_rawat
			WHERE r.kd_poli = 'IGDK'
				AND r.stts <> 'Batal'
				AND r.tgl_registrasi BETWEEN ? AND ?
		`
		igdArgs := []any{tglDari, tglSampai}
		if filterCaraBayar != "" {
			igdQuery += ` AND r.kd_pj = ?`
			igdArgs = append(igdArgs, filterCaraBayar)
		}
		_ = db.QueryRow(igdQuery, igdArgs...).Scan(&ringkasan.TotalKunjunganIGD, &ringkasan.BelumTriase)

		// Opsi filter Cara Bayar
		caraBayarOpsi := make([]laporanTriaseCaraBayarOpsi, 0)
		if cbRows, err := db.Query(`SELECT kd_pj, png_jawab FROM penjab WHERE status = '1' ORDER BY png_jawab`); err == nil {
			defer cbRows.Close()
			for cbRows.Next() {
				var cb laporanTriaseCaraBayarOpsi
				if cbRows.Scan(&cb.KdPj, &cb.PngJawab) == nil {
					caraBayarOpsi = append(caraBayarOpsi, cb)
				}
			}
		}

		perKasus := make([]laporanTriaseKasusRow, 0, len(kasusMap))
		for _, v := range kasusMap {
			perKasus = append(perKasus, *v)
		}
		sort.Slice(perKasus, func(i, j int) bool {
			if perKasus[i].Total != perKasus[j].Total {
				return perKasus[i].Total > perKasus[j].Total
			}
			return perKasus[i].MacamKasus < perKasus[j].MacamKasus
		})

		perCaraMasuk := make([]laporanTriaseLabelCount, 0, len(caraMasukMap))
		for k, v := range caraMasukMap {
			perCaraMasuk = append(perCaraMasuk, laporanTriaseLabelCount{Label: k, Total: v})
		}
		sort.Slice(perCaraMasuk, func(i, j int) bool {
			if perCaraMasuk[i].Total != perCaraMasuk[j].Total {
				return perCaraMasuk[i].Total > perCaraMasuk[j].Total
			}
			return perCaraMasuk[i].Label < perCaraMasuk[j].Label
		})

		perTanggal := make([]laporanTriaseTanggalRow, 0, len(tanggalMap))
		for _, v := range tanggalMap {
			perTanggal = append(perTanggal, *v)
		}
		sort.Slice(perTanggal, func(i, j int) bool {
			return perTanggal[i].Tanggal < perTanggal[j].Tanggal
		})

		c.JSON(http.StatusOK, gin.H{
			"tgl_dari":        tglDari,
			"tgl_sampai":      tglSampai,
			"ringkasan":       ringkasan,
			"per_kasus":       perKasus,
			"per_cara_masuk":  perCaraMasuk,
			"per_tanggal":     perTanggal,
			"cara_bayar_opsi": caraBayarOpsi,
			"items":           items,
		})
	}
}
