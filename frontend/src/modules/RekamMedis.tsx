import React from 'react';
import { LaporanTriaseView } from './LaporanTriase';

// ============================================================================
// RekamMedis.tsx — Modul Pengelolaan Rekam Medis & Dokumentasi.
// Menggunakan shell sidebar fullscreen (pola sama dgn Casemix.tsx /
// Kepegawaian.tsx) dengan tampilan modern & profesional:
//   - Laporan Data Triase (AKTIF — LaporanTriaseView)
//   - Modul pengelolaan & pelaporan RM lainnya (SHRS/SHRI, Indikator Mutu
//     BOR/AVLOS/TOI/BTO, 10 Besar Penyakit, Laporan RL Kemenkes, KLPCM,
//     Coding ICD-10/ICD-9, Tracking Berkas RM, Retensi & Pemusnahan,
//     Pelepasan Informasi Medis) ditandai "Dalam Proses Pengembangan".
// ============================================================================

type RekamMedisViewProps = {
  onBack: () => void;
};

type RekamMedisTab =
  | 'laporan-triase'
  | 'sensus-harian'
  | 'indikator-mutu'
  | 'sepuluh-besar-penyakit'
  | 'laporan-rl'
  | 'klpcm'
  | 'coding-icd'
  | 'tracking-berkas'
  | 'retensi-rm'
  | 'pelepasan-informasi';

type MenuSpec = {
  key: RekamMedisTab;
  label: string;
  group: 'laporan' | 'pengelolaan';
  ready?: boolean;
  description: string;
  plannedFeatures: string[];
  icon: React.ReactNode;
};

const MENU_ITEMS: MenuSpec[] = [
  {
    key: 'laporan-triase',
    label: 'Laporan Data Triase',
    group: 'laporan',
    ready: true,
    description: 'Rekap jumlah pasien triase IGD: Primer (Skala 1–2: Merah & Oranye) dan Sekunder (Skala 3–5: Kuning, Hijau, Putih/Hitam).',
    plannedFeatures: [],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    key: 'sensus-harian',
    label: 'Sensus Harian (SHRI)',
    group: 'laporan',
    description: 'Pencatatan harian pasien masuk, keluar hidup/meninggal, pindahan antar bangsal, dan sisa pasien dirawat.',
    plannedFeatures: [
      'Rekap pasien masuk, keluar, dan pindah bangsal per tanggal',
      'Perhitungan hari perawatan & lama dirawat per kelas perawatan',
      'Export rekap Sensus Harian Rawat Inap ke Excel & cetak A4',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    key: 'indikator-mutu',
    label: 'BOR / AVLOS / TOI / BTO',
    group: 'laporan',
    description: 'Perhitungan otomatis indikator efisiensi pelayanan rawat inap rumah sakit dan grafik Barber-Johnson.',
    plannedFeatures: [
      'Kalkulasi BOR, AVLOS, TOI, BTO, NDR, dan GDR per periode & bangsal',
      'Visualisasi grafik Barber-Johnson otomatis',
      'Perbandingan tren bulanan & tahunan terhadap standar Depkes',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    key: 'sepuluh-besar-penyakit',
    label: '10 Besar Penyakit',
    group: 'laporan',
    description: 'Analisis peringkat diagnosa ICD-10 dan tindakan ICD-9 CM terbanyak di IGD, Rawat Jalan, dan Rawat Inap.',
    plannedFeatures: [
      'Peringkat 10 besar diagnosa utama/sekunder (ICD-10) per unit pelayanan',
      'Breakdown berdasarkan jenis kelamin, kelompok umur, dan cara bayar',
      'Export laporan siap kirim untuk evaluasi manajemen & dinas kesehatan',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
  {
    key: 'laporan-rl',
    label: 'Laporan RL Kemenkes',
    group: 'laporan',
    description: 'Penyusunan laporan berkala SIRS Online Kemenkes (RL 1 s/d RL 5) terintegrasi langsung dengan data SIMRS.',
    plannedFeatures: [
      'Generator RL 3 (Pelayanan), RL 4 (Morbiditas/Mortalitas), dan RL 5 (Kunjungan)',
      'Validasi kelengkapan data sebelum ekspor format SIRS Kemenkes',
      'Arsip riwayat pelaporan bulanan & tahunan',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    key: 'klpcm',
    label: 'Kelengkapan RM (KLPCM)',
    group: 'pengelolaan',
    description: 'Audit kelengkapan pengisian dokumen rekam medis (Triase, Asesmen Awal, CPPT, Resume Medis, General Consent).',
    plannedFeatures: [
      'Checklist kelengkapan formulir wajib per kunjungan IGD, Ralan, dan Ranap',
      'Monitoring batas waktu pengisian 1×24 jam / 2×24 jam per DPJP',
      'Rekap persentase kelengkapan RM untuk indikator mutu akreditasi',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    key: 'coding-icd',
    label: 'Verifikasi Coding ICD',
    group: 'pengelolaan',
    description: 'Daftar kunjungan yang belum dikoding atau perlu verifikasi ketepatan kode ICD-10 & ICD-9 CM oleh koder RM.',
    plannedFeatures: [
      'Antrean verifikasi coding diagnosa & prosedur pasien pulang',
      'Filter kunjungan yang belum memiliki kode ICD-10 / ICD-9 CM',
      'Sinkronisasi langsung dengan modul Casemix & Klaim INA-CBG',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  {
    key: 'tracking-berkas',
    label: 'Peminjaman & Tracking',
    group: 'pengelolaan',
    description: 'Pelacakan peminjaman, distribusi, dan pengembalian berkas rekam medis fisik maupun akses arsip digital.',
    plannedFeatures: [
      'Catat peminjaman & pengembalian berkas RM antar unit / poli / dokter',
      'Notifikasi keterlambatan pengembalian berkas rekam medis',
      'Riwayat log akses dan distribusi per nomor rekam medis',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    key: 'retensi-rm',
    label: 'Retensi & Pemusnahan',
    group: 'pengelolaan',
    description: 'Identifikasi rekam medis inaktif berdasarkan jadwal retensi sesuai Permenkes untuk alih media atau pemusnahan.',
    plannedFeatures: [
      'Deteksi otomatis berkas pasien inaktif (> 5 tahun kunjungan terakhir)',
      'Daftar nilai guna rekam medis & berita acara pemusnahan',
      'Status alih media digital dan pengarsipan permanen',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="21 8 21 21 3 21 3 8" />
        <rect x="1" y="3" width="22" height="5" />
        <line x1="10" y1="12" x2="14" y2="12" />
      </svg>
    ),
  },
  {
    key: 'pelepasan-informasi',
    label: 'Surat & Pelepasan Info',
    group: 'pengelolaan',
    description: 'Pengelolaan permintaan salinan resume medis, surat keterangan medis, klaim asuransi swasta, dan visum.',
    plannedFeatures: [
      'Registrasi & verifikasi persetujuan pelepasan informasi medis pasien',
      'Penerbitan surat keterangan medis, kelahiran, kematian, dan resume',
      'Log serah terima dokumen rahasia medis',
    ],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
];

const DevelopmentPlaceholder: React.FC<{ item: MenuSpec; onGoToTriase: () => void }> = ({ item, onGoToTriase }) => (
  <div style={{ maxWidth: 680, margin: '36px auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
    <div style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #EBFAED 100%)', border: '1px solid #cbd5e1', borderRadius: 18, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: '#04C99E', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px rgba(4,201,158,0.28)' }}>
          {item.icon}
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 999, background: '#fffbeb', border: '1px solid #fde68a', color: '#b45309', fontSize: 12, fontWeight: 600 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#f59e0b' }} />
          Dalam Proses Pengembangan
        </span>
      </div>

      <div>
        <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a' }}>{item.label}</h3>
        <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#475569', lineHeight: 1.6 }}>{item.description}</p>
      </div>

      {item.plannedFeatures.length > 0 && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 10 }}>
            Rencana Fitur yang Disiapkan
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {item.plannedFeatures.map((feat, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#334155', lineHeight: 1.5 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#04C99E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: 2, flexShrink: 0 }}>
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
        <span style={{ fontSize: 12, color: '#64748b' }}>
          Modul ini dijadwalkan pada tahap pengembangan Rekam Medis berikutnya.
        </span>
        <button
          type="button"
          onClick={onGoToTriase}
          style={{
            padding: '8px 16px', borderRadius: 10, border: 'none',
            background: '#04C99E', color: '#ffffff', cursor: 'pointer', fontSize: 12.5, fontWeight: 600,
            display: 'inline-flex', alignItems: 'center', gap: 6,
          }}
        >
          Buka Laporan Data Triase
        </button>
      </div>
    </div>
  </div>
);

export const RekamMedisView: React.FC<RekamMedisViewProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = React.useState<RekamMedisTab>('laporan-triase');
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  const activeItem = MENU_ITEMS.find((m) => m.key === activeTab) || MENU_ITEMS[0];
  const laporanItems = MENU_ITEMS.filter((m) => m.group === 'laporan');
  const pengelolaanItems = MENU_ITEMS.filter((m) => m.group === 'pengelolaan');

  const renderNavButton = (item: MenuSpec) => {
    const active = activeTab === item.key;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => setActiveTab(item.key)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          width: '100%',
          padding: '9px 12px',
          borderRadius: 11,
          border: 'none',
          background: active ? '#04C99E' : 'transparent',
          color: active ? '#ffffff' : '#475569',
          fontWeight: active ? 600 : 500,
          fontSize: 12.5,
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'background 0.15s ease, color 0.15s ease',
        }}
        onMouseEnter={(e) => {
          if (!active) e.currentTarget.style.background = '#F4FBF8';
        }}
        onMouseLeave={(e) => {
          if (!active) e.currentTarget.style.background = 'transparent';
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          <span style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>{item.icon}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
        </span>
        {item.ready ? (
          <span style={{
            fontSize: 9.5, fontWeight: 700, padding: '2px 6px', borderRadius: 999, flexShrink: 0,
            background: active ? 'rgba(255,255,255,0.24)' : '#EBFAED',
            color: active ? '#ffffff' : '#04B58E',
          }}>
            Aktif
          </span>
        ) : (
          <span style={{
            fontSize: 9.5, fontWeight: 600, padding: '2px 6px', borderRadius: 999, flexShrink: 0,
            background: active ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
            color: active ? '#ffffff' : '#94a3b8',
          }}>
            Segera
          </span>
        )}
      </button>
    );
  };

  return (
    <section
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#f1f5f9',
        padding: 16,
        display: 'flex',
        gap: 16,
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      {/* Sidebar */}
      {!sidebarCollapsed && (
        <aside
          style={{
            width: 264,
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 20,
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0,
            padding: 14,
            boxSizing: 'border-box',
            boxShadow: '0 8px 24px rgba(15,23,42,0.06)',
          }}
        >
          {/* Module Brand */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '6px 6px 16px', borderBottom: '1px solid #f1f5f9', marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'linear-gradient(135deg, #04C99E 0%, #04B58E 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', flexShrink: 0, boxShadow: '0 6px 14px rgba(4,201,158,0.28)' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#0f172a', fontSize: 15, fontWeight: 700, letterSpacing: '-0.2px' }}>Rekam Medis</div>
              <div style={{ color: '#64748b', fontSize: 11 }}>Dokumentasi & Pelaporan RM</div>
            </div>
          </div>

          {/* Navigation Groups */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 2 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.6px', textTransform: 'uppercase', padding: '0 10px 6px' }}>
                Laporan & Analitik
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {laporanItems.map(renderNavButton)}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.6px', textTransform: 'uppercase', padding: '0 10px 6px' }}>
                Pengelolaan Rekam Medis
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {pengelolaanItems.map(renderNavButton)}
              </div>
            </div>
          </nav>

          {/* Footer Note */}
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10, marginTop: 8, fontSize: 11, color: '#64748b', paddingLeft: 6, paddingRight: 6 }}>
            SIMRS Khanza Web · Unit RM
          </div>
        </aside>
      )}

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        {/* Top Bar */}
        <div style={{ padding: '2px 4px 14px', flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
              style={{
                width: 32, height: 32, borderRadius: 8, border: '1px solid #cbd5e1',
                background: '#ffffff', color: '#334155', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onBack}
              title="Kembali ke Menu Utama"
              style={{
                width: 32, height: 32, borderRadius: 8, border: '1px solid #cbd5e1',
                background: '#ffffff', color: '#334155', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5" />
                <path d="M12 19l-7-7 7-7" />
              </svg>
            </button>
            <div style={{ fontSize: 13, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: '#0f172a', fontWeight: 700 }}>Rekam Medis</span>
              <span>/</span>
              <span style={{ color: '#04B58E', fontWeight: 600 }}>{activeItem.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            style={{
              padding: '8px 15px', borderRadius: 10, border: '1px solid #cbd5e1',
              background: '#ffffff', color: '#0f172a', cursor: 'pointer', fontSize: 12.5, fontWeight: 600,
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}
          >
            Kembali ke Menu Utama
          </button>
        </div>

        {/* Content Surface */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: 22,
            background: '#ffffff',
            borderRadius: 20,
            border: '1px solid #e2e8f0',
            boxShadow: '0 8px 24px rgba(15,23,42,0.05)',
          }}
        >
          {activeTab === 'laporan-triase' ? (
            <LaporanTriaseView />
          ) : (
            <DevelopmentPlaceholder item={activeItem} onGoToTriase={() => setActiveTab('laporan-triase')} />
          )}
        </div>
      </div>
    </section>
  );
};
