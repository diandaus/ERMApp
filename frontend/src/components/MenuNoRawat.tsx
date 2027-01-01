import React from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { ModalPersetujuanUmum } from './ModalPersetujuanUmum';
import { ModalRingkasanMasukKeluar } from './ModalRingkasanMasukKeluar';

// MenuNoRawat — tombol No. Rawat + menu dokumen HPK/KE (Persetujuan Umum,
// Ringkasan Masuk Keluar, dst). Dipakai Pendaftaran (Registrasi.tsx) & IGD
// (IGDK.tsx) supaya isi menu cukup dirawat di SATU tempat. `aksiAtas` =
// item aksi klinis utama di paling atas menu (mis. "Pemeriksaan IGD").

export const MENU_HPK: { judul: string; ikon: React.ReactNode; item: string[] }[] = [
  {
    judul: 'Persetujuan',
    ikon: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    item: [
      'Persetujuan Umum',
      'Persetujuan / Penolakan Tindakan',
      'Pernyataan Pasien Umum',
      'Persetujuan Pemeriksaan HIV',
    ],
  },
  {
    judul: 'Pilihan & Keputusan Pasien',
    ikon: <><circle cx="9" cy="7" r="4" /><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" /><polyline points="16 11 18 13 22 9" /></>,
    item: [
      'Surat Pernyataan Memilih DPJP',
      'Surat Permintaan Second Opinion',
      'Penolakan Anjuran Medis',
      'Pulang Atas Permintaan Sendiri',
    ],
  },
  {
    judul: 'Perlindungan & Privasi',
    ikon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    item: [
      'Surat Permohonan Privasi',
      'Permintaan Perlindungan Diri Dari Kekerasan',
      'Persetujuan Bimbingan Rohani & Mental',
      'Surat Penolakan Resusitasi',
    ],
  },
  {
    judul: 'Penundaan & Keluhan',
    ikon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
    item: [
      'Persetujuan Penundaan Pelayanan',
      'Surat Bersedia Menunggu di IGD/UGD',
      'Pengaduan / Chat',
      'Serah Terima Anggota Tubuh / Barang',
    ],
  },
  {
    judul: 'Edukasi Terintegrasi',
    ikon: <><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></>,
    item: [
      'Pelaksanaan Informasi & Edukasi',
      'Master Template Informasi & Edukasi',
      'Edukasi Pasien & Keluarga Rawat Jalan',
    ],
  },
  {
    judul: 'Informasi Kepada Pasien',
    ikon: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>,
    item: [
      'KIP Pasien Ralan & Ranap',
      'Perkiraan Biaya Ranap',
      'Pengumuman E-Pasien',
    ],
  },
  {
    judul: 'Laporan & Surat',
    ikon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></>,
    item: ['Ringkasan Masuk Keluar'],
  },
];

type AksiAtas = { label: string; onClick: () => void };
type Props = { noRawat: string; namaPasien: string; noRm?: string; aksiAtas?: AksiAtas[] };

export const MenuNoRawat: React.FC<Props> = ({ noRawat, namaPasien, noRm, aksiAtas }) => {
  const [pos, setPos] = React.useState<{ top: number; left: number; openUp: boolean; maxH: number } | null>(null);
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPos(null);
    };
    document.addEventListener('mousedown', tutup);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', tutup);
      document.removeEventListener('keydown', onKey);
    };
  }, [buka]);

  const pilih = (nama: string) => {
    setPos(null);
    if (nama === 'Persetujuan Umum') { setPersetujuan(true); return; }
    if (nama === 'Ringkasan Masuk Keluar') { setRingkasanMk(true); return; }
    Swal.fire({
      icon: 'info',
      iconColor: '#04C99E',
      title: nama,
      text: `Fitur ${nama} untuk pasien ${namaPasien} akan segera tersedia.`,
      width: 380,
      confirmButtonText: 'OK',
      confirmButtonColor: '#04C99E',
    });
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title="Buka menu pemeriksaan & dokumen pasien"
        onClick={(e) => {
          e.stopPropagation();
          if (buka) { setPos(null); return; }
          const rect = e.currentTarget.getBoundingClientRect();
          const popoverW = Math.min(580, window.innerWidth - 24);
          const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverW - 12));
          const spaceBelow = window.innerHeight - rect.bottom - 16;
          const spaceAbove = rect.top - 16;
          const openUp = spaceBelow < 320 && spaceAbove > spaceBelow;
          const maxH = Math.max(240, Math.min(540, openUp ? spaceAbove : spaceBelow));
          setPos({
            top: openUp ? rect.top - 4 : rect.bottom + 4,
            left,
            openUp,
            maxH,
          });
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          height: 28,
          padding: '0 8px',
          borderRadius: 0,
          border: buka ? '1px solid #04C99E' : '1px solid #cbd5e1',
          background: buka ? '#EBFAED' : '#ffffff',
          color: buka ? '#047857' : '#0f172a',
          fontSize: 11.5,
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          transition: 'background 0.12s ease, border-color 0.12s ease, color 0.12s ease',
        }}
        onMouseEnter={(e) => {
          if (!buka) {
            e.currentTarget.style.background = '#F4FBF8';
            e.currentTarget.style.borderColor = '#04B58E';
            e.currentTarget.style.color = '#04B58E';
          }
        }}
        onMouseLeave={(e) => {
          if (!buka) {
            e.currentTarget.style.background = '#ffffff';
            e.currentTarget.style.borderColor = '#cbd5e1';
            e.currentTarget.style.color = '#0f172a';
          }
        }}
      >
        <span>{noRawat}</span>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {buka ? <polyline points="18 15 12 9 6 15"></polyline> : <polyline points="6 9 12 15 18 9"></polyline>}
        </svg>
      </button>

      {pos && createPortal(
        <div
          ref={ref}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            transform: pos.openUp ? 'translateY(-100%)' : 'none',
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 10px 28px rgba(15,23,42,0.16)',
            zIndex: 9999,
            width: 'min(580px, calc(100vw - 24px))',
            maxHeight: pos.maxH,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Grid 2 Kolom Dokumen HPK/KE — langsung ke daftar dokumen tanpa header duplikat */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              background: '#ffffff',
            }}
          >
            {MENU_HPK.map((grup, gi) => (
              <div
                key={grup.judul}
                style={{
                  padding: '10px 10px 8px',
                  borderBottom: '1px solid #f1f5f9',
                  borderRight: gi % 2 === 0 ? '1px solid #f1f5f9' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 6px 6px', color: '#0f172a' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#04B58E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    {grup.ikon}
                  </svg>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a' }}>{grup.judul}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {grup.item.map((nama) => (
                    <button
                      key={nama}
                      type="button"
                      onClick={() => pilih(nama)}
                      style={{
                        display: 'block',
                        width: '100%',
                        minHeight: 30,
                        padding: '6px 8px',
                        border: 'none',
                        borderRadius: 0,
                        background: 'transparent',
                        color: '#374151',
                        fontSize: 12,
                        lineHeight: 1.3,
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'background 0.1s ease, color 0.1s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#F4FBF8';
                        e.currentTarget.style.color = '#04B58E';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = '#374151';
                      }}
                    >
                      {nama}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}

      {persetujuan && <ModalPersetujuanUmum noRawat={noRawat} onClose={() => setPersetujuan(false)} />}
      {ringkasanMk && <ModalRingkasanMasukKeluar noRawat={noRawat} onClose={() => setRingkasanMk(false)} />}
    </>
  );
};
