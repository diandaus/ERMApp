package main

import (
	"database/sql"
	"encoding/base64"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// persetujuan_umum_handler.go — Persetujuan Umum / General Consent (RM.4)
// per kunjungan, dari menu No. Rawat (Pendaftaran).
//
// Data inti disimpan ke tabel KHANZA `surat_persetujuan_umum` (terbaca di
// Khanza desktop): no_surat "PSU"+yyyymmdd+urut 3 digit per tanggal,
// pengobatan_kepada, nilai_kepercayaan, data pembuat pernyataan (nama_pj,
// umur_pj, no_ktppj, jkpj, bertindak_atas, no_telp), nip petugas (FK ke
// tabel petugas).
//
// Isian template RS yg TIDAK ada di tabel Khanza (alamat pembuat
// pernyataan, 2c. pelepasan informasi kpd 3 orang, 8. privasi "tidak
// mengijinkan" nama/alamat) + tanda tangan (PNG dari kanvas) disimpan di
// tabel BARU ERMApp `erm_persetujuan_umum` & folder uploads/persetujuan_umum.
// Satu surat per no_rawat: simpan ulang = perbarui surat yg sama.

var (
	puPengobatanKepada = []string{"Suami", "Istri", "Anak", "Ayah", "Ibu", "Saudara", "Keponakan", "Adik", "Kakak", "Orang Tua", "Diri Sendiri", "-"}
	puBertindakAtas    = []string{"Suami", "Istri", "Anak", "Ayah", "Saudara", "Keponakan", "Cucu", "Kakek", "Nenek", "Kakak", "Adik", "Diri Sendiri", "Ibu"}
)

func dalamDaftar(v string, daftar []string) bool {
	for _, d := range daftar {
		if d == v {
			return true
		}
	}
	return false
}

func ensurePersetujuanUmumTable(db *sql.DB) error {
	_, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS erm_persetujuan_umum (
			no_surat VARCHAR(20) NOT NULL PRIMARY KEY,
			no_rawat VARCHAR(17) NOT NULL,
			alamat_pj VARCHAR(200) NOT NULL DEFAULT '',
			info_kepada1 VARCHAR(100) NOT NULL DEFAULT '',
			info_kepada2 VARCHAR(100) NOT NULL DEFAULT '',
			info_kepada3 VARCHAR(100) NOT NULL DEFAULT '',
			privasi_nama VARCHAR(100) NOT NULL DEFAULT '',
			privasi_alamat VARCHAR(200) NOT NULL DEFAULT '',
			ttd_path VARCHAR(255) NOT NULL DEFAULT '',
			foto_path VARCHAR(255) NOT NULL DEFAULT '',
			updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
			KEY idx_no_rawat (no_rawat)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	if err != nil {
		return err
	}
	// Tabel versi awal belum punya foto_path — tambahkan bila belum ada
	// (tabel milik ERMApp, kecil; bukan tabel Khanza).
	var ada int
	if err := db.QueryRow(`SELECT COUNT(*) FROM information_schema.COLUMNS
		WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'erm_persetujuan_umum' AND COLUMN_NAME = 'foto_path'`).Scan(&ada); err != nil {
		return err
	}
	if ada == 0 {
		_, err = db.Exec(`ALTER TABLE erm_persetujuan_umum ADD COLUMN foto_path VARCHAR(255) NOT NULL DEFAULT '' AFTER ttd_path`)
	}
	return err
}

// simpanGambarDataURL — simpan data URL gambar (png/jpeg) ke file
// uploads/persetujuan_umum/{nama}.{ext}; kembalikan path relatif.
func simpanGambarDataURL(dataURL, nama string) (string, error) {
	var ext string
	var b64 string
	switch {
	case strings.HasPrefix(dataURL, "data:image/png;base64,"):
		ext, b64 = "png", strings.TrimPrefix(dataURL, "data:image/png;base64,")
	case strings.HasPrefix(dataURL, "data:image/jpeg;base64,"):
		ext, b64 = "jpg", strings.TrimPrefix(dataURL, "data:image/jpeg;base64,")
	default:
		return "", fmt.Errorf("format gambar tidak valid (harus PNG/JPEG)")
	}
	data, err := base64.StdEncoding.DecodeString(b64)
	if err != nil || len(data) > 4<<20 {
		return "", fmt.Errorf("gambar tidak valid / terlalu besar (maks 4 MB)")
	}
	dir := filepath.Join("uploads", "persetujuan_umum")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	path := filepath.ToSlash(filepath.Join(dir, nama+"."+ext))
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", err
	}
	return path, nil
}

type persetujuanUmumReq struct {
	NoRawat          string   `json:"no_rawat"`
	Tanggal          string   `json:"tanggal"`
	PengobatanKepada string   `json:"pengobatan_kepada"`
	NilaiKepercayaan string   `json:"nilai_kepercayaan"`
	NamaPj           string   `json:"nama_pj"`
	UmurPj           string   `json:"umur_pj"`
	NoKtpPj          string   `json:"no_ktppj"`
	JkPj             string   `json:"jkpj"`
	BertindakAtas    string   `json:"bertindak_atas"`
	NoTelp           string   `json:"no_telp"`
	Nip              string   `json:"nip"`
	AlamatPj         string   `json:"alamat_pj"`
	InfoKepada       []string `json:"info_kepada"`
	PrivasiNama      string   `json:"privasi_nama"`
	PrivasiAlamat    string   `json:"privasi_alamat"`
	// Tanda tangan pembuat pernyataan: data URL PNG ("data:image/png;base64,...").
	// Kosong = pertahankan tanda tangan lama.
	Ttd string `json:"ttd"`
	// Foto pernyataan (data URL JPEG/PNG) — pengganti tanda tangan bila
	// pasien/keluarga tidak bisa tanda tangan (mis. foto memegang formulir /
	// cap jempol). Kosong = pertahankan foto lama.
	Foto string `json:"foto"`
	// true = hapus foto lama.
	HapusFoto bool `json:"hapus_foto"`
}

// GET /api/persetujuan-umum?no_rawat=... → {surat: {...}|null, prefill: {...}}
func getPersetujuanUmum(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRawat := strings.TrimSpace(c.Query("no_rawat"))
		if noRawat == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no_rawat wajib diisi"})
			return
		}
		// Isian awal dari kunjungan & data pasien.
		var nm, rm, jk, ktp, tlp, alamat, umur, pj, hub, almtPj, agama, tglLahir, tglReg string
		var umurTh int
		var nmKel, hubKel, almtKel string
		// Alamat pasien & keluarga dilengkapi kelurahan/kecamatan/kabupaten
		// (seperti cetakan Khanza) agar tidak perlu diketik ulang.
		err := db.QueryRow(`
			SELECT IFNULL(p.nm_pasien,''), r.no_rkm_medis, IFNULL(p.jk,''), IFNULL(p.no_ktp,''), IFNULL(p.no_tlp,''),
				CONCAT_WS(', ', NULLIF(NULLIF(TRIM(p.alamat),''),'-'), NULLIF(NULLIF(kel.nm_kel,''),'-'),
					NULLIF(NULLIF(kec.nm_kec,''),'-'), NULLIF(NULLIF(kab.nm_kab,''),'-')),
				IFNULL(CONCAT(r.umurdaftar,' ',r.sttsumur),''), IFNULL(r.p_jawab,''),
				IFNULL(r.hubunganpj,''), IFNULL(r.almt_pj,''), IFNULL(p.agama,''),
				IFNULL(DATE_FORMAT(p.tgl_lahir,'%Y-%m-%d'),''), IFNULL(DATE_FORMAT(r.tgl_registrasi,'%Y-%m-%d'),''),
				IFNULL(TIMESTAMPDIFF(YEAR, p.tgl_lahir, r.tgl_registrasi), 0),
				IFNULL(p.namakeluarga,''), IFNULL(p.keluarga,''),
				CONCAT_WS(', ', NULLIF(NULLIF(TRIM(p.alamatpj),''),'-'), NULLIF(NULLIF(p.kelurahanpj,''),'-'),
					NULLIF(NULLIF(p.kecamatanpj,''),'-'), NULLIF(NULLIF(p.kabupatenpj,''),'-'))
			FROM reg_periksa r JOIN pasien p ON p.no_rkm_medis = r.no_rkm_medis
			LEFT JOIN kelurahan kel ON kel.kd_kel = p.kd_kel
			LEFT JOIN kecamatan kec ON kec.kd_kec = p.kd_kec
			LEFT JOIN kabupaten kab ON kab.kd_kab = p.kd_kab
			WHERE r.no_rawat = ?`, noRawat).Scan(&nm, &rm, &jk, &ktp, &tlp, &alamat, &umur, &pj, &hub, &almtPj, &agama, &tglLahir, &tglReg,
			&umurTh, &nmKel, &hubKel, &almtKel)
		if err == sql.ErrNoRows {
			c.JSON(http.StatusNotFound, gin.H{"error": "Kunjungan tidak ditemukan"})
			return
		} else if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		prefill := gin.H{
			"no_rkm_medis": rm, "nm_pasien": nm, "jk": jk, "no_ktp": ktp, "no_tlp": tlp, "alamat": alamat,
			"umur": umur, "tgl_lahir": tglLahir, "tgl_registrasi": tglReg, "agama": agama,
			"p_jawab": pj, "hubunganpj": hub, "almt_pj": almtPj,
			"umur_tahun": umurTh, "namakeluarga": nmKel, "keluarga": hubKel, "alamat_keluarga": almtKel,
		}

		var s struct {
			NoSurat, Tanggal, PengobatanKepada, NilaiKepercayaan, NamaPj, UmurPj, NoKtpPj, JkPj, BertindakAtas, NoTelp, Nip, NamaPetugas string
		}
		err = db.QueryRow(`
			SELECT s.no_surat, DATE_FORMAT(s.tanggal,'%Y-%m-%d'), s.pengobatan_kepada, s.nilai_kepercayaan, s.nama_pj,
				s.umur_pj, s.no_ktppj, s.jkpj, s.bertindak_atas, s.no_telp, s.nip, IFNULL(pt.nama,'')
			FROM surat_persetujuan_umum s LEFT JOIN petugas pt ON pt.nip = s.nip
			WHERE s.no_rawat = ? ORDER BY s.tanggal DESC, s.no_surat DESC LIMIT 1`, noRawat).
			Scan(&s.NoSurat, &s.Tanggal, &s.PengobatanKepada, &s.NilaiKepercayaan, &s.NamaPj, &s.UmurPj, &s.NoKtpPj,
				&s.JkPj, &s.BertindakAtas, &s.NoTelp, &s.Nip, &s.NamaPetugas)
		if err == sql.ErrNoRows {
			c.JSON(http.StatusOK, gin.H{"surat": nil, "prefill": prefill})
			return
		} else if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		surat := gin.H{
			"no_surat": s.NoSurat, "tanggal": s.Tanggal, "pengobatan_kepada": s.PengobatanKepada,
			"nilai_kepercayaan": s.NilaiKepercayaan, "nama_pj": s.NamaPj, "umur_pj": s.UmurPj,
			"no_ktppj": s.NoKtpPj, "jkpj": s.JkPj, "bertindak_atas": s.BertindakAtas, "no_telp": s.NoTelp,
			"nip": s.Nip, "nama_petugas": s.NamaPetugas,
			"alamat_pj": "", "info_kepada": []string{"", "", ""}, "privasi_nama": "", "privasi_alamat": "", "ttd_url": "", "foto_url": "",
		}
		var alamatPj, i1, i2, i3, pn, pa, ttd, foto string
		if db.QueryRow(`SELECT alamat_pj, info_kepada1, info_kepada2, info_kepada3, privasi_nama, privasi_alamat, ttd_path, foto_path
			FROM erm_persetujuan_umum WHERE no_surat = ?`, s.NoSurat).Scan(&alamatPj, &i1, &i2, &i3, &pn, &pa, &ttd, &foto) == nil {
			if foto != "" {
				surat["foto_url"] = "/" + strings.TrimPrefix(foto, "/")
			}
			surat["alamat_pj"] = alamatPj
			surat["info_kepada"] = []string{i1, i2, i3}
			surat["privasi_nama"] = pn
			surat["privasi_alamat"] = pa
			if ttd != "" {
				surat["ttd_url"] = "/" + strings.TrimPrefix(ttd, "/")
			}
		}
		c.JSON(http.StatusOK, gin.H{"surat": surat, "prefill": prefill})
	}
}

// POST /api/persetujuan-umum — buat baru atau perbarui surat kunjungan tsb.
func simpanPersetujuanUmum(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var in persetujuanUmumReq
		if err := c.ShouldBindJSON(&in); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data tidak valid"})
			return
		}
		in.NoRawat = strings.TrimSpace(in.NoRawat)
		in.NamaPj = strings.TrimSpace(in.NamaPj)
		tgl, err := time.ParseInLocation("2006-01-02", strings.TrimSpace(in.Tanggal), time.Local)
		if err != nil {
			tgl = time.Now()
		}
		switch {
		case in.NoRawat == "":
			c.JSON(http.StatusBadRequest, gin.H{"error": "No. Rawat wajib diisi"})
			return
		case in.NamaPj == "":
			c.JSON(http.StatusBadRequest, gin.H{"error": "Nama pembuat pernyataan wajib diisi"})
			return
		case in.JkPj != "L" && in.JkPj != "P":
			c.JSON(http.StatusBadRequest, gin.H{"error": "Jenis kelamin pembuat pernyataan wajib dipilih"})
			return
		case !dalamDaftar(in.BertindakAtas, puBertindakAtas):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hubungan (bertindak atas) tidak valid"})
			return
		case !dalamDaftar(in.PengobatanKepada, puPengobatanKepada):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Pengobatan kepada tidak valid"})
			return
		case strings.TrimSpace(in.Nip) == "":
			c.JSON(http.StatusBadRequest, gin.H{"error": "Petugas wajib dipilih"})
			return
		}
		var adaPetugas int
		if err := db.QueryRow(`SELECT COUNT(*) FROM petugas WHERE nip = ?`, strings.TrimSpace(in.Nip)).Scan(&adaPetugas); err != nil || adaPetugas == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Petugas tidak terdaftar di data petugas — pilih petugas lain"})
			return
		}
		info := []string{"", "", ""}
		for i := 0; i < len(in.InfoKepada) && i < 3; i++ {
			info[i] = strings.TrimSpace(in.InfoKepada[i])
		}

		tx, err := db.Begin()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		var noSurat string
		err = tx.QueryRow(`SELECT no_surat FROM surat_persetujuan_umum WHERE no_rawat = ? ORDER BY tanggal DESC, no_surat DESC LIMIT 1 FOR UPDATE`, in.NoRawat).Scan(&noSurat)
		baru := err == sql.ErrNoRows
		if err != nil && !baru {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		kol := []interface{}{tgl.Format("2006-01-02"), in.PengobatanKepada, atauStrip(in.NilaiKepercayaan), in.NamaPj,
			atauStrip(in.UmurPj), atauStrip(in.NoKtpPj), in.JkPj, in.BertindakAtas, atauStrip(in.NoTelp), strings.TrimSpace(in.Nip)}
		if baru {
			// PSU + yyyymmdd + urut 3 digit per tanggal surat.
			prefix := "PSU" + tgl.Format("20060102")
			var maks int
			if err := tx.QueryRow(`SELECT IFNULL(MAX(CONVERT(RIGHT(no_surat,3),SIGNED)),0) FROM surat_persetujuan_umum WHERE no_surat LIKE ? FOR UPDATE`, prefix+"%").Scan(&maks); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
			noSurat = fmt.Sprintf("%s%03d", prefix, maks+1)
			if _, err := tx.Exec(`INSERT INTO surat_persetujuan_umum (no_surat, no_rawat, tanggal, pengobatan_kepada, nilai_kepercayaan,
					nama_pj, umur_pj, no_ktppj, jkpj, bertindak_atas, no_telp, nip) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
				append([]interface{}{noSurat, in.NoRawat}, kol...)...); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan persetujuan umum: " + err.Error()})
				return
			}
		} else {
			if _, err := tx.Exec(`UPDATE surat_persetujuan_umum SET tanggal=?, pengobatan_kepada=?, nilai_kepercayaan=?,
					nama_pj=?, umur_pj=?, no_ktppj=?, jkpj=?, bertindak_atas=?, no_telp=?, nip=? WHERE no_surat=?`,
				append(kol, noSurat)...); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui persetujuan umum: " + err.Error()})
				return
			}
		}

		// Tanda tangan (opsional) → uploads/persetujuan_umum/{no_surat}.png
		ttdPath := ""
		if t := strings.TrimSpace(in.Ttd); t != "" {
			if !strings.HasPrefix(t, "data:image/png;base64,") {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanda tangan tidak valid"})
				return
			}
			if ttdPath, err = simpanGambarDataURL(t, noSurat); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Tanda tangan: " + err.Error()})
				return
			}
		}
		// Foto pernyataan (opsional) → uploads/persetujuan_umum/{no_surat}_foto.jpg|png
		fotoPath := ""
		if f := strings.TrimSpace(in.Foto); f != "" {
			if fotoPath, err = simpanGambarDataURL(f, noSurat+"_foto"); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Foto: " + err.Error()})
				return
			}
		}
		hapusFoto := 0
		if in.HapusFoto && fotoPath == "" {
			hapusFoto = 1
		}
		_, err = tx.Exec(`INSERT INTO erm_persetujuan_umum (no_surat, no_rawat, alamat_pj, info_kepada1, info_kepada2, info_kepada3,
				privasi_nama, privasi_alamat, ttd_path, foto_path) VALUES (?,?,?,?,?,?,?,?,?,?)
			ON DUPLICATE KEY UPDATE alamat_pj=VALUES(alamat_pj), info_kepada1=VALUES(info_kepada1), info_kepada2=VALUES(info_kepada2),
				info_kepada3=VALUES(info_kepada3), privasi_nama=VALUES(privasi_nama), privasi_alamat=VALUES(privasi_alamat),
				ttd_path=IF(VALUES(ttd_path)='', ttd_path, VALUES(ttd_path)),
				foto_path=IF(VALUES(foto_path)<>'', VALUES(foto_path), IF(?=1, '', foto_path))`,
			noSurat, in.NoRawat, strings.TrimSpace(in.AlamatPj), info[0], info[1], info[2],
			strings.TrimSpace(in.PrivasiNama), strings.TrimSpace(in.PrivasiAlamat), ttdPath, fotoPath, hapusFoto)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data tambahan: " + err.Error()})
			return
		}
		if err := tx.Commit(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Persetujuan umum tersimpan", "no_surat": noSurat, "baru": baru})
	}
}
