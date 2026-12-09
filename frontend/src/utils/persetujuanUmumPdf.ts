import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';

// persetujuanUmumPdf.ts — PDF "PERSETUJUAN UMUM / GENERAL CONSENT" (RM.4
// RSI Ibnu Sina Sigli) dari isi form ModalPersetujuanUmum.tsx: kop RS +
// identitas pasien, seksi 1-9 teks template resmi RS (mengalir multi-
// halaman), tabel tanda tangan (gambar TTD pasien/keluarga) & foto
// pernyataan bila ada. Dipakai tombol "Preview PDF" (dan nantinya TTE
// Peruri, pola sama dgn utils/awalMedisIgdPdf.ts).

// Daftar hak & kewajiban pasien — dipakai bersama cetak HTML & PDF supaya
// teksnya tidak berbeda.
export const HAK_PASIEN = [
  'Memperoleh informasi mengenai tata tertib dan peraturan yang berlaku di Rumah Sakit;',
  'Memperoleh informasi tentang hak dan kewajiban Pasien;',
  'Memperoleh layanan yang manusiawi, adil, jujur, dan tanpa diskriminasi;',
  'Memperoleh layanan kesehatan yang bermutu sesuai dengan standar profesi dan standar prosedur operasional;',
  'Memperoleh layanan yang efektif dan efisien sehingga Pasien terhindar dari kerugian fisik dan materi;',
  'Mengajukan pengaduan atas kualitas pelayanan yang didapatkan;',
  'Memilih dokter, dokter gigi, dan kelas perawatan sesuai dengan keinginannya dan peraturan yang berlaku di Rumah Sakit;',
  'Meminta konsultasi tentang penyakit yang dideritanya kepada dokter lain yang mempunyai Surat Izin Praktik (SIP) baik di dalam maupun di luar Rumah Sakit;',
  'Mendapatkan privasi dan kerahasiaan penyakit yang diderita termasuk data medisnya;',
  'Mendapat informasi yang meliputi diagnosis dan tata cara tindakan medis, tujuan tindakan medis, alternatif tindakan, risiko dan komplikasi yang mungkin terjadi, dan prognosis terhadap tindakan yang dilakukan serta perkiraan biaya pengobatan;',
  'Memberikan persetujuan atau menolak atas tindakan yang akan dilakukan oleh Tenaga Kesehatan terhadap penyakit yang dideritanya;',
  'Didampingi keluarganya dalam keadaan kritis;',
  'Menjalankan ibadah sesuai agama atau kepercayaan yang dianutnya selama hal itu tidak mengganggu Pasien lainnya;',
  'Memperoleh keamanan dan keselamatan dirinya selama dalam perawatan di Rumah Sakit;',
  'Mengajukan usul, saran, perbaikan atas perlakuan Rumah Sakit terhadap dirinya;',
  'Menolak pelayanan bimbingan rohani yang tidak sesuai dengan agama dan kepercayaan yang dianutnya;',
  'Menggugat dan/atau menuntut Rumah Sakit apabila Rumah Sakit diduga memberikan pelayanan yang tidak sesuai dengan standar baik secara perdata ataupun pidana;',
  'Mengeluhkan pelayanan Rumah Sakit yang tidak sesuai dengan standar pelayanan melalui media cetak dan elektronik sesuai dengan ketentuan peraturan perundang-undangan.',
];

export const KEWAJIBAN_PASIEN = [
  'Mematuhi peraturan yang berlaku di Rumah Sakit;',
  'Menggunakan fasilitas Rumah Sakit secara bertanggung jawab;',
  'Menghormati hak Pasien lain, pengunjung dan hak Tenaga Kesehatan serta petugas lainnya yang bekerja di Rumah Sakit;',
  'Memberikan informasi yang jujur, lengkap dan akurat sesuai dengan kemampuan dan pengetahuan tentang masalah kesehatannya;',
  'Memberikan informasi mengenai kemampuan finansial dan jaminan kesehatan yang dimilikinya;',
  'Mematuhi rencana terapi yang direkomendasikan oleh Tenaga Kesehatan di Rumah Sakit dan disetujui oleh Pasien yang bersangkutan setelah mendapatkan penjelasan sesuai dengan ketentuan peraturan perundang-undangan;',
  'Menerima segala konsekuensi atas keputusan pribadinya untuk menolak rencana terapi yang direkomendasikan oleh Tenaga Kesehatan dan/atau tidak mematuhi petunjuk yang diberikan oleh Tenaga Kesehatan untuk penyembuhan penyakit atau masalah kesehatannya;',
  'Memberikan imbalan jasa atas pelayanan yang diterima.',
];

export type PersetujuanUmumPdfData = {
  noSurat: string;
  noRawat: string;
  tanggal: string; // YYYY-MM-DD
  pasien: { no_rkm_medis: string; nm_pasien: string; jk: string; tgl_lahir: string };
  namaPj: string;
  alamatPj: string;
  bertindakAtas: string;
  infoKepada: string[];
  nilai: string;
  privasiNama: string;
  privasiAlamat: string;
  namaPetugas: string;
  nipPetugas: string;
  ttdSrc: string; // data URL / URL gambar tanda tangan (boleh kosong)
  fotoSrc: string; // data URL / URL foto pernyataan (boleh kosong)
};

const fmtTgl = (iso: string) => { const [y, m, d] = (iso || '').split('-'); return y && m && d ? `${d}/${m}/${y}` : ''; };
// WinAnsi (font standar pdf-lib) tidak bisa menggambar sebagian karakter —
// ganti yg umum muncul & buang sisanya supaya PDF tidak gagal dibuat.
const aman = (s: string) => (s || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');

// kecilkanPng — perkecil gambar (mis. logo RS beresolusi tinggi) jadi maks
// `maks` px sisi terpanjang sebelum di-embed, supaya ukuran PDF kecil.
// Hanya di browser (butuh canvas); gagal → pakai bytes asli.
async function kecilkanPng(bytes: ArrayBuffer, maks: number): Promise<ArrayBuffer | null> {
  try {
    if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') return null;
    const bmp = await createImageBitmap(new Blob([bytes]));
    const skala = Math.min(1, maks / Math.max(bmp.width, bmp.height));
    if (skala >= 1) return null;
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * skala); cv.height = Math.round(bmp.height * skala);
    cv.getContext('2d')?.drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, 'image/png'));
    return blob ? await blob.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function muatGambar(pdf: PDFDocument, src: string, maksPx = 0): Promise<PDFImage | null> {
  if (!src) return null;
  try {
    let bytes: ArrayBuffer;
    let jpg: boolean;
    if (src.startsWith('data:')) {
      jpg = src.startsWith('data:image/jpeg');
      bytes = Uint8Array.from(atob(src.split(',')[1] || ''), (ch) => ch.charCodeAt(0)).buffer;
    } else {
      const url = src.startsWith('/') ? `${window.location.origin}${src}` : src;
      const res = await fetch(url);
      if (!res.ok) return null;
      bytes = await res.arrayBuffer();
      jpg = /\.(jpe?g)($|\?)/i.test(url) || (res.headers.get('content-type') || '').includes('jpeg');
    }
    if (maksPx > 0) {
      const kecil = await kecilkanPng(bytes, maksPx);
      if (kecil) { bytes = kecil; jpg = false; }
    }
    return jpg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
  } catch {
    return null;
  }
}

export async function buildPersetujuanUmumPdf(d: PersetujuanUmumPdfData): Promise<Uint8Array> {
  let st = { nama_instansi: '', alamat: '', logo_url: '', kota_rs: '', kontak: '', email_rs: '' };
  try { const r = await fetch('/api/admin/settings'); if (r.ok) st = await r.json(); } catch { /* tanpa kop lengkap */ }
  const rsTeks = 'Rumah Sakit Islam Ibnu Sina Sigli';
  const kota = st.kota_rs || 'Sigli';

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  // Kop memakai Helvetica — SAMA dgn kop PDF Triase/Awal Medis IGD.
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const logo = await muatGambar(pdf, st.logo_url, 240);
  const ttd = await muatGambar(pdf, d.ttdSrc);
  const foto = await muatGambar(pdf, d.fotoSrc);

  // Margin kiri-kanan 40pt — sama dgn PDF Triase IGD (triaseIgdPdf.ts).
  const W = 595.28, H = 841.89, M = 40, BAWAH = 36;
  const lebar = W - M * 2;
  const hitam = rgb(0, 0, 0);
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const wrap = (s: string, maxW: number, size: number, f: PDFFont = font): string[] => {
    const out: string[] = [];
    (s || '').split(/\r\n|\r|\n/).map(aman).forEach((para) => {
      let line = '';
      for (const w of para.split(' ')) {
        const t = line ? `${line} ${w}` : w;
        if (f.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    });
    return out;
  };
  const halamanBaru = () => { page = pdf.addPage([W, H]); y = H - M; };
  const pastikan = (tinggi: number) => { if (y - tinggi < BAWAH) halamanBaru(); };
  const teks = (s: string, x: number, size = 10.5, f: PDFFont = font) => page.drawText(aman(s), { x, y, size, font: f, color: hitam });

  // paragraf: indent kiri + label gantung opsional (mis. "a.")
  const paragraf = (s: string, opts: { indent?: number; label?: string; size?: number; f?: PDFFont; jarak?: number } = {}) => {
    const size = opts.size ?? 10.5;
    const indent = opts.indent ?? 0;
    const lbl = opts.label ? 14 : 0;
    const baris = wrap(s, lebar - indent - lbl, size, opts.f ?? font);
    const lh = size * 1.28;
    baris.forEach((b, i) => {
      pastikan(lh);
      y -= lh;
      if (i === 0 && opts.label) teks(opts.label, M + indent, size);
      teks(b, M + indent + lbl, size, opts.f ?? font);
    });
    y -= opts.jarak ?? 1;
  };
  const judul = (s: string) => { pastikan(26); y -= 6; paragraf(s, { f: bold, size: 10.5, jarak: 2 }); };
  const daftar = (items: string[], indent = 12) => items.forEach((t, i) => paragraf(t, { indent, label: `${String.fromCharCode(97 + i)}.` }));
  const isian = (v: string, panjang = 46) => (v && v.trim() ? v : '.'.repeat(panjang));

  // ── Kop — PERSIS kop utils/awalMedisIgdPdf.ts & triaseIgdPdf.ts: 3 sel
  // bergaris (logo | instansi di tengah | info pasien), bar judul krem di
  // bawah kolom logo+instansi, sel info pasien menyambung setinggi kop+bar.
  page.drawText('RM. 4', { x: W - M - helv.widthOfTextAtSize('RM. 4', 8), y: y - 6, size: 8, font: helv });
  y -= 12;
  const ABU = rgb(0.55, 0.55, 0.55);
  const sel = (x: number, yTop: number, w: number, h: number, bg?: ReturnType<typeof rgb>) =>
    page.drawRectangle({ x, y: yTop - h, width: w, height: h, color: bg, borderColor: ABU, borderWidth: 0.75 });
  const titleBarH = 20, kopH = 55, kopTotalH = kopH + titleBarH;
  const kopLogoW = lebar * 0.11, kopPatientW = lebar * 0.38, kopInstansiW = lebar - kopLogoW - kopPatientW;
  const kopLogoX = M, kopInstansiX = M + kopLogoW, kopPatientX = kopInstansiX + kopInstansiW;
  sel(kopLogoX, y, kopLogoW, kopH);
  sel(kopInstansiX, y, kopInstansiW, kopH);
  sel(kopPatientX, y, kopPatientW, kopTotalH);
  sel(kopLogoX, y - kopH, kopLogoW + kopInstansiW, titleBarH, rgb(0xEF / 255, 0xEA / 255, 0xD2 / 255));
  const tengahBlok = (t: string, x: number, w: number, yy: number, size: number) => {
    const a = aman(t);
    page.drawText(a, { x: x + Math.max(0, (w - helv.widthOfTextAtSize(a, size)) / 2), y: yy, size, font: helv, color: hitam });
  };
  tengahBlok('PERSETUJUAN UMUM / GENERAL CONSENT', kopLogoX, kopLogoW + kopInstansiW, y - kopH - titleBarH / 2 - 11 * 0.35, 11);
  if (logo) {
    const ls = 40;
    page.drawImage(logo, { x: kopLogoX + (kopLogoW - ls) / 2, y: y - kopH / 2 - ls / 2, width: ls, height: ls });
  }
  let iy = y - 15;
  if (st.nama_instansi) { tengahBlok(st.nama_instansi, kopInstansiX, kopInstansiW, iy, 13); iy -= 13; }
  if (st.alamat) { tengahBlok(st.alamat, kopInstansiX, kopInstansiW, iy, 8.5); iy -= 11; }
  if (st.kontak) { tengahBlok(st.kontak, kopInstansiX, kopInstansiW, iy, 8.5); iy -= 11; }
  if (st.email_rs) { tengahBlok(`E-mail : ${st.email_rs}`, kopInstansiX, kopInstansiW, iy, 8.5); }
  const labelW = 62, pitch = 12;
  const nilaiMaxW = kopPatientW - 8 - labelW - 8;
  const infoPasien: [string, string][] = [
    ['Nomor RM', d.pasien.no_rkm_medis || '-'],
    ['Nama', d.pasien.nm_pasien || '-'],
    ['Tanggal Lahir', fmtTgl(d.pasien.tgl_lahir) || '-'],
    ['Jenis Kelamin', d.pasien.jk === 'L' ? 'Laki-Laki' : d.pasien.jk === 'P' ? 'Perempuan' : d.pasien.jk || '-'],
  ];
  let py = y - 17;
  infoPasien.forEach(([l, v]) => {
    page.drawText(l, { x: kopPatientX + 8, y: py, size: 8.5, font: helv, color: hitam });
    wrap(v, nilaiMaxW, 8.5, helv).forEach((ln, k) => {
      page.drawText(k === 0 ? `: ${ln}` : `  ${ln}`, { x: kopPatientX + 8 + labelW, y: py, size: 8.5, font: helv, color: hitam });
      py -= pitch;
    });
  });
  y -= kopTotalH + 4;

  // ── A. identitas pembuat pernyataan ─────────────────────────────────────
  judul('A. PASIEN ATAU KELUARGA HARUS MEMBACA, MEMAHAMI DAN MENGISI INFORMASI BERIKUT');
  paragraf('Yang bertanda tangan di bawah ini :');
  ([['Nama', d.namaPj], ['Alamat', d.alamatPj], ['Hubungan Keluarga', d.bertindakAtas]] as [string, string][]).forEach(([l, v]) => {
    pastikan(14); y -= 13.4;
    teks(l, M + 14); teks(`: ${v || '-'}`, M + 110);
  });
  y -= 2;
  paragraf('Selaku pasien atau keluarga dengan ini menyatakan persetujuan sebagai berikut :', { jarak: 2 });

  judul('1. PERSETUJUAN UNTUK PERAWATAN DAN PENGOBATAN');
  daftar([
    `Saya menyetujui untuk perawatan di ${rsTeks} sebagai pasien rawat jalan / rawat inap tergantung pada kebutuhan medis, pengobatan dapat meliputi pemeriksaan x-ray / radiology, laboratorium, dan prosedur tindakan medis, seperti pemasangan infus dan penyuntikan obat.`,
    `Persetujuan yang saya berikan tidak termasuk persetujuan untuk prosedur tindakan operasi atau tindakan yang mempunyai resiko tinggi. Jika saya memutuskan untuk menghentikan perawatan medis untuk diri saya sendiri dan saya memahami, menyadari bahwa ${rsTeks} atau dokter tidak bertanggung jawab atas hasil yang merugikan saya.`,
  ]);

  judul('2. PERSETUJUAN PELEPASAN INFORMASI');
  daftar([
    `Saya memahami bahwa pihak ${rsTeks} akan menjamin kerahasiaannya informasi yang ada di dalam diri saya, termasuk diagnosis, hasil laboratorium dan hasil tes diagnostic yang akan digunakan untuk perawatan medis.`,
    `Saya memberi wewenang kepada ${rsTeks} untuk memberikan informasi tentang diagnosis, hasil pelayanan dan pengobatan bila diperlukan untuk proses klaim asuransi, perusahaan atau lembaga pemerintah tapi tidak terbatas termasuk jasa raharja dan BPJS.`,
    `Saya memberi wewenang kepada ${rsTeks} untuk memberikan informasi tentang diagnosis, hasil pelayanan dan pengobatan saya atau anggota keluarga saya kepada :`,
  ]);
  [0, 1, 2].forEach((i) => paragraf(`${i + 1}. ${isian(d.infoKepada[i] || '', 40)}`, { indent: 26 }));

  judul('3. HAK DAN TANGGUNG JAWAB PASIEN');
  daftar(HAK_PASIEN);
  judul('4. KEWAJIBAN PASIEN');
  daftar(KEWAJIBAN_PASIEN);

  judul('5. BARANG BERHARGA MILIK PASIEN');
  daftar([
    'Saya telah memahami bahwa rumah sakit tidak bertanggung jawab atas semua kehilangan barang-barang milik saya dan saya pribadi bertanggung jawab atas barang-barang berharga yang saya miliki termasuk namun tidak terbatas pada uang, perhiasan, buku cek, kartu kredit, handphone, atau barang lainnya. Dan apabila saya membutuhkan maka saya dapat menitipkan barang-barang tersebut kepada rumah sakit.',
    'Saya juga mengerti bahwa saya harus memberitahu/menitipkan pada RS jika saya memiliki gigi palsu, kacamata, lensa kontak, prosthesis atau barang lainnya yang saya butuhkan untuk diamankan.',
  ]);
  judul('6. NILAI-NILAI DAN KEYAKINAN PASIEN');
  daftar([`Saya menganut nilai-nilai dan keyakinan: ${isian(d.nilai)}`]);
  judul('7. INFORMASI RAWAT INAP');
  daftar([
    `Saya akan mematuhi aturan yang sudah ditetapkan ${rsTeks}.`,
    `Saya telah menerima informasi tentang peraturan yang berlaku oleh ${rsTeks}, beserta keluarga dan bersedia untuk mematuhi semua aturan rumah sakit.`,
  ]);
  judul('8. PRIVASI');
  paragraf(`Saya mengijinkan atau tidak mengijinkan ${rsTeks} memberi izin bagi keluarga dan handai taulan serta orang-orang yang akan membesuk saya.`, { indent: 12 });
  paragraf('"Saya tidak mengijinkan atas :', { indent: 12 });
  paragraf(`Nama      : ${isian(d.privasiNama)}`, { indent: 26 });
  paragraf(`Alamat    : ${isian(d.privasiAlamat)}`, { indent: 26 });
  judul('9. INFORMASI BIAYA');
  paragraf(`Saya memahami tentang informasi biaya pengobatan atau tindakan lainnya yang dijelaskan oleh petugas ${rsTeks}.`, { indent: 12 });

  // ── Tanda tangan ────────────────────────────────────────────────────────
  pastikan(190);
  y -= 10;
  const tt = 'TANDA TANGAN';
  page.drawText(tt, { x: M + (lebar - bold.widthOfTextAtSize(tt, 10.5)) / 2, y: y - 10, size: 10.5, font: bold });
  y -= 14;
  paragraf('Dengan tanda tangan saya di bawah, saya menyatakan bahwa telah membaca dan memahami semua prosedur di atas pada persetujuan umum/General Consent.', { jarak: 6 });
  // Pola tanda tangan PDF Hasil Lab/Radiologi (hasilRadiologiPdf.ts):
  // TANPA tabel — 2 kolom (kiri Petugas, kanan Pasien/Keluarga), tiap
  // kolom: label, gambar, nama. Petugas = QR e-signature LOKAL (lib
  // "qrcode", isi sama dgn QR Petugas Radiologi), bukan tanda tangan basah.
  const tglTtd = `${kota}, ${fmtTgl(d.tanggal)}`;
  const fingerPetugas =
    `Dikeluarkan di ${st.nama_instansi || rsTeks}, Kabupaten/Kota ${kota}\n` +
    `Ditandatangani secara elektronik oleh ${d.namaPetugas || '-'}\n` +
    `ID ${d.nipPetugas || '-'}\n${fmtTgl(d.tanggal)}`;
  let qrPetugas: PDFImage | null = null;
  try {
    const qrUrl = await QRCode.toDataURL(fingerPetugas, { width: 160, margin: 1 });
    qrPetugas = await pdf.embedPng(Uint8Array.from(atob(qrUrl.split(',')[1]), (c) => c.charCodeAt(0)));
  } catch { /* lanjut tanpa QR */ }
  const kolW = lebar / 2;
  const cxKiri = M + kolW / 2, cxKanan = M + kolW + kolW / 2;
  const tengahDi = (t: string, cx: number, yy: number, size = 9.5, f: PDFFont = font) => {
    const a = aman(t); page.drawText(a, { x: cx - f.widthOfTextAtSize(a, size) / 2, y: yy, size, font: f, color: hitam });
  };
  const qrSize = 60, ttdH = 60;
  tengahDi(tglTtd, cxKanan, y - 10);
  y -= 24;
  tengahDi('Petugas RSI Ibnu Sina Sigli', cxKiri, y);
  tengahDi('Pasien / Keluarga', cxKanan, y);
  const gTop = y - 6;
  if (qrPetugas) page.drawImage(qrPetugas, { x: cxKiri - qrSize / 2, y: gTop - qrSize, width: qrSize, height: qrSize });
  if (ttd) {
    const sz = ttd.scaleToFit(Math.min(160, kolW - 40), ttdH);
    page.drawImage(ttd, { x: cxKanan - sz.width / 2, y: gTop - ttdH / 2 - sz.height / 2, width: sz.width, height: sz.height });
  } else if (foto) {
    tengahDi('(dengan foto pernyataan - terlampir)', cxKanan, gTop - ttdH / 2, 8.5, italic);
  }
  y = gTop - Math.max(qrSize, ttdH) - 14;
  tengahDi(d.namaPetugas || '-', cxKiri, y);
  tengahDi(d.namaPj || '-', cxKanan, y);
  y -= 13;
  tengahDi(d.nipPetugas ? `NIP. ${d.nipPetugas}` : '', cxKiri, y, 8.5);
  tengahDi('(Keluarga / Pasien > 18 tahun)', cxKanan, y, 8.5);
  y -= 10;

  if (foto) {
    const s = foto.scaleToFit(240, 180);
    pastikan(s.height + 24);
    y -= 12;
    teks('Foto Pernyataan Pasien / Keluarga', M, 10, bold);
    y -= 6;
    page.drawImage(foto, { x: M, y: y - s.height, width: s.width, height: s.height });
    page.drawRectangle({ x: M, y: y - s.height, width: s.width, height: s.height, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.6 });
    y -= s.height;
  }

  // Footer tiap halaman: no surat + halaman
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const f = aman(`No. Surat: ${d.noSurat || '-'}  ·  No. Rawat: ${d.noRawat}  ·  Hal. ${i + 1}/${pages.length}`);
    p.drawText(f, { x: M, y: 22, size: 7.5, font, color: rgb(0.35, 0.35, 0.35) });
  });
  return pdf.save();
}
