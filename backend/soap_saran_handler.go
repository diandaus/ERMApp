package main

import (
	"database/sql"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// soap_saran_handler.go — sumber saran ketik / dropdown (autocomplete) form
// pemeriksaan: teks & nilai TTV yg PERNAH diisi petugas/dokter ini sendiri
// (2 tahun terakhir), per kolom, urut dari yg paling sering dipakai lalu
// yg terbaru. Dulu saran cuma dari localStorage browser (20 entri terakhir,
// beda tiap komputer).
//
//   GET /api/soap/saran?nip=XXX               → form SOAP/CPPT (ralan+ranap)
//   GET /api/soap/saran?nip=XXX&form=triase   → Input Triase IGD
//   GET /api/soap/saran?nip=XXX&form=awal_medis
//   GET /api/soap/saran?nip=XXX&form=awal_keperawatan
//
// Read-only, tidak ada tabel baru.

// sumberKolom — tiap key JSON boleh digabung dari beberapa SELECT
// (UNION ALL). Tiap SELECT WAJIB menghasilkan kolom txt & tgl dan punya
// tepat 2 placeholder: petugas lalu tanggal-mulai. Semua SQL di sini
// konstanta (bukan input user).
type sumberKolom struct {
	key  string
	sqls []string
}

func selRalanRanap(kol string, adaDiRanap bool) []string {
	q := []string{`SELECT TRIM(` + kol + `) AS txt, tgl_perawatan AS tgl FROM pemeriksaan_ralan WHERE nip = ? AND tgl_perawatan >= ?`}
	if adaDiRanap {
		q = append(q, `SELECT TRIM(`+kol+`) AS txt, tgl_perawatan AS tgl FROM pemeriksaan_ranap WHERE nip = ? AND tgl_perawatan >= ?`)
	}
	return q
}

// Triase: petugas disimpan di tabel primer/sekunder (nik), TTV & data
// kedatangan di data_triase_igd — keduanya di-join per no_rawat.
func selTriase(expr string) []string {
	return []string{
		`SELECT TRIM(` + expr + `) AS txt, t.tgl_kunjungan AS tgl FROM data_triase_igd t JOIN data_triase_igdprimer x ON x.no_rawat = t.no_rawat WHERE x.nik = ? AND t.tgl_kunjungan >= ?`,
		`SELECT TRIM(` + expr + `) AS txt, t.tgl_kunjungan AS tgl FROM data_triase_igd t JOIN data_triase_igdsekunder x ON x.no_rawat = t.no_rawat WHERE x.nik = ? AND t.tgl_kunjungan >= ?`,
	}
}

func selTabel(tabel, kolPetugas, kol string) []string {
	return []string{`SELECT TRIM(` + kol + `) AS txt, tanggal AS tgl FROM ` + tabel + ` WHERE ` + kolPetugas + ` = ? AND tanggal >= ?`}
}

func kolomTabel(tabel, kolPetugas string, kol ...string) []sumberKolom {
	out := make([]sumberKolom, 0, len(kol))
	for _, k := range kol {
		out = append(out, sumberKolom{k, selTabel(tabel, kolPetugas, k)})
	}
	return out
}

var saranForm = map[string][]sumberKolom{
	"soap": {
		{"keluhan", selRalanRanap("keluhan", true)},
		{"pemeriksaan", selRalanRanap("pemeriksaan", true)},
		{"penilaian", selRalanRanap("penilaian", true)},
		{"rtl", selRalanRanap("rtl", true)},
		{"instruksi", selRalanRanap("instruksi", true)},
		{"evaluasi", selRalanRanap("evaluasi", true)},
		{"suhu_tubuh", selRalanRanap("suhu_tubuh", true)},
		{"tensi", selRalanRanap("tensi", true)},
		{"nadi", selRalanRanap("nadi", true)},
		{"respirasi", selRalanRanap("respirasi", true)},
		{"tinggi", selRalanRanap("tinggi", true)},
		{"berat", selRalanRanap("berat", true)},
		{"spo2", selRalanRanap("spo2", true)},
		{"gcs", selRalanRanap("gcs", true)},
		{"lingkar_perut", selRalanRanap("lingkar_perut", false)}, // tidak ada di pemeriksaan_ranap
		{"alergi", selRalanRanap("alergi", true)},
	},
	"triase": {
		// Keluhan Utama (primer) & Anamnesa Singkat (sekunder) satu sumber.
		{"keluhan", []string{
			`SELECT TRIM(keluhan_utama) AS txt, tanggaltriase AS tgl FROM data_triase_igdprimer WHERE nik = ? AND tanggaltriase >= ?`,
			`SELECT TRIM(anamnesa_singkat) AS txt, tanggaltriase AS tgl FROM data_triase_igdsekunder WHERE nik = ? AND tanggaltriase >= ?`,
		}},
		{"catatan", []string{
			`SELECT TRIM(catatan) AS txt, tanggaltriase AS tgl FROM data_triase_igdprimer WHERE nik = ? AND tanggaltriase >= ?`,
			`SELECT TRIM(catatan) AS txt, tanggaltriase AS tgl FROM data_triase_igdsekunder WHERE nik = ? AND tanggaltriase >= ?`,
		}},
		{"keterangan_kedatangan", selTriase("t.keterangan_kedatangan")},
		{"tekanan_darah", selTriase("t.tekanan_darah")},
		{"nadi", selTriase("t.nadi")},
		{"pernapasan", selTriase("t.pernapasan")},
		{"suhu", selTriase("t.suhu")},
		{"saturasi_o2", selTriase("t.saturasi_o2")},
		{"nyeri", selTriase("t.nyeri")},
	},
	"awal_medis": kolomTabel("penilaian_medis_igd", "kd_dokter",
		"hubungan", "keluhan_utama", "rps", "rpd", "rpk", "rpo", "alergi",
		"gcs", "td", "nadi", "rr", "suhu", "spo", "bb", "tb",
		"ket_fisik", "ket_lokalis", "ekg", "rad", "lab", "diagnosis", "tata"),
	"awal_keperawatan": kolomTabel("penilaian_awal_keperawatan_igd", "nip",
		"keluhan_utama", "rpd", "rpo", "durasi"),
}

const soapSaranLimit = 300

func getSoapSaran(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		form := strings.TrimSpace(c.DefaultQuery("form", "soap"))
		kolom, ok := saranForm[form]
		if !ok {
			c.JSON(http.StatusBadRequest, gin.H{"error": "form tidak dikenal"})
			return
		}
		nip := strings.TrimSpace(c.Query("nip"))
		out := gin.H{}
		for _, k := range kolom {
			out[k.key] = []string{}
		}
		if nip == "" {
			c.JSON(http.StatusOK, out)
			return
		}
		sejak := time.Now().AddDate(-2, 0, 0).Format("2006-01-02")

		for _, k := range kolom {
			args := make([]interface{}, 0, len(k.sqls)*2+1)
			for range k.sqls {
				args = append(args, nip, sejak)
			}
			args = append(args, soapSaranLimit)
			q := `SELECT txt FROM (` + strings.Join(k.sqls, " UNION ALL ") + `) x
				WHERE txt <> '' AND txt <> '-'
				GROUP BY txt
				ORDER BY COUNT(*) DESC, MAX(tgl) DESC
				LIMIT ?`
			rows, err := db.Query(q, args...)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat saran: " + err.Error()})
				return
			}
			list := []string{}
			for rows.Next() {
				var s string
				if rows.Scan(&s) == nil {
					list = append(list, s)
				}
			}
			rows.Close()
			out[k.key] = list
		}
		c.JSON(http.StatusOK, out)
	}
}
