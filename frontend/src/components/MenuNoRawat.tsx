import React from 'react';
import Swal from 'sweetalert2';
import { ModalPersetujuanUmum } from './ModalPersetujuanUmum';
import { ModalRingkasanMasukKeluar } from './ModalRingkasanMasukKeluar';

// MenuNoRawat — tombol No. Rawat + menu dokumen HPK/KE (Persetujuan Umum,
// Ringkasan Masuk Keluar, dst). Dipakai Pendaftaran (Registrasi.tsx) & IGD
// (IGDK.tsx) supaya isi menu cukup dirawat di SATU tempat. `aksiAtas` =
// item tambahan di paling atas menu (mis. "Pemeriksaan IGD" di menu IGD).

// Menu dokumen dari tombol No. Rawat — kelompok HPK/KE (Hak Pasien,
// Komunikasi & Edukasi; standar akreditasi RS, padanan menu SIMRS Khanza).
// Fitur per item BELUM dibuat — klik menampilkan info "segera tersedia".
export const MENU_HPK: { judul: string; warna: string; ikon: React.ReactNode; item: string[] }[] = [
  {
    judul: 'Persetujuan', warna: '#0B5149',
    ikon: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    item: ['Persetujuan Umum', 'Persetujuan/Penolakan Tindakan + template', 'Pernyataan Pasien Umum', 'Persetujuan Pemeriksaan HIV'],
  },
  {
    judul: 'Pilihan & keputusan pasien', warna: '#16A085',
    ikon: <><circle cx="9" cy="7" r="4" /><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" /><polyline points="16 11 18 13 22 9" /></>,
    item: ['Surat Pernyataan Memilih DPJP', 'Surat Permintaan Second Opinion', 'Penolakan Anjuran Medis', 'Pulang Atas Permintaan Sendiri'],
  },
  {
    judul: 'Perlindungan & privasi', warna: '#5B7A99',
    ikon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    item: ['Surat Permohonan Privasi', 'Permintaan Perlindungan Diri Dari Kekerasan', 'Persetujuan Bimbingan Rohani & Mental', 'Surat Penolakan Resusitasi'],
  },
  {
    judul: 'Penundaan & keluhan', warna: '#E8704F',
    ikon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
    item: ['Persetujuan Penundaan Pelayanan', 'Surat Bersedia Menunggu Di IGD/UGD', 'Pengaduan/Chat', 'Serah Terima Anggota Tubuh/Barang'],
  },
  {
    judul: 'Edukasi terintegrasi', warna: '#0B5149',
    ikon: <><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></>,
    item: ['Pelaksanaan Informasi & Edukasi', 'Master Template Informasi & Edukasi', 'Edukasi Pasien & Keluarga Rawat Jalan'],
  },
  {
    judul: 'Informasi kepada pasien', warna: '#16A085',
    ikon: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>,
    item: ['KIP Pasien Ralan & Ranap', 'Perkiraan Biaya Ranap', 'Pengumuman E-Pasien'],
  },
  {
    judul: 'Laporan dan Surat', warna: '#5B7A99',
    ikon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></>,
    item: ['Ringkasan Masuk Keluar'],
  },
];

type AksiAtas = { label: string; onClick: () => void };
type Props = { noRawat: string; namaPasien: string; aksiAtas?: AksiAtas[] };

export const MenuNoRawat: React.FC<Props> = ({ noRawat, namaPasien, aksiAtas }) => {
  const [pos, setPos] = React.useState<{ top: number; left: number; alignBottom: boolean } | null>(null);
  const [persetujuan, setPersetujuan] = React.useState(false);
  const [ringkasanMk, setRingkasanMk] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const buka = !!pos;

  React.useEffect(() => {
    if (!buka) return;
    const tutup = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || btnRef.current?.contains(t)) return;
      setPos(null);
    };
    document.addEventListener('mousedown', tutup);
    return () => document.removeEventListener('mousedown', tutup);
  }, [buka]);

  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '7px 12px 7px 42px', border: 'none', background: 'transparent', color: '#374151', fontSize: 12, textAlign: 'left', cursor: 'pointer' };
  const hoverOn = (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = '#EBFAED'; e.currentTarget.style.color = '#04B58E'; };
  const hoverOff = (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#374151'; };

  const pilih = (nama: string) => {
    setPos(null);
    if (nama === 'Persetujuan Umum') { setPersetujuan(true); return; }
    if (nama === 'Ringkasan Masuk Keluar') { setRingkasanMk(true); return; }
    Swal.fire({ icon: 'info', title: nama, text: `Fitur ${nama} untuk pasien ${namaPasien} akan segera tersedia`, confirmButtonText: 'OK', confirmButtonColor: '#04C99E' });
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (buka) { setPos(null); return; }
          const rect = e.currentTarget.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          setPos(spaceBelow < 350
            ? { top: rect.bottom, left: rect.right + 8, alignBottom: true }
            : { top: rect.top, left: rect.right + 8, alignBottom: false });
        }}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 2, border: 'none', background: buka ? '#EA580C' : '#04C99E', color: '#ffffff', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer' }}
        onMouseEnter={(e) => { if (!buka) e.currentTarget.style.background = '#04B58E'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = buka ? '#EA580C' : '#04C99E'; }}
      >
        {noRawat}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {buka ? <polyline points="9 18 15 12 9 6"></polyline> : <polyline points="6 9 12 15 18 9"></polyline>}
        </svg>
      </button>
      {pos && (
        <div
          ref={ref}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed', top: pos.top, left: pos.left,
            transform: pos.alignBottom ? 'translateY(-100%)' : 'none',
            background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 2,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 9999, width: 320,
            maxHeight: 'min(70vh, 560px)', overflowY: 'auto',
          }}
        >
          {aksiAtas && aksiAtas.length > 0 && (
            <div style={{ padding: '6px 0', borderBottom: '1px solid #f3f4f6' }}>
              {aksiAtas.map((a) => (
                <button key={a.label} type="button" onClick={() => { setPos(null); a.onClick(); }}
                  style={{ ...itemStyle, padding: '8px 12px', fontWeight: 600, color: '#04B58E' }}
                  onMouseEnter={hoverOn} onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#04B58E'; }}>
                  <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#04C99E', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
                  </span>
                  {a.label}
                </button>
              ))}
            </div>
          )}
          {MENU_HPK.map((grup, gi) => (
            <div key={grup.judul} style={{ borderTop: gi ? '1px solid #f3f4f6' : 'none', padding: '6px 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px 6px' }}>
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: grup.warna, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{grup.ikon}</svg>
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#0B5149' }}>{grup.judul}</span>
              </div>
              {grup.item.map((nama) => (
                <button key={nama} type="button" onClick={() => pilih(nama)} style={itemStyle} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#16A085', flexShrink: 0 }} />
                  <span>{nama}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {persetujuan && <ModalPersetujuanUmum noRawat={noRawat} onClose={() => setPersetujuan(false)} />}
      {ringkasanMk && <ModalRingkasanMasukKeluar noRawat={noRawat} onClose={() => setRingkasanMk(false)} />}
    </>
  );
};
