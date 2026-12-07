package main

import (
	"database/sql"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

// no_rm_berikutnya_handler.go — No. RM berikutnya utk ditampilkan langsung
// di kolom No.Rekam Medis form Input Pasien (spt Khanza desktop DlgPasien,
// yg langsung menampilkan nomor, bukan "Auto generate").
//
// Sumber = set_no_rkm_medis (nomor RM TERAKHIR yg dipakai Khanza) + 1,
// dipad 6 digit — BUKAN MAX(pasien.no_rkm_medis), krn ada pasien khusus
// (mis. "Jual Bebas" 999999) yg akan merusak urutan.
//
// Hanya mode urutan Khanza paling dasar yg dihitung: set_urut_no_rkm_medis
// urutan='Straight', tahun='No', bulan='No'. Mode lain (prefix tahun/bulan,
// urutan non-Straight) belum diverifikasi thd source Java-nya, jadi TIDAK
// ditebak — endpoint mengembalikan no_rkm_medis kosong + alasan, dan form
// tetap menampilkan "Auto generate". Read-only (tidak menaikkan nomor).

// GET /api/pasien/no-rm-berikutnya → {no_rkm_medis, alasan?}
func getNoRmBerikutnya(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var urutan, tahun, bulan string
		err := db.QueryRow(`SELECT COALESCE(urutan,''), COALESCE(tahun,''), COALESCE(bulan,'') FROM set_urut_no_rkm_medis LIMIT 1`).
			Scan(&urutan, &tahun, &bulan)
		if err != nil && err != sql.ErrNoRows {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca pengaturan urut No. RM: " + err.Error()})
			return
		}
		// Tanpa baris pengaturan = perilaku default Khanza (Straight).
		if err == sql.ErrNoRows {
			urutan, tahun, bulan = "Straight", "No", "No"
		}
		if !strings.EqualFold(urutan, "Straight") || !strings.EqualFold(tahun, "No") || !strings.EqualFold(bulan, "No") {
			c.JSON(http.StatusOK, gin.H{
				"no_rkm_medis": "",
				"alasan":       fmt.Sprintf("Mode urut No. RM (urutan=%s, tahun=%s, bulan=%s) belum didukung tampilan otomatis", urutan, tahun, bulan),
			})
			return
		}

		var terakhir string
		err = db.QueryRow(`SELECT COALESCE(MAX(no_rkm_medis), '') FROM set_no_rkm_medis`).Scan(&terakhir)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca No. RM terakhir: " + err.Error()})
			return
		}
		n, _ := strconv.Atoi(strings.TrimSpace(terakhir))
		c.JSON(http.StatusOK, gin.H{"no_rkm_medis": fmt.Sprintf("%06d", n+1)})
	}
}
