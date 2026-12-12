import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';

// ringkasanMasukKeluarPdf.ts — PDF "RINGKASAN MASUK DAN KELUAR" mengikuti
// FORMULIR KERTAS RS (RM. 6 RSI Ibnu Sina Sigli, foto dari user): Dirawat
// ke 1-9 / Status Perkawinan → Alamat (Kec/Kab/Prov) / Pekerjaan → Agama →
// Keluarga terdekat / Umur waktu masuk / Dikirim oleh → No. HP / Kasus
// Polisi / Asuransi → Nama Ayah/Suami / Tanggal Masuk-Keluar / Lama →
// Dirawat di ruang / Dirawat oleh / Sebab dirawat → Diagnosa Utama →
// Komplikasi → Operasi I → Operasi II → Catatan pindah bangsal → Keadaan
// Keluar / Cara Keluar → Alergi / Dokter → Transfusi Darah.
// Kop SAMA dgn PDF Triase/General Consent. Kotak centang terisi sesuai form.

export type RmkIsian = Record<string, string>;

export const RMK_OPSI = {
  status_kawin: ['Kawin', 'Belum Kawin', 'Janda', 'Duda', 'Cerai', 'Bawah Umur'],
  pekerjaan: ['Pegawai', 'Wiraswasta', 'Pelajar', 'IRT', 'Lain-Lain'],
  ya_tidak: ['Ya', 'Tidak'],
  ruang: ['Kelas 3', 'Kelas 2', 'Kelas 1', 'VIP'],
  keadaan_keluar: ['Sembuh', 'Perbaikan', 'Lain-lain', 'Meninggal Sebelum 48 Jam', 'Meninggal Setelah 48 Jam'],
  autopsi: ['Autopsi', 'Tanpa Autopsi'],
  cara_keluar: ['Atas Persetujuan Dokter', 'Pulang Paksa', 'Pindah ke RS Lain', 'Lari', 'Meninggal'],
} as const;

const aman = (s: string) => (s || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');

async function muatLogo(pdf: PDFDocument, src: string): Promise<PDFImage | null> {
  if (!src) return null;
  try {
    const url = src.startsWith('/') ? `${window.location.origin}${src}` : src;
    const res = await fetch(url);
    if (!res.ok) return null;
    let bytes = await res.arrayBuffer();
    let jpg = /\.(jpe?g)($|\?)/i.test(url) || (res.headers.get('content-type') || '').includes('jpeg');
    try {
      if (typeof document !== 'undefined' && typeof createImageBitmap !== 'undefined') {
        const bmp = await createImageBitmap(new Blob([bytes]));
        const skala = Math.min(1, 240 / Math.max(bmp.width, bmp.height));
        if (skala < 1) {
          const cv = document.createElement('canvas');
          cv.width = Math.round(bmp.width * skala); cv.height = Math.round(bmp.height * skala);
          cv.getContext('2d')?.drawImage(bmp, 0, 0, cv.width, cv.height);
          const blob: Blob | null = await new Promise((r) => cv.toBlob(r, 'image/png'));
          if (blob) { bytes = await blob.arrayBuffer(); jpg = false; }
        }
      }
    } catch { /* pakai asli */ }
    return jpg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
  } catch {
    return null;
  }
}

export async function buildRingkasanMasukKeluarPdf(isi: RmkIsian): Promise<Uint8Array> {
  let st = { nama_instansi: '', alamat: '', logo_url: '', kota_rs: '', kontak: '', email_rs: '' };
  try { const r = await fetch('/api/admin/settings'); if (r.ok) st = await r.json(); } catch { /* tanpa kop lengkap */ }

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await muatLogo(pdf, st.logo_url);

  const W = 595.28, H = 841.89, M = 40;
  const L = W - M * 2;
  const hitam = rgb(0, 0, 0);
  const ABU = rgb(0.55, 0.55, 0.55);
  const page: PDFPage = pdf.addPage([W, H]);
  const v = (k: string) => (isi[k] || '').trim();

  const kotak = (x: number, yTop: number, w: number, h: number, bg?: ReturnType<typeof rgb>) =>
    page.drawRectangle({ x: M + x, y: yTop - h, width: w, height: h, color: bg, borderColor: hitam, borderWidth: 0.6 });
  const tulis = (s: string, x: number, y: number, size = 8, f: PDFFont = font) =>
    page.drawText(aman(s), { x: M + x, y, size, font: f, color: hitam });
  const tengah = (s: string, x: number, w: number, y: number, size = 8, f: PDFFont = font) => {
    const a = aman(s); page.drawText(a, { x: M + x + Math.max(0, (w - f.widthOfTextAtSize(a, size)) / 2), y, size, font: f, color: hitam });
  };
  const potong = (s: string, maxW: number, size = 8, f: PDFFont = font) => {
    let a = aman(s);
    while (a && f.widthOfTextAtSize(a, size) > maxW) a = a.slice(0, -1);
    return a;
  };
  const wrap = (s: string, maxW: number, size = 8): string[] => {
    const out: string[] = [];
    (s || '').split(/\r\n|\r|\n/).map(aman).forEach((para) => {
      let line = '';
      for (const w of para.split(/\s+/)) {
        const t = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t;
      }
      if (line) out.push(line);
    });
    return out;
  };
  const centang = (x: number, y: number, label: string, dipilih: boolean, size = 7.5) => {
    page.drawRectangle({ x: M + x, y: y - 1, width: 7, height: 7, borderColor: hitam, borderWidth: 0.6 });
    if (dipilih) {
      page.drawLine({ start: { x: M + x + 1.2, y: y + 2.6 }, end: { x: M + x + 3, y: y + 0.4 }, thickness: 1.1, color: hitam });
      page.drawLine({ start: { x: M + x + 3, y: y + 0.4 }, end: { x: M + x + 6.4, y: y + 6 }, thickness: 1.1, color: hitam });
    }
    if (label) tulis(label, x + 10, y, size);
  };
  // Pilihan "Ya / Tidak" dilingkari (spt formulir kertas)
  const lingkari = (x: number, y: number, s: string, dipilih: boolean, size = 8) => {
    tulis(s, x, y, size);
    if (dipilih) {
      const w = font.widthOfTextAtSize(s, size);
      page.drawEllipse({ x: M + x + w / 2, y: y + size * 0.32, xScale: w / 2 + 4, yScale: size * 0.75, borderColor: hitam, borderWidth: 0.8 });
    }
  };
  // Label di kiri atas sel + isi teks (wrap) di bawahnya
  const isiSel = (label: string, teks: string, x: number, yTop: number, w: number, h: number, opts: { labelBold?: boolean; baris?: number } = {}) => {
    tulis(label, x + 4, yTop - 10, 8, opts.labelBold ? bold : font);
    wrap(teks, w - 12, 8).slice(0, opts.baris ?? Math.max(1, Math.floor((h - 14) / 9.5))).forEach((b, i) => tulis(b, x + 8, yTop - 21 - i * 9.5));
  };

  let y = H - 20;

  // ── Kop (sama dgn PDF Triase) ──
  const titleBarH = 18, kopH = 52, kopTotalH = kopH + titleBarH;
  const kopLogoW = L * 0.11, kopPatientW = L * 0.38, kopInstansiW = L - kopLogoW - kopPatientW;
  const kotakKop = (x: number, yTop: number, w: number, h: number, bg?: ReturnType<typeof rgb>) =>
    page.drawRectangle({ x: M + x, y: yTop - h, width: w, height: h, color: bg, borderColor: ABU, borderWidth: 0.75 });
  kotakKop(0, y, kopLogoW, kopH);
  kotakKop(kopLogoW, y, kopInstansiW, kopH);
  kotakKop(kopLogoW + kopInstansiW, y, kopPatientW, kopTotalH);
  kotakKop(0, y - kopH, kopLogoW + kopInstansiW, titleBarH, rgb(0xEF / 255, 0xEA / 255, 0xD2 / 255));
  tengah('RINGKASAN MASUK DAN KELUAR', 0, kopLogoW + kopInstansiW, y - kopH - titleBarH / 2 - 3.6, 10.5);
  if (logo) page.drawImage(logo, { x: M + (kopLogoW - 38) / 2, y: y - kopH / 2 - 19, width: 38, height: 38 });
  let iy = y - 14;
  if (st.nama_instansi) { tengah(st.nama_instansi, kopLogoW, kopInstansiW, iy, 12.5); iy -= 12; }
  if (st.alamat) { tengah(st.alamat, kopLogoW, kopInstansiW, iy, 8); iy -= 10; }
  if (st.kontak) { tengah(st.kontak, kopLogoW, kopInstansiW, iy, 8); iy -= 10; }
  if (st.email_rs) tengah(`E-mail : ${st.email_rs}`, kopLogoW, kopInstansiW, iy, 8);
  let py = y - 14;
  const kx = kopLogoW + kopInstansiW;
  ([['No. Rekam Medis', v('no_rkm_medis')], ['Nama Lengkap', v('nm_pasien')], ['Tanggal Lahir', v('tgl_lahir')], ['No. Rawat', v('no_rawat')]] as [string, string][]).forEach(([l, val]) => {
    tulis(l, kx + 8, py);
    if (l === 'Nama Lengkap') {
      // "L/P" di ujung kanan baris nama (spt formulir kertas), jenis kelamin pasien dilingkari.
      const lpX = kopPatientW - 26;
      // nama panjang turun ke baris ke-2 (maks 2 baris), tidak terpotong
      const bn = wrap(val || '-', lpX - 90, 8).slice(0, 2);
      tulis(`: ${bn[0] || ''}`, kx + 80, py);
      if (bn[1]) tulis(`  ${bn[1]}`, kx + 80, py - 10);
      lingkari(kx + lpX, py, 'L', v('jk') === 'L');
      tulis('/', kx + lpX + 8, py);
      lingkari(kx + lpX + 13, py, 'P', v('jk') === 'P');
      if (bn[1]) py -= 10;
    } else {
      tulis(`: ${potong(val || '-', kopPatientW - 90)}`, kx + 80, py);
    }
    py -= 12.5;
  });
  page.drawText('RM. 6', { x: W - M - bold.widthOfTextAtSize('RM. 6', 8), y: y + 4, size: 8, font: bold });
  y -= kopTotalH;

  const KW = 261; // lebar kolom kiri
  const KN = L - KW;

  // ── Baris 1: Dirawat di RS yang ke | Status Perkawinan ──
  const r1 = 40;
  kotak(0, y, KW, r1); kotak(KW, y, KN, r1);
  tengah('Dirawat di RS yang ke :', 0, KW, y - 11);
  const ke = Number(v('dirawat_ke')) || 0;
  for (let n = 1; n <= 9; n++) {
    const nx = 14 + (n - 1) * 27.5, ny = y - 29;
    tulis(String(n), nx, ny, 9);
    if (n === ke) page.drawEllipse({ x: M + nx + 2.5, y: ny + 3, xScale: 7, yScale: 7, borderColor: hitam, borderWidth: 0.9 });
  }
  if (ke > 9) tulis(`(ke-${ke})`, KW - 34, y - 11, 7.5, bold);
  tulis('STATUS PERKAWINAN', KW + 6, y - 11, 8, bold);
  RMK_OPSI.status_kawin.forEach((o, i) => centang(KW + 8 + (i % 3) * 82, y - 23 - Math.floor(i / 3) * 11, o, v('status_kawin') === o));
  y -= r1;

  // ── Blok tengah: dua tumpukan kolom (kiri & kanan) setinggi sama ──
  const yBlok = y;
  // Kiri
  let yl = yBlok;
  const hAlamat = 62;
  kotak(0, yl, KW, hAlamat);
  page.drawLine({ start: { x: M + 150, y: yl }, end: { x: M + 150, y: yl - hAlamat }, thickness: 0.4, color: ABU });
  tulis('Alamat :', 4, yl - 10);
  wrap(v('alamat'), 138, 8).slice(0, 4).forEach((b, i) => tulis(b, 8, yl - 21 - i * 9.5));
  ([['Kecamatan', 'kecamatan'], ['Kab/Kota', 'kabupaten'], ['Provinsi', 'provinsi']] as [string, string][]).forEach(([l, k], i) => {
    tulis(`${l} :`, 154, yl - 12 - i * 18, 7.5);
    tulis(potong(v(k), 100, 7.5), 158, yl - 21 - i * 18, 7.5);
  });
  yl -= hAlamat;
  const hAgama = 20;
  kotak(0, yl, KW, hAgama); tulis(`Agama :  ${v('agama')}`, 4, yl - 13);
  yl -= hAgama;
  const hKel = 72;
  kotak(0, yl, KW, hKel); isiSel('Nama dan alamat keluarga terdekat :', [v('keluarga_nama'), v('keluarga_alamat')].filter(Boolean).join('\n'), 0, yl, KW, hKel);
  yl -= hKel;
  const hHp = 34;
  kotak(0, yl, KW, hHp); isiSel('No. HP', v('telp'), 0, yl, KW, hHp);
  yl -= hHp;
  const hAyah = 42;
  kotak(0, yl, KW, hAyah); isiSel('Nama Ayah / Suami :', v('ayah_suami'), 0, yl, KW, hAyah);
  yl -= hAyah;
  const hRuang = 32;
  kotak(0, yl, KW, hRuang);
  tulis('Dirawat di ruang :', 4, yl - 10);
  RMK_OPSI.ruang.forEach((o, i) => centang(6 + i * 64, yl - 24, o, v('ruang') === o, 7));
  yl -= hRuang;
  const tinggiBlok = yBlok - yl;

  // Kanan
  let yr = yBlok;
  const hKerja = 70;
  kotak(KW, yr, KN, hKerja);
  tengah('PEKERJAAN', KW, KN, yr - 10, 8, bold);
  const pk = v('pekerjaan');
  RMK_OPSI.pekerjaan.forEach((o, i) => {
    const label = o === 'Lain-Lain' && v('pekerjaan_lain') ? `Lain-Lain : ${potong(v('pekerjaan_lain'), 160, 7.5)}` : o;
    centang(KW + 8, yr - 21 - i * 11, label, pk === o);
  });
  yr -= hKerja;
  const hUmur = 28;
  kotak(KW, yr, KN, hUmur);
  tulis('Umur waktu masuk :', KW + 4, yr - 10);
  tulis(`${v('umur_thn') || '...'}   Thn`, KW + 40, yr - 22);
  tulis(`${v('umur_bln') || '...'}   Bln`, KW + 115, yr - 22);
  tulis(`${v('umur_hr') || '...'}   Hr`, KW + 190, yr - 22);
  yr -= hUmur;
  const hKirim = 32;
  kotak(KW, yr, KN, hKirim);
  tengah('DIKIRIM OLEH :', KW, KN, yr - 10, 8, bold);
  tulis(`dr. ${potong(v('dikirim_oleh').replace(/^dr\.?\s*/i, ''), KN - 30)}`, KW + 6, yr - 24);
  yr -= hKirim;
  const hPol = 34;
  kotak(KW, yr, KN, hPol);
  tulis('Kasus Polisi', KW + 6, yr - 12);
  lingkari(KW + KN - 60, yr - 12, 'Ya', v('kasus_polisi') === 'Ya'); tulis('/', KW + KN - 44, yr - 12); lingkari(KW + KN - 37, yr - 12, 'Tidak', v('kasus_polisi') === 'Tidak');
  tulis('Asuransi Kesehatan', KW + 6, yr - 27);
  lingkari(KW + KN - 60, yr - 27, 'Ya', v('asuransi') === 'Ya'); tulis('/', KW + KN - 44, yr - 27); lingkari(KW + KN - 37, yr - 27, 'Tidak', v('asuransi') === 'Tidak');
  yr -= hPol;
  const hTgl = 56;
  const setengah = KN / 2;
  kotak(KW, yr, setengah, 12); kotak(KW + setengah, yr, setengah, 12);
  tulis('Tanggal Masuk :', KW + 4, yr - 9, 7.5); tulis('Tanggal Keluar :', KW + setengah + 4, yr - 9, 7.5);
  kotak(KW, yr - 12, setengah, 14); kotak(KW + setengah, yr - 12, setengah, 14);
  tengah(v('tgl_masuk'), KW, setengah, yr - 22, 8.5, bold); tengah(v('tgl_keluar'), KW + setengah, setengah, yr - 22, 8.5, bold);
  kotak(KW, yr - 26, setengah, 14); kotak(KW + setengah, yr - 26, setengah, 14);
  tulis(`Pukul :  ${v('jam_masuk')}`, KW + 4, yr - 36, 7.5); tulis(`Pukul :  ${v('jam_keluar')}`, KW + setengah + 4, yr - 36, 7.5);
  kotak(KW, yr - 40, KN, hTgl - 40);
  tulis(`LAMA DIRAWAT :  ${v('lama')}`, KW + 4, yr - 51, 7.5, bold);
  yr -= hTgl;
  const sisa = yr - yl; // sisa tinggi kanan agar rata dgn kiri
  const hOleh = Math.max(28, sisa - 16);
  kotak(KW, yr, KN, hOleh);
  tengah('DIRAWAT OLEH :', KW, KN, yr - 10, 8, bold);
  tulis(`dr. ${potong(v('dirawat_oleh').replace(/^dr\.?\s*/i, ''), KN - 30)}`, KW + 6, yr - 23);
  yr -= hOleh;
  kotak(KW, yr, KN, yr - yl);
  tulis(`SEBAB DIRAWAT :  ${potong(v('sebab_dirawat'), KN - 90, 7.5)}`, KW + 4, yr - 11, 7.5);
  y = yBlok - tinggiBlok;

  // ── Diagnosa / Komplikasi / Operasi ──
  const blokPenuh = (judul: string, teks: string, h: number) => {
    kotak(0, y, L, h);
    isiSel(judul, teks, 0, y, L, h, { labelBold: true });
    y -= h;
  };
  blokPenuh('DIAGNOSA UTAMA :', v('diagnosa_utama'), 52);
  blokPenuh('KOMPLIKASI :', v('komplikasi'), 52);
  blokPenuh('OPERASI I :', v('operasi_1'), 54);
  blokPenuh('OPERASI II :', v('operasi_2'), 54);
  kotak(0, y, L, 16);
  tulis('Catatan :  Pindah Kebangsal :', 4, y - 11);
  if (v('pindah_bangsal')) tulis(potong(v('pindah_bangsal'), 230), 128, y - 11); else tulis('.'.repeat(110), 128, y - 11, 6.5);
  tulis(`Tanggal :  ${v('pindah_tgl')}`, 372, y - 11);
  y -= 16;

  // ── Keadaan Keluar | Cara Keluar ──
  const hKeluar = 50;
  kotak(0, y, KW, hKeluar); kotak(KW, y, KN, hKeluar);
  tengah('KEADAAN KELUAR', 0, KW, y - 10, 8.5, bold);
  const kk = v('keadaan_keluar');
  centang(6, y - 22, 'Sembuh', kk === 'Sembuh');
  centang(6, y - 33, 'Perbaikan', kk === 'Perbaikan');
  centang(6, y - 44, 'Lain-lain', kk === 'Lain-lain');
  centang(98, y - 22, 'Meninggal Sebelum 48 Jam', kk === 'Meninggal Sebelum 48 Jam');
  centang(98, y - 33, 'Meninggal Setelah 48 Jam', kk === 'Meninggal Setelah 48 Jam');
  tengah('CARA KELUAR', KW, KN, y - 10, 8.5, bold);
  const ck = v('cara_keluar');
  centang(KW + 8, y - 22, 'Atas Persetujuan Dokter', ck === 'Atas Persetujuan Dokter');
  centang(KW + 8, y - 33, 'Pindah ke RS Lain', ck === 'Pindah ke RS Lain');
  centang(KW + 8, y - 44, 'Meninggal', ck === 'Meninggal');
  centang(KW + 130, y - 22, 'Pulang Paksa', ck === 'Pulang Paksa');
  centang(KW + 130, y - 33, 'Lari', ck === 'Lari');
  y -= hKeluar;
  kotak(0, y, KW, 14); kotak(KW, y, KN, 14);
  const mt = v('keadaan_keluar').startsWith('Meninggal');
  centang(6, y - 10, 'Meninggal', mt);
  centang(90, y - 10, 'Autopsi', v('autopsi') === 'Autopsi');
  centang(160, y - 10, 'Tanpa Autopsi', v('autopsi') === 'Tanpa Autopsi');
  tulis(`Istirahat sesudah keluar RS  ${v('istirahat') || '.'.repeat(40)}  Hari`, KW + 4, y - 10, 7.5);
  y -= 14;

  // ── Alergi / Transfusi | DOKTER ──
  const hAlergi = 72, hTransfusi = 18;
  kotak(0, y, KW, hAlergi);
  isiSel('Penderita alergi akan :', v('alergi'), 0, y, KW, hAlergi);
  kotak(KW, y, KN, hAlergi + hTransfusi);
  tengah('DOKTER', KW, KN, y - 11, 8.5, bold);
  const namaDok = v('dokter');
  tengah(`( ${namaDok || '                                        '} )`, KW, KN, y - hAlergi - hTransfusi + 7, 8);
  kotak(0, y - hAlergi, KW, hTransfusi);
  tulis(`Tranfusi Darah :  ${v('transfusi')}`, 4, y - hAlergi - 12);
  tulis('CC', 200, y - hAlergi - 12);
  y -= hAlergi + hTransfusi;

  return pdf.save();
}
