package main

import (
	"database/sql"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// ============================================================================
// KAMAR OPERASI (OK) — Jadwal Operasi, padanan menu "Jadwal Operasi" di
// DlgBookingOperasi.java (Khanza). Baca-saja di sini (booking operasi
// itu sendiri masih dibuat lewat modul lain / desktop) — cuma menyalin
// persis query tampil() Java: filter radio Menunggu / rentang tanggal /
// Proses Operasi / Selesai+rentang tanggal, plus 2 subquery per baris
// (kamar/poli rujukan & diagnosa) yang di Java dijalankan satu-satu di
// dalam loop (Sequel.cariIsi) — di sini digabung jadi correlated
// subquery dalam SATU query supaya tidak N+1.
// ============================================================================

type BookingOperasiRow struct {
	NoRawat      string `json:"no_rawat"`
	NoRKMMedis   string `json:"no_rkm_medis"`
	NamaPasien   string `json:"nama_pasien"`
	Umur         string `json:"umur"`
	JK           string `json:"jk"`
	TmpLahir     string `json:"tmp_lahir"`
	TglLahir     string `json:"tgl_lahir"`
	AlamatPasien string `json:"alamat_pasien"`
	GolDarah     string `json:"gol_darah"`
	Pekerjaan    string `json:"pekerjaan"`
	PJawab       string `json:"p_jawab"`
	HubunganPj   string `json:"hubunganpj"`
	AlmtPj       string `json:"almt_pj"`
	NoTlp        string `json:"no_tlp"`
	PngJawab     string `json:"png_jawab"`
	Tanggal      string `json:"tanggal"`
	JamMulai     string `json:"jam_mulai"`
	JamSelesai   string `json:"jam_selesai"`
	Status       string `json:"status"`
	RujukanDari  string `json:"rujukan_dari"`
	Diagnosa     string `json:"diagnosa"`
	KodeOperasi  string `json:"kode_operasi"`
	Operasi      string `json:"operasi"`
	KodeOperator string `json:"kode_operator"`
	Operator     string `json:"operator"`
	Order        string `json:"order"`
	KodeOK       string `json:"kode_ok"`
	NamaRuangOK  string `json:"nama_ruang_operasi"`
}

// GET /api/booking-operasi/list?filter=menunggu|proses|selesai|tanggal&tanggal_awal=&tanggal_akhir=&search=
//
// filter persis 4 radio button Java (R1..R4):
//   - menunggu  (R1): status='Menunggu', tanpa rentang tanggal
//   - tanggal   (R2): SEMUA status, tapi WAJIB rentang tanggal_awal..tanggal_akhir
//   - proses    (R4): status='Proses Operasi', tanpa rentang tanggal
//   - selesai   (R3): status='Selesai' DAN rentang tanggal_awal..tanggal_akhir
func getBookingOperasiList(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		filter := strings.TrimSpace(c.Query("filter"))
		tglAwal := strings.TrimSpace(c.Query("tanggal_awal"))
		tglAkhir := strings.TrimSpace(c.Query("tanggal_akhir"))
		search := strings.TrimSpace(c.Query("search"))

		var whereStatus string
		switch filter {
		case "menunggu":
			whereStatus = "booking_operasi.status = 'Menunggu'"
		case "proses":
			whereStatus = "booking_operasi.status = 'Proses Operasi'"
		case "selesai":
			if tglAwal == "" || tglAkhir == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Rentang tanggal wajib diisi"})
				return
			}
			whereStatus = "booking_operasi.status = 'Selesai' AND booking_operasi.tanggal BETWEEN ? AND ?"
		case "tanggal":
			if tglAwal == "" || tglAkhir == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Rentang tanggal wajib diisi"})
				return
			}
			whereStatus = "booking_operasi.tanggal BETWEEN ? AND ?"
		default:
			c.JSON(http.StatusBadRequest, gin.H{"error": "Filter tidak valid"})
			return
		}

		query := `
			SELECT booking_operasi.no_rawat, reg_periksa.no_rkm_medis, pasien.nm_pasien,
				CONCAT(reg_periksa.umurdaftar,' ',reg_periksa.sttsumur) AS umur, pasien.jk,
				COALESCE(pasien.tmp_lahir,''), COALESCE(DATE_FORMAT(pasien.tgl_lahir,'%Y-%m-%d'),''),
				COALESCE(pasien.alamat,''), COALESCE(pasien.gol_darah,''), COALESCE(pasien.pekerjaan,''),
				COALESCE(reg_periksa.p_jawab,''), COALESCE(reg_periksa.hubunganpj,''),
				COALESCE(reg_periksa.almt_pj,''), COALESCE(pasien.no_tlp,''), COALESCE(penjab.png_jawab,''),
				DATE_FORMAT(booking_operasi.tanggal,'%Y-%m-%d'), booking_operasi.jam_mulai, COALESCE(booking_operasi.jam_selesai,''),
				booking_operasi.status, booking_operasi.kode_paket, paket_operasi.nm_perawatan,
				booking_operasi.kd_dokter, dokter.nm_dokter, booking_operasi.kd_ruang_ok, ruang_ok.nm_ruang_ok,
				poliklinik.nm_poli,
				(SELECT bangsal.nm_bangsal FROM kamar_inap
					INNER JOIN kamar ON kamar_inap.kd_kamar = kamar.kd_kamar
					INNER JOIN bangsal ON kamar.kd_bangsal = bangsal.kd_bangsal
					WHERE kamar_inap.no_rawat = booking_operasi.no_rawat
					ORDER BY kamar_inap.tgl_masuk DESC LIMIT 1) AS nm_bangsal,
				(SELECT CONCAT(diagnosa_pasien.kd_penyakit,' ',penyakit.nm_penyakit) FROM diagnosa_pasien
					INNER JOIN penyakit ON diagnosa_pasien.kd_penyakit = penyakit.kd_penyakit
					WHERE diagnosa_pasien.no_rawat = booking_operasi.no_rawat LIMIT 1) AS diagnosa
			FROM booking_operasi
			INNER JOIN reg_periksa ON booking_operasi.no_rawat = reg_periksa.no_rawat
			INNER JOIN pasien ON reg_periksa.no_rkm_medis = pasien.no_rkm_medis
			LEFT JOIN penjab ON reg_periksa.kd_pj = penjab.kd_pj
			INNER JOIN paket_operasi ON booking_operasi.kode_paket = paket_operasi.kode_paket
			INNER JOIN dokter ON booking_operasi.kd_dokter = dokter.kd_dokter
			INNER JOIN poliklinik ON reg_periksa.kd_poli = poliklinik.kd_poli
			INNER JOIN ruang_ok ON booking_operasi.kd_ruang_ok = ruang_ok.kd_ruang_ok
			WHERE ` + whereStatus

		args := []interface{}{}
		if filter == "selesai" || filter == "tanggal" {
			args = append(args, tglAwal, tglAkhir)
		}
		if search != "" {
			query += ` AND (booking_operasi.no_rawat LIKE ? OR reg_periksa.no_rkm_medis LIKE ?
				OR pasien.nm_pasien LIKE ? OR booking_operasi.status LIKE ? OR dokter.nm_dokter LIKE ?
				OR paket_operasi.nm_perawatan LIKE ? OR ruang_ok.nm_ruang_ok LIKE ?)`
			like := "%" + search + "%"
			args = append(args, like, like, like, like, like, like, like)
		}
		query += " ORDER BY booking_operasi.tanggal, booking_operasi.jam_mulai"

		rows, err := db.Query(query, args...)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		list := []BookingOperasiRow{}
		for rows.Next() {
			var r BookingOperasiRow
			var nmPoli, nmBangsal sql.NullString
			var diagnosa sql.NullString
			if err := rows.Scan(
				&r.NoRawat, &r.NoRKMMedis, &r.NamaPasien, &r.Umur, &r.JK,
				&r.TmpLahir, &r.TglLahir, &r.AlamatPasien, &r.GolDarah, &r.Pekerjaan,
				&r.PJawab, &r.HubunganPj, &r.AlmtPj, &r.NoTlp, &r.PngJawab,
				&r.Tanggal, &r.JamMulai, &r.JamSelesai,
				&r.Status, &r.KodeOperasi, &r.Operasi,
				&r.KodeOperator, &r.Operator, &r.KodeOK, &r.NamaRuangOK,
				&nmPoli, &nmBangsal, &diagnosa,
			); err != nil {
				continue
			}
			// Sama seperti tampil() Java: kalau ada baris kamar_inap (Ranap),
			// "Rujukan Dari" pakai nama bangsal; kalau tidak ada sama sekali
			// (Ralan), fallback ke nama poliklinik.
			if nmBangsal.Valid && nmBangsal.String != "" {
				r.RujukanDari = nmBangsal.String
				r.Order = "Ranap"
			} else {
				r.RujukanDari = nmPoli.String
				r.Order = "Ralan"
			}
			r.Diagnosa = diagnosa.String
			list = append(list, r)
		}

		c.JSON(http.StatusOK, gin.H{"list": list, "count": len(list)})
	}
}

// UpdateBookingOperasiPayload — jam_mulai termasuk PRIMARY KEY komposit
// booking_operasi (no_rawat, kode_paket, tanggal, jam_mulai), jadi WHERE
// clause pakai JamMulaiLama (nilai asli sebelum diedit) buat cari
// barisnya, baru SET ke jam_mulai/jam_selesai/status yang baru. Tidak
// ada tabel lain yang FK ke booking_operasi (dicek information_schema),
// jadi aman diubah di tempat.
type UpdateBookingOperasiPayload struct {
	NoRawat      string `json:"no_rawat" binding:"required"`
	KodePaket    string `json:"kode_paket" binding:"required"`
	Tanggal      string `json:"tanggal" binding:"required"`
	JamMulaiLama string `json:"jam_mulai_lama" binding:"required"`
	JamMulai     string `json:"jam_mulai" binding:"required"`
	JamSelesai   string `json:"jam_selesai"`
	Status       string `json:"status" binding:"required"`
}

// PUT /api/booking-operasi/update — dipicu dari modal "Menunggu" di
// tabel Jadwal Operasi: update jam mulai/selesai & status booking.
func updateBookingOperasi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var p UpdateBookingOperasiPayload
		if err := c.ShouldBindJSON(&p); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		if p.Status != "Menunggu" && p.Status != "Proses Operasi" && p.Status != "Selesai" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
			return
		}

		var jamSelesai interface{}
		if strings.TrimSpace(p.JamSelesai) != "" {
			jamSelesai = p.JamSelesai
		}

		res, err := db.Exec(
			`UPDATE booking_operasi SET jam_mulai=?, jam_selesai=?, status=?
			 WHERE no_rawat=? AND kode_paket=? AND tanggal=? AND jam_mulai=?`,
			p.JamMulai, jamSelesai, p.Status,
			p.NoRawat, p.KodePaket, p.Tanggal, p.JamMulaiLama,
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if n, _ := res.RowsAffected(); n == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data booking operasi tidak ditemukan"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Jadwal operasi berhasil diperbarui"})
	}
}

type PaketOperasiOption struct {
	KodePaket   string `json:"kode_paket"`
	NmPerawatan string `json:"nm_perawatan"`
	Kategori    string `json:"kategori"`
	Kelas       string `json:"kelas"`
}

// GET /api/booking-operasi/paket-operasi?search=
func getPaketOperasiList(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		search := strings.TrimSpace(c.Query("search"))
		query := `
			SELECT kode_paket, COALESCE(nm_perawatan, ''), COALESCE(kategori, ''), COALESCE(kelas, '')
			FROM paket_operasi
			WHERE status = '1'
		`
		args := []interface{}{}
		if search != "" {
			query += ` AND (kode_paket LIKE ? OR nm_perawatan LIKE ? OR kategori LIKE ?)`
			like := "%" + search + "%"
			args = append(args, like, like, like)
		}
		query += ` ORDER BY nm_perawatan ASC LIMIT 100`

		rows, err := db.Query(query, args...)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		list := []PaketOperasiOption{}
		for rows.Next() {
			var p PaketOperasiOption
			if rows.Scan(&p.KodePaket, &p.NmPerawatan, &p.Kategori, &p.Kelas) == nil {
				list = append(list, p)
			}
		}
		c.JSON(http.StatusOK, list)
	}
}

type RuangOKOption struct {
	KdRuangOK string `json:"kd_ruang_ok"`
	NmRuangOK string `json:"nm_ruang_ok"`
}

// GET /api/booking-operasi/ruang-ok
func getRuangOKList(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		rows, err := db.Query(`SELECT kd_ruang_ok, COALESCE(nm_ruang_ok, '') FROM ruang_ok ORDER BY kd_ruang_ok ASC`)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		list := []RuangOKOption{}
		for rows.Next() {
			var r RuangOKOption
			if rows.Scan(&r.KdRuangOK, &r.NmRuangOK) == nil {
				list = append(list, r)
			}
		}
		c.JSON(http.StatusOK, list)
	}
}

type BookingOperasiPasienItem struct {
	NoRawat     string `json:"no_rawat"`
	KodePaket   string `json:"kode_paket"`
	NmPerawatan string `json:"nm_perawatan"`
	Tanggal     string `json:"tanggal"`
	JamMulai    string `json:"jam_mulai"`
	JamSelesai  string `json:"jam_selesai"`
	Status      string `json:"status"`
	KdDokter    string `json:"kd_dokter"`
	NmDokter    string `json:"nm_dokter"`
	KdRuangOK   string `json:"kd_ruang_ok"`
	NmRuangOK   string `json:"nm_ruang_ok"`
}

// GET /api/booking-operasi/pasien/*no_rawat — daftar permintaan jadwal operasi
// milik kunjungan tertentu (dipakai ModalPermintaanJadwalOperasi di IGD).
func getBookingOperasiByNoRawat(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRawat := strings.TrimPrefix(strings.TrimSpace(c.Param("no_rawat")), "/")
		if noRawat == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no_rawat wajib diisi"})
			return
		}

		rows, err := db.Query(`
			SELECT
				bo.no_rawat,
				bo.kode_paket,
				COALESCE(po.nm_perawatan, ''),
				DATE_FORMAT(bo.tanggal, '%Y-%m-%d'),
				COALESCE(bo.jam_mulai, ''),
				COALESCE(bo.jam_selesai, ''),
				COALESCE(bo.status, 'Menunggu'),
				COALESCE(bo.kd_dokter, ''),
				COALESCE(d.nm_dokter, ''),
				COALESCE(bo.kd_ruang_ok, '-'),
				COALESCE(ok.nm_ruang_ok, '-')
			FROM booking_operasi bo
			LEFT JOIN paket_operasi po ON po.kode_paket = bo.kode_paket
			LEFT JOIN dokter d ON d.kd_dokter = bo.kd_dokter
			LEFT JOIN ruang_ok ok ON ok.kd_ruang_ok = bo.kd_ruang_ok
			WHERE bo.no_rawat = ?
			ORDER BY bo.tanggal DESC, bo.jam_mulai DESC
		`, noRawat)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		list := []BookingOperasiPasienItem{}
		for rows.Next() {
			var it BookingOperasiPasienItem
			if rows.Scan(
				&it.NoRawat, &it.KodePaket, &it.NmPerawatan, &it.Tanggal,
				&it.JamMulai, &it.JamSelesai, &it.Status,
				&it.KdDokter, &it.NmDokter, &it.KdRuangOK, &it.NmRuangOK,
			) == nil {
				list = append(list, it)
			}
		}
		c.JSON(http.StatusOK, list)
	}
}

func normalizeTimeSec(t string) string {
	s := strings.TrimSpace(t)
	if len(s) == 5 {
		return s + ":00"
	}
	return s
}

type CreateBookingOperasiPayload struct {
	NoRawat    string `json:"no_rawat" binding:"required"`
	KodePaket  string `json:"kode_paket" binding:"required"`
	Tanggal    string `json:"tanggal" binding:"required"`
	JamMulai   string `json:"jam_mulai" binding:"required"`
	JamSelesai string `json:"jam_selesai"`
	Status     string `json:"status"`
	KdDokter   string `json:"kd_dokter" binding:"required"`
	KdRuangOK  string `json:"kd_ruang_ok" binding:"required"`
}

// POST /api/booking-operasi — simpan permintaan jadwal operasi baru ke tabel
// booking_operasi (padanan DlgBookingOperasi.java Khanza).
func createBookingOperasi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var p CreateBookingOperasiPayload
		if err := c.ShouldBindJSON(&p); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum lengkap: " + err.Error()})
			return
		}

		status := strings.TrimSpace(p.Status)
		if status == "" {
			status = "Menunggu"
		}
		if status != "Menunggu" && status != "Proses Operasi" && status != "Selesai" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
			return
		}

		jamMulai := normalizeTimeSec(p.JamMulai)
		var jamSelesai interface{}
		if s := normalizeTimeSec(p.JamSelesai); s != "" {
			jamSelesai = s
		}

		_, err := db.Exec(`
			INSERT INTO booking_operasi
				(no_rawat, kode_paket, tanggal, jam_mulai, jam_selesai, status, kd_dokter, kd_ruang_ok)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		`, p.NoRawat, p.KodePaket, p.Tanggal, jamMulai, jamSelesai, status, p.KdDokter, p.KdRuangOK)
		if err != nil {
			if strings.Contains(err.Error(), "Duplicate entry") {
				c.JSON(http.StatusConflict, gin.H{"error": "Permintaan jadwal operasi dengan paket, tanggal, dan jam mulai yang sama sudah ada."})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan jadwal operasi: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Permintaan jadwal operasi berhasil disimpan"})
	}
}

type EditBookingOperasiPayload struct {
	NoRawat       string `json:"no_rawat" binding:"required"`
	KodePaketLama string `json:"kode_paket_lama" binding:"required"`
	TanggalLama   string `json:"tanggal_lama" binding:"required"`
	JamMulaiLama  string `json:"jam_mulai_lama" binding:"required"`
	KodePaket     string `json:"kode_paket" binding:"required"`
	Tanggal       string `json:"tanggal" binding:"required"`
	JamMulai      string `json:"jam_mulai" binding:"required"`
	JamSelesai    string `json:"jam_selesai"`
	Status        string `json:"status" binding:"required"`
	KdDokter      string `json:"kd_dokter" binding:"required"`
	KdRuangOK     string `json:"kd_ruang_ok" binding:"required"`
}

// PUT /api/booking-operasi/edit — ubah permintaan jadwal operasi lengkap
// (paket, tanggal, jam mulai/selesai, status, dokter operator, ruang OK).
func editBookingOperasi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var p EditBookingOperasiPayload
		if err := c.ShouldBindJSON(&p); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum lengkap: " + err.Error()})
			return
		}
		if p.Status != "Menunggu" && p.Status != "Proses Operasi" && p.Status != "Selesai" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
			return
		}

		jamMulaiLama := normalizeTimeSec(p.JamMulaiLama)
		jamMulai := normalizeTimeSec(p.JamMulai)
		var jamSelesai interface{}
		if s := normalizeTimeSec(p.JamSelesai); s != "" {
			jamSelesai = s
		}

		var exists int
		if err := db.QueryRow(
			`SELECT COUNT(*) FROM booking_operasi WHERE no_rawat=? AND kode_paket=? AND tanggal=? AND jam_mulai=?`,
			p.NoRawat, p.KodePaketLama, p.TanggalLama, jamMulaiLama,
		).Scan(&exists); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if exists == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data jadwal operasi tidak ditemukan"})
			return
		}

		_, err := db.Exec(`
			UPDATE booking_operasi
			SET kode_paket=?, tanggal=?, jam_mulai=?, jam_selesai=?, status=?, kd_dokter=?, kd_ruang_ok=?
			WHERE no_rawat=? AND kode_paket=? AND tanggal=? AND jam_mulai=?
		`, p.KodePaket, p.Tanggal, jamMulai, jamSelesai, p.Status, p.KdDokter, p.KdRuangOK,
			p.NoRawat, p.KodePaketLama, p.TanggalLama, jamMulaiLama)
		if err != nil {
			if strings.Contains(err.Error(), "Duplicate entry") {
				c.JSON(http.StatusConflict, gin.H{"error": "Kombinasi paket, tanggal, dan jam mulai sudah digunakan."})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui jadwal operasi: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Permintaan jadwal operasi berhasil diperbarui"})
	}
}

// DELETE /api/booking-operasi?no_rawat=&kode_paket=&tanggal=&jam_mulai=
func deleteBookingOperasi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRawat := strings.TrimSpace(c.Query("no_rawat"))
		kodePaket := strings.TrimSpace(c.Query("kode_paket"))
		tanggal := strings.TrimSpace(c.Query("tanggal"))
		jamMulai := normalizeTimeSec(c.Query("jam_mulai"))

		if noRawat == "" || kodePaket == "" || tanggal == "" || jamMulai == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Parameter no_rawat, kode_paket, tanggal, dan jam_mulai wajib diisi"})
			return
		}

		res, err := db.Exec(
			`DELETE FROM booking_operasi WHERE no_rawat=? AND kode_paket=? AND tanggal=? AND jam_mulai=?`,
			noRawat, kodePaket, tanggal, jamMulai,
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus jadwal operasi: " + err.Error()})
			return
		}
		if n, _ := res.RowsAffected(); n == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data jadwal operasi tidak ditemukan"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Permintaan jadwal operasi berhasil dihapus"})
	}
}
