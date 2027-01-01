import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';

// ============================================================================
// laporanAnestesiPdf.ts — Generator PDF "LAPORAN ANESTESI" multi-halaman A4.
// Mempertahankan kop surat 3-sel (logo | instansi | info pasien + bar judul
// #EFEAD2), desain tabel bergaris penuh (#E5E5E5 section header, border 0.75),
// dan blok QR Code tanda tangan elektronik yang sama dengan awalMedisIgdPdf.ts,
// triaseIgdPdf.ts, dan persetujuanUmumPdf.ts.
// ============================================================================

export type DiagnosisPraOpItem = {
  tipe: string; // 'ICD' | 'NON ICD'
  diagnosis: string;
  urutan: string; // 'Diagnosa Utama' | 'Diagnosa Sekunder'
};

export type ObatInduksiItem = {
  obat: string;
  jumlah: string;
  satuan: string;
  jam_pemberian: string;
};

export type AksesVenaItem = {
  akses_vena: string;
  ukuran_ivcat: string;
  letak: string;
  posisi: string;
};

export type ObservasiTtvItem = {
  sistolik: string;
  diastolik: string;
  nadi: string;
  laju_pernafasan: string;
  spo2: string;
  suhu: string;
  jam_pemeriksaan: string;
};

export type PemberianObatItem = {
  obat: string;
  waktu: string; // mis. "2026-10-08 11:53" atau "11:53"
  jumlah: string;
  satuan: string;
};

export type LaporanAnestesiPayload = {
  kd_dpjp?: string;
  dpjp: string;
  // Petugas
  kd_dokter_bedah: string;
  dokter_bedah: string;
  nip_asisten_bedah_1?: string;
  asisten_bedah_1: string;
  nip_asisten_bedah_2?: string;
  asisten_bedah_2: string;
  kd_dokter_anestesi: string;
  dokter_anestesi: string;
  nip_asisten_anestesi?: string;
  asisten_anestesi: string;
  kd_dokter_anestesi_tambahan?: string;
  dokter_anestesi_tambahan: string;
  nip_asisten_anestesi_tambahan?: string;
  asisten_anestesi_tambahan: string;
  nip_petugas_instrumen?: string;
  petugas_instrumen: string;
  nip_petugas_sirkuler?: string;
  petugas_sirkuler: string;
  // Diagnosis Sebelum Operasi
  diagnosis_pra_op: DiagnosisPraOpItem[];
  // Pemeriksaan Fisik
  berat_badan: string;
  tinggi_badan: string;
  imt: string;
  // Tanda Tanda Vital (Pra-Induksi)
  keadaan_pasien: string;
  td_sistolik: string;
  td_diastolik: string;
  pernapasan: string;
  nadi: string;
  suhu: string;
  spo2: string;
  pupil: string;
  reaksi_cahaya: string;
  nyeri_p: string;
  nyeri_q: string;
  nyeri_r: string;
  nyeri_s: string;
  nyeri_t: string;
  // Induksi
  jenis_anestesi: string;
  jam_mulai_anestesi: string;
  airway: string;
  airway_ket: string;
  obat_induksi: ObatInduksiItem[];
  // Akses Vena
  akses_vena: AksesVenaItem[];
  // Posisi Pasien
  posisi_manset: string;
  posisi_pasien: string;
  // Observasi
  monitor: string;
  observasi_ttv: ObservasiTtvItem[];
  pemberian_obat: PemberianObatItem[];
  // Catatan
  tanggal_anestesi: string;
  mulai_anestesi: string;
  selesai_anestesi: string;
  jumlah_pendarahan: string;
  catatan: string;
};

export type LaporanAnestesiRecord = {
  id: number;
  no_rawat: string;
  tanggal_anestesi: string;
  kd_dokter_anestesi: string;
  nm_dokter_anestesi: string;
  kd_dokter_bedah: string;
  nm_dokter_bedah: string;
  jenis_anestesi: string;
  mulai_anestesi: string;
  selesai_anestesi: string;
  payload: LaporanAnestesiPayload;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type LaporanAnestesiPatientInfo = {
  no_rawat: string;
  no_rkm_medis: string;
  nama_pasien: string;
  jk: string;
  tgl_lahir: string;
  umur: string;
};

const TITLE_BAR_COLOR = '#EFEAD2';
const SECTION_HEADER_COLOR = '#E5E5E5';

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

// WinAnsi safe sanitizer (persis persetujuanUmumPdf.ts & ringkasanMasukKeluarPdf.ts)
const aman = (s: string) =>
  (s || '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/°/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');

const fmtTglIndo = (iso?: string) => {
  if (!iso || iso === '0000-00-00') return '-';
  const d = iso.split('T')[0];
  const [y, m, day] = d.split('-');
  return y && m && day ? `${day}-${m}-${y}` : iso;
};

export async function buildLaporanAnestesiPdf(
  data: LaporanAnestesiPayload,
  patient: LaporanAnestesiPatientInfo,
): Promise<Uint8Array> {
  let settings = { nama_instansi: '', alamat: '', logo_url: '', kota_rs: '', kontak: '', email_rs: '' };
  try {
    const res = await fetch('/api/admin/settings');
    if (res.ok) settings = await res.json();
  } catch { /* lanjut tanpa kop lengkap */ }

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 20;
  const marginBottom = 38;
  const tableX = margin;
  const tableWidth = pageWidth - margin * 2;
  const BORDER_COLOR = rgb(0.55, 0.55, 0.55);
  const TEXT_DARK = rgb(0, 0, 0);
  const TEXT_MUTED = rgb(0.35, 0.35, 0.35);

  let logoImg: PDFImage | null = null;
  if (settings.logo_url) {
    try {
      const logoSrc = settings.logo_url.startsWith('/') ? `${window.location.origin}${settings.logo_url}` : settings.logo_url;
      const imgRes = await fetch(logoSrc);
      if (imgRes.ok) {
        const bytes = await imgRes.arrayBuffer();
        const isJpg = /\.(jpe?g)($|\?)/i.test(logoSrc) || (imgRes.headers.get('content-type') || '').includes('jpeg');
        logoImg = isJpg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
      }
    } catch { /* lanjut tanpa logo */ }
  }

  let page: PDFPage = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const wrapText = (s: string, maxWidth: number, size: number, f: PDFFont = font): string[] => {
    const lines: string[] = [];
    const clean = aman(s || '-');
    clean.split(/\r\n|\r|\n/).forEach((para) => {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (f.widthOfTextAtSize(test, size) > maxWidth && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      lines.push(line);
    });
    return lines.length > 0 ? lines : ['-'];
  };

  const drawCell = (x: number, yTop: number, w: number, h: number, bg?: ReturnType<typeof hexToRgb>) => {
    page.drawRectangle({ x, y: yTop - h, width: w, height: h, color: bg, borderColor: BORDER_COLOR, borderWidth: 0.75 });
  };

  const ensureSpace = (neededH: number) => {
    if (y - neededH < marginBottom) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      // Bar sambungan tipis di atas halaman lanjutan
      const contH = 16;
      drawCell(tableX, y, tableWidth, contH, hexToRgb(TITLE_BAR_COLOR));
      const contText = aman(`LAPORAN ANESTESI (Lanjutan)  -  ${patient.nama_pasien || '-'}  |  RM ${patient.no_rkm_medis || '-'}  |  No. Rawat ${patient.no_rawat || '-'}`);
      page.drawText(contText, { x: tableX + 6, y: y - 11, size: 8, font: bold, color: TEXT_DARK });
      y -= contH;
    }
  };

  // ── 1. KOP SURAT 3-SEL (sama persis awalMedisIgdPdf.ts & triaseIgdPdf.ts) ──
  const titleBarH = 20;
  const kopH = 55;
  const kopTotalH = kopH + titleBarH;
  const kopLogoW = tableWidth * 0.11;
  const kopPatientW = tableWidth * 0.38;
  const kopInstansiW = tableWidth - kopLogoW - kopPatientW;
  const kopLogoX = tableX;
  const kopInstansiX = tableX + kopLogoW;
  const kopPatientX = kopInstansiX + kopInstansiW;

  drawCell(kopLogoX, y, kopLogoW, kopH);
  drawCell(kopInstansiX, y, kopInstansiW, kopH);
  drawCell(kopPatientX, y, kopPatientW, kopTotalH);
  drawCell(tableX, y - kopH, kopLogoW + kopInstansiW, titleBarH, hexToRgb(TITLE_BAR_COLOR));

  if (logoImg) {
    const sc = Math.min((kopLogoW - 10) / logoImg.width, (kopH - 10) / logoImg.height);
    const lw = logoImg.width * sc;
    const lh = logoImg.height * sc;
    page.drawImage(logoImg, { x: kopLogoX + (kopLogoW - lw) / 2, y: y - kopH + (kopH - lh) / 2, width: lw, height: lh });
  }

  const rsNama = aman(settings.nama_instansi || 'RUMAH SAKIT');
  const rsNamaSize = 11.5;
  page.drawText(rsNama, {
    x: kopInstansiX + Math.max(4, (kopInstansiW - bold.widthOfTextAtSize(rsNama, rsNamaSize)) / 2),
    y: y - 18,
    size: rsNamaSize,
    font: bold,
    color: TEXT_DARK,
  });

  const alamatLines = wrapText(settings.alamat || '', kopInstansiW - 10, 7.5);
  let ay = y - 29;
  alamatLines.slice(0, 2).forEach((ln) => {
    page.drawText(ln, {
      x: kopInstansiX + Math.max(4, (kopInstansiW - font.widthOfTextAtSize(ln, 7.5)) / 2),
      y: ay,
      size: 7.5,
      font,
      color: TEXT_DARK,
    });
    ay -= 9.5;
  });
  const kontakStr = aman([settings.kontak, settings.email_rs].filter(Boolean).join(' | '));
  if (kontakStr) {
    page.drawText(kontakStr, {
      x: kopInstansiX + Math.max(4, (kopInstansiW - font.widthOfTextAtSize(kontakStr, 7)) / 2),
      y: ay,
      size: 7,
      font,
      color: TEXT_MUTED,
    });
  }

  const judul = 'LAPORAN ANESTESI';
  page.drawText(judul, {
    x: tableX + (kopLogoW + kopInstansiW - bold.widthOfTextAtSize(judul, 10)) / 2,
    y: y - kopH - titleBarH / 2 - 3.5,
    size: 10,
    font: bold,
    color: TEXT_DARK,
  });

  const tglLahirUmur = `${fmtTglIndo(patient.tgl_lahir)}${patient.umur ? ` / ${patient.umur}` : ''}`;
  const jkLabel = patient.jk === 'L' ? 'Laki-Laki' : patient.jk === 'P' ? 'Perempuan' : patient.jk || '-';
  const patientRows: [string, string][] = [
    ['No. RM', patient.no_rkm_medis || '-'],
    ['Nama / JK', `${patient.nama_pasien || '-'} / ${jkLabel}`],
    ['Tgl. Lahir', tglLahirUmur],
    ['DPJP', data.dpjp || data.dokter_bedah || '-'],
  ];
  const pLabelW = 54;
  const pValW = kopPatientW - pLabelW - 14;
  let py = y - 12;
  for (const [lbl, val] of patientRows) {
    const lines = wrapText(val, pValW, 8);
    page.drawText(aman(lbl), { x: kopPatientX + 6, y: py, size: 8, font, color: TEXT_DARK });
    page.drawText(':', { x: kopPatientX + 6 + pLabelW, y: py, size: 8, font, color: TEXT_DARK });
    lines.slice(0, 2).forEach((ln, idx) => {
      page.drawText(ln, { x: kopPatientX + 6 + pLabelW + 6, y: py - idx * 9.5, size: 8, font: idx === 0 && lbl === 'Nama / JK' ? bold : font, color: TEXT_DARK });
    });
    py -= Math.max(14, Math.min(2, lines.length) * 9.5 + 4);
  }
  y -= kopTotalH;

  // ── Helper Tabel Bergaris Penuh ──
  const sectionHeader = (title: string) => {
    const h = 17;
    ensureSpace(h + 20);
    drawCell(tableX, y, tableWidth, h, hexToRgb(SECTION_HEADER_COLOR));
    const t = aman(title);
    page.drawText(t, {
      x: tableX + (tableWidth - bold.widthOfTextAtSize(t, 8.5)) / 2,
      y: y - h / 2 - 3,
      size: 8.5,
      font: bold,
      color: TEXT_DARK,
    });
    y -= h;
  };

  // Baris pasangan 2 kolom (kiri: label | : | val, kanan: label | : | val)
  const kvPairRow = (
    left: { label: string; value: string } | null,
    right: { label: string; value: string } | null,
    opts: { labelW?: number; size?: number } = {},
  ) => {
    const size = opts.size ?? 8;
    const halfW = tableWidth / 2;
    const labelW = opts.labelW ?? 96;
    const colonW = 8;
    const valW = halfW - labelW - colonW - 10;

    const lLines = left ? wrapText(left.value || '-', valW, size) : [''];
    const rLines = right ? wrapText(right.value || '-', valW, size) : [''];
    const lLblLines = left ? wrapText(left.label, labelW - 6, size) : [''];
    const rLblLines = right ? wrapText(right.label, labelW - 6, size) : [''];
    const maxLines = Math.max(lLines.length, rLines.length, lLblLines.length, rLblLines.length);
    const lineH = 10.5;
    const h = Math.max(17, maxLines * lineH + 6);

    ensureSpace(h);
    drawCell(tableX, y, halfW, h);
    drawCell(tableX + halfW, y, halfW, h);

    if (left) {
      lLblLines.forEach((ln, i) => page.drawText(ln, { x: tableX + 5, y: y - 11 - i * lineH, size, font, color: TEXT_DARK }));
      page.drawText(':', { x: tableX + labelW, y: y - 11, size, font, color: TEXT_DARK });
      lLines.forEach((ln, i) => page.drawText(ln, { x: tableX + labelW + colonW, y: y - 11 - i * lineH, size, font, color: TEXT_DARK }));
    }
    if (right) {
      const rx = tableX + halfW;
      rLblLines.forEach((ln, i) => page.drawText(ln, { x: rx + 5, y: y - 11 - i * lineH, size, font, color: TEXT_DARK }));
      page.drawText(':', { x: rx + labelW, y: y - 11, size, font, color: TEXT_DARK });
      rLines.forEach((ln, i) => page.drawText(ln, { x: rx + labelW + colonW, y: y - 11 - i * lineH, size, font, color: TEXT_DARK }));
    }
    y -= h;
  };

  // Baris 1 kolom penuh (label | : | value)
  const kvFullRow = (label: string, value: string, opts: { labelW?: number; size?: number; minH?: number } = {}) => {
    const size = opts.size ?? 8;
    const labelW = opts.labelW ?? 96;
    const colonW = 8;
    const valW = tableWidth - labelW - colonW - 10;
    const vLines = wrapText(value || '-', valW, size);
    const lLines = wrapText(label, labelW - 6, size);
    const lineH = 10.5;
    const h = Math.max(opts.minH ?? 17, Math.max(vLines.length, lLines.length) * lineH + 6);

    ensureSpace(h);
    drawCell(tableX, y, tableWidth, h);
    lLines.forEach((ln, i) => page.drawText(ln, { x: tableX + 5, y: y - 11 - i * lineH, size, font, color: TEXT_DARK }));
    page.drawText(':', { x: tableX + labelW, y: y - 11, size, font, color: TEXT_DARK });
    vLines.forEach((ln, i) => page.drawText(ln, { x: tableX + labelW + colonW, y: y - 11 - i * lineH, size, font, color: TEXT_DARK }));
    y -= h;
  };

  // Baris 3 kolom sejajar (Pemeriksaan Fisik: BB | TB | IMT)
  const kvTripleRow = (items: { label: string; value: string }[]) => {
    const colW = tableWidth / 3;
    const size = 8;
    const h = 18;
    ensureSpace(h);
    items.forEach((it, idx) => {
      const cx = tableX + idx * colW;
      drawCell(cx, y, colW, h);
      const txt = aman(`${it.label} : ${it.value || '-'}`);
      page.drawText(txt, { x: cx + 6, y: y - 12, size, font, color: TEXT_DARK });
    });
    y -= h;
  };

  // Tabel data multi-kolom (Diagnosis, Obat Induksi, Akses Vena, Observasi TTV, Pemberian Obat)
  const drawDataTable = (
    headers: { label: string; widthPct: number; align?: 'left' | 'center' }[],
    rows: string[][],
    emptyLabel = 'Belum ada data',
  ) => {
    const size = 8;
    const headH = 17;
    ensureSpace(headH + 17);
    let cx = tableX;
    headers.forEach((hd) => {
      const w = (tableWidth * hd.widthPct) / 100;
      drawCell(cx, y, w, headH, hexToRgb('#F3F4F6'));
      const t = aman(hd.label);
      const tx = hd.align === 'center' ? cx + Math.max(3, (w - bold.widthOfTextAtSize(t, size)) / 2) : cx + 5;
      page.drawText(t, { x: tx, y: y - 11.5, size, font: bold, color: TEXT_DARK });
      cx += w;
    });
    y -= headH;

    if (rows.length === 0) {
      const eh = 17;
      ensureSpace(eh);
      drawCell(tableX, y, tableWidth, eh);
      const et = aman(emptyLabel);
      page.drawText(et, { x: tableX + (tableWidth - font.widthOfTextAtSize(et, size)) / 2, y: y - 11.5, size, font, color: TEXT_MUTED });
      y -= eh;
      return;
    }

    for (const r of rows) {
      const cellLines = headers.map((hd, idx) => {
        const w = (tableWidth * hd.widthPct) / 100;
        return wrapText(r[idx] || '-', w - 8, size);
      });
      const maxL = Math.max(...cellLines.map((cl) => cl.length));
      const lineH = 10;
      const rh = Math.max(17, maxL * lineH + 6);
      ensureSpace(rh);
      let rx = tableX;
      headers.forEach((hd, idx) => {
        const w = (tableWidth * hd.widthPct) / 100;
        drawCell(rx, y, w, rh);
        cellLines[idx].forEach((ln, li) => {
          const tx = hd.align === 'center' ? rx + Math.max(3, (w - font.widthOfTextAtSize(ln, size)) / 2) : rx + 5;
          page.drawText(ln, { x: tx, y: y - 11 - li * lineH, size, font, color: TEXT_DARK });
        });
        rx += w;
      });
      y -= rh;
    }
  };

  // ── 2. PETUGAS ──
  sectionHeader('PETUGAS');
  kvPairRow({ label: 'Dokter Bedah', value: data.dokter_bedah || '-' }, { label: 'Asisten Bedah 1', value: data.asisten_bedah_1 || '-' });
  kvPairRow(null, { label: 'Asisten Bedah 2', value: data.asisten_bedah_2 || '-' });
  kvPairRow({ label: 'Dokter Anestesi', value: data.dokter_anestesi || '-' }, { label: 'Asisten Anestesi', value: data.asisten_anestesi || '-' });
  kvPairRow({ label: 'Dokter Anestesi Tambahan', value: data.dokter_anestesi_tambahan || '-' }, { label: 'Asisten Anestesi Tambahan', value: data.asisten_anestesi_tambahan || '-' });
  kvPairRow({ label: 'Petugas Instrumen', value: data.petugas_instrumen || '-' }, { label: 'Petugas Sirkuler', value: data.petugas_sirkuler || '-' });

  // ── 3. DIAGNOSIS SEBELUM OPERASI ──
  sectionHeader('DIAGNOSIS SEBELUM OPERASI');
  drawDataTable(
    [
      { label: 'No', widthPct: 7, align: 'center' },
      { label: 'Tipe Diagnosis', widthPct: 20, align: 'center' },
      { label: 'Diagnosis', widthPct: 50, align: 'left' },
      { label: 'Urutan', widthPct: 23, align: 'center' },
    ],
    (data.diagnosis_pra_op || []).map((d, i) => [String(i + 1), d.tipe || '-', d.diagnosis || '-', d.urutan || '-']),
    'Belum ada diagnosis sebelum operasi',
  );

  // ── 4. PEMERIKSAAN FISIK ──
  sectionHeader('PEMERIKSAAN FISIK');
  kvTripleRow([
    { label: 'Berat Badan', value: data.berat_badan ? `${data.berat_badan} Kg` : '-' },
    { label: 'Tinggi Badan', value: data.tinggi_badan ? `${data.tinggi_badan} Cm` : '-' },
    { label: 'IMT', value: data.imt || '-' },
  ]);

  // ── 5. TANDA TANDA VITAL ──
  sectionHeader('TANDA TANDA VITAL');
  kvFullRow('Keadaan Pasien', data.keadaan_pasien || '-', { labelW: 112 });
  kvPairRow(
    { label: 'Tekanan Darah Sistolik', value: data.td_sistolik ? `${data.td_sistolik} mmHg` : '-' },
    { label: 'Tekanan Darah Diastolik', value: data.td_diastolik ? `${data.td_diastolik} mmHg` : '-' },
    { labelW: 112 },
  );
  kvPairRow(
    { label: 'Pernapasan', value: data.pernapasan ? `${data.pernapasan} x/mt` : '-' },
    { label: 'Nadi', value: data.nadi ? `${data.nadi} x/mt` : '-' },
    { labelW: 112 },
  );
  kvPairRow(
    { label: 'Suhu', value: data.suhu ? `${data.suhu} C` : '-' },
    { label: 'SpO2', value: data.spo2 ? `${data.spo2} %` : '-' },
    { labelW: 112 },
  );
  kvPairRow(
    { label: 'Pupil', value: data.pupil || '-' },
    { label: 'Reaksi Cahaya', value: data.reaksi_cahaya || '-' },
    { labelW: 112 },
  );
  const pqrstText = [
    `P : ${data.nyeri_p || '-'}`,
    `Q : ${data.nyeri_q || '-'}`,
    `R : ${data.nyeri_r || '-'}`,
    `S : ${data.nyeri_s || '-'}`,
    `T : ${data.nyeri_t || '-'}`,
  ].join('\n');
  kvFullRow('Skala Nyeri', pqrstText, { labelW: 112 });

  // ── 6. INDUKSI ──
  sectionHeader('INDUKSI');
  kvPairRow(
    { label: 'Jenis Anestesi', value: data.jenis_anestesi || '-' },
    { label: 'Jam Mulai Anestesi', value: data.jam_mulai_anestesi || '-' },
    { labelW: 96 },
  );
  kvPairRow(
    { label: 'Airway', value: data.airway || '-' },
    { label: 'Keterangan Airway', value: data.airway_ket || '-' },
    { labelW: 96 },
  );
  drawDataTable(
    [
      { label: 'No', widthPct: 7, align: 'center' },
      { label: 'Obat Induksi', widthPct: 50, align: 'left' },
      { label: 'Jumlah', widthPct: 12, align: 'center' },
      { label: 'Satuan', widthPct: 14, align: 'center' },
      { label: 'Jam Pemberian', widthPct: 17, align: 'center' },
    ],
    (data.obat_induksi || []).map((o, i) => [String(i + 1), o.obat || '-', o.jumlah || '-', o.satuan || '-', o.jam_pemberian || '-']),
    'Tidak ada obat induksi tercatat',
  );

  // ── 7. AKSES VENA ──
  sectionHeader('AKSES VENA');
  drawDataTable(
    [
      { label: 'No', widthPct: 7, align: 'center' },
      { label: 'Akses Vena', widthPct: 31, align: 'left' },
      { label: 'Ukuran IVCAT', widthPct: 18, align: 'center' },
      { label: 'Letak', widthPct: 24, align: 'center' },
      { label: 'Posisi', widthPct: 20, align: 'center' },
    ],
    (data.akses_vena || []).map((v, i) => [String(i + 1), v.akses_vena || '-', v.ukuran_ivcat || '-', v.letak || '-', v.posisi || '-']),
    'Belum ada data akses vena',
  );

  // ── 8. POSISI PASIEN ──
  sectionHeader('POSISI PASIEN');
  kvPairRow(
    { label: 'Posisi Manset TD', value: data.posisi_manset || '-' },
    { label: 'Posisi Pasien', value: data.posisi_pasien || '-' },
    { labelW: 96 },
  );

  // ── 9. OBSERVASI ──
  sectionHeader('OBSERVASI');
  kvFullRow('Monitor', data.monitor || '-', { labelW: 96 });
  drawDataTable(
    [
      { label: 'Sistolik', widthPct: 14, align: 'center' },
      { label: 'Diastolik', widthPct: 14, align: 'center' },
      { label: 'Nadi', widthPct: 13, align: 'center' },
      { label: 'Laju Pernafasan', widthPct: 17, align: 'center' },
      { label: 'SpO2', widthPct: 12, align: 'center' },
      { label: 'Suhu', widthPct: 12, align: 'center' },
      { label: 'Jam Pemeriksaan', widthPct: 18, align: 'center' },
    ],
    (data.observasi_ttv || []).map((o) => [
      o.sistolik ? `${o.sistolik} mmHg` : '-',
      o.diastolik ? `${o.diastolik} mmHg` : '-',
      o.nadi ? `${o.nadi} x/mt` : '-',
      o.laju_pernafasan ? `${o.laju_pernafasan} x/mt` : '-',
      o.spo2 ? `${o.spo2}%` : '-',
      o.suhu ? `${o.suhu} C` : '-',
      o.jam_pemeriksaan || '-',
    ]),
    'Belum ada observasi tanda vital',
  );

  // ── 10. PEMBERIAN OBAT ──
  sectionHeader('PEMBERIAN OBAT');
  drawDataTable(
    [
      { label: 'No', widthPct: 7, align: 'center' },
      { label: 'Cairan / Obat', widthPct: 48, align: 'left' },
      { label: 'Waktu Pemberian', widthPct: 23, align: 'center' },
      { label: 'Jumlah', widthPct: 22, align: 'center' },
    ],
    (data.pemberian_obat || []).map((o, i) => [
      String(i + 1),
      o.obat || '-',
      o.waktu || '-',
      `${o.jumlah || '-'}${o.satuan ? ` ${o.satuan}` : ''}`,
    ]),
    'Tidak ada pemberian cairan/obat tambahan',
  );

  // ── 11. CATATAN ──
  sectionHeader('CATATAN');
  kvFullRow('Tanggal Anestesi', fmtTglIndo(data.tanggal_anestesi), { labelW: 96 });
  kvPairRow(
    { label: 'Mulai Anestesi', value: data.mulai_anestesi || '-' },
    { label: 'Selesai Anestesi', value: data.selesai_anestesi || '-' },
    { labelW: 96 },
  );
  kvFullRow('Jumlah Pendarahan', data.jumlah_pendarahan || '- cc', { labelW: 96 });
  kvFullRow('Catatan', data.catatan || '-', { labelW: 96, minH: 28 });

  // ── 12. BLOK TANDA TANGAN + QR CODE (pola persetujuanUmumPdf.ts & hasilRadiologiPdf.ts) ──
  const signBlockH = 112;
  ensureSpace(signBlockH + 12);
  y -= 12;

  const kota = settings.kota_rs || 'Sigli';
  const namaPenandatangan = data.dokter_anestesi || data.dokter_bedah || '-';
  const idPenandatangan = data.kd_dokter_anestesi || data.kd_dokter_bedah || '-';
  const tglTtdStr = fmtTglIndo(data.tanggal_anestesi);
  const fingerText =
    `Dikeluarkan di ${settings.nama_instansi || 'Rumah Sakit'}, Kabupaten/Kota ${kota}\n` +
    `Ditandatangani secara elektronik oleh ${namaPenandatangan}\n` +
    `ID ${idPenandatangan}\n` +
    `${tglTtdStr}`;

  let qrImg: PDFImage | null = null;
  try {
    const qrUrl = await QRCode.toDataURL(fingerText, { width: 160, margin: 1 });
    qrImg = await pdf.embedPng(Uint8Array.from(atob(qrUrl.split(',')[1]), (c) => c.charCodeAt(0)));
  } catch { /* lanjut tanpa QR */ }

  const signCenterX = tableX + tableWidth - 95;
  const drawCenterAt = (txt: string, cx: number, yy: number, size = 8.5, f: PDFFont = font) => {
    const a = aman(txt);
    page.drawText(a, { x: cx - f.widthOfTextAtSize(a, size) / 2, y: yy, size, font: f, color: TEXT_DARK });
  };

  drawCenterAt(`${kota}, ${tglTtdStr}`, signCenterX, y - 10, 8.5);
  drawCenterAt('Dokter Anestesi', signCenterX, y - 22, 8.5, bold);
  const qrSize = 58;
  if (qrImg) {
    page.drawImage(qrImg, { x: signCenterX - qrSize / 2, y: y - 28 - qrSize, width: qrSize, height: qrSize });
  }
  drawCenterAt(namaPenandatangan, signCenterX, y - 28 - qrSize - 12, 8.5, bold);

  // ── Footer tiap halaman ──
  const pages = pdf.getPages();
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: margin, y: 28 },
      end: { x: pageWidth - margin, y: 28 },
      thickness: 0.5,
      color: rgb(0.75, 0.75, 0.75),
    });
    const leftFoot = aman(`Dokumen Laporan Anestesi Elektronik  ·  No. Rawat: ${patient.no_rawat || '-'}`);
    const rightFoot = `Hal. ${idx + 1} / ${pages.length}`;
    p.drawText(leftFoot, { x: margin, y: 17, size: 7.5, font, color: TEXT_MUTED });
    p.drawText(rightFoot, {
      x: pageWidth - margin - font.widthOfTextAtSize(rightFoot, 7.5),
      y: 17,
      size: 7.5,
      font,
      color: TEXT_MUTED,
    });
  });

  return pdf.save();
}
