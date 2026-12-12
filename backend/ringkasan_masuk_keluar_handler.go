package main

import (
	"database/sql"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// ringkasan_masuk_keluar_handler.go — data "Ringkasan Masuk Keluar" (RM 2D,
// Khanza: DlgKamarInap.MnRingkasanMasukKeluarActionPerformed →
// rptRM2D_2.jasper). Di Khanza ini LAPORAN SAJA (tidak ada tabel simpan),
// semua isian dihitung dari pasien/reg_periksa/kamar_inap/rujuk_masuk.
//
//   GET /api/ringkasan-masuk-keluar?no_rawat=...
//
// Bedanya dgn query Khanza (disengaja, yg di Khanza tampak keliru):
//   - pekerjaan: Khanza mengambil pasien.agama (salah kolom) → di sini pasien.pekerjaan.
//   - bangsa: Khanza hardcode "Jawa/Indonesia" → di sini suku_bangsa pasien + "/Indonesia".
//   - riwayat RI/RJ sebelumnya: Khanza memakai COUNT()>1 + ORDER BY tanpa GROUP
//     (baris "terakhir" bisa acak) → di sini kunjungan SEBELUM no_rawat ini,
//     diurutkan jelas; ruang = nama bangsal/poli (bukan kode).

func getRingkasanMasukKeluar(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRawat := strings.TrimSpace(c.Query("no_rawat"))
		if noRawat == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no_rawat wajib diisi"})
			return
		}
		rows, err := queryRowsAsMaps(db, `
			SELECT r.no_rawat, r.no_rkm_medis, p.nm_pasien,
				IF(p.jk='L','Laki-Laki','Perempuan') AS jk,
				DATE_FORMAT(p.tgl_lahir,'%Y-%m-%d') AS tgl_lahir,
				CONCAT(r.umurdaftar,' ',r.sttsumur) AS umur,
				IFNULL(p.pnd,'') AS pendidikan, IFNULL(p.agama,'') AS agama,
				IFNULL(p.pekerjaan,'') AS pekerjaan, IFNULL(p.stts_nikah,'') AS status_nikah,
				IFNULL(sb.nama_suku_bangsa,'') AS suku,
				CONCAT_WS(', ', NULLIF(p.alamat,''), NULLIF(kl.nm_kel,'-'), NULLIF(kc.nm_kec,'-'), NULLIF(kb.nm_kab,'-')) AS alamat,
				IFNULL(p.namakeluarga,'') AS keluarga, IFNULL(p.keluarga,'') AS hubungan_keluarga,
				IFNULL(p.alamat,'') AS alamat_jalan, IFNULL(kl.nm_kel,'') AS nm_kel, IFNULL(kc.nm_kec,'') AS nm_kec,
				IFNULL(kb.nm_kab,'') AS nm_kab, IFNULL(pr.nm_prop,'') AS nm_prop,
				CONCAT_WS(', ', NULLIF(p.alamatpj,''), NULLIF(p.kelurahanpj,'-'), NULLIF(p.kecamatanpj,'-'), NULLIF(p.kabupatenpj,'-')) AS alamat_keluarga,
				IFNULL(p.no_tlp,'') AS telp, IFNULL(p.no_peserta,'') AS no_peserta,
				DATE_FORMAT(r.tgl_registrasi,'%Y-%m-%d') AS tgl_registrasi, TIME_FORMAT(r.jam_reg,'%H:%i:%s') AS jam_reg,
				r.no_reg, r.status_lanjut, IFNULL(pl.nm_poli,'') AS nm_poli, IFNULL(d.nm_dokter,'') AS nm_dokter,
				IFNULL(pj.png_jawab,'') AS cara_bayar,
				IFNULL((SELECT rm.perujuk FROM rujuk_masuk rm WHERE rm.no_rawat = r.no_rawat LIMIT 1),'') AS rujukan_dari
			FROM reg_periksa r
			INNER JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
			LEFT JOIN kelurahan kl ON kl.kd_kel = p.kd_kel
			LEFT JOIN kecamatan kc ON kc.kd_kec = p.kd_kec
			LEFT JOIN kabupaten kb ON kb.kd_kab = p.kd_kab
			LEFT JOIN propinsi pr ON pr.kd_prop = p.kd_prop
			LEFT JOIN suku_bangsa sb ON sb.id = p.suku_bangsa
			LEFT JOIN poliklinik pl ON pl.kd_poli = r.kd_poli
			LEFT JOIN dokter d ON d.kd_dokter = r.kd_dokter
			LEFT JOIN penjab pj ON pj.kd_pj = r.kd_pj
			WHERE r.no_rawat = ?`, noRawat)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat data: " + err.Error()})
			return
		}
		if len(rows) == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "No. rawat tidak ditemukan"})
			return
		}
		data := rows[0]
		noRM := data["no_rkm_medis"]
		tglReg := data["tgl_registrasi"]
		jamReg := data["jam_reg"]

		// Kamar inap kunjungan ini — kamar TERAKHIR (ruang & kelas, Khanza: kolom
		// Kamar & kd_kamar baris terpilih) + tgl masuk PERTAMA/keluar TERAKHIR.
		kamar := map[string]string{}
		if kr, err := queryRowsAsMaps(db, `
			SELECT ki.kd_kamar, IFNULL(b.nm_bangsal,'') AS nm_bangsal, IFNULL(k.kelas,'') AS kelas,
				IFNULL(ki.diagnosa_awal,'') AS diagnosa_awal, IFNULL(ki.diagnosa_akhir,'') AS diagnosa_akhir,
				IFNULL(ki.stts_pulang,'') AS stts_pulang,
				(SELECT DATE_FORMAT(MIN(CONCAT(x.tgl_masuk,' ',x.jam_masuk)),'%Y-%m-%d %H:%i') FROM kamar_inap x WHERE x.no_rawat = ki.no_rawat) AS masuk,
				(SELECT IF(MAX(x.tgl_keluar)='0000-00-00' OR MAX(x.tgl_keluar) IS NULL,'',
					DATE_FORMAT(MAX(CONCAT(x.tgl_keluar,' ',x.jam_keluar)),'%Y-%m-%d %H:%i')) FROM kamar_inap x WHERE x.no_rawat = ki.no_rawat) AS keluar
			FROM kamar_inap ki
			LEFT JOIN kamar k ON k.kd_kamar = ki.kd_kamar
			LEFT JOIN bangsal b ON b.kd_bangsal = k.kd_bangsal
			WHERE ki.no_rawat = ?
			ORDER BY ki.tgl_masuk DESC, ki.jam_masuk DESC LIMIT 1`, noRawat); err == nil && len(kr) > 0 {
			kamar = kr[0]
		}

		// Riwayat rawat inap SEBELUM kunjungan ini.
		riwayatRI := map[string]string{"jumlah": "0", "terakhir": "", "ruang": "", "kelas": ""}
		if rr, err := queryRowsAsMaps(db, `
			SELECT COUNT(DISTINCT r.no_rawat) AS jumlah
			FROM reg_periksa r INNER JOIN kamar_inap ki ON ki.no_rawat = r.no_rawat
			WHERE r.no_rkm_medis = ? AND r.no_rawat <> ?
				AND CONCAT(r.tgl_registrasi,' ',r.jam_reg) < CONCAT(?, ' ', ?)`, noRM, noRawat, tglReg, jamReg); err == nil && len(rr) > 0 {
			riwayatRI["jumlah"] = rr[0]["jumlah"]
		}
		// "Dirawat di RS yang ke" (RM.6) — urutan kunjungan ini di antara
		// riwayat registrasi pasien berstatus Rawat Inap (reg_periksa.
		// status_lanjut='Ranap'), TERMASUK kunjungan ini bila ia Ranap.
		dirawatKe := "0"
		if rr, err := queryRowsAsMaps(db, `
			SELECT COUNT(*) AS ke FROM reg_periksa r
			WHERE r.no_rkm_medis = ? AND r.status_lanjut = 'Ranap'
				AND (CONCAT(r.tgl_registrasi,' ',r.jam_reg) < CONCAT(?, ' ', ?) OR r.no_rawat = ?)`, noRM, tglReg, jamReg, noRawat); err == nil && len(rr) > 0 {
			dirawatKe = rr[0]["ke"]
		}
		if rr, err := queryRowsAsMaps(db, `
			SELECT IF(ki.tgl_keluar='0000-00-00','',DATE_FORMAT(ki.tgl_keluar,'%Y-%m-%d')) AS terakhir,
				IFNULL(b.nm_bangsal,ki.kd_kamar) AS ruang, IFNULL(k.kelas,'') AS kelas
			FROM reg_periksa r
			INNER JOIN kamar_inap ki ON ki.no_rawat = r.no_rawat
			LEFT JOIN kamar k ON k.kd_kamar = ki.kd_kamar
			LEFT JOIN bangsal b ON b.kd_bangsal = k.kd_bangsal
			WHERE r.no_rkm_medis = ? AND r.no_rawat <> ?
				AND CONCAT(r.tgl_registrasi,' ',r.jam_reg) < CONCAT(?, ' ', ?)
			ORDER BY ki.tgl_masuk DESC, ki.jam_masuk DESC LIMIT 1`, noRM, noRawat, tglReg, jamReg); err == nil && len(rr) > 0 {
			for k, v := range rr[0] {
				riwayatRI[k] = v
			}
		}

		// Riwayat kunjungan rawat jalan SEBELUM kunjungan ini.
		riwayatRJ := map[string]string{"jumlah": "0", "terakhir": "", "ruang": ""}
		if rr, err := queryRowsAsMaps(db, `
			SELECT COUNT(*) AS jumlah FROM reg_periksa r
			WHERE r.no_rkm_medis = ? AND r.no_rawat <> ? AND r.status_lanjut = 'Ralan'
				AND CONCAT(r.tgl_registrasi,' ',r.jam_reg) < CONCAT(?, ' ', ?)`, noRM, noRawat, tglReg, jamReg); err == nil && len(rr) > 0 {
			riwayatRJ["jumlah"] = rr[0]["jumlah"]
		}
		if rr, err := queryRowsAsMaps(db, `
			SELECT DATE_FORMAT(r.tgl_registrasi,'%Y-%m-%d') AS terakhir, IFNULL(pl.nm_poli,r.kd_poli) AS ruang
			FROM reg_periksa r LEFT JOIN poliklinik pl ON pl.kd_poli = r.kd_poli
			WHERE r.no_rkm_medis = ? AND r.no_rawat <> ? AND r.status_lanjut = 'Ralan'
				AND CONCAT(r.tgl_registrasi,' ',r.jam_reg) < CONCAT(?, ' ', ?)
			ORDER BY r.tgl_registrasi DESC, r.jam_reg DESC LIMIT 1`, noRM, noRawat, tglReg, jamReg); err == nil && len(rr) > 0 {
			for k, v := range rr[0] {
				riwayatRJ[k] = v
			}
		}

		// Semua baris kamar_inap kunjungan ini (urut masuk) → Masuk / Pindah /
		// Keluar Rawat Inap di cetakan.
		kamarList, _ := queryRowsAsMaps(db, `
			SELECT DATE_FORMAT(ki.tgl_masuk,'%Y-%m-%d') AS tgl_masuk, TIME_FORMAT(ki.jam_masuk,'%H:%i:%s') AS jam_masuk,
				IF(ki.tgl_keluar='0000-00-00' OR ki.tgl_keluar IS NULL,'',DATE_FORMAT(ki.tgl_keluar,'%Y-%m-%d')) AS tgl_keluar,
				IF(ki.tgl_keluar='0000-00-00' OR ki.tgl_keluar IS NULL,'',TIME_FORMAT(ki.jam_keluar,'%H:%i:%s')) AS jam_keluar,
				ki.kd_kamar, IFNULL(b.nm_bangsal,'') AS nm_bangsal, IFNULL(k.kelas,'') AS kelas,
				IFNULL(ki.lama,'') AS lama, IFNULL(ki.stts_pulang,'') AS stts_pulang
			FROM kamar_inap ki
			LEFT JOIN kamar k ON k.kd_kamar = ki.kd_kamar
			LEFT JOIN bangsal b ON b.kd_bangsal = k.kd_bangsal
			WHERE ki.no_rawat = ?
			ORDER BY ki.tgl_masuk, ki.jam_masuk`, noRawat)

		dpjp, _ := queryRowsAsMaps(db, `
			SELECT d.nm_dokter FROM dpjp_ranap dr INNER JOIN dokter d ON d.kd_dokter = dr.kd_dokter
			WHERE dr.no_rawat = ?`, noRawat)

		operasi := map[string]string{}
		if rr, err := queryRowsAsMaps(db, `
			SELECT IFNULL(d1.nm_dokter,'') AS operator, IFNULL(da.nm_dokter,'') AS anestesi
			FROM operasi o
			LEFT JOIN dokter d1 ON d1.kd_dokter = o.operator1
			LEFT JOIN dokter da ON da.kd_dokter = o.dokter_anestesi
			WHERE o.no_rawat = ? ORDER BY o.tgl_operasi LIMIT 1`, noRawat); err == nil && len(rr) > 0 {
			operasi = rr[0]
		}

		// Semua operasi kunjungan ini (Operasi I / II di formulir RM.6).
		operasiList, _ := queryRowsAsMaps(db, `
			SELECT DATE_FORMAT(o.tgl_operasi,'%Y-%m-%d %H:%i') AS tgl, IFNULL(po.nm_perawatan,o.kode_paket) AS nama,
				IFNULL(d1.nm_dokter,'') AS operator
			FROM operasi o
			LEFT JOIN paket_operasi po ON po.kode_paket = o.kode_paket
			LEFT JOIN dokter d1 ON d1.kd_dokter = o.operator1
			WHERE o.no_rawat = ? ORDER BY o.tgl_operasi`, noRawat)

		diagnosa, _ := queryRowsAsMaps(db, `
			SELECT dp.kd_penyakit, IFNULL(py.nm_penyakit,'') AS nm_penyakit, dp.status, dp.prioritas
			FROM diagnosa_pasien dp LEFT JOIN penyakit py ON py.kd_penyakit = dp.kd_penyakit
			WHERE dp.no_rawat = ?
			ORDER BY (dp.status = 'Ranap') DESC, dp.prioritas`, noRawat)

		prosedur, _ := queryRowsAsMaps(db, `
			SELECT pp.kode, IFNULL(i.deskripsi_panjang,'') AS deskripsi
			FROM prosedur_pasien pp LEFT JOIN icd9 i ON i.kode = pp.kode
			WHERE pp.no_rawat = ?
			ORDER BY (pp.status = 'Ranap') DESC, pp.prioritas`, noRawat)

		resume := map[string]string{}
		if rr, err := queryRowsAsMaps(db, `
			SELECT IFNULL(diagnosa_awal,'') AS diagnosa_awal, IFNULL(alasan,'') AS alasan, IFNULL(alergi,'') AS alergi,
				IFNULL(cara_keluar,'') AS cara_keluar, IFNULL(ket_keluar,'') AS ket_keluar,
				IFNULL(keadaan,'') AS keadaan, IFNULL(diagnosa_utama,'') AS diagnosa_utama,
				IFNULL(kd_diagnosa_utama,'') AS kd_diagnosa_utama
			FROM resume_pasien_ranap WHERE no_rawat = ?`, noRawat); err == nil && len(rr) > 0 {
			resume = rr[0]
		}

		// Alergi terakhir yg terisi di CPPT ranap/ralan kunjungan ini.
		alergi := ""
		if rr, err := queryRowsAsMaps(db, `
			SELECT alergi FROM (
				SELECT alergi, tgl_perawatan, jam_rawat FROM pemeriksaan_ranap WHERE no_rawat = ?
				UNION ALL
				SELECT alergi, tgl_perawatan, jam_rawat FROM pemeriksaan_ralan WHERE no_rawat = ?
			) x WHERE TRIM(IFNULL(alergi,'')) NOT IN ('','-')
			ORDER BY tgl_perawatan DESC, jam_rawat DESC LIMIT 1`, noRawat, noRawat); err == nil && len(rr) > 0 {
			alergi = rr[0]["alergi"]
		}

		// SEP BPJS (bridging_sep) — Kasus Polisi dari lakalantas (1 = KLL,
		// 2 = KLL & KK), diagnosa awal SEP sbg cadangan "Sebab dirawat".
		// SEP rawat inap (jnspelayanan '1') didahulukan.
		sep := map[string]string{}
		if rr, err := queryRowsAsMaps(db, `
			SELECT no_sep, IFNULL(lakalantas,'') AS lakalantas, IFNULL(nmdiagnosaawal,'') AS nmdiagnosaawal,
				IFNULL(diagawal,'') AS diagawal, IFNULL(keterangankkl,'') AS keterangankkl, IFNULL(jnspelayanan,'') AS jnspelayanan
			FROM bridging_sep WHERE no_rawat = ?
			ORDER BY (jnspelayanan = '1') DESC, tglsep DESC LIMIT 1`, noRawat); err == nil && len(rr) > 0 {
			sep = rr[0]
		}

		// Surat sakit kunjungan ini → "Istirahat sesudah keluar RS ... Hari".
		suratSakit := map[string]string{}
		if rr, err := queryRowsAsMaps(db, `
			SELECT IFNULL(lamasakit,'') AS lamasakit, DATE_FORMAT(tanggalawal,'%Y-%m-%d') AS tanggalawal,
				DATE_FORMAT(tanggalakhir,'%Y-%m-%d') AS tanggalakhir
			FROM suratsakit WHERE no_rawat = ? ORDER BY tanggalawal DESC LIMIT 1`, noRawat); err == nil && len(rr) > 0 {
			suratSakit = rr[0]
		}

		c.JSON(http.StatusOK, gin.H{"pasien": data, "kamar": kamar, "riwayat_ri": riwayatRI, "riwayat_rj": riwayatRJ,
			"kamar_list": kamarList, "operasi_list": operasiList, "dpjp": dpjp, "operasi": operasi, "diagnosa": diagnosa, "prosedur": prosedur,
			"resume": resume, "alergi": alergi, "dirawat_ke": dirawatKe, "sep": sep, "surat_sakit": suratSakit})
	}
}
