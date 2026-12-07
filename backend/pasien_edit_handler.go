package main

import (
	"database/sql"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// pasien_edit_handler.go — EDIT pasien lama dari form Input Pasien
// (ModalCariPasien.tsx) + tabel kode wilayah Kemendagri per pasien.
//
//   GET /api/pendaftaran/pasien-lengkap/:no_rkm_medis — data LENGKAP utk
//     mengisi form edit: termasuk NAMA kelurahan/kecamatan/kabupaten/
//     propinsi, suku, bahasa, cacat, cara bayar & instansi (daftar pasien
//     biasa tidak membawanya — kalau form diisi sebagian lalu di-UPDATE,
//     kolom2 itu akan tertimpa "-").
//   PUT /api/pendaftaran/pasien/:no_rkm_medis — UPDATE pasien (No. RM tetap),
//     aturan & resolusi master SAMA dgn simpan baru (pasien_simpan_handler.go).
//
// erm_pasien_wilayah: tabel BARU ERMApp (bukan Khanza) — kode Kemendagri
// alamat pasien (prop/kab/kec/desa) utk kebutuhan Satu Sehat.

func ensurePasienWilayahTable(db *sql.DB) error {
	_, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS erm_pasien_wilayah (
			no_rkm_medis VARCHAR(15) NOT NULL PRIMARY KEY,
			kode_prop VARCHAR(13) NOT NULL DEFAULT '',
			kode_kab VARCHAR(13) NOT NULL DEFAULT '',
			kode_kec VARCHAR(13) NOT NULL DEFAULT '',
			kode_desa VARCHAR(13) NOT NULL DEFAULT '',
			updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	return err
}

func noRMParam(c *gin.Context) string {
	return strings.TrimPrefix(strings.TrimSpace(c.Param("no_rkm_medis")), "/")
}

// GET /api/pendaftaran/pasien-lengkap/:no_rkm_medis
func getPasienLengkap(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRM := noRMParam(c)
		row := db.QueryRow(`
			SELECT p.no_rkm_medis, IFNULL(p.nm_pasien,''), IFNULL(p.no_ktp,''), IFNULL(p.jk,''),
				IFNULL(p.tmp_lahir,''), IFNULL(DATE_FORMAT(p.tgl_lahir,'%Y-%m-%d'),''), IFNULL(p.nm_ibu,''),
				IFNULL(p.alamat,''), IFNULL(p.gol_darah,''), IFNULL(p.pekerjaan,''), IFNULL(p.stts_nikah,''),
				IFNULL(p.agama,''), IFNULL(DATE_FORMAT(p.tgl_daftar,'%Y-%m-%d'),''), IFNULL(p.no_tlp,''),
				IFNULL(p.pnd,''), IFNULL(p.keluarga,''), IFNULL(p.namakeluarga,''), IFNULL(p.kd_pj,''),
				IFNULL(pj.png_jawab,''), IFNULL(p.no_peserta,''),
				IFNULL(kl.nm_kel,''), IFNULL(kc.nm_kec,''), IFNULL(kb.nm_kab,''), IFNULL(pr.nm_prop,''),
				IFNULL(p.pekerjaanpj,''), IFNULL(p.alamatpj,''), IFNULL(p.kelurahanpj,''),
				IFNULL(p.kecamatanpj,''), IFNULL(p.kabupatenpj,''), IFNULL(p.propinsipj,''),
				IFNULL(p.perusahaan_pasien,''), IFNULL(pp.nama_perusahaan,''),
				IFNULL(sb.nama_suku_bangsa,''), IFNULL(bp.nama_bahasa,''), IFNULL(cf.nama_cacat,''),
				IFNULL(p.email,''), IFNULL(p.nip,'')
			FROM pasien p
			LEFT JOIN penjab pj ON pj.kd_pj = p.kd_pj
			LEFT JOIN kelurahan kl ON kl.kd_kel = p.kd_kel
			LEFT JOIN kecamatan kc ON kc.kd_kec = p.kd_kec
			LEFT JOIN kabupaten kb ON kb.kd_kab = p.kd_kab
			LEFT JOIN propinsi pr ON pr.kd_prop = p.kd_prop
			LEFT JOIN perusahaan_pasien pp ON pp.kode_perusahaan = p.perusahaan_pasien
			LEFT JOIN suku_bangsa sb ON sb.id = p.suku_bangsa
			LEFT JOIN bahasa_pasien bp ON bp.id = p.bahasa_pasien
			LEFT JOIN cacat_fisik cf ON cf.id = p.cacat_fisik
			WHERE p.no_rkm_medis = ?`, noRM)
		var f [37]string
		ptr := make([]interface{}, len(f))
		for i := range f {
			ptr[i] = &f[i]
		}
		if err := row.Scan(ptr...); err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, gin.H{"error": "Pasien tidak ditemukan"})
			return
		} else if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		// "-" dari Khanza = kosong di form.
		kosong := func(s string) string {
			if strings.TrimSpace(s) == "-" {
				return ""
			}
			return s
		}
		keys := []string{"no_rkm_medis", "nm_pasien", "no_ktp", "jk", "tmp_lahir", "tgl_lahir", "nm_ibu",
			"alamat", "gol_darah", "pekerjaan", "stts_nikah", "agama", "tgl_daftar", "no_tlp",
			"pnd", "keluarga", "namakeluarga", "kd_pj", "png_jawab", "no_peserta",
			"kelurahan", "kecamatan", "kabupaten", "propinsi",
			"pekerjaanpj", "alamatpj", "kelurahanpj", "kecamatanpj", "kabupatenpj", "propinsipj",
			"perusahaan_pasien", "nama_perusahaan", "suku_bangsa", "bahasa_pasien", "cacat_fisik",
			"email", "nip"}
		out := gin.H{}
		for i, k := range keys {
			v := f[i]
			// enum/kode tetap apa adanya; teks bebas "-" dikosongkan.
			switch k {
			case "no_rkm_medis", "jk", "gol_darah", "stts_nikah", "pnd", "keluarga", "kd_pj", "tgl_lahir", "tgl_daftar", "perusahaan_pasien":
			default:
				v = kosong(v)
			}
			out[k] = v
		}
		c.JSON(http.StatusOK, out)
	}
}

// PUT /api/pendaftaran/pasien/:no_rkm_medis
func updatePasien(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRM := noRMParam(c)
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

		var ada int
		if err := tx.QueryRow(`SELECT COUNT(*) FROM pasien WHERE no_rkm_medis = ? FOR UPDATE`, noRM).Scan(&ada); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if ada == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Pasien " + noRM + " tidak ditemukan"})
			return
		}
		v, err := resolvePasien(tx, &in, tglLahir, tglDaftar)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		kol, val := kolomPasien(&in, v)
		set := make([]string, len(kol))
		for i, k := range kol {
			set[i] = k + " = ?"
		}
		if _, err := tx.Exec("UPDATE pasien SET "+strings.Join(set, ", ")+" WHERE no_rkm_medis = ?", append(val, noRM)...); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui pasien: " + err.Error()})
			return
		}
		if err := simpanKodeWilayah(tx, noRM, &in); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan kode wilayah: " + err.Error()})
			return
		}
		if err := tx.Commit(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui pasien: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Data pasien diperbarui", "no_rkm_medis": noRM, "umur": hitungUmur(tglLahir, tglDaftar)})
	}
}
