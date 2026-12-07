package main

import (
	"database/sql"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// pasien_simpan_handler.go — Simpan PASIEN BARU dari form Input Pasien
// (components/ModalCariPasien.tsx), mengikuti pola Khanza DlgPasien:
//
//   - No. RM otomatis = set_no_rkm_medis + 1 (6 digit), dikunci SELECT ...
//     FOR UPDATE dlm transaksi supaya 2 petugas yg simpan bersamaan tidak
//     dapat nomor sama; setelah insert, set_no_rkm_medis diperbarui.
//     No. RM manual: dipakai apa adanya (wajib belum terpakai);
//     set_no_rkm_medis hanya dinaikkan kalau nomor manual > nomor terakhir.
//   - Kelurahan/Kecamatan/Kabupaten/Propinsi, Suku, Bahasa, Cacat Fisik
//     diketik sbg NAMA: INSERT IGNORE ke master (unik per nama) lalu ambil
//     id-nya — sama spt Khanza. Kosong → baris "-".
//   - Cara bayar (kd_pj) & Instansi (perusahaan_pasien) dicocokkan ke kode
//     ATAU nama master; tidak cocok → "-".
//   - Umur dihitung dari Tgl. Lahir s/d Tgl. Daftar ("X Th Y Bl Z Hr").
//
// Hanya mode urut No. RM "Straight" tanpa tahun/bulan yg didukung utk
// nomor otomatis (lihat no_rm_berikutnya_handler.go); mode lain → isi
// No. RM manual.

type pasienBaruReq struct {
	NoRkmMedis       string `json:"no_rkm_medis"`
	Auto             bool   `json:"auto"`
	NmPasien         string `json:"nm_pasien"`
	NoKtp            string `json:"no_ktp"`
	Jk               string `json:"jk"`
	TmpLahir         string `json:"tmp_lahir"`
	TglLahir         string `json:"tgl_lahir"`
	NmIbu            string `json:"nm_ibu"`
	Alamat           string `json:"alamat"`
	GolDarah         string `json:"gol_darah"`
	Pekerjaan        string `json:"pekerjaan"`
	SttsNikah        string `json:"stts_nikah"`
	Agama            string `json:"agama"`
	TglDaftar        string `json:"tgl_daftar"`
	NoTlp            string `json:"no_tlp"`
	Pnd              string `json:"pnd"`
	Keluarga         string `json:"keluarga"`
	NamaKeluarga     string `json:"namakeluarga"`
	KdPj             string `json:"kd_pj"`
	NamaPj           string `json:"nama_pj"` // nama cara bayar (kolom kedua Askes/Asuransi)
	NoPeserta        string `json:"no_peserta"`
	Kelurahan        string `json:"kelurahan"`
	Kecamatan        string `json:"kecamatan"`
	Kabupaten        string `json:"kabupaten"`
	Propinsi         string `json:"propinsi"`
	PekerjaanPj      string `json:"pekerjaanpj"`
	AlamatPj         string `json:"alamatpj"`
	KelurahanPj      string `json:"kelurahanpj"`
	KecamatanPj      string `json:"kecamatanpj"`
	KabupatenPj      string `json:"kabupatenpj"`
	PropinsiPj       string `json:"propinsipj"`
	PerusahaanPasien string `json:"perusahaan_pasien"`
	SukuBangsa       string `json:"suku_bangsa"`
	BahasaPasien     string `json:"bahasa_pasien"`
	CacatFisik       string `json:"cacat_fisik"`
	Email            string `json:"email"`
	Nip              string `json:"nip"`
	// Kode wilayah Kemendagri alamat pasien (opsional, dari pilihan
	// berjenjang form) — disimpan di erm_pasien_wilayah utk Satu Sehat.
	KodeWilayah struct {
		Prop string `json:"prop"`
		Kab  string `json:"kab"`
		Kec  string `json:"kec"`
		Desa string `json:"desa"`
	} `json:"kode_wilayah"`
}

// nilaiPasien — hasil resolusi field form → nilai kolom tabel pasien
// (dipakai bersama simpan baru & update).
type nilaiPasien struct {
	tglLahir, tglDaftar     time.Time
	ids                     map[string]int64
	kdPj, perusahaan        string
	golDarah, pnd, keluarga string
}

// validasiPasien — aturan wajib yg sama utk simpan baru & update.
func validasiPasien(in *pasienBaruReq) (time.Time, time.Time, string) {
	in.NmPasien = strings.TrimSpace(in.NmPasien)
	if in.NmPasien == "" {
		return time.Time{}, time.Time{}, "Nama Pasien wajib diisi"
	}
	if in.Jk != "L" && in.Jk != "P" {
		return time.Time{}, time.Time{}, "Jenis Kelamin wajib dipilih"
	}
	tglLahir, err := time.ParseInLocation("2006-01-02", strings.TrimSpace(in.TglLahir), time.Local)
	if err != nil {
		return time.Time{}, time.Time{}, "Tanggal Lahir wajib diisi"
	}
	tglDaftar, err := time.ParseInLocation("2006-01-02", strings.TrimSpace(in.TglDaftar), time.Local)
	if err != nil {
		tglDaftar = time.Now()
	}
	if tglLahir.After(tglDaftar) {
		return time.Time{}, time.Time{}, "Tanggal Lahir tidak boleh setelah Tanggal Daftar"
	}
	return tglLahir, tglDaftar, ""
}

// resolvePasien — master berbasis nama (INSERT IGNORE + ambil id), cara
// bayar, instansi, & default enum. Dipanggil di dalam transaksi.
func resolvePasien(tx *sql.Tx, in *pasienBaruReq, tglLahir, tglDaftar time.Time) (*nilaiPasien, error) {
	v := &nilaiPasien{tglLahir: tglLahir, tglDaftar: tglDaftar, ids: map[string]int64{}}
	for _, m := range []struct{ key, tabel, kolId, kolNama, nama string }{
		{"kel", "kelurahan", "kd_kel", "nm_kel", in.Kelurahan},
		{"kec", "kecamatan", "kd_kec", "nm_kec", in.Kecamatan},
		{"kab", "kabupaten", "kd_kab", "nm_kab", in.Kabupaten},
		{"prop", "propinsi", "kd_prop", "nm_prop", in.Propinsi},
		{"suku", "suku_bangsa", "id", "nama_suku_bangsa", in.SukuBangsa},
		{"bahasa", "bahasa_pasien", "id", "nama_bahasa", in.BahasaPasien},
		{"cacat", "cacat_fisik", "id", "nama_cacat", in.CacatFisik},
	} {
		id, err := idMasterByNama(tx, m.tabel, m.kolId, m.kolNama, m.nama)
		if err != nil {
			return nil, err
		}
		v.ids[m.key] = id
	}
	v.kdPj = "-"
	for _, x := range []string{strings.TrimSpace(in.KdPj), strings.TrimSpace(in.NamaPj)} {
		if x == "" || x == "-" {
			continue
		}
		var k string
		if tx.QueryRow(`SELECT kd_pj FROM penjab WHERE kd_pj = ? OR png_jawab = ? LIMIT 1`, x, x).Scan(&k) == nil {
			v.kdPj = k
			break
		}
	}
	v.perusahaan = "-"
	if x := strings.TrimSpace(in.PerusahaanPasien); x != "" && x != "-" {
		var k string
		if tx.QueryRow(`SELECT kode_perusahaan FROM perusahaan_pasien WHERE kode_perusahaan = ? OR nama_perusahaan = ? LIMIT 1`, x, x).Scan(&k) == nil {
			v.perusahaan = k
		}
	}
	v.golDarah = strings.TrimSpace(in.GolDarah)
	if v.golDarah == "" {
		v.golDarah = "-"
	}
	v.pnd = strings.TrimSpace(in.Pnd)
	if v.pnd == "" {
		v.pnd = "-"
	}
	v.keluarga = strings.TrimSpace(in.Keluarga)
	if v.keluarga == "" {
		v.keluarga = "DIRI SENDIRI"
	}
	return v, nil
}

// kolomPasien — urutan kolom & nilai yg sama utk INSERT dan UPDATE
// (tanpa no_rkm_medis).
func kolomPasien(in *pasienBaruReq, v *nilaiPasien) ([]string, []interface{}) {
	kol := []string{
		"nm_pasien", "no_ktp", "jk", "tmp_lahir", "tgl_lahir", "nm_ibu", "alamat",
		"gol_darah", "pekerjaan", "stts_nikah", "agama", "tgl_daftar", "no_tlp", "umur", "pnd",
		"keluarga", "namakeluarga", "kd_pj", "no_peserta", "kd_kel", "kd_kec", "kd_kab",
		"pekerjaanpj", "alamatpj", "kelurahanpj", "kecamatanpj", "kabupatenpj",
		"perusahaan_pasien", "suku_bangsa", "bahasa_pasien", "cacat_fisik", "email", "nip",
		"kd_prop", "propinsipj",
	}
	val := []interface{}{
		strings.ToUpper(in.NmPasien), strings.TrimSpace(in.NoKtp), in.Jk, atauStrip(in.TmpLahir),
		v.tglLahir.Format("2006-01-02"), strings.ToUpper(atauStrip(in.NmIbu)), atauStrip(in.Alamat),
		v.golDarah, atauStrip(in.Pekerjaan), kosongJadiNull(in.SttsNikah), atauStrip(in.Agama),
		v.tglDaftar.Format("2006-01-02"), strings.TrimSpace(in.NoTlp), hitungUmur(v.tglLahir, v.tglDaftar), v.pnd,
		v.keluarga, atauStrip(in.NamaKeluarga), v.kdPj, strings.TrimSpace(in.NoPeserta),
		v.ids["kel"], v.ids["kec"], v.ids["kab"],
		atauStrip(in.PekerjaanPj), atauStrip(in.AlamatPj), atauStrip(in.KelurahanPj),
		atauStrip(in.KecamatanPj), atauStrip(in.KabupatenPj),
		v.perusahaan, v.ids["suku"], v.ids["bahasa"], v.ids["cacat"], strings.TrimSpace(in.Email), atauStrip(in.Nip),
		v.ids["prop"], atauStrip(in.PropinsiPj),
	}
	return kol, val
}

// simpanKodeWilayah — upsert kode Kemendagri alamat pasien (erm_pasien_wilayah).
// Semua kode kosong → baris dihapus (alamat diketik bebas / tak dikenal).
func simpanKodeWilayah(tx *sql.Tx, noRM string, in *pasienBaruReq) error {
	k := in.KodeWilayah
	if k.Prop == "" && k.Kab == "" && k.Kec == "" && k.Desa == "" {
		_, err := tx.Exec(`DELETE FROM erm_pasien_wilayah WHERE no_rkm_medis = ?`, noRM)
		return err
	}
	_, err := tx.Exec(`INSERT INTO erm_pasien_wilayah (no_rkm_medis, kode_prop, kode_kab, kode_kec, kode_desa)
		VALUES (?,?,?,?,?)
		ON DUPLICATE KEY UPDATE kode_prop=VALUES(kode_prop), kode_kab=VALUES(kode_kab), kode_kec=VALUES(kode_kec), kode_desa=VALUES(kode_desa)`,
		noRM, k.Prop, k.Kab, k.Kec, k.Desa)
	return err
}

// kosongJadiNull — utk kolom ENUM yg boleh NULL (mis. stts_nikah): nilai
// kosong disimpan NULL, bukan "" (ditolak ENUM).
func kosongJadiNull(s string) interface{} {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	return s
}

// atauStrip — kosong jadi "-" (konvensi Khanza utk kolom teks wajib).
func atauStrip(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return "-"
	}
	return s
}

// idMasterByNama — INSERT IGNORE nama ke tabel master (unik per nama), lalu
// ambil id-nya. Nama kosong → "-".
func idMasterByNama(tx *sql.Tx, tabel, kolId, kolNama, nama string) (int64, error) {
	nama = strings.ToUpper(atauStrip(nama))
	// tabel/kolom dari konstanta pemanggil (bukan input user).
	if _, err := tx.Exec("INSERT IGNORE INTO "+tabel+" ("+kolNama+") VALUES (?)", nama); err != nil {
		return 0, fmt.Errorf("gagal simpan %s: %w", tabel, err)
	}
	var id int64
	if err := tx.QueryRow("SELECT "+kolId+" FROM "+tabel+" WHERE "+kolNama+" = ? LIMIT 1", nama).Scan(&id); err != nil {
		return 0, fmt.Errorf("gagal ambil %s: %w", tabel, err)
	}
	return id, nil
}

// hitungUmur — "X Th Y Bl Z Hr" dari tgl lahir s/d tgl acuan.
func hitungUmur(lahir, acuan time.Time) string {
	th := acuan.Year() - lahir.Year()
	bl := int(acuan.Month()) - int(lahir.Month())
	hr := acuan.Day() - lahir.Day()
	if hr < 0 {
		bl--
		// hari di bulan sebelum bulan acuan
		hr += time.Date(acuan.Year(), acuan.Month(), 0, 0, 0, 0, 0, time.Local).Day()
	}
	if bl < 0 {
		th--
		bl += 12
	}
	if th < 0 {
		th, bl, hr = 0, 0, 0
	}
	return fmt.Sprintf("%d Th %d Bl %d Hr", th, bl, hr)
}

// POST /api/pendaftaran/pasien
func simpanPasienBaru(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var in pasienBaruReq
		if err := c.ShouldBindJSON(&in); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data tidak valid"})
			return
		}
		tglLahir, tglDaftar, msg := validasiPasien(&in)
		if msg != "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": msg})
			return
		}

		tx, err := db.Begin()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		// ── No. RM ──────────────────────────────────────────────────────
		var terakhirStr string
		if err := tx.QueryRow(`SELECT COALESCE(MAX(no_rkm_medis), '') FROM set_no_rkm_medis FOR UPDATE`).Scan(&terakhirStr); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca No. RM terakhir: " + err.Error()})
			return
		}
		terakhir, _ := strconv.Atoi(strings.TrimSpace(terakhirStr))
		noRM := strings.TrimSpace(in.NoRkmMedis)
		if in.Auto {
			var urutan, tahun, bulan string
			e := tx.QueryRow(`SELECT COALESCE(urutan,''), COALESCE(tahun,''), COALESCE(bulan,'') FROM set_urut_no_rkm_medis LIMIT 1`).Scan(&urutan, &tahun, &bulan)
			if e == nil && (!strings.EqualFold(urutan, "Straight") || !strings.EqualFold(tahun, "No") || !strings.EqualFold(bulan, "No")) {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Mode urut No. RM di pengaturan belum didukung nomor otomatis — lepas centang Auto dan isi No. RM manual"})
				return
			}
			// +1; lewati nomor yg (anehnya) sudah terpakai di pasien.
			n := terakhir
			for {
				n++
				noRM = fmt.Sprintf("%06d", n)
				var ada int
				if err := tx.QueryRow(`SELECT COUNT(*) FROM pasien WHERE no_rkm_medis = ?`, noRM).Scan(&ada); err != nil {
					c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
					return
				}
				if ada == 0 {
					break
				}
			}
		} else {
			if noRM == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "No. Rekam Medis wajib diisi (atau centang Auto)"})
				return
			}
			var ada int
			if err := tx.QueryRow(`SELECT COUNT(*) FROM pasien WHERE no_rkm_medis = ?`, noRM).Scan(&ada); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
			if ada > 0 {
				c.JSON(http.StatusConflict, gin.H{"error": "No. Rekam Medis " + noRM + " sudah terpakai"})
				return
			}
		}

		v, err := resolvePasien(tx, &in, tglLahir, tglDaftar)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		kol, val := kolomPasien(&in, v)
		_, err = tx.Exec("INSERT INTO pasien (no_rkm_medis, "+strings.Join(kol, ", ")+") VALUES (?"+strings.Repeat(",?", len(kol))+")",
			append([]interface{}{noRM}, val...)...)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan pasien: " + err.Error()})
			return
		}
		if err := simpanKodeWilayah(tx, noRM, &in); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan kode wilayah: " + err.Error()})
			return
		}

		// set_no_rkm_medis = nomor terakhir yg dipakai (hanya naik).
		if n, e := strconv.Atoi(noRM); e == nil && n > terakhir {
			if _, err := tx.Exec(`DELETE FROM set_no_rkm_medis`); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
			if _, err := tx.Exec(`INSERT INTO set_no_rkm_medis (no_rkm_medis) VALUES (?)`, fmt.Sprintf("%06d", n)); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
		}

		if err := tx.Commit(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan pasien: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Pasien tersimpan", "no_rkm_medis": noRM, "umur": hitungUmur(tglLahir, tglDaftar)})
	}
}
