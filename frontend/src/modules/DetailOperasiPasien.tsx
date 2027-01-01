import React from 'react';
import Swal from 'sweetalert2';
import { useMediaQuery } from '../hooks/useBreakpoint';
import { RiwayatModal } from '../components/RiwayatModal';
import { ModalInputLaporanAnestesi } from '../components/ModalInputLaporanAnestesi';
import { LaporanAnestesiDisplay } from '../utils/laporanAnestesiDisplay';
import { buildLaporanAnestesiPdf, type LaporanAnestesiRecord } from '../utils/laporanAnestesiPdf';
import type { BookingOperasiRow } from './JadwalOperasi';

// ============================================================================
// KAMAR OPERASI (OK) — Detail Operasi Pasien (PAB & SKP 4 — Anestesi & Bedah).
// Tata letak mengikuti PemeriksaanIGD.tsx secara ketat:
//   - Sidebar kiri 272px (permanen >=1366px, drawer di bawahnya) dengan banner
//     pasien cyan #00B3EB setinggi tepat 94px sejajar Header (52px) + Tab Bar
//     (42px), urutan Data Pasien lalu Detail Operasi, dan tombol aksi docked.
//   - Tab bar utama 4 fase PAB / SKP 4 (Pra-Operasi, Di Kamar Operasi,
//     Pasca-Operasi, Data Mutu Bedah) + sub-tab horizontal berisi seluruh
//     formulir klinis standar SIMRS Khanza & Akreditasi RS.
// ============================================================================

type PhaseKey = 'pra-operasi' | 'intra-operasi' | 'pasca-operasi' | 'mutu-bedah';

type SubMenuKey =
  // Pra-operasi
  | 'site-marking'
  | 'checklist-pre-op'
  | 'pengkajian-pre-op'
  | 'pengkajian-pre-anestesi'
  | 'checklist-kesiapan-anestesi'
  // Di kamar operasi
  | 'sign-in'
  | 'time-out'
  | 'sign-out'
  | 'catatan-anestesi'
  | 'laporan-anestesi'
  | 'observasi-ok'
  | 'laporan-operasi'
  // Pasca-operasi
  | 'pengkajian-paska-op'
  | 'checklist-post-op'
  | 'skor-pemulihan'
  // Data mutu bedah
  | 'kepatuhan-keselamatan'
  | 'jadwal-lama-operasi'
  | 'operasi-per-bulan';

type SubMenuDef = {
  key: SubMenuKey;
  phase: PhaseKey;
  label: string;
  shortLabel: string;
  standar: string;
  deskripsi: string;
  isLaporan?: boolean;
};

const PHASE_ORDER: PhaseKey[] = ['pra-operasi', 'intra-operasi', 'pasca-operasi', 'mutu-bedah'];

const PHASE_LABELS: Record<PhaseKey, string> = {
  'pra-operasi': 'PRA-OPERASI',
  'intra-operasi': 'DI KAMAR OPERASI',
  'pasca-operasi': 'PASCA-OPERASI',
  'mutu-bedah': 'DATA MUTU BEDAH',
};

const SUB_MENUS: SubMenuDef[] = [
  // ── Pra-operasi ──
  {
    key: 'site-marking',
    phase: 'pra-operasi',
    label: 'Site Marking',
    shortLabel: 'Site Marking',
    standar: 'SKP 4',
    deskripsi: 'Penandaan lokasi/sisi operasi oleh operator sebelum pasien dipindahkan ke kamar operasi.',
  },
  {
    key: 'checklist-pre-op',
    phase: 'pra-operasi',
    label: 'Check List Pre Operasi',
    shortLabel: 'Check List Pre Operasi',
    standar: 'PAB · SKP 4',
    deskripsi: 'Verifikasi kelengkapan identitas, informed consent, puasa, hasil penunjang, dan persiapan ruang rawat.',
  },
  {
    key: 'pengkajian-pre-op',
    phase: 'pra-operasi',
    label: 'Pengkajian Pre Operasi',
    shortLabel: 'Pengkajian Pre Operasi',
    standar: 'PAB 7',
    deskripsi: 'Pengkajian medis pra-bedah: ringkasan klinis, diagnosa pra-operasi, rencana tindakan, dan risiko.',
  },
  {
    key: 'pengkajian-pre-anestesi',
    phase: 'pra-operasi',
    label: 'Pengkajian Pre Anestesi & Pre Induksi',
    shortLabel: 'Pre Anestesi & Pre Induksi',
    standar: 'PAB 4 · PAB 5',
    deskripsi: 'Evaluasi pra-anestesi (status fisik ASA, jalan napas Mallampati, riwayat alergi/anestesi) dan asesmen pra-induksi.',
  },
  {
    key: 'checklist-kesiapan-anestesi',
    phase: 'pra-operasi',
    label: 'Check List Kesiapan Anestesi',
    shortLabel: 'Kesiapan Anestesi',
    standar: 'PAB 5',
    deskripsi: 'Pemeriksaan kesiapan mesin anestesi, sumber gas, peralatan jalan napas, obat emergensi, dan monitor.',
  },

  // ── Di kamar operasi ──
  {
    key: 'sign-in',
    phase: 'intra-operasi',
    label: 'Sign-In Sebelum Anestesi',
    shortLabel: 'Sign-In',
    standar: 'SKP 4 (WHO SSC)',
    deskripsi: 'Konfirmasi identitas, prosedur, lokasi operasi, persetujuan, pulse oximeter, alergi, risiko aspirasi & perdarahan sebelum induksi anestesi.',
  },
  {
    key: 'time-out',
    phase: 'intra-operasi',
    label: 'Time-Out Sebelum Insisi',
    shortLabel: 'Time-Out',
    standar: 'SKP 4 (WHO SSC)',
    deskripsi: 'Perkenalan tim bedah, verifikasi ulang pasien/prosedur/lokasi, antibiotik profilaksis, antisipasi kejadian kritis, dan sterilitas instrumen.',
  },
  {
    key: 'sign-out',
    phase: 'intra-operasi',
    label: 'Sign-Out Sebelum Menutup Luka',
    shortLabel: 'Sign-Out',
    standar: 'SKP 4 (WHO SSC)',
    deskripsi: 'Konfirmasi nama tindakan, kelengkapan hitung instrumen/kasa/jarum, pelabelan spesimen jaringan, dan rencana perawatan pasca-bedah.',
  },
  {
    key: 'catatan-anestesi',
    phase: 'intra-operasi',
    label: 'Catatan Anestesi & Sedasi',
    shortLabel: 'Catatan Anestesi-Sedasi',
    standar: 'PAB 5 · PAB 6',
    deskripsi: 'Dokumentasi teknik anestesi/sedasi, medikasi intra-operatif, cairan, jalan napas, dan grafik hemodinamik.',
  },
  {
    key: 'laporan-anestesi',
    phase: 'intra-operasi',
    label: 'Laporan Anestesi',
    shortLabel: 'Laporan Anestesi',
    standar: 'PAB 5 · PAB 6',
    deskripsi: 'Resume lengkap anestesi: petugas, diagnosis pra-operasi, pemeriksaan fisik, TTV & PQRST, induksi & obat, akses vena, posisi, observasi, pemberian obat, dan catatan akhir.',
  },
  {
    key: 'observasi-ok',
    phase: 'intra-operasi',
    label: 'Catatan Observasi Ruang Operasi',
    shortLabel: 'Observasi Ruang Operasi',
    standar: 'PAB 6',
    deskripsi: 'Pemantauan tanda vital (TD, Nadi, RR, SpO2, suhu), posisi pasien, pemasangan alat, dan kejadian selama di kamar operasi.',
  },
  {
    key: 'laporan-operasi',
    phase: 'intra-operasi',
    label: 'Laporan Operasi',
    shortLabel: 'Laporan Operasi',
    standar: 'PAB 7.2',
    deskripsi: 'Catatan lengkap tindakan bedah: diagnosa pra & pasca-operasi, jaringan yang dieksisi, uraian prosedur, jumlah perdarahan, dan instruksi pasca-bedah.',
  },

  // ── Pasca-operasi ──
  {
    key: 'pengkajian-paska-op',
    phase: 'pasca-operasi',
    label: 'Catatan Pengkajian Paska Operasi',
    shortLabel: 'Pengkajian Paska Operasi',
    standar: 'PAB 7.3',
    deskripsi: 'Pemantauan klinis pasca-bedah, manajemen nyeri, luka operasi, drain, keseimbangan cairan, dan instruksi ruang rawat.',
  },
  {
    key: 'checklist-post-op',
    phase: 'pasca-operasi',
    label: 'Check List Post Operasi',
    shortLabel: 'Check List Post Operasi',
    standar: 'PAB · SKP 4',
    deskripsi: 'Serah terima pasien dari ruang pemulihan (RR) ke ruang rawat inap/ICU beserta kelengkapan berkas dan instruksi DPJP.',
  },
  {
    key: 'skor-pemulihan',
    phase: 'pasca-operasi',
    label: 'Skor Aldrette, Steward & Bromage',
    shortLabel: 'Aldrette / Steward / Bromage',
    standar: 'PAB 6.1',
    deskripsi: 'Penilaian kriteria pemulihan pasca-anestesi di Recovery Room untuk menentukan kelayakan pindah ke ruang perawatan.',
  },

  // ── Data mutu bedah ──
  {
    key: 'kepatuhan-keselamatan',
    phase: 'mutu-bedah',
    label: 'Kepatuhan Kelengkapan Keselamatan Bedah',
    shortLabel: 'Kepatuhan Keselamatan Bedah',
    standar: 'Indikator Mutu SKP 4',
    deskripsi: 'Pemantauan kelengkapan dokumentasi pra-operasi, Surgical Safety Checklist (Sign-In, Time-Out, Sign-Out), dan pasca-operasi pada pasien ini.',
    isLaporan: true,
  },
  {
    key: 'jadwal-lama-operasi',
    phase: 'mutu-bedah',
    label: 'Jadwal Operasi & Lama Operasi',
    shortLabel: 'Jadwal & Lama Operasi',
    standar: 'Mutu Kamar Operasi',
    deskripsi: 'Ringkasan jadwal, jam mulai, jam selesai, dan durasi tindakan operasi pasien ini.',
    isLaporan: true,
  },
  {
    key: 'operasi-per-bulan',
    phase: 'mutu-bedah',
    label: 'Operasi Per Bulan & RL 3.6',
    shortLabel: 'Operasi Per Bulan & RL 3.6',
    standar: 'Pelaporan Kemenkes RL 3.6',
    deskripsi: 'Rekapitulasi kegiatan pembedahan bulanan berdasarkan spesialisasi dan klasifikasi operasi (khusus, besar, sedang, kecil) sesuai format RL 3.6.',
    isLaporan: true,
  },
];

const InfoItem: React.FC<{
  label: string;
  value: React.ReactNode;
  highlight?: boolean;
  last?: boolean;
}> = ({ label, value, highlight, last }) => (
  <div style={{ padding: '6px 16px', borderBottom: last ? 'none' : '1px solid #f1f5f9' }}>
    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 1 }}>{label}</div>
    <div style={{ fontSize: 12.5, color: highlight ? '#2E50B2' : '#111827', fontWeight: highlight ? 600 : 400, lineHeight: 1.35, wordBreak: 'break-word' }}>
      {value}
    </div>
  </div>
);

const formatTgl = (tgl?: string) => {
  if (!tgl || tgl === '0000-00-00') return '-';
  const d = tgl.split('T')[0];
  const [y, m, day] = d.split('-');
  return y && m && day ? `${day}/${m}/${y}` : '-';
};

const hitungDurasiOperasi = (mulai?: string, selesai?: string): string => {
  if (!mulai || !selesai || selesai === '00:00:00') return 'Belum tercatat';
  const [h1, m1] = mulai.split(':').map(Number);
  const [h2, m2] = selesai.split(':').map(Number);
  if ([h1, m1, h2, m2].some((n) => Number.isNaN(n))) return '-';
  let diff = h2 * 60 + m2 - (h1 * 60 + m1);
  if (diff < 0) diff += 24 * 60;
  const jam = Math.floor(diff / 60);
  const menit = diff % 60;
  if (jam === 0) return `${menit} menit`;
  return menit > 0 ? `${jam} jam ${menit} menit` : `${jam} jam`;
};

const statusOperasiStyle = (status: string): { bg: string; color: string } => {
  if (status === 'Menunggu') return { bg: '#fff7ed', color: '#c2410c' };
  if (status === 'Proses Operasi') return { bg: '#eff6ff', color: '#1d4ed8' };
  if (status === 'Selesai') return { bg: '#ecfdf3', color: '#15803d' };
  return { bg: '#f3f4f6', color: '#374151' };
};

type SkorTab = 'aldrette' | 'steward' | 'bromage';

const SKOR_INFO: Record<SkorTab, { judul: string; indikasi: string; kriteriaPindah: string; parameter: string[] }> = {
  aldrette: {
    judul: 'Skor Aldrette (Pasca Anestesi Umum Dewasa)',
    indikasi: 'Digunakan untuk menilai pemulihan pasien dewasa pasca anestesi umum di Recovery Room.',
    kriteriaPindah: 'Skor total ≥ 8 (tanpa nilai 0 pada salah satu komponen).',
    parameter: ['Aktivitas Motorik (0–2)', 'Respirasi (0–2)', 'Sirkulasi / Tekanan Darah (0–2)', 'Kesadaran (0–2)', 'Saturasi Oksigen / Warna Kulit (0–2)'],
  },
  steward: {
    judul: 'Skor Steward (Pasca Anestesi Umum Anak)',
    indikasi: 'Digunakan untuk menilai pemulihan pasien anak pasca anestesi umum di Recovery Room.',
    kriteriaPindah: 'Skor total ≥ 5.',
    parameter: ['Kesadaran (0–2)', 'Jalan Napas / Respirasi (0–2)', 'Gerakan Motorik (0–2)'],
  },
  bromage: {
    judul: 'Skor Bromage (Pasca Anestesi Regional / Spinal)',
    indikasi: 'Digunakan untuk menilai pulihnya blokade motorik ekstremitas bawah pasca anestesi spinal/epidural.',
    kriteriaPindah: 'Skor Bromage ≤ 2 (gerakan penuh atau mampu menekuk lutut).',
    parameter: ['0 — Gerakan penuh dari tungkai', '1 — Tidak mampu ekstensi tungkai', '2 — Tidak mampu fleksi lutut', '3 — Tidak mampu fleksi pergelangan kaki'],
  },
};

type DetailOperasiPasienViewProps = {
  row: BookingOperasiRow;
  onBack: () => void;
};

export const DetailOperasiPasienView: React.FC<DetailOperasiPasienViewProps> = ({ row, onBack }) => {
  const [activePhase, setActivePhase] = React.useState<PhaseKey>('pra-operasi');
  const [activeSubByPhase, setActiveSubByPhase] = React.useState<Record<PhaseKey, SubMenuKey>>({
    'pra-operasi': 'site-marking',
    'intra-operasi': 'sign-in',
    'pasca-operasi': 'pengkajian-paska-op',
    'mutu-bedah': 'kepatuhan-keselamatan',
  });
  const [skorTab, setSkorTab] = React.useState<SkorTab>('aldrette');
  const [showPatientInfo, setShowPatientInfo] = React.useState(false);
  const [showRiwayatModal, setShowRiwayatModal] = React.useState(false);

  // State Laporan Anestesi (terhubung ke /api/laporan-anestesi)
  const [laporanAnestesiList, setLaporanAnestesiList] = React.useState<LaporanAnestesiRecord[]>([]);
  const [loadingAnestesi, setLoadingAnestesi] = React.useState(false);
  const [selectedAnestesiId, setSelectedAnestesiId] = React.useState<number | null>(null);
  const [showModalAnestesi, setShowModalAnestesi] = React.useState(false);
  const [editAnestesiRecord, setEditAnestesiRecord] = React.useState<LaporanAnestesiRecord | null>(null);
  const [generatingPdf, setGeneratingPdf] = React.useState(false);

  const fetchLaporanAnestesi = React.useCallback(async () => {
    if (!row.no_rawat) return;
    setLoadingAnestesi(true);
    try {
      const res = await fetch(`/api/laporan-anestesi/${encodeURIComponent(row.no_rawat)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setLaporanAnestesiList(data);
        setSelectedAnestesiId((prev) => {
          if (prev && data.some((d: LaporanAnestesiRecord) => d.id === prev)) return prev;
          return data[0]?.id ?? null;
        });
      }
    } catch { /* abaikan */ } finally {
      setLoadingAnestesi(false);
    }
  }, [row.no_rawat]);

  React.useEffect(() => {
    void fetchLaporanAnestesi();
  }, [fetchLaporanAnestesi]);

  const activeAnestesiRecord = React.useMemo(
    () => laporanAnestesiList.find((r) => r.id === selectedAnestesiId) || laporanAnestesiList[0] || null,
    [laporanAnestesiList, selectedAnestesiId]
  );

  const handlePreviewAnestesiPdf = async (rec: LaporanAnestesiRecord) => {
    setGeneratingPdf(true);
    try {
      const pdfBytes = await buildLaporanAnestesiPdf(rec.payload, {
        no_rawat: row.no_rawat,
        no_rkm_medis: row.no_rkm_medis,
        nama_pasien: row.nama_pasien,
        jk: row.jk,
        tgl_lahir: row.tgl_lahir,
        umur: row.umur,
      });
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Gagal Membuat PDF', text: err?.message || 'Terjadi kesalahan', confirmButtonColor: '#1AB1E5' });
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleHapusAnestesi = async (rec: LaporanAnestesiRecord) => {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'Hapus Laporan Anestesi?',
      text: `Laporan Anestesi tanggal ${formatTgl(rec.tanggal_anestesi)} akan dihapus permanen.`,
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/laporan-anestesi/${rec.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus laporan anestesi');
      await fetchLaporanAnestesi();
      Swal.fire({ icon: 'success', title: 'Terhapus', text: 'Laporan anestesi berhasil dihapus', showConfirmButton: false, timer: 2000 });
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err?.message || 'Terjadi kesalahan', confirmButtonColor: '#1AB1E5' });
    }
  };

  // Sidebar info pasien permanen di layar >=1366px, drawer di bawah itu — persis PemeriksaanIGD.tsx
  const isPermanentSidebar = !useMediaQuery(1365);

  const phaseMenus = React.useMemo(
    () => SUB_MENUS.filter((m) => m.phase === activePhase),
    [activePhase]
  );

  const activeSubKey = activeSubByPhase[activePhase];
  const activeSub = SUB_MENUS.find((m) => m.key === activeSubKey) || phaseMenus[0];

  const jumpToMenu = (phase: PhaseKey, subKey: SubMenuKey) => {
    setActivePhase(phase);
    setActiveSubByPhase((prev) => ({ ...prev, [phase]: subKey }));
  };

  const tabStyle = (phase: PhaseKey): React.CSSProperties => ({
    height: '100%',
    padding: '0 20px',
    display: 'flex',
    alignItems: 'center',
    border: 'none',
    background: activePhase === phase ? '#e0f2fe' : 'transparent',
    borderBottom: activePhase === phase ? '3px solid #1AB1E5' : '3px solid transparent',
    color: activePhase === phase ? '#1AB1E5' : '#6b7280',
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: activePhase === phase ? 600 : 400,
    transition: 'all 0.15s',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    boxSizing: 'border-box',
  });

  const jamOperasi = `${row.jam_mulai ? row.jam_mulai.slice(0, 5) : '-'}${row.jam_selesai && row.jam_selesai !== '00:00:00' ? ` – ${row.jam_selesai.slice(0, 5)}` : ''}`;
  const stBadge = statusOperasiStyle(row.status);

  const riwayatPatientPayload = React.useMemo(
    () => ({
      no_rawat: row.no_rawat,
      no_rkm_medis: row.no_rkm_medis,
      nm_pasien: row.nama_pasien,
      jk: row.jk,
      umur: row.umur,
      tgl_lahir: row.tgl_lahir,
      alamat: row.alamat_pasien,
    }),
    [row]
  );

  const handleInputBelumTersedia = (namaForm: string) => {
    Swal.fire({
      icon: 'info',
      iconColor: '#1AB1E5',
      title: namaForm,
      text: `Formulir input ${namaForm} untuk pasien ${row.nama_pasien} sedang dalam tahap pengembangan.`,
      width: 400,
      confirmButtonText: 'Tutup',
      confirmButtonColor: '#1AB1E5',
    });
  };

  const complianceItems = React.useMemo(
    () => SUB_MENUS.filter((m) => !m.isLaporan),
    []
  );

  return (
    <section style={{ background: '#f3f4f6', borderRadius: 0, padding: 0, height: '100%', display: 'flex', overflow: 'hidden', position: 'relative' }}>

      {/* Overlay drawer info pasien — hanya di bawah 1366px */}
      {!isPermanentSidebar && showPatientInfo && (
        <div
          onClick={() => setShowPatientInfo(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 90 }}
        />
      )}

      {/* Sidebar — persis pola PemeriksaanIGD.tsx */}
      <aside style={{
        width: 272, background: '#ffffff', borderRight: '1px solid #e5e7eb',
        display: 'flex', flexDirection: 'column', flexShrink: 0, overflow: 'hidden', overscrollBehavior: 'none',
        ...(isPermanentSidebar
          ? { position: 'sticky' as const, top: 0, height: '100vh' }
          : {
              position: 'fixed' as const,
              top: 0, left: 0, height: '100vh', zIndex: 95,
              boxShadow: '2px 0 16px rgba(15,23,42,0.18)',
              transform: showPatientInfo ? 'translateX(0)' : 'translateX(-100%)',
              transition: 'transform 0.25s ease',
            }),
      }}>
        {/* Banner Pasien — tinggi 94px pas sejajar Header (52px) + Tab Bar (42px) */}
        <div style={{
          height: 94, boxSizing: 'border-box', flexShrink: 0,
          padding: '10px 16px', background: '#00B3EB', borderBottom: '2px solid #009fd1',
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.92)', fontWeight: 500 }}>
              RM {row.no_rkm_medis}
            </span>
            <span style={{ fontSize: 10.5, color: '#ffffff', background: '#358F2D', padding: '2px 7px', borderRadius: 0, fontWeight: 600, whiteSpace: 'nowrap' }}>
              {row.png_jawab && row.png_jawab.trim() !== '-' ? row.png_jawab : 'UMUM'}
            </span>
          </div>
          <div
            title={row.nama_pasien}
            style={{
              fontSize: 14.5, fontWeight: 700, color: '#ffffff', marginTop: 4, lineHeight: 1.25,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              wordBreak: 'break-word',
            }}
          >
            {row.nama_pasien}
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.92)', marginTop: 3 }}>
            {row.jk === 'L' ? 'Laki-laki' : row.jk === 'P' ? 'Perempuan' : row.jk || '-'}
            {row.umur ? ` · ${row.umur}` : ''}
          </div>
        </div>

        {/* Informasi Pasien & Detail Operasi — urutan Data Pasien dulu lalu Detail Operasi */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <div style={{ padding: '6px 16px', background: '#F5F6FA', borderBottom: '1px solid #e5e7eb', fontSize: 11.5, fontWeight: 600, color: '#2E50B2' }}>
            Data Pasien
          </div>
          <InfoItem
            label="Tempat & Tgl. Lahir"
            value={(() => {
              const tmp = row.tmp_lahir && row.tmp_lahir.trim() !== '-' ? row.tmp_lahir.trim() : '';
              const tgl = formatTgl(row.tgl_lahir);
              const tglValid = tgl !== '-' ? tgl : '';
              if (tmp && tglValid) return `${tmp}, ${tglValid}`;
              return tmp || tglValid || '-';
            })()}
          />
          <InfoItem label="Alamat Pasien" value={row.alamat_pasien && row.alamat_pasien.trim() !== '-' ? row.alamat_pasien : '-'} />
          <InfoItem label="Golongan Darah" value={row.gol_darah && row.gol_darah.trim() !== '-' ? row.gol_darah : '-'} />
          <InfoItem label="Pekerjaan" value={row.pekerjaan && row.pekerjaan.trim() !== '-' ? row.pekerjaan : '-'} />
          <InfoItem
            label="Nama Penanggung Jawab"
            value={
              row.p_jawab && row.p_jawab.trim() !== '-'
                ? (row.hubunganpj && row.hubunganpj.trim() !== '-' ? `${row.p_jawab} (${row.hubunganpj})` : row.p_jawab)
                : '-'
            }
          />
          <InfoItem label="Alamat Penanggung Jawab" value={row.almt_pj && row.almt_pj.trim() !== '-' ? row.almt_pj : '-'} />
          <InfoItem label="No. Telepon" value={row.no_tlp && row.no_tlp.trim() !== '-' ? row.no_tlp : '-'} />
          <InfoItem label="Cara Bayar" value={row.png_jawab && row.png_jawab.trim() !== '-' ? row.png_jawab : '-'} last />

          <div style={{ padding: '6px 16px', background: '#F5F6FA', borderTop: '1px solid #e5e7eb', borderBottom: '1px solid #e5e7eb', fontSize: 11.5, fontWeight: 600, color: '#2E50B2' }}>
            Detail Operasi
          </div>
          <InfoItem label="No. Rawat" value={row.no_rawat} highlight />
          <InfoItem
            label="Status Operasi"
            value={
              <span style={{ display: 'inline-block', padding: '2px 8px', background: stBadge.bg, color: stBadge.color, fontSize: 11.5, fontWeight: 600 }}>
                {row.status || '-'}
              </span>
            }
          />
          <InfoItem label="Tanggal & Jam" value={`${formatTgl(row.tanggal)} · ${jamOperasi}`} />
          <InfoItem label="Ruang OK" value={row.kode_ok || row.nama_ruang_operasi ? `${row.kode_ok} - ${row.nama_ruang_operasi}` : '-'} />
          <InfoItem label="Operator" value={row.operator || '-'} />
          <InfoItem label="Tindakan / Operasi" value={row.operasi || '-'} />
          <InfoItem label="Diagnosa" value={row.diagnosa || '-'} />
          <InfoItem label="Rujukan Dari" value={row.rujukan_dari ? `${row.rujukan_dari}${row.order ? ` (${row.order})` : ''}` : '-'} last />
        </div>

        {/* Aksi Cepat — docked di bawah sidebar */}
        <div style={{ marginTop: 'auto', padding: '10px 12px', borderTop: '1px solid #e5e7eb', background: '#F5F6FA', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            type="button"
            onClick={() => setShowRiwayatModal(true)}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#1f2937', cursor: 'pointer', fontSize: 12.5, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left' }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#F0F4FF'; e.currentTarget.style.borderColor = '#2E50B2'; e.currentTarget.style.color = '#2E50B2'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.color = '#1f2937'; }}
          >
            <span>Riwayat Pasien</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
          <button
            type="button"
            onClick={() => jumpToMenu('intra-operasi', 'laporan-anestesi')}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#1f2937', cursor: 'pointer', fontSize: 12.5, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left' }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#F0F4FF'; e.currentTarget.style.borderColor = '#2E50B2'; e.currentTarget.style.color = '#2E50B2'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.color = '#1f2937'; }}
          >
            <span>Laporan Anestesi</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
          <button
            type="button"
            onClick={() => jumpToMenu('intra-operasi', 'laporan-operasi')}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#1f2937', cursor: 'pointer', fontSize: 12.5, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left' }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#F0F4FF'; e.currentTarget.style.borderColor = '#2E50B2'; e.currentTarget.style.color = '#2E50B2'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.color = '#1f2937'; }}
          >
            <span>Laporan Operasi</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
          <button
            type="button"
            onClick={() => jumpToMenu('mutu-bedah', 'kepatuhan-keselamatan')}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#1f2937', cursor: 'pointer', fontSize: 12.5, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left' }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#F0F4FF'; e.currentTarget.style.borderColor = '#2E50B2'; e.currentTarget.style.color = '#2E50B2'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.color = '#1f2937'; }}
          >
            <span>Kelengkapan SKP 4</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

        {/* Header — 52px */}
        <div style={{ padding: '0 20px', borderBottom: '1px solid #e5e7eb', background: '#fff', flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 52, boxSizing: 'border-box', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {!isPermanentSidebar && (
              <button
                type="button"
                onClick={() => setShowPatientInfo(true)}
                title="Info Pasien"
                style={{ padding: '6px 10px', borderRadius: 0, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                <span style={{ fontSize: 12, fontWeight: 500, color: '#374151' }}>{row.nama_pasien}</span>
              </button>
            )}
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Anestesi & Bedah — Kamar Operasi
            </h3>
          </div>
          <button
            type="button"
            onClick={onBack}
            style={{ height: 34, padding: '0 16px', borderRadius: 0, border: '1px solid #1AB1E5', background: '#1AB1E5', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#0891B2'; e.currentTarget.style.borderColor = '#0891B2'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#1AB1E5'; e.currentTarget.style.borderColor = '#1AB1E5'; }}
          >
            Kembali
          </button>
        </div>

        {/* Primary Tabs — tinggi 42px agar Header (52px) + Tabs (42px) = 94px, sejajar banner pasien */}
        <div style={{ height: 42, boxSizing: 'border-box', display: 'flex', alignItems: 'stretch', gap: 8, padding: '0 20px', borderBottom: '2px solid #e5e7eb', background: '#fff', flexShrink: 0, overflowX: 'auto', overscrollBehaviorX: 'contain' }}>
          {PHASE_ORDER.map((phase) => (
            <button key={phase} type="button" onClick={() => setActivePhase(phase)} style={tabStyle(phase)}>
              {PHASE_LABELS[phase]}
            </button>
          ))}
        </div>

        {/* Sub-Menu Horizontal Bar — seluruh formulir dalam fase aktif */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 20px', background: '#ffffff', borderBottom: '1px solid #e5e7eb', flexShrink: 0, overflowX: 'auto', overscrollBehaviorX: 'contain' }}>
          {phaseMenus.map((m) => {
            const isActive = m.key === activeSub.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setActiveSubByPhase((prev) => ({ ...prev, [activePhase]: m.key }))}
                style={{
                  height: 32,
                  padding: '0 12px',
                  borderRadius: 0,
                  border: isActive ? '1px solid #1AB1E5' : '1px solid #e5e7eb',
                  background: isActive ? '#e0f2fe' : '#ffffff',
                  color: isActive ? '#0369a1' : '#374151',
                  fontSize: 12,
                  fontWeight: isActive ? 600 : 400,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  transition: 'background 0.12s ease, border-color 0.12s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.currentTarget.style.background = '#f9fafb';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.currentTarget.style.background = '#ffffff';
                }}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', background: '#f9fafb', overscrollBehavior: 'none' }}>
          <div style={{ padding: '20px' }}>

            {/* Action Bar atas — konsisten dgn PemeriksaanIGD.tsx */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {!activeSub.isLaporan && !(activeSub.key === 'laporan-anestesi' && activeAnestesiRecord) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSub.key === 'laporan-anestesi') {
                        setEditAnestesiRecord(null);
                        setShowModalAnestesi(true);
                      } else {
                        handleInputBelumTersedia(activeSub.label);
                      }
                    }}
                    style={{
                      height: 34, padding: '0 14px', borderRadius: 0, border: 'none',
                      background: '#1AB1E5', color: '#ffffff', cursor: 'pointer',
                      fontSize: 12.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6,
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.background = '#0891B2'; }}
                    onMouseOut={(e) => { e.currentTarget.style.background = '#1AB1E5'; }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span>Input {activeSub.shortLabel}</span>
                  </button>
                )}

                {activeSub.key === 'laporan-anestesi' && activeAnestesiRecord && (
                  <>
                    <button
                      type="button"
                      onClick={() => { setEditAnestesiRecord(activeAnestesiRecord); setShowModalAnestesi(true); }}
                      style={{ height: 34, padding: '0 12px', borderRadius: 0, border: '1px solid #f59e0b', background: '#ffffff', color: '#b45309', cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
                      onMouseOver={(e) => { e.currentTarget.style.background = '#fffbeb'; }}
                      onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={generatingPdf}
                      onClick={() => void handlePreviewAnestesiPdf(activeAnestesiRecord)}
                      style={{ height: 34, padding: '0 12px', borderRadius: 0, border: '1px solid #04C99E', background: '#ffffff', color: '#047857', cursor: generatingPdf ? 'default' : 'pointer', fontSize: 12.5, fontWeight: 600, opacity: generatingPdf ? 0.6 : 1 }}
                      onMouseOver={(e) => { if (!generatingPdf) e.currentTarget.style.background = '#EBFAED'; }}
                      onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; }}
                    >
                      {generatingPdf ? 'Membuat PDF...' : 'Preview PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleHapusAnestesi(activeAnestesiRecord)}
                      style={{ height: 34, padding: '0 12px', borderRadius: 0, border: '1px solid #fecaca', background: '#ffffff', color: '#dc2626', cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
                      onMouseOver={(e) => { e.currentTarget.style.background = '#fef2f2'; }}
                      onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; }}
                    >
                      Hapus
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowRiwayatModal(true)}
                style={{
                  height: 34, padding: '0 12px', borderRadius: 0, border: '1px solid #d1d5db',
                  background: '#ffffff', color: '#374151', cursor: 'pointer',
                  fontSize: 12.5, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 6,
                }}
                onMouseOver={(e) => { e.currentTarget.style.background = '#f9fafb'; }}
                onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
                <span>Riwayat Pasien</span>
              </button>
            </div>

            {/* Konten Spesifik per Sub-Menu */}
            {activeSub.key === 'laporan-anestesi' ? (
              loadingAnestesi ? (
                <div style={{ padding: 32, textAlign: 'center', background: '#ffffff', border: '1px solid #e5e7eb', fontSize: 12.5, color: '#6b7280' }}>
                  Memuat data laporan anestesi...
                </div>
              ) : !activeAnestesiRecord ? (
                <div style={{ background: '#ffffff', border: '1px solid #e5e7eb' }}>
                  <div style={{ padding: '10px 14px', background: '#F5F6FA', borderBottom: '1px solid #e5e7eb', fontSize: 12.5, fontWeight: 600, color: '#2E50B2' }}>
                    Laporan Anestesi
                  </div>
                  <div style={{ padding: 24, textAlign: 'center', fontSize: 12.5, color: '#6b7280' }}>
                    Belum ada Laporan Anestesi tersimpan untuk kunjungan <strong>{row.no_rawat}</strong>. Klik tombol <strong>+ Input Laporan Anestesi</strong> di atas untuk membuat baru.
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {laporanAnestesiList.length > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', padding: '8px 12px', background: '#ffffff', border: '1px solid #e5e7eb' }}>
                      <span style={{ fontSize: 11.5, color: '#6b7280', fontWeight: 600 }}>Riwayat Laporan ({laporanAnestesiList.length}):</span>
                      {laporanAnestesiList.map((rec, idx) => {
                        const sel = rec.id === activeAnestesiRecord.id;
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => setSelectedAnestesiId(rec.id)}
                            style={{
                              padding: '4px 10px', borderRadius: 0,
                              border: sel ? '1px solid #1AB1E5' : '1px solid #d1d5db',
                              background: sel ? '#e0f2fe' : '#ffffff',
                              color: sel ? '#0369a1' : '#374151',
                              fontSize: 11.5, fontWeight: sel ? 600 : 400, cursor: 'pointer',
                            }}
                          >
                            #{idx + 1} · {formatTgl(rec.tanggal_anestesi)} {rec.nm_dokter_anestesi ? `(${rec.nm_dokter_anestesi})` : ''}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <LaporanAnestesiDisplay
                    data={activeAnestesiRecord.payload}
                    patient={{
                      no_rawat: row.no_rawat,
                      no_rkm_medis: row.no_rkm_medis,
                      nama_pasien: row.nama_pasien,
                      jk: row.jk,
                      tgl_lahir: row.tgl_lahir,
                      umur: row.umur,
                    }}
                  />
                </div>
              )
            ) : activeSub.key === 'kepatuhan-keselamatan' ? (
              <div style={{ background: '#ffffff', border: '1px solid #e5e7eb' }}>
                <div style={{ padding: '10px 14px', background: '#F5F6FA', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#2E50B2' }}>
                    Matriks Kelengkapan Dokumen PAB & SKP 4 — {row.no_rawat}
                  </span>
                  <span style={{ fontSize: 11.5, color: '#6b7280' }}>
                    {laporanAnestesiList.length > 0 ? 1 : 0} / {complianceItems.length} terisi
                  </span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#f9fafb' }}>
                      <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', color: '#4b5563', fontWeight: 600, width: 40 }}>No</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', color: '#4b5563', fontWeight: 600, width: 150 }}>Tahap</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', color: '#4b5563', fontWeight: 600 }}>Dokumen / Formulir</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', color: '#4b5563', fontWeight: 600, width: 130 }}>Standar</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', color: '#4b5563', fontWeight: 600, width: 110 }}>Status</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right', borderBottom: '1px solid #e5e7eb', color: '#4b5563', fontWeight: 600, width: 90 }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {complianceItems.map((item, idx) => {
                      const terisi = item.key === 'laporan-anestesi' && laporanAnestesiList.length > 0;
                      return (
                      <tr key={item.key} style={{ background: idx % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                        <td style={{ padding: '7px 12px', borderBottom: '1px solid #f1f5f9', color: '#6b7280' }}>{idx + 1}</td>
                        <td style={{ padding: '7px 12px', borderBottom: '1px solid #f1f5f9', color: '#374151', fontWeight: 500 }}>{PHASE_LABELS[item.phase]}</td>
                        <td style={{ padding: '7px 12px', borderBottom: '1px solid #f1f5f9', color: '#111827', fontWeight: 500 }}>{item.label}</td>
                        <td style={{ padding: '7px 12px', borderBottom: '1px solid #f1f5f9', color: '#6b7280' }}>{item.standar}</td>
                        <td style={{ padding: '7px 12px', borderBottom: '1px solid #f1f5f9' }}>
                          <span style={{ padding: '2px 7px', background: terisi ? '#ecfdf3' : '#fef3c7', color: terisi ? '#166534' : '#92400e', fontSize: 11, fontWeight: 600 }}>
                            {terisi ? 'Terisi' : 'Belum Diisi'}
                          </span>
                        </td>
                        <td style={{ padding: '7px 12px', borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => jumpToMenu(item.phase, item.key)}
                            style={{ padding: '4px 10px', borderRadius: 0, border: '1px solid #1AB1E5', background: '#ffffff', color: '#0369a1', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}
                            onMouseOver={(e) => { e.currentTarget.style.background = '#e0f2fe'; }}
                            onMouseOut={(e) => { e.currentTarget.style.background = '#ffffff'; }}
                          >
                            Buka
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : activeSub.key === 'jadwal-lama-operasi' ? (
              <div style={{ background: '#ffffff', border: '1px solid #e5e7eb' }}>
                <div style={{ padding: '10px 14px', background: '#F5F6FA', borderBottom: '1px solid #e5e7eb', fontSize: 12.5, fontWeight: 600, color: '#2E50B2' }}>
                  Ringkasan Jadwal & Lama Operasi Pasien
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', borderBottom: '1px solid #e5e7eb' }}>
                  <div style={{ padding: '12px 14px', borderRight: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Tanggal Operasi</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#111827' }}>{formatTgl(row.tanggal)}</div>
                  </div>
                  <div style={{ padding: '12px 14px', borderRight: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Jam Mulai – Selesai</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#111827' }}>{jamOperasi}</div>
                  </div>
                  <div style={{ padding: '12px 14px', borderRight: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Lama Operasi</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#2E50B2' }}>{hitungDurasiOperasi(row.jam_mulai, row.jam_selesai)}</div>
                  </div>
                  <div style={{ padding: '12px 14px' }}>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Status</div>
                    <span style={{ display: 'inline-block', padding: '2px 8px', background: stBadge.bg, color: stBadge.color, fontSize: 12, fontWeight: 600 }}>
                      {row.status || '-'}
                    </span>
                  </div>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: '8px 14px', width: 180, color: '#6b7280', borderBottom: '1px solid #f1f5f9', background: '#f9fafb' }}>Ruang Kamar Operasi</td>
                      <td style={{ padding: '8px 14px', color: '#111827', borderBottom: '1px solid #f1f5f9' }}>{row.kode_ok} — {row.nama_ruang_operasi}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '8px 14px', color: '#6b7280', borderBottom: '1px solid #f1f5f9', background: '#f9fafb' }}>Dokter Operator</td>
                      <td style={{ padding: '8px 14px', color: '#111827', borderBottom: '1px solid #f1f5f9' }}>{row.operator || '-'}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '8px 14px', color: '#6b7280', borderBottom: '1px solid #f1f5f9', background: '#f9fafb' }}>Paket / Tindakan</td>
                      <td style={{ padding: '8px 14px', color: '#111827', borderBottom: '1px solid #f1f5f9' }}>{row.kode_operasi ? `${row.kode_operasi} — ` : ''}{row.operasi || '-'}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '8px 14px', color: '#6b7280', background: '#f9fafb' }}>Diagnosa</td>
                      <td style={{ padding: '8px 14px', color: '#111827' }}>{row.diagnosa || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : activeSub.key === 'skor-pemulihan' ? (
              <div style={{ background: '#ffffff', border: '1px solid #e5e7eb' }}>
                <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', background: '#F5F6FA' }}>
                  {(['aldrette', 'steward', 'bromage'] as SkorTab[]).map((k) => {
                    const active = skorTab === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSkorTab(k)}
                        style={{
                          padding: '9px 16px',
                          border: 'none',
                          borderBottom: active ? '2px solid #2E50B2' : '2px solid transparent',
                          background: active ? '#ffffff' : 'transparent',
                          color: active ? '#2E50B2' : '#4b5563',
                          fontSize: 12.5,
                          fontWeight: active ? 600 : 400,
                          cursor: 'pointer',
                        }}
                      >
                        {k === 'aldrette' ? 'Skor Aldrette (Dewasa)' : k === 'steward' ? 'Skor Steward (Anak)' : 'Skor Bromage (Regional)'}
                      </button>
                    );
                  })}
                </div>
                <div style={{ padding: 16 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: '#111827', marginBottom: 4 }}>{SKOR_INFO[skorTab].judul}</div>
                  <div style={{ fontSize: 12, color: '#4b5563', marginBottom: 12 }}>{SKOR_INFO[skorTab].indikasi}</div>
                  <div style={{ padding: '8px 12px', background: '#F5F6FA', border: '1px solid #e5e7eb', fontSize: 12, color: '#2E50B2', marginBottom: 14 }}>
                    <strong>Kriteria Pindah Ruang:</strong> {SKOR_INFO[skorTab].kriteriaPindah}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Komponen Penilaian:</div>
                  <ul style={{ margin: '0 0 16px', paddingLeft: 18, fontSize: 12, color: '#374151', lineHeight: 1.7 }}>
                    {SKOR_INFO[skorTab].parameter.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <div style={{ padding: '14px 16px', background: '#f9fafb', border: '1px dashed #d1d5db', fontSize: 12, color: '#6b7280' }}>
                    Belum ada catatan penilaian {SKOR_INFO[skorTab].judul} untuk kunjungan ini. Integrasi tabel penyimpanan Khanza sedang dalam pengembangan.
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ background: '#ffffff', border: '1px solid #e5e7eb' }}>
                <div style={{ padding: '10px 14px', background: '#F5F6FA', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#2E50B2' }}>{activeSub.label}</span>
                  <span style={{ fontSize: 11.5, color: '#6b7280' }}>{PHASE_LABELS[activeSub.phase]}</span>
                </div>
                <div style={{ padding: 20 }}>
                  <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#4b5563', lineHeight: 1.5 }}>
                    {activeSub.deskripsi}
                  </p>
                  <div style={{ padding: '16px', background: '#f9fafb', border: '1px dashed #d1d5db', fontSize: 12.5, color: '#6b7280' }}>
                    Belum ada data <strong>{activeSub.label}</strong> tersimpan untuk pasien <strong>{row.nama_pasien}</strong> ({row.no_rawat}).
                    {activeSub.isLaporan
                      ? ' Laporan agregat bulanan & format RL 3.6 sedang dalam pengembangan.'
                      : ' Klik tombol Input di atas setelah skema formulir dan endpoint backend diaktifkan.'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ModalInputLaporanAnestesi
        isOpen={showModalAnestesi}
        onClose={() => { setShowModalAnestesi(false); setEditAnestesiRecord(null); }}
        row={row}
        editRecord={editAnestesiRecord}
        onSuccess={() => { void fetchLaporanAnestesi(); }}
      />

      {showRiwayatModal && (
        <RiwayatModal patient={riwayatPatientPayload} onClose={() => setShowRiwayatModal(false)} />
      )}
    </section>
  );
};
