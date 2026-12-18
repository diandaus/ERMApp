# Modul Rekam Medis — Panduan & Roadmap Pengembangan

Dokumen acuan arsitektur, konvensi tampilan, dan rencana pengembangan lanjutan untuk modul **Rekam Medis (Pengelolaan Rekam Medis & Dokumentasi)** di **ERMApp** (berbasis database SIMRS Khanza).

---

## 1. Status Saat Ini

### File Utama
- **Frontend Shell**: `frontend/src/modules/RekamMedis.tsx` (dibuka dari `Menu Utama → Rekam Medis` di `frontend/src/modules/App.tsx`).
- **Frontend Laporan Triase**: `frontend/src/modules/LaporanTriase.tsx`.
- **Backend Handler**: `backend/rekam_medis_triase_handler.go` (`GET /api/rekam-medis/laporan-triase`), terdaftar di `backend/main.go`.

### Fitur Aktif
1. **Laporan Data Triase IGD** (`laporan-triase`)
   - Ringkasan KPI interaktif sesuai **Kategori & Skala Triase** (klik kartu untuk memfilter tabel):
     - **Total Pasien Triase** + rasio cakupan terhadap total kunjungan IGD (`reg_periksa` dengan `kd_poli = 'IGDK'`, `stts <> 'Batal'`) & jumlah **Belum Triase**.
     - **Triase Primer (Skala 1–2)**:
       - **Merah (Skala 1)** — Immediate / Segera (mengarah ke Ruang Resusitasi).
       - **Oranye (Skala 2)** — Emergensi (mengarah ke Ruang Kritis).
     - **Triase Sekunder (Skala 3–5)**:
       - **Kuning (Skala 3)** — Urgensi (Zona Kuning).
       - **Hijau (Skala 4)** — Semi Urgensi (Zona Hijau).
       - **Putih / Hitam (Skala 5)** — Non Urgensi / DOA (beserta ringkasan tindak lanjut Ranap vs Ralan).
   - Visualisasi SVG murni (tanpa library chart tambahan):
     - Donut Chart proporsi 5 kategori warna + bar interaktif Skala 1–5.
     - Stacked bar chart **Tren Harian** (Merah, Oranye, Kuning, Hijau, Putih/Hitam), rekap **Macam Kasus** (M/O/K/H/P-H/Total), dan **Cara Masuk & Tindak Lanjut**.
   - Filter periode cepat (*Hari Ini*, *7 Hari*, *Bulan Ini*, *Bulan Lalu*, *Tahun Ini*), rentang tanggal custom, pencarian bebas, serta dropdown `CardSelect` (**StepperIcon** + popover card putih) untuk **Jalur**, **Skala**, dan **Cara Bayar**.
   - Detail lembar triase langsung dari tabel (menggunakan `renderTriasePrimer` / `renderTriaseSekunder` dari `frontend/src/utils/triaseIgdDisplay.tsx`).
   - **Export Excel (`.xlsx`)** 2 sheet (*Ringkasan Triase* & *Detail Pasien Triase*) dan **Cetak Laporan A4 Landscape** (kop surat dari `GET /api/admin/settings`, font Tahoma sesuai `frontend/src/components/CETAK_STANDAR.md`).

### Rencana Peningkatan Laporan Triase (Opsional / Tahap Berikutnya)
- [ ] **Drill-down Pasien Belum Triase**: klik angka `Belum: N` untuk menampilkan daftar pasien IGD yang belum diisi triasenya (memudahkan audit kepatuhan RM & koordinasi perawat IGD).
- [ ] **Filter Shift / Jam Jaga** (Pagi / Sore / Malam) dan filter **Petugas Triase / Dokter Jaga**.
- [ ] **Perbandingan Periode** (mis. bulan ini vs bulan lalu per zona Merah/Kuning/Hijau).
- [ ] **Response Time Triase**: selisih waktu antara `reg_periksa.jam_reg` dan `tanggaltriase` (indikator mutu IGD <= 5 menit).

---

## 2. Konvensi UI & Teknis Modul Rekam Medis

Agar seluruh sub-modul Rekam Medis berikutnya seragam:
- **Palet Warna Tema Utama**:
  - Hijau utama: `#04C99E` (menu aktif, tombol primer, icon stepper)
  - Hijau gelap/teks aksen: `#04B58E`
  - Latar lembut: `#EBFAED` (active badge/option) dan `#F4FBF8` (hover baris/opsi)
  - Border lembut hijau: `#A7F3D0`
  - Teks & netral: `#0f172a` (judul), `#334155` (body), `#64748b` (muted), `#e2e8f0` (border card), `#f1f5f9` (canvas latar).
- **Komponen Dropdown**: Gunakan pola `CardSelect` (tombol dengan **StepperIcon** `#04C99E` di sisi kanan dan daftar opsi tampil di dalam **card putih melayang** `borderRadius: 12`, shadow lembut, checkmark `#04B58E`, searchable bila opsi > 6). Disarankan ekstrak `CardSelect` ke `frontend/src/components/CardSelect.tsx` saat mulai membuat sub-modul kedua agar bisa dipakai bersama.
- **Export & Cetak**:
  - Export Excel menggunakan `xlsx` (SheetJS), pisahkan sheet *Ringkasan* dan *Detail*.
  - Cetak dokumen menggunakan `window.open()` + `window.print()`, font **Tahoma**, kop surat dari `GET /api/admin/settings` mengikuti standar di `frontend/src/components/CETAK_STANDAR.md`.
- **Backend Go**:
  - Satu file handler per sub-modul di `backend/rekam_medis_<nama>_handler.go` (package `main`).
  - Prefix route konsisten: `/api/rekam-medis/<nama-fitur>`.

---

## 3. Roadmap Sub-Modul Rekam Medis (Dalam Proses Pengembangan)

Sub-modul berikut sudah terdaftar di sidebar `RekamMedis.tsx` dengan status **Dalam Proses Pengembangan**, diurutkan berdasarkan prioritas operasional unit Rekam Medis:

### Tahap 1 — Laporan Operasional & Indikator Mutu
| No | Sub-Modul (`key`) | Sumber Tabel SIMRS Khanza | Output Utama |
|---|---|---|---|
| 1 | **Sensus Harian Rawat Inap / SHRI** (`sensus-harian`) | `kamar_inap`, `kamar`, `bangsal`, `reg_periksa`, `pasien` | Pasien awal, masuk, pindah masuk/keluar, pulang hidup, meninggal (<48 jam & >=48 jam), pasien akhir, hari perawatan per bangsal/kelas; Export Excel & Cetak. |
| 2 | **Indikator Mutu (BOR / AVLOS / TOI / BTO)** (`indikator-mutu`) | `kamar_inap`, `kamar` (`statusdata='1'`), `bangsal` | Kalkulasi otomatis BOR, AVLOS, TOI, BTO, NDR, GDR per bulan/tahun/bangsal + grafik Barber-Johnson SVG. |
| 3 | **10 Besar Penyakit** (`sepuluh-besar-penyakit`) | `diagnosa_pasien`, `penyakit`, `prosedur_pasien`, `icd9`, `reg_periksa`, `pasien` | Peringkat 10/20 besar ICD-10 & ICD-9 CM terpisah untuk IGD (`kd_poli='IGDK'`), Rawat Jalan, dan Rawat Inap; filter diagnosa utama/sekunder, JK, rentang umur, cara bayar. |

### Tahap 2 — Audit Mutu & Pengelolaan Berkas
| No | Sub-Modul (`key`) | Sumber Tabel SIMRS Khanza | Output Utama |
|---|---|---|---|
| 4 | **Kelengkapan Rekam Medis / KLPCM** (`klpcm`) | `reg_periksa`, `data_triase_igd`, `penilaian_medis_igd`, `penilaian_awal_keperawatan_igd`, `pemeriksaan_ralan`, `pemeriksaan_ranap`, `resume_pasien`, `resume_pasien_ranap`, `erm_persetujuan_umum` | Matriks checklist kelengkapan dokumen per kunjungan & DPJP, persentase kelengkapan, deteksi keterlambatan pengisian 1×24 / 2×24 jam. |
| 5 | **Verifikasi Coding ICD** (`coding-icd`) | `reg_periksa`, `kamar_inap`, `diagnosa_pasien`, `prosedur_pasien`, `resume_pasien_ranap` | Antrean pasien pulang yang belum memiliki kode ICD-10 / ICD-9 CM atau perlu review koder RM sebelum masuk Casemix/INA-CBG. |
| 6 | **Peminjaman & Tracking Berkas** (`tracking-berkas`) | `peminjaman_berkas` / tabel tambahan `erm_tracking_berkas_rm`, `pasien`, `pegawai` | Log peminjaman & pengembalian berkas RM fisik, status terlambat kembali, serta riwayat distribusi per No. RM. |

### Tahap 3 — Pelaporan Eksternal, Retensi & Layanan Informasi Medis
| No | Sub-Modul (`key`) | Sumber Tabel SIMRS Khanza | Output Utama |
|---|---|---|---|
| 7 | **Laporan RL Kemenkes (RL 1–5)** (`laporan-rl`) | Gabungan `reg_periksa`, `kamar_inap`, `diagnosa_pasien`, `operasi`, `periksa_lab`, `periksa_radiologi`, `pegawai` | Rekap RL 3 (Pelayanan), RL 4a/4b (Morbiditas/Mortalitas Ranap & Ralan), RL 5 (Kunjungan & 10 Besar) siap ekspor ke format SIRS Online Kemenkes. |
| 8 | **Retensi & Pemusnahan RM** (`retensi-rm`) | `pasien`, `reg_periksa` (kunjungan terakhir), tabel tambahan `erm_retensi_rm` | Identifikasi otomatis No. RM inaktif (> 5 tahun sejak kunjungan terakhir), penandaan nilai guna, alih media, dan cetak Berita Acara Pemusnahan. |
| 9 | **Surat & Pelepasan Informasi Medis** (`pelepasan-informasi`) | `pasien`, `reg_periksa`, `resume_pasien`, `resume_pasien_ranap`, tabel tambahan `erm_pelepasan_info_medis` | Pencatatan permohonan salinan RM / asuransi / visum, verifikasi surat kuasa/persetujuan pasien, dan log serah terima dokumen. |

---

## 4. Checklist Sebelum Menambahkan Sub-Modul Baru

1. Verifikasi struktur kolom tabel Khanza langsung ke database (`SHOW COLUMNS FROM ...`) sebelum menulis query Go.
2. Buat handler baru di `backend/rekam_medis_<modul>_handler.go` dan daftarkan di `backend/main.go`.
3. Ekstrak komponen bersama (`CardSelect`, kop cetak laporan) ke `frontend/src/components/` bila dipakai di >= 2 sub-modul.
4. Buat view komponen di `frontend/src/modules/` dan hubungkan pada `RekamMedis.tsx` (ubah `ready: true` pada `MENU_ITEMS`).
5. Jalankan verifikasi:
   - `cd backend && go build -o backend .`
   - `cd frontend && npx tsc --noEmit`
   - Uji respons endpoint API dengan data riil di database.
