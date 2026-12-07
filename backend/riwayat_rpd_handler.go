package main

import (
	"database/sql"
	"net/http"
	"strings"
	"sync"

	"github.com/gin-gonic/gin"
)

// riwayat_rpd_handler.go — Riwayat Penyakit Dahulu (RPD) dari kunjungan
// TERAKHIR pasien, utk isi otomatis kolom RPD di Asesmen Awal Medis IGD.
//
// RPD tersimpan di banyak tabel asesmen Khanza (penilaian_medis_igd,
// penilaian_medis_ralan*, penilaian_medis_ranap*, penilaian_awal_
// keperawatan_*). Daftar tabelnya dibaca dari information_schema (tabel yg
// punya kolom no_rawat + tanggal + rpd) supaya ikut tabel spesialis yg ada
// di DB tsb, lalu diambil satu RPD terisi paling baru dari no_rawat LAIN
// milik no_rkm_medis yg sama. Read-only.

var (
	rpdTabelOnce sync.Once
	rpdTabel     []string
)

func daftarTabelRpd(db *sql.DB) []string {
	rpdTabelOnce.Do(func() {
		rows, err := db.Query(`
			SELECT c.TABLE_NAME FROM information_schema.COLUMNS c
			WHERE c.TABLE_SCHEMA = DATABASE() AND c.COLUMN_NAME = 'rpd'
			  AND (c.TABLE_NAME LIKE 'penilaian\_medis\_%' OR c.TABLE_NAME LIKE 'penilaian\_awal\_keperawatan\_%')
			  AND EXISTS (SELECT 1 FROM information_schema.COLUMNS t WHERE t.TABLE_SCHEMA = c.TABLE_SCHEMA AND t.TABLE_NAME = c.TABLE_NAME AND t.COLUMN_NAME = 'tanggal')
			  AND EXISTS (SELECT 1 FROM information_schema.COLUMNS n WHERE n.TABLE_SCHEMA = c.TABLE_SCHEMA AND n.TABLE_NAME = c.TABLE_NAME AND n.COLUMN_NAME = 'no_rawat')
			ORDER BY c.TABLE_NAME`)
		if err != nil {
			return
		}
		defer rows.Close()
		for rows.Next() {
			var t string
			if rows.Scan(&t) == nil {
				rpdTabel = append(rpdTabel, t)
			}
		}
	})
	return rpdTabel
}

// Nama tampilan sumber, mis. penilaian_medis_ralan_penyakit_dalam →
// "Asesmen Medis Ralan Penyakit Dalam".
func namaSumberRpd(tabel string) string {
	n := tabel
	jenis := "Asesmen Medis"
	if strings.HasPrefix(n, "penilaian_awal_keperawatan_") {
		jenis = "Asesmen Keperawatan"
		n = strings.TrimPrefix(n, "penilaian_awal_keperawatan_")
	} else {
		n = strings.TrimPrefix(n, "penilaian_medis_")
	}
	kata := strings.Split(n, "_")
	for i, k := range kata {
		if k == "igd" {
			kata[i] = "IGD"
		} else if k != "" {
			kata[i] = strings.ToUpper(k[:1]) + k[1:]
		}
	}
	return jenis + " " + strings.Join(kata, " ")
}

// GET /api/riwayat-rpd/*no_rawat → {rpd, tanggal, sumber, no_rawat} atau {rpd:""}
func getRiwayatRpdTerakhir(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		noRawat := strings.TrimPrefix(c.Param("no_rawat"), "/")
		if noRawat == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no_rawat wajib diisi"})
			return
		}
		var noRM string
		if err := db.QueryRow(`SELECT no_rkm_medis FROM reg_periksa WHERE no_rawat = ?`, noRawat).Scan(&noRM); err != nil {
			c.JSON(http.StatusOK, gin.H{"rpd": ""})
			return
		}
		tabel := daftarTabelRpd(db)
		if len(tabel) == 0 {
			c.JSON(http.StatusOK, gin.H{"rpd": ""})
			return
		}
		// Nama tabel dari information_schema (bukan input user).
		sel := make([]string, 0, len(tabel))
		args := make([]interface{}, 0, len(tabel)*2)
		for _, t := range tabel {
			sel = append(sel, `SELECT '`+t+`' AS sumber, p.no_rawat, p.tanggal, TRIM(p.rpd) AS rpd
				FROM `+t+` p JOIN reg_periksa r ON r.no_rawat = p.no_rawat
				WHERE r.no_rkm_medis = ? AND p.no_rawat <> ?`)
			args = append(args, noRM, noRawat)
		}
		q := `SELECT sumber, no_rawat, DATE_FORMAT(tanggal, '%d-%m-%Y'), rpd FROM (` +
			strings.Join(sel, " UNION ALL ") + `) x
			WHERE rpd <> '' AND rpd <> '-'
			ORDER BY tanggal DESC LIMIT 1`
		var sumber, nr, tgl, rpd string
		err := db.QueryRow(q, args...).Scan(&sumber, &nr, &tgl, &rpd)
		if err == sql.ErrNoRows {
			c.JSON(http.StatusOK, gin.H{"rpd": ""})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat riwayat RPD: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"rpd": rpd, "tanggal": tgl, "sumber": namaSumberRpd(sumber), "no_rawat": nr})
	}
}
