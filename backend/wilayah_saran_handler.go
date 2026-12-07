package main

import (
	"database/sql"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// wilayah_saran_handler.go — daftar pilihan Kecamatan (per Kabupaten) &
// Kelurahan (per Kecamatan) utk form Input Pasien.
//
// Tabel wilayah Khanza (kelurahan/kecamatan/kabupaten/propinsi) DATAR —
// tidak menyimpan induknya. Jadi hubungan kabupaten→kecamatan→kelurahan
// diambil dari RIWAYAT data pasien RS sendiri (kombinasi kd_kab/kd_kec/
// kd_kel yg pernah tersimpan bersama), urut terbanyak dipakai. Read-only.

const wilayahSaranLimit = 300

func daftarNama(rows *sql.Rows, err error) ([]string, error) {
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []string{}
	for rows.Next() {
		var s string
		if rows.Scan(&s) == nil {
			out = append(out, s)
		}
	}
	return out, rows.Err()
}

// GET /api/wilayah/kecamatan?kabupaten=PIDIE[&propinsi=ACEH]
func getSaranKecamatan(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		kab := strings.TrimSpace(c.Query("kabupaten"))
		prop := strings.TrimSpace(c.Query("propinsi"))
		if kab == "" {
			c.JSON(http.StatusOK, gin.H{"list": []string{}})
			return
		}
		q := `SELECT kc.nm_kec
			FROM pasien p
			JOIN kecamatan kc ON kc.kd_kec = p.kd_kec
			JOIN kabupaten kb ON kb.kd_kab = p.kd_kab
			JOIN propinsi pr ON pr.kd_prop = p.kd_prop
			WHERE kb.nm_kab = ? AND (? = '' OR pr.nm_prop = ?)
			  AND TRIM(kc.nm_kec) NOT IN ('', '-')
			GROUP BY kc.nm_kec
			ORDER BY COUNT(*) DESC, kc.nm_kec
			LIMIT ?`
		list, err := daftarNama(db.Query(q, kab, prop, prop, wilayahSaranLimit))
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar kecamatan: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"list": list})
	}
}

// GET /api/wilayah/kelurahan?kecamatan=KOTA SIGLI[&kabupaten=PIDIE]
func getSaranKelurahan(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		kec := strings.TrimSpace(c.Query("kecamatan"))
		kab := strings.TrimSpace(c.Query("kabupaten"))
		if kec == "" {
			c.JSON(http.StatusOK, gin.H{"list": []string{}})
			return
		}
		q := `SELECT kl.nm_kel
			FROM pasien p
			JOIN kelurahan kl ON kl.kd_kel = p.kd_kel
			JOIN kecamatan kc ON kc.kd_kec = p.kd_kec
			JOIN kabupaten kb ON kb.kd_kab = p.kd_kab
			WHERE kc.nm_kec = ? AND (? = '' OR kb.nm_kab = ?)
			  AND TRIM(kl.nm_kel) NOT IN ('', '-')
			GROUP BY kl.nm_kel
			ORDER BY COUNT(*) DESC, kl.nm_kel
			LIMIT ?`
		list, err := daftarNama(db.Query(q, kec, kab, kab, wilayahSaranLimit))
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar kelurahan: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"list": list})
	}
}
