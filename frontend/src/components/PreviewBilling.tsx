import React from 'react';
import * as XLSX from 'xlsx';

type PreviewBillingProps = {
  noRawat: string;
  onClose: () => void;
};

type BillingRow = {
  no: string;
  nm_perawatan: string;
  pemisah: string;
  biaya: number;
  jumlah: number;
  tambahan: number;
  totalbiaya: number;
};

// Format angka ala Khanza (Valid.SetAngka) — pemisah ribuan koma, tanpa desimal.
const formatAngka = (n: number): string => Math.round(n || 0).toLocaleString('en-US');

export const PreviewBilling: React.FC<PreviewBillingProps> = ({ noRawat, onClose }) => {
  const [rows, setRows] = React.useState<BillingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    const load = async () => {
      if (!noRawat) {
        setError('No. Rawat tidak lengkap');
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`/api/billing-preview/${noRawat}`);
        if (!res.ok) throw new Error('Gagal memuat data billing');
        const data = await res.json();
        setRows(Array.isArray(data) ? data : []);
      } catch (err: any) {
        setError(err.message || 'Gagal memuat data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [noRawat]);

  const total = rows.reduce((sum, r) => sum + (r.totalbiaya || 0), 0);

  // Cetak — buka jendela baru berisi kop + tabel yang sama persis (row info,
  // subtotal, item) lalu panggil print bawaan browser, supaya tidak perlu
  // menambah CSS @media print global yang bisa mempengaruhi halaman lain.
  // Ukuran kertas/font/kop mengikuti CETAK_STANDAR.md.
  const handleCetak = async () => {
    const printWindow = window.open('', '_blank', 'width=900,height=1000');
    if (!printWindow) return;

    let settings = { nama_instansi: '', alamat: '', logo_url: '', kota_rs: '', kontak: '', email_rs: '' };
    try {
      const res = await fetch('/api/admin/settings');
      if (res.ok) settings = await res.json();
    } catch { /* lanjut cetak tanpa kop lengkap */ }

    const logoSrc = settings.logo_url
      ? (settings.logo_url.startsWith('/') ? `${window.location.origin}${settings.logo_url}` : settings.logo_url)
      : '';
    const kontakEmail = [settings.kontak, settings.email_rs ? `E-mail : ${settings.email_rs}` : '']
      .filter(Boolean).join('<br/>');

    const rowsHtml = rows.map((row, index) => {
      const noTrim = (row.no || '').trim();
      const namaTrim = (row.nm_perawatan || '').trim();

      if (index < 6) {
        return `<tr><td width="20%">${noTrim}</td><td width="40%" colspan="5">${namaTrim}</td></tr>`;
      }

      if (noTrim === '' && row.biaya === 0) {
        const isTotal = namaTrim.startsWith('Total');
        return `<tr><td width="20%">${noTrim}</td><td width="40%" colspan="5" style="text-align:${isTotal ? 'right' : 'left'}">${namaTrim}</td></tr>`;
      }

      return `<tr>
        <td width="20%">${row.no}</td>
        <td width="48%">${row.nm_perawatan}</td>
        <td width="9%" style="text-align:right">${row.biaya === 0 ? '' : formatAngka(row.biaya)}</td>
        <td width="2%" style="text-align:right">${row.jumlah === 0 ? '' : formatAngka(row.jumlah)}</td>
        <td width="9%" style="text-align:right">${row.tambahan === 0 ? '' : formatAngka(row.tambahan)}</td>
        <td width="10%" style="text-align:right">${row.totalbiaya === 0 ? '' : formatAngka(row.totalbiaya)}</td>
      </tr>`;
    }).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>Preview Billing - ${noRawat}</title>
          <style>
            @page { size: 210mm 297mm; margin-top: 14px; }
            body { font-family: Tahoma, Arial, sans-serif; font-size: 11pt; padding: 0 16px 16px; color: #000; }
            table.tbl_form td { border: 0; vertical-align: middle; }
            hr { border: none; border-top: 1px solid #000; margin: 8px 0; }
            table.rincian { width: 100%; border-collapse: collapse; font-size: 8pt; margin-top: 10px; }
            table.rincian td { padding: 1px 4px; vertical-align: top; border-bottom: 1px solid #e0e0e0; }
            table.rincian tr.total td { font-weight: 700; background: #f3f4f6; border-top: 2px solid #333; }
            .rs-nama { font-size: 14pt; }
            .rs-alamat { font-size: 9pt; }
            .judul { font-size: 12pt; }
          </style>
        </head>
        <body>
          <table width="100%" align="center" border="0" class="tbl_form" cellspacing="0" cellpadding="0">
            <tr>
              <td width="15%">${logoSrc ? `<img width="65" height="65" src="${logoSrc}" />` : ''}</td>
              <td width="70%">
                <center>
                  <div class="rs-nama">${settings.nama_instansi}</div>
                  <div class="rs-alamat">${settings.alamat}${kontakEmail ? `<br/>${kontakEmail}` : ''}</div>
                </center>
              </td>
              <td width="15%"></td>
            </tr>
          </table>
          <hr/>
          <center><div class="judul">PREVIEW BILLING</div></center>

          <table class="rincian">
            <tbody>
              ${rowsHtml}
              <tr class="total">
                <td width="20%">TOTAL BIAYA</td>
                <td width="40%" colspan="5" style="text-align:right">${formatAngka(total)}</td>
              </tr>
            </tbody>
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.onload = () => printWindow.print();
  };

  // Export Excel — file .xlsx asli (SheetJS, pola sama dgn export Klaim
  // INACBG): judul + identitas pasien, lalu tabel rincian berkolom
  // Keterangan | Item | Tarif | Jml | Tambahan | Total. Angka disimpan sbg
  // ANGKA (format #,##0) supaya bisa dijumlah/diolah di Excel, bukan teks.
  const handleExportExcel = async () => {
    let namaInstansi = '';
    try {
      const res = await fetch('/api/admin/settings');
      if (res.ok) namaInstansi = (await res.json())?.nama_instansi || '';
    } catch { /* tanpa nama instansi */ }

    const bersih = (v: string) => (v || '').trim().replace(/^:\s*/, '').replace(/^:$/, '');
    const aoa: (string | number)[][] = [];
    const angkaSel: [number, number][] = []; // [baris, kolom] sel angka

    if (namaInstansi) aoa.push([namaInstansi]);
    aoa.push(['PREVIEW BILLING']);
    aoa.push(['No. Rawat', noRawat]);
    rows.slice(0, 6).forEach((r) => aoa.push([(r.no || '').trim(), bersih(r.nm_perawatan)]));
    aoa.push([]);
    aoa.push(['Keterangan', 'Item', 'Tarif', 'Jml', 'Tambahan', 'Total']);
    const barisHeader = aoa.length - 1;

    rows.slice(6).forEach((row) => {
      const noTrim = (row.no || '').trim();
      const namaTrim = (row.nm_perawatan || '').trim();
      if (noTrim === '' && row.biaya === 0 && row.totalbiaya === 0) {
        // Baris subtotal "Total X : 1,234" → label di Item, angka di Total.
        const m = namaTrim.match(/^(Total[^:]*):\s*(-?[\d,.]+)\s*$/);
        if (m) {
          aoa.push(['', m[1].trim(), '', '', '', Number(m[2].replace(/,/g, '')) || 0]);
          angkaSel.push([aoa.length - 1, 5]);
        } else if (namaTrim) {
          aoa.push(['', namaTrim]);
        }
        return;
      }
      if (noTrim && row.biaya === 0 && row.totalbiaya === 0) {
        // Judul bagian, mis. "1. Pemeriksaan Lab".
        aoa.push([noTrim, bersih(namaTrim)]);
        return;
      }
      aoa.push([noTrim, namaTrim, row.biaya || 0, row.jumlah || 0, row.tambahan || 0, row.totalbiaya || 0]);
      for (const c of [2, 3, 4, 5]) angkaSel.push([aoa.length - 1, c]);
    });
    aoa.push([]);
    aoa.push(['TOTAL BIAYA', '', '', '', '', total]);
    angkaSel.push([aoa.length - 1, 5]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    angkaSel.forEach(([r, c]) => {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (ws[ref] && typeof ws[ref].v === 'number') ws[ref].z = '#,##0';
    });
    // Teks identitas (No.RM dsb.) dipaksa string supaya nol di depan tidak hilang.
    for (let r = 0; r < barisHeader; r++) {
      const ref = XLSX.utils.encode_cell({ r, c: 1 });
      if (ws[ref]) { ws[ref].t = 's'; ws[ref].z = '@'; }
    }
    ws['!cols'] = [{ wch: 26 }, { wch: 48 }, { wch: 14 }, { wch: 7 }, { wch: 12 }, { wch: 16 }];
    ws['!merges'] = (namaInstansi ? [0, 1] : [0]).map((r) => ({ s: { r, c: 0 }, e: { r, c: 5 } }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Billing');
    const nama = bersih(rows[3]?.nm_perawatan || '').replace(/\s*\(.*\)\s*$/, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
    XLSX.writeFile(wb, `Billing_${noRawat.replace(/\//g, '-')}${nama ? `_${nama}` : ''}.xlsx`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#F3F4F6',
          borderRadius: 20,
          padding: '35px 8px 8px 8px',
          position: 'relative',
          maxWidth: 800,
          width: '85%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            position: 'absolute',
            top: 0, left: 0, right: 0,
            padding: '8px 16px 8px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ color: '#000000', fontSize: 13, fontWeight: 400 }}>Preview Billing</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={loading || !!error || rows.length === 0}
              title="Export Excel"
              style={{
                height: 26,
                padding: '0 8px',
                borderRadius: 6,
                border: '1px solid #d1d5db',
                background: '#ffffff',
                color: '#15803d',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 11.5,
                fontWeight: 600,
                cursor: loading || !!error || rows.length === 0 ? 'default' : 'pointer',
                opacity: loading || !!error || rows.length === 0 ? 0.5 : 1,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <path d="M8 13l4 5M12 13l-4 5"></path>
              </svg>
              Excel
            </button>
            <button
              type="button"
              onClick={handleCetak}
              disabled={loading || !!error || rows.length === 0}
              title="Cetak"
              style={{
                width: 26,
                height: 26,
                padding: 0,
                borderRadius: 6,
                border: '1px solid #d1d5db',
                background: '#ffffff',
                color: '#374151',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: loading || !!error || rows.length === 0 ? 'default' : 'pointer',
                opacity: loading || !!error || rows.length === 0 ? 0.5 : 1,
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                <rect x="6" y="14" width="12" height="8"></rect>
              </svg>
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'transparent', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6b7280', padding: 0, lineHeight: 1 }}
            >
              &times;
            </button>
          </div>
        </div>

        {/* White Card Content */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: 16,
            border: '1px solid #d1d5db',
            padding: 12,
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
            fontFamily: 'Tahoma, Arial, sans-serif',
          }}
        >
          {loading && <div style={{ textAlign: 'center', padding: 40, color: '#6b7280', fontSize: 12 }}>Memuat...</div>}
          {error && <div style={{ color: '#dc2626', padding: 12, fontSize: 12 }}>{error}</div>}

          {!loading && !error && rows.length === 0 && (
            <div style={{ textAlign: 'center', padding: 20, color: '#9ca3af', fontSize: 12 }}>
              Tidak ada data billing untuk nomor rawat: {noRawat}
            </div>
          )}

          {!loading && !error && rows.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <tbody>
                {rows.map((row, index) => {
                  const noTrim = (row.no || '').trim();
                  const namaTrim = (row.nm_perawatan || '').trim();

                  if (index < 6) {
                    return (
                      <tr key={index}>
                        <td style={tdStyle} width="20%">{noTrim}</td>
                        <td style={tdStyle} width="40%" colSpan={5}>{namaTrim}</td>
                      </tr>
                    );
                  }

                  if (noTrim === '' && row.biaya === 0) {
                    const isTotal = namaTrim.startsWith('Total');
                    return (
                      <tr key={index}>
                        <td style={tdStyle} width="20%">{noTrim}</td>
                        <td style={{ ...tdStyle, textAlign: isTotal ? 'right' : 'left' }} colSpan={5}>{namaTrim}</td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={index}>
                      <td style={tdStyle} width="20%">{row.no}</td>
                      <td style={tdStyle} width="48%">{row.nm_perawatan}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }} width="9%">{row.biaya === 0 ? '' : formatAngka(row.biaya)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }} width="2%">{row.jumlah === 0 ? '' : formatAngka(row.jumlah)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }} width="9%">{row.tambahan === 0 ? '' : formatAngka(row.tambahan)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }} width="10%">{row.totalbiaya === 0 ? '' : formatAngka(row.totalbiaya)}</td>
                    </tr>
                  );
                })}
                <tr style={totalRowStyle}>
                  <td style={{ ...tdStyle, fontWeight: 700, fontSize: 13 }} width="20%">TOTAL BIAYA</td>
                  <td style={{ ...tdStyle, fontWeight: 700, fontSize: 13 }}>:</td>
                  <td style={{ ...tdStyle, fontWeight: 700, fontSize: 13, textAlign: 'right' }} colSpan={4}>{formatAngka(total)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

const tdStyle: React.CSSProperties = {
  padding: 4,
  borderBottom: '1px solid #e0e0e0',
  fontSize: 12,
};

const totalRowStyle: React.CSSProperties = {
  background: '#f3f4f6',
  borderTop: '2px solid #333',
};
