package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"sync"

	"github.com/gin-gonic/gin"
)

// ============================================================================
// LAPORAN ANESTESI (Kamar Operasi / OK)
// Tabel khusus `erm_laporan_anestesi` dibuat otomatis bila belum ada agar
// seluruh seksi dokumen Laporan/Resume Anestesi (Petugas, Diagnosis Sebelum
// Operasi, Pemeriksaan Fisik, TTV + PQRST, Induksi + Obat Induksi, Akses Vena,
// Posisi Pasien, Observasi Monitor/TTV/Pemberian Obat, dan Catatan) tersimpan
// terstruktur penuh tanpa bentrok dengan tabel bawaan Khanza.
// ============================================================================

var ensureLaporanAnestesiOnce sync.Once

func ensureLaporanAnestesiTable(db *sql.DB) error {
	var initErr error
	ensureLaporanAnestesiOnce.Do(func() {
		_, initErr = db.Exec(`
			CREATE TABLE IF NOT EXISTS erm_laporan_anestesi (
				id BIGINT AUTO_INCREMENT PRIMARY KEY,
				no_rawat VARCHAR(25) NOT NULL,
				tanggal_anestesi DATE NOT NULL,
				kd_dokter_anestesi VARCHAR(30) DEFAULT '',
				nm_dokter_anestesi VARCHAR(120) DEFAULT '',
				kd_dokter_bedah VARCHAR(30) DEFAULT '',
				nm_dokter_bedah VARCHAR(120) DEFAULT '',
				jenis_anestesi VARCHAR(120) DEFAULT '',
				mulai_anestesi VARCHAR(32) DEFAULT '',
				selesai_anestesi VARCHAR(32) DEFAULT '',
				payload_json LONGTEXT NOT NULL,
				created_by VARCHAR(60) DEFAULT '',
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
				INDEX idx_no_rawat (no_rawat),
				INDEX idx_tgl (tanggal_anestesi)
			) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
		`)
	})
	return initErr
}

type LaporanAnestesiRecord struct {
	ID               int64           `json:"id"`
	NoRawat          string          `json:"no_rawat"`
	TanggalAnestesi  string          `json:"tanggal_anestesi"`
	KdDokterAnestesi string          `json:"kd_dokter_anestesi"`
	NmDokterAnestesi string          `json:"nm_dokter_anestesi"`
	KdDokterBedah    string          `json:"kd_dokter_bedah"`
	NmDokterBedah    string          `json:"nm_dokter_bedah"`
	JenisAnestesi    string          `json:"jenis_anestesi"`
	MulaiAnestesi    string          `json:"mulai_anestesi"`
	SelesaiAnestesi  string          `json:"selesai_anestesi"`
	Payload          json.RawMessage `json:"payload"`
	CreatedBy        string          `json:"created_by"`
	CreatedAt        string          `json:"created_at"`
	UpdatedAt        string          `json:"updated_at"`
}

type SaveLaporanAnestesiReq struct {
	NoRawat          string          `json:"no_rawat" binding:"required"`
	TanggalAnestesi  string          `json:"tanggal_anestesi" binding:"required"`
	KdDokterAnestesi string          `json:"kd_dokter_anestesi"`
	NmDokterAnestesi string          `json:"nm_dokter_anestesi"`
	KdDokterBedah    string          `json:"kd_dokter_bedah"`
	NmDokterBedah    string          `json:"nm_dokter_bedah"`
	JenisAnestesi    string          `json:"jenis_anestesi"`
	MulaiAnestesi    string          `json:"mulai_anestesi"`
	SelesaiAnestesi  string          `json:"selesai_anestesi"`
	Payload          json.RawMessage `json:"payload" binding:"required"`
	CreatedBy        string          `json:"created_by"`
}

// GET /api/laporan-anestesi/*no_rawat
func getLaporanAnestesiByNoRawat(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := ensureLaporanAnestesiTable(db); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyiapkan tabel laporan anestesi: " + err.Error()})
			return
		}
		noRawat := strings.TrimPrefix(strings.TrimSpace(c.Param("no_rawat")), "/")
		if noRawat == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no_rawat wajib diisi"})
			return
		}

		rows, err := db.Query(`
			SELECT
				id,
				no_rawat,
				COALESCE(DATE_FORMAT(tanggal_anestesi, '%Y-%m-%d'), ''),
				COALESCE(kd_dokter_anestesi, ''),
				COALESCE(nm_dokter_anestesi, ''),
				COALESCE(kd_dokter_bedah, ''),
				COALESCE(nm_dokter_bedah, ''),
				COALESCE(jenis_anestesi, ''),
				COALESCE(mulai_anestesi, ''),
				COALESCE(selesai_anestesi, ''),
				COALESCE(payload_json, '{}'),
				COALESCE(created_by, ''),
				COALESCE(DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s'), ''),
				COALESCE(DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s'), '')
			FROM erm_laporan_anestesi
			WHERE no_rawat = ?
			ORDER BY tanggal_anestesi DESC, id DESC
		`, noRawat)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		list := []LaporanAnestesiRecord{}
		for rows.Next() {
			var rec LaporanAnestesiRecord
			var payloadStr string
			if err := rows.Scan(
				&rec.ID, &rec.NoRawat, &rec.TanggalAnestesi,
				&rec.KdDokterAnestesi, &rec.NmDokterAnestesi,
				&rec.KdDokterBedah, &rec.NmDokterBedah,
				&rec.JenisAnestesi, &rec.MulaiAnestesi, &rec.SelesaiAnestesi,
				&payloadStr, &rec.CreatedBy, &rec.CreatedAt, &rec.UpdatedAt,
			); err != nil {
				continue
			}
			if json.Valid([]byte(payloadStr)) {
				rec.Payload = json.RawMessage(payloadStr)
			} else {
				rec.Payload = json.RawMessage("{}")
			}
			list = append(list, rec)
		}

		c.JSON(http.StatusOK, list)
	}
}

// POST /api/laporan-anestesi
func createLaporanAnestesi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := ensureLaporanAnestesiTable(db); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyiapkan tabel laporan anestesi: " + err.Error()})
			return
		}
		var req SaveLaporanAnestesiReq
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum lengkap: " + err.Error()})
			return
		}
		if !json.Valid(req.Payload) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Format payload JSON tidak valid"})
			return
		}

		res, err := db.Exec(`
			INSERT INTO erm_laporan_anestesi
				(no_rawat, tanggal_anestesi, kd_dokter_anestesi, nm_dokter_anestesi,
				 kd_dokter_bedah, nm_dokter_bedah, jenis_anestesi, mulai_anestesi,
				 selesai_anestesi, payload_json, created_by)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`,
			strings.TrimSpace(req.NoRawat),
			strings.TrimSpace(req.TanggalAnestesi),
			strings.TrimSpace(req.KdDokterAnestesi),
			strings.TrimSpace(req.NmDokterAnestesi),
			strings.TrimSpace(req.KdDokterBedah),
			strings.TrimSpace(req.NmDokterBedah),
			strings.TrimSpace(req.JenisAnestesi),
			strings.TrimSpace(req.MulaiAnestesi),
			strings.TrimSpace(req.SelesaiAnestesi),
			string(req.Payload),
			strings.TrimSpace(req.CreatedBy),
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan laporan anestesi: " + err.Error()})
			return
		}
		id, _ := res.LastInsertId()
		c.JSON(http.StatusOK, gin.H{"id": id, "message": "Laporan anestesi berhasil disimpan"})
	}
}

// PUT /api/laporan-anestesi/:id
func updateLaporanAnestesi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := ensureLaporanAnestesiTable(db); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyiapkan tabel laporan anestesi: " + err.Error()})
			return
		}
		id, err := strconv.ParseInt(strings.TrimSpace(c.Param("id")), 10, 64)
		if err != nil || id <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
			return
		}
		var req SaveLaporanAnestesiReq
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum lengkap: " + err.Error()})
			return
		}
		if !json.Valid(req.Payload) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Format payload JSON tidak valid"})
			return
		}

		res, err := db.Exec(`
			UPDATE erm_laporan_anestesi
			SET tanggal_anestesi=?, kd_dokter_anestesi=?, nm_dokter_anestesi=?,
			    kd_dokter_bedah=?, nm_dokter_bedah=?, jenis_anestesi=?,
			    mulai_anestesi=?, selesai_anestesi=?, payload_json=?
			WHERE id=? AND no_rawat=?
		`,
			strings.TrimSpace(req.TanggalAnestesi),
			strings.TrimSpace(req.KdDokterAnestesi),
			strings.TrimSpace(req.NmDokterAnestesi),
			strings.TrimSpace(req.KdDokterBedah),
			strings.TrimSpace(req.NmDokterBedah),
			strings.TrimSpace(req.JenisAnestesi),
			strings.TrimSpace(req.MulaiAnestesi),
			strings.TrimSpace(req.SelesaiAnestesi),
			string(req.Payload),
			id,
			strings.TrimSpace(req.NoRawat),
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui laporan anestesi: " + err.Error()})
			return
		}
		aff, _ := res.RowsAffected()
		if aff == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data laporan anestesi tidak ditemukan"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"id": id, "message": "Laporan anestesi berhasil diperbarui"})
	}
}

// DELETE /api/laporan-anestesi/:id
func deleteLaporanAnestesi(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := ensureLaporanAnestesiTable(db); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyiapkan tabel laporan anestesi: " + err.Error()})
			return
		}
		id, err := strconv.ParseInt(strings.TrimSpace(c.Param("id")), 10, 64)
		if err != nil || id <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
			return
		}
		res, err := db.Exec(`DELETE FROM erm_laporan_anestesi WHERE id=?`, id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus laporan anestesi: " + err.Error()})
			return
		}
		aff, _ := res.RowsAffected()
		if aff == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data laporan anestesi tidak ditemukan"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Laporan anestesi berhasil dihapus"})
	}
}

// GET /api/laporan-anestesi-riwayat — kumpulkan riwayat nilai unik yang
// pernah diisi dari 30 laporan anestesi terakhir untuk autocomplete lintas PC.
func getLaporanAnestesiRiwayat(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := ensureLaporanAnestesiTable(db); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		rows, err := db.Query(`
			SELECT COALESCE(payload_json, '{}')
			FROM erm_laporan_anestesi
			ORDER BY id DESC
			LIMIT 30
		`)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		seen := map[string]map[string]bool{}
		out := map[string][]string{}
		add := func(key, val string) {
			v := strings.TrimSpace(val)
			if v == "" || v == "-" {
				return
			}
			if seen[key] == nil {
				seen[key] = map[string]bool{}
			}
			if seen[key][v] || len(out[key]) >= 20 {
				return
			}
			seen[key][v] = true
			out[key] = append(out[key], v)
		}

		for rows.Next() {
			var raw string
			if rows.Scan(&raw) != nil {
				continue
			}
			var m map[string]interface{}
			if json.Unmarshal([]byte(raw), &m) != nil {
				continue
			}
			str := func(k string) string {
				if v, ok := m[k].(string); ok {
					return v
				}
				return ""
			}
			for _, k := range []string{
				"dpjp", "asisten_bedah_1", "asisten_bedah_2", "asisten_anestesi",
				"dokter_anestesi_tambahan", "asisten_anestesi_tambahan",
				"petugas_instrumen", "petugas_sirkuler",
				"td_sistolik", "td_diastolik", "pernapasan", "nadi", "suhu", "spo2",
				"pupil", "reaksi_cahaya",
				"nyeri_p", "nyeri_q", "nyeri_r", "nyeri_s", "nyeri_t",
				"airway_ket", "posisi_manset", "monitor", "jumlah_pendarahan", "catatan",
			} {
				add(k, str(k))
			}
			// Share TTV Pra-Induksi values with Observasi TTV fields
			add("sistolik", str("td_sistolik"))
			add("diastolik", str("td_diastolik"))
			add("rr", str("pernapasan"))

			if arr, ok := m["diagnosis_pra_op"].([]interface{}); ok {
				for _, item := range arr {
					if obj, ok := item.(map[string]interface{}); ok {
						if v, ok := obj["diagnosis"].(string); ok {
							add("diagnosis", v)
						}
					}
				}
			}
			if arr, ok := m["obat_induksi"].([]interface{}); ok {
				for _, item := range arr {
					if obj, ok := item.(map[string]interface{}); ok {
						if v, ok := obj["obat"].(string); ok {
							add("obat", v)
						}
						if v, ok := obj["satuan"].(string); ok {
							add("satuan", v)
						}
					}
				}
			}
			if arr, ok := m["akses_vena"].([]interface{}); ok {
				for _, item := range arr {
					if obj, ok := item.(map[string]interface{}); ok {
						if v, ok := obj["letak"].(string); ok {
							add("letak", v)
						}
					}
				}
			}
			if arr, ok := m["observasi_ttv"].([]interface{}); ok {
				for _, item := range arr {
					if obj, ok := item.(map[string]interface{}); ok {
						if v, ok := obj["sistolik"].(string); ok {
							add("sistolik", v)
						}
						if v, ok := obj["diastolik"].(string); ok {
							add("diastolik", v)
						}
						if v, ok := obj["nadi"].(string); ok {
							add("nadi", v)
						}
						if v, ok := obj["laju_pernafasan"].(string); ok {
							add("rr", v)
						}
						if v, ok := obj["spo2"].(string); ok {
							add("spo2", v)
						}
						if v, ok := obj["suhu"].(string); ok {
							add("suhu", v)
						}
					}
				}
			}
			if arr, ok := m["pemberian_obat"].([]interface{}); ok {
				for _, item := range arr {
					if obj, ok := item.(map[string]interface{}); ok {
						if v, ok := obj["obat"].(string); ok {
							add("obat", v)
						}
						if v, ok := obj["satuan"].(string); ok {
							add("satuan", v)
						}
					}
				}
			}
		}

		c.JSON(http.StatusOK, out)
	}
}
