---
name: anti-ai-ui
description: >-
  Panduan dan daftar periksa desain UI khusus ERMApp (SIMRS Khanza Web) untuk
  menghindari tampilan generik "Buatan AI" (AI-slop). Gunakan skill ini setiap
  kali membuat, mendesain ulang, atau memodifikasi halaman, modal, formulir,
  tabel, kartu ringkasan, maupun komponen frontend di ERMApp agar hasilnya
  terlihat rapi, fungsional, konsisten dengan layar lain, dan terasa seperti
  perangkat lunak klinis buatan tim produk sungguhan.
---

# Anti-AI UI — Standar Desain Produk ERMApp (SIMRS)

Gunakan panduan ini sebelum menulis atau mengubah komponen antarmuka di `frontend/src/`. Tujuannya agar setiap layar baru menyatu dengan karakter aplikasi klinis rumah sakit (padat informasi, tegas, cepat dipakai staf) — bukan terlihat seperti template landing page SaaS buatan AI.

## 1. Sebelum Menulis Kode UI (Wajib)

1. **Buka 1–2 komponen terdekat di modul yang sama** untuk menyamakan pola layout, tinggi input, ukuran font, dan warna tombol (misalnya `PemeriksaanIGD.tsx`, `ModalInputTriase.tsx`, `ModalPermintaanJadwalOperasi.tsx`, `IGDK.tsx`, `App.tsx`).
2. **Tentukan konteks warna layar**:
   - **Shell Utama, Pendaftaran, Rekam Medis, Admin**: hijau utama `#04C99E` (aksen teks/hover `#04B58E`, highlight lembut `#EBFAED` / `#F4FBF8`).
   - **Form Pemeriksaan Klinis (IGD / Poli / Ranap)**: biru tosca `#1AB1E5` (hover `#0891B2`, highlight `#e0f2fe`) atau biru aksi `#2563eb`.
   - **Netral**: latar putih `#ffffff`, latar panel `#f9fafb` / `#f3f4f6`, garis batas tipis `#e5e7eb` / `#d1d5db`, teks utama `#111827` / `#374151`, teks sekunder `#6b7280`.
3. **Jika membuat fitur cetak dokumen**, baca dulu `frontend/src/components/CETAK_STANDAR.md` (font Tahoma, A4 eksplisit, kop dari `/api/admin/settings`, tanpa bold/underline kecuali diminta).

## 2. Daftar Larangan ("Ciri Tampilan Buatan AI")

Hindari pola-pola berikut kecuali diminta secara eksplisit oleh pengguna:

| Pola "Buatan AI" (JANGAN) | Standar ERMApp (GUNAKAN) |
|---|---|
| Sudut terlalu membulat di semua elemen (`borderRadius: 16–24` pada modal/form, `999` pada tombol/badge klinis) | **Sudut siku tegas (`borderRadius: 0`)** pada modal, input, dropdown, tabel, badge status, dan tombol aksi klinis (atau `4–8px` tipis hanya di shell utama bila mengikuti komponen sekitar). |
| Gradient warna-warni (`linear-gradient(...)`) pada tombol, header modal, atau kotak ikon | Warna **solid flat** sesuai konteks layar (`#04C99E`, `#1AB1E5`, `#2563eb`, `#ffffff`). |
| Kotak ikon dekoratif (`38×38` / `48×48` berlatar tint + border + shadow) di sebelah judul modal atau setiap kartu | Header modal **flat putih bersih**: judul teks langsung + tombol `×` polos tanpa lingkaran/border. Ikon hanya dipakai jika benar-benar memperjelas fungsi. |
| Garis aksen tebal 3–4px di atas kartu, shadow tebal/berwarna (`0 20px 50px ...`), atau animasi hover melayang (`translateY(-2px)`) | Garis batas hairline `1px solid #e5e7eb`, shadow tipis seperlunya (hanya untuk modal/popover), hover cukup perubahan latar tipis (`#F4FBF8` / `#f9fafb`). |
| Palet klise AI (ungu/indigo `#6366f1`/`#8b5cf6`, teal acak `#0d9488`, glassmorphism `backdrop-filter: blur`) | Gunakan **hanya** palet ERMApp di Bagian 1 dan warna semantik klinis (merah/oranye/kuning/hijau/hitam sesuai makna data). |
| Emoji (`📋`, `✨`, `🎉`, `🏥`, `🚀`) di judul, tombol, menu, atau notifikasi | SVG garis tipis `14–18px` (`stroke="currentColor"`, `strokeWidth="2"`) atau teks polos. |
| Subjudul basa-basi panjang / kalimat pemasaran (*"Pantau dan kelola secara komprehensif..."*) | Langsung ke judul singkat & kontrol kerja. Hilangkan paragraf pengantar yang memakan ruang vertikal. |
| Ruang kosong berlebihan (padding besar `28–32px`, font tabel `14–15px`) | Kepadatan tinggi yang nyaman dibaca: font tabel/form `12–13px`, sel tabel `6px 8px`–`9px 10px`, tinggi input `30–34px`. |
| `<select>` native dengan panah OS bawaan yang tampil berbeda antar sistem | Dropdown dengan **StepperIcon** (ikon panah atas-bawah) dan **daftar opsi tampil dalam card putih** melayang (`#ffffff`, border tipis, tutup saat klik luar / `Esc`). |
| SweetAlert sukses simpan/edit memaksa user klik tombol `OK` setiap kali | Untuk simpan/edit/hapus rutin gunakan `showConfirmButton: false, timer: 2000`. |

## 3. Aturan Layout & Komponen

### Modal Input / Pengelolaan
- Struktur 3 bagian tegas dengan garis pembatas `1px solid #e5e7eb`:
  1. **Header flat putih**: Judul kiri (14–15px bold `#111827`) + baris info pasien ringkas (bila relevan) + tombol `×` polos rata kanan.
  2. **Body scrollable**: Form ringkas berbasis grid horizontal (maksimalkan lebar layar, kurangi scroll ke bawah), latar putih bersih.
  3. **Footer terpisah garis atas**: Tombol aksi primer rata kanan (atau tombol Batal + Simpan sesuai pola modul), `borderRadius: 0`.
- Selalu dukung tombol keyboard `Escape` untuk menutup modal (atau menutup dropdown yang terbuka lebih dulu).

### Tabel Data Klinis & Laporan
- Header tabel lengket (`position: 'sticky', top: 0`) dengan latar `#f3f4f6` atau `#f9fafb`, `borderBottom: '1px solid #e5e7eb'`.
- Kolom pendek (No, Tanggal, Jam, Status, Aksi) gunakan `whiteSpace: 'nowrap'`.
- Warna baris selang-seling sangat halus (`#ffffff` / `#f9fafb`) dengan hover lembut, tanpa garis vertikal berlebihan kecuali pada tabel cetak/form rekam medis yang memang meniru Khanza Desktop.

### Warna Semantik (Hanya Jika Bermakna)
- **Merah (`#dc2626`)**: Hapus, error, Triase Skala 1 (Immediate/Resusitasi).
- **Oranye (`#f97316`)**: Menunggu, Triase Skala 2 (Emergensi).
- **Kuning (`#ca8a04` / `#f59e0b`)**: Edit, peringatan, Triase Skala 3 (Urgensi).
- **Hijau (`#16a34a`)**: Selesai, valid, Triase Skala 4 (Semi Urgensi).
- **Putih / Hitam (`#1e293b`)**: Triase Skala 5 (Non Urgensi / DOA).

## 4. Audit Akhir Sebelum Menyelesaikan Tugas

Sebelum melaporkan selesai ke pengguna, periksa kembali perubahan UI terhadap 6 poin ini:
- [ ] Tidak ada `linear-gradient`, `backdropFilter`, atau warna ungu/indigo/teal di luar palet ERMApp.
- [ ] Modal, form, tombol aksi klinis, dan tabel memakai sudut tegas (`borderRadius: 0`) sesuai konteks layar.
- [ ] Tidak ada kotak ikon dekoratif besar di header modal atau emoji di elemen UI.
- [ ] Tidak ada teks filler/marketing yang tidak diminta.
- [ ] Dropdown memakai StepperIcon + card putih (bukan panah native OS) dan mendukung klik luar / `Esc`.
- [ ] Kompilasi TypeScript (`cd frontend && npx tsc --noEmit`) lulus tanpa error.
