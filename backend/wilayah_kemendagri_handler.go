package main

import (
	"bytes"
	"compress/gzip"
	"database/sql"
	_ "embed"
	"encoding/csv"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

// wilayah_kemendagri_handler.go — referensi wilayah administrasi RESMI
// (kode Kemendagri) berjenjang Propinsi → Kabupaten/Kota → Kecamatan →
// Desa/Kelurahan, utk pilihan alamat di form Input Pasien.
//
// Sumber data: github.com/cahyadsn/wilayah (lisensi MIT), Kepmendagri
// No. 300.2.2-2430 Th 2025 — 38 propinsi, 514 kab/kota, 7.285 kecamatan,
// 83.762 desa/kelurahan. Diolah jadi CSV (kode,nama,tingkat,induk) dan
// di-embed ke binary (data/wilayah_kemendagri.csv.gz).
//
// Tabel BARU milik ERMApp `erm_wilayah` (TIDAK menyentuh tabel wilayah
// Khanza: kelurahan/kecamatan/kabupaten/propinsi tetap diisi nama spt
// biasa saat simpan pasien). Diisi SEKALI saat tabel masih kosong, di
// goroutine latar belakang (startup tidak tertahan; lihat insiden lock
// DDL startup), per-batch 1.000 baris.

//go:embed data/wilayah_kemendagri.csv.gz
var wilayahKemendagriGz []byte

func ensureWilayahTable(db *sql.DB) error {
	_, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS erm_wilayah (
			kode VARCHAR(13) NOT NULL PRIMARY KEY,
			nama VARCHAR(100) NOT NULL,
			tingkat TINYINT NOT NULL,
			induk VARCHAR(13) NOT NULL DEFAULT '',
			KEY idx_induk (induk),
			KEY idx_nama (nama)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	return err
}

// seedWilayahJikaKosong — isi erm_wilayah dari CSV ter-embed bila kosong.
func seedWilayahJikaKosong(db *sql.DB) {
	var n int
	if err := db.QueryRow(`SELECT COUNT(*) FROM erm_wilayah`).Scan(&n); err != nil {
		log.Printf("[wilayah] gagal cek erm_wilayah: %v", err)
		return
	}
	if n > 0 {
		return
	}
	zr, err := gzip.NewReader(bytes.NewReader(wilayahKemendagriGz))
	if err != nil {
		log.Printf("[wilayah] data embed rusak: %v", err)
		return
	}
	r := csv.NewReader(zr)
	if _, err := r.Read(); err != nil { // header
		log.Printf("[wilayah] header CSV: %v", err)
		return
	}
	batch := make([][]string, 0, 1000)
	total := 0
	flush := func() bool {
		if len(batch) == 0 {
			return true
		}
		q := "INSERT IGNORE INTO erm_wilayah (kode, nama, tingkat, induk) VALUES " +
			strings.TrimSuffix(strings.Repeat("(?,?,?,?),", len(batch)), ",")
		args := make([]interface{}, 0, len(batch)*4)
		for _, b := range batch {
			t, _ := strconv.Atoi(b[2])
			args = append(args, b[0], b[1], t, b[3])
		}
		if _, err := db.Exec(q, args...); err != nil {
			log.Printf("[wilayah] gagal isi batch: %v", err)
			return false
		}
		total += len(batch)
		batch = batch[:0]
		return true
	}
	for {
		rec, err := r.Read()
		if err == io.EOF {
			break
		}
		if err != nil || len(rec) < 4 {
			continue
		}
		batch = append(batch, rec)
		if len(batch) == cap(batch) && !flush() {
			return
		}
	}
	if flush() {
		log.Printf("[wilayah] erm_wilayah terisi %d baris (Kemendagri)", total)
	}
}

// namaTampilWilayah — nama utk ditampilkan/disimpan: HURUF BESAR (konvensi
// Khanza); kabupaten tanpa awalan "KABUPATEN " (mis. "PIDIE"), kota tetap
// "KOTA ...".
func namaTampilWilayah(nama string, tingkat int) string {
	n := strings.ToUpper(strings.TrimSpace(nama))
	if tingkat == 2 {
		n = strings.TrimPrefix(n, "KABUPATEN ")
	}
	return n
}

// GET /api/wilayah/ref?induk=<kode>   (induk kosong → daftar propinsi)
// → {list: [{kode, nama}]}, nama sudah dlm bentuk tampil.
func getWilayahRef(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		induk := strings.TrimSpace(c.Query("induk"))
		rows, err := db.Query(`SELECT kode, nama, tingkat FROM erm_wilayah WHERE induk = ? ORDER BY nama`, induk)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat referensi wilayah: " + err.Error()})
			return
		}
		defer rows.Close()
		type item struct {
			Kode string `json:"kode"`
			Nama string `json:"nama"`
		}
		list := []item{}
		for rows.Next() {
			var it item
			var t int
			if rows.Scan(&it.Kode, &it.Nama, &t) == nil {
				it.Nama = namaTampilWilayah(it.Nama, t)
				list = append(list, it)
			}
		}
		c.JSON(http.StatusOK, gin.H{"list": list})
	}
}
