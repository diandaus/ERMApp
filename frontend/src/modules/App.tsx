import React from 'react';
import Swal from 'sweetalert2';
import { MenuUtamaView } from './MenuUtama';
import { DashboardView } from './Dashboard';
import { RawatJalanView } from './RawatJalan';
import { PemeriksaanView } from './Pemeriksaan';
import { RawatInapView } from './RawatInap';
import { CasemixView } from './Casemix';
import { BridgingView } from './Bridging';
import { ApotekView } from './Apotek';
import { JadwalOperasiView } from './JadwalOperasi';
import { RadiologiView } from './Radiologi';
import { LaboratoriumPKView } from './LaboratoriumPK';
import { LaboratoriumPAView } from './LaboratoriumPA';
import { RegistrasiView } from './Registrasi';
import { IGDKView } from './IGDK';
import { DisplayAntrianView } from './DisplayAntrian';
import { DisplayAntrianPoliView } from './DisplayAntrianPoli';
import { DisplayAntrianApotekView } from './DisplayAntrianApotek';
import { DisplayJadwalOperasiView } from './DisplayJadwalOperasi';
import { DisplayLayananInformasiView } from './DisplayLayananInformasi';
import { AntrianDashboardView } from './AntrianDashboard';
import { DisplaySettingsView } from './DisplaySettings';
import { AddUserModal } from '../components/AddUserModal';
import { ModalGantiPassword } from '../components/ModalGantiPassword';
import { SatuSehatView } from './SatuSehat';
import { MappingSatuSehatView } from './MappingSatuSehat';
import { KepegawaianView } from './Kepegawaian';
import { TarifPelayananView } from './TarifPelayanan';
import { ItSupportView } from './ItSupport';
import { AdminView } from './Admin';
import { RekamMedisView } from './RekamMedis';
import { PresensiMobileView } from './PresensiMobile';
import { useBreakpoint, useMediaQuery } from '../hooks/useBreakpoint';
import { AppUser, LoginView, RegisterView, BATAS_TIDAK_AKTIF_MS, catatAktivitas } from './Auth';
import { safeStorage } from '../utils/safeStorage';
import { mediaUrl } from '../utils/apiBase';

// pegawai.photo sering berisi path legacy Khanza desktop (mis.
// "pages/pegawai/photo/xxx.jpg") yang tidak bisa diakses backend web ini —
// hanya dipakai kalau sudah berupa URL yang valid (/uploads/... hasil
// upload baru, atau http/https), selain itu fallback ke ikon avatar
// generik. Sama pola dgn isUsablePhotoUrl di PresensiMobile.tsx.
function isUsablePhotoUrl(photo: string): boolean {
  return photo.startsWith('/uploads/') || photo.startsWith('http://') || photo.startsWith('https://');
}

type MenuKey =
  | 'dashboard'
  | 'menu-utama'
  | 'pendaftaran'
  | 'igd'
  | 'rawat-jalan'
  | 'rawat-inap'
  | 'radiologi'
  | 'laboratorium-pk'
  | 'laboratorium-pa'
  | 'farmasi'
  | 'kasir'
  | 'casemix'
  | 'bridging'
  | 'kepegawaian'
  | 'it-support'
  | 'anjungan-antrian'
  | 'rekam-medis'
  | 'berkas-digital'
  | 'jadwal-operasi'
  | 'tarif-pelayanan'
  | 'laporan'
  | 'admin'
  | 'satu-sehat'
  | 'mapping-satu-sehat';

export const App: React.FC = () => {
  const [user, setUser] = React.useState<AppUser | null>(null);
  const [authView, setAuthView] = React.useState<'login' | 'register'>('login');
  const [activeMenu, setActiveMenu] = React.useState<MenuKey>('menu-utama');
  // Accordion "Laboratorium" di sidebar — satu tombol induk yg expand jadi
  // 2 anak (Laboratorium PK/PA), sama pola dgn "Daftar Resep Dokter" >
  // Rawat Jalan/Rawat Inap di sidebar Apotek. Toggle manual lewat klik
  // induk, TAPI juga otomatis kebuka kalau activeMenu lagi ada di salah
  // satu anaknya (mis. reload halaman / navigasi langsung).
  const [labMenuOpen, setLabMenuOpen] = React.useState(false);
  const [health, setHealth] = React.useState<string>('Belum cek');
  const [loadingHealth, setLoadingHealth] = React.useState<boolean>(false);
  const [selectedPatientForExam, setSelectedPatientForExam] = React.useState<any | null>(null);
  const { isCompact } = useBreakpoint();
  // Login dari HP (lebar layar <=640px, breakpoint khusus phone — beda
  // dari isCompact/900px yang dipakai buat tablet) -> tampilkan aplikasi
  // Presensi Mandiri mobile penuh layar, bukan shell SIMRS desktop.
  const isMobileLogin = useMediaQuery(640);
  const [sidebarOpen, setSidebarOpen] = React.useState<boolean>(false);
  // Collapse sidebar sticky di layar desktop (bukan drawer overlay compact
  // di atas — itu dikontrol sidebarOpen). Toggle-nya lewat tombol hamburger
  // di topbar (menggantikan kolom "Cari menu" yang sebelumnya tidak
  // berfungsi apa-apa).
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = React.useState<boolean>(false);
  const [showUserMenu, setShowUserMenu] = React.useState<boolean>(false);
  const [showGantiPassword, setShowGantiPassword] = React.useState<boolean>(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);
  // Notifikasi navbar (lonceng) — kerangka saja dulu; nanti diisi pesan
  // masuk WA Gateway. Badge merah = jumlah yg belum dibaca (disembunyikan
  // kalau 0).
  type NotifItem = { id: string; judul: string; isi: string; waktu: string; dibaca?: boolean };
  const [notifikasi] = React.useState<NotifItem[]>([]);
  const [showNotif, setShowNotif] = React.useState(false);
  const notifRef = React.useRef<HTMLDivElement>(null);
  const jumlahNotifBaru = notifikasi.filter((n) => !n.dibaca).length;
  const [displayType, setDisplayType] = React.useState<string | null>(null);
  const [instansi, setInstansi] = React.useState<{ nama_instansi: string; logo_url: string } | null>(null);
  // Foto profil pegawai (pegawai.photo) utk avatar navbar — diambil dari
  // endpoint yg sama dgn PresensiMobile.tsx (GET /api/presensi/profil?nik=),
  // kd_dokter dipakai kalau akun ini dokter, selain itu nip (sama pola
  // resolveNik di PresensiMobile.tsx).
  const [profilePhoto, setProfilePhoto] = React.useState<string>('');

  React.useEffect(() => {
    const nik = user?.role === 'dokter' && user.kd_dokter ? user.kd_dokter : user?.nip || '';
    if (!nik) { setProfilePhoto(''); return; }
    let cancelled = false;
    fetch(`/api/presensi/profil?nik=${encodeURIComponent(nik)}`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => { if (!cancelled) setProfilePhoto(data?.photo || ''); })
      .catch(() => { if (!cancelled) setProfilePhoto(''); });
    return () => { cancelled = true; };
  }, [user?.nip, user?.kd_dokter, user?.role]);

  // Jabatan (pegawai.jbtn, mis. "Dokter Umum") utk baris kedua di navbar —
  // kalau tidak ketemu, navbar menampilkan peran akun (Admin/Dokter/...).
  const [jabatan, setJabatan] = React.useState('');
  React.useEffect(() => {
    const nik = user?.role === 'dokter' && user.kd_dokter ? user.kd_dokter : user?.nip || user?.username || '';
    if (!nik) { setJabatan(''); return; }
    let cancelled = false;
    fetch(`/api/pegawai?search=${encodeURIComponent(nik)}`)
      .then(res => (res.ok ? res.json() : []))
      .then((list: { nik: string; jbtn: string }[]) => {
        if (cancelled) return;
        const p = Array.isArray(list) ? list.find((x) => x.nik === nik) : undefined;
        setJabatan((p?.jbtn || '').trim().replace(/^-$/, ''));
      })
      .catch(() => { if (!cancelled) setJabatan(''); });
    return () => { cancelled = true; };
  }, [user?.nip, user?.kd_dokter, user?.role, user?.username]);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/settings')
      .then(res => (res.ok ? res.json() : null))
      .then(data => { if (!cancelled && data) setInstansi(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Check if this is a display window (opened from dashboard)
  React.useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#display-')) {
      const type = hash.replace('#display-', '');
      setDisplayType(type);
    }
  }, []);

  // Berubah setiap kali sidebar "Casemix" diklik, dipakai sebagai key agar
  // CasemixView remount dan reset kembali ke grid sub-menu-nya.
  const [casemixResetKey, setCasemixResetKey] = React.useState(0);
  // Sama seperti casemixResetKey, untuk sub-menu grid Bridging.
  const [bridgingResetKey, setBridgingResetKey] = React.useState(0);

  // Sidebar menu keys (modul yang ditampilkan di sidebar)
  const sidebarMenuKeys: MenuKey[] = [
    'dashboard',
    'menu-utama',
    'igd',
    'rawat-jalan',
    'rawat-inap',
    'farmasi',
    'radiologi',
    'laboratorium-pk',
    'laboratorium-pa',
    'jadwal-operasi',
    'tarif-pelayanan',
    'rekam-medis',
    'casemix',
    'bridging',
    'it-support'
  ];

  const menuItems: { key: MenuKey; label: string; icon: string | React.ReactNode }[] = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10"></line>
          <line x1="12" y1="20" x2="12" y2="4"></line>
          <line x1="6" y1="20" x2="6" y2="14"></line>
        </svg>
      )
    },
    {
      key: 'menu-utama',
      label: 'Menu Utama',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 96 96">
          <rect width="32" height="32" x="10" y="54" stroke="currentColor" strokeWidth="5" rx="9"/>
          <rect width="32" height="32" x="10" y="10" stroke="currentColor" strokeWidth="5" rx="9"/>
          <rect width="32" height="32" x="54" y="54" stroke="currentColor" strokeWidth="5" rx="9"/>
          <rect width="32" height="32" x="54" y="10" stroke="currentColor" strokeWidth="5" rx="9"/>
        </svg>
      )
    },
    { key: 'pendaftaran', label: 'Pendaftaran', icon: '📋' },
    {
      key: 'igd',
      label: 'IGD',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 18v-6a5 5 0 0 1 10 0v6" />
          <path d="M19 18H5a1 1 0 0 0 0 2h14a1 1 0 0 0 0-2z" />
          <path d="M12 2v3" /><path d="M4.5 7 6 8.3" /><path d="M19.5 7 18 8.3" />
        </svg>
      )
    },
    {
      key: 'rawat-jalan',
      label: 'Poliklinik',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
        </svg>
      )
    },
    {
      key: 'rawat-inap',
      label: 'Rawat Inap',
      icon: (
        <svg width="18" height="18" viewBox="0 0 910 910" fill="currentColor">
          <path d="M789.1,449.9H879V369c0-16.8-13.7-30.5-30.5-30.5H342.1c1.601,3.3,3.101,6.6,4.601,10c10.2,24.2,15.399,49.9,15.399,76.4    c0,8.399-0.5,16.8-1.6,25H789.1z"/>
          <path d="M165.9,263.7c-3.4,0-6.7,0.1-10,0.3v185.8H267h58.1c1.301-8.2,1.9-16.5,1.9-25c0-31.8-9.2-61.399-25.1-86.3    C273.4,293.5,223.1,263.7,165.9,263.7z"/>
          <path d="M30,731.5h60.9c16.6,0,30-13.4,30-30v-95.7h668.2v95.7c0,16.6,13.4,30,30,30H880c16.6,0,30-13.4,30-30V514.9    c0-16.601-13.4-30-30-30h-90.9H120.9V270.1v-61.6c0-16.6-13.4-30-30-30H30c-16.6,0-30,13.4-30,30v111.7v38.5V491v38.5v172    C0,718,13.4,731.5,30,731.5z"/>
        </svg>
      )
    },
    {
      key: 'radiologi',
      label: 'Radiologi',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2"></rect>
          <circle cx="12" cy="8" r="2"></circle>
          <path d="M12 10v4"></path>
          <path d="M10 14h4"></path>
          <path d="M9 18l3-2 3 2"></path>
        </svg>
      )
    },
    {
      key: 'laboratorium-pk',
      label: 'Laboratorium PK',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 3v10.5L5.5 19c-.5.9-.5 2 .5 2.5h12c1 -.5 1-1.6.5-2.5L15 13.5V3"></path>
          <path d="M6.5 16h11"></path>
          <path d="M9 3h6"></path>
        </svg>
      )
    },
    {
      key: 'laboratorium-pa',
      label: 'Laboratorium PA',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="6" r="3"></circle>
          <path d="M8.12 8.12 12 12"></path>
          <path d="M20 4 8.12 15.88"></path>
          <circle cx="6" cy="18" r="3"></circle>
          <path d="M14.8 14.8 20 20"></path>
        </svg>
      )
    },
    {
      key: 'farmasi',
      label: 'Farmasi',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10,12V8m2,2H8m8.73,2.73a2.52,2.52,0,0,1,3.54,0h0a2.52,2.52,0,0,1,0,3.54l-4,4a2.52,2.52,0,0,1-3.54,0h0a2.52,2.52,0,0,1,0-3.54Zm1.39,5.39-3.24-3.24"/>
          <path d="M8,21H4a1,1,0,0,1-1-1V4A1,1,0,0,1,4,3H16a1,1,0,0,1,1,1V8"/>
        </svg>
      )
    },
    { key: 'kasir', label: 'Kasir', icon: '💳' },
    { key: 'kepegawaian', label: 'Kepegawaian', icon: '👥' },
    {
      key: 'it-support',
      label: 'IT Support',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2"></rect>
          <line x1="8" y1="21" x2="16" y2="21"></line>
          <line x1="12" y1="17" x2="12" y2="21"></line>
        </svg>
      )
    },
    { key: 'anjungan-antrian', label: 'Anjungan & Antrian', icon: '🎫' },
    {
      key: 'rekam-medis',
      label: 'Rekam Medis',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="12" y1="18" x2="12" y2="12"></line>
          <line x1="9" y1="15" x2="15" y2="15"></line>
        </svg>
      )
    },
    { key: 'berkas-digital', label: 'Berkas Digital', icon: '📄' },
    {
      key: 'jadwal-operasi',
      label: 'Jadwal Operasi',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
          <line x1="16" y1="2" x2="16" y2="6"></line>
          <line x1="8" y1="2" x2="8" y2="6"></line>
          <line x1="3" y1="10" x2="21" y2="10"></line>
        </svg>
      )
    },
    {
      key: 'tarif-pelayanan',
      label: 'Tarif Pelayanan',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
          <line x1="7" y1="7" x2="7.01" y2="7"></line>
        </svg>
      )
    },
    {
      key: 'casemix',
      label: 'Casemix',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
          <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
          <line x1="12" y1="22.08" x2="12" y2="12"></line>
        </svg>
      )
    },
    {
      key: 'bridging',
      label: 'Bridging',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
        </svg>
      )
    },
    {
      key: 'laporan',
      label: 'Laporan',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10"></line>
          <line x1="12" y1="20" x2="12" y2="4"></line>
          <line x1="6" y1="20" x2="6" y2="14"></line>
          <line x1="2" y1="20" x2="22" y2="20"></line>
        </svg>
      )
    },
    {
      key: 'admin',
      label: 'Pengaturan',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3"></circle>
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
        </svg>
      )
    },
    {
      key: 'satu-sehat',
      label: 'Satu Sehat',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5z"/>
          <path d="M2 17l10 5 10-5"/>
          <path d="M2 12l10 5 10-5"/>
        </svg>
      )
    },
    {
      key: 'mapping-satu-sehat',
      label: 'Mapping Satu Sehat',
      icon: '🗺️'
    }
  ];

  const checkBackend = async () => {
    setLoadingHealth(true);
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealth(`Status: ${data.status}, DB: ${data.db}`);
    } catch (e) {
      setHealth('Gagal konek ke backend');
    } finally {
      setLoadingHealth(false);
    }
  };

  React.useEffect(() => {
    void checkBackend();
  }, []);

  React.useEffect(() => {
    // Sesi lama dari sebelum perubahan ini mungkin masih ada di
    // localStorage — sengaja TIDAK dipakai lagi (localStorage bertahan
    // lintas restart komputer, yang justru mau dihindari), langsung
    // dibuang. Sesi yang valid sekarang cuma dari sessionStorage.
    safeStorage.remove('local', 'ermapp_user');
    const stored = safeStorage.get('session', 'ermapp_user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as AppUser;
        // Cek 12 jam tanpa aktivitas dulu sebelum melanjutkan sesi —
        // tab yang dibiarkan terbuka lama tanpa disentuh tetap harus
        // login ulang, bukan cuma dipertahankan krn browsernya belum
        // ditutup.
        const lastActivity = Number(safeStorage.get('session', 'ermapp_last_activity') || '0');
        if (lastActivity && Date.now() - lastActivity > BATAS_TIDAK_AKTIF_MS) {
          safeStorage.remove('session', 'ermapp_user');
          safeStorage.remove('session', 'ermapp_last_activity');
        } else {
          setUser(parsed);
          setActiveMenu(initialMenuFor(parsed));
          catatAktivitas();
        }
      } catch {
        safeStorage.remove('session', 'ermapp_user');
      }
    }
  }, []);

  // Auto-logout setelah 12 jam tanpa aktivitas (mouse/keyboard/tap/scroll).
  // Waktu aktivitas terakhir disimpan di sessionStorage (bukan state React)
  // supaya tidak trigger re-render tiap gerakan mouse — throttle 30 detik
  // saat menulis, tapi pengecekan timeout jalan tiap menit lewat interval.
  React.useEffect(() => {
    if (!user) return;

    let lastWrite = 0;
    const catat = () => {
      const now = Date.now();
      if (now - lastWrite < 30_000) return;
      lastWrite = now;
      catatAktivitas();
    };
    catat();

    const events: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, catat, { passive: true }));

    const cekTimeout = () => {
      const lastActivity = Number(safeStorage.get('session', 'ermapp_last_activity') || '0');
      if (lastActivity && Date.now() - lastActivity > BATAS_TIDAK_AKTIF_MS) {
        handleLogout();
        Swal.fire({
          icon: 'info',
          iconColor: '#04C99E',
          title: 'Sesi Berakhir',
          text: 'Anda otomatis keluar karena 12 jam tidak ada aktivitas.',
          width: 380,
          confirmButtonText: 'Masuk Kembali',
          confirmButtonColor: '#04C99E',
        });
      }
    };
    const interval = window.setInterval(cekTimeout, 60_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, catat));
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Tutup panel notifikasi saat klik di luar.
  React.useEffect(() => {
    if (!showNotif) return;
    const tutup = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotif(false);
    };
    document.addEventListener('mousedown', tutup);
    return () => document.removeEventListener('mousedown', tutup);
  }, [showNotif]);

  // Handle click outside user menu
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserMenu]);

  // Sesi login SELALU di sessionStorage (bukan localStorage) — supaya
  // otomatis hilang begitu browser/komputer ditutup (satu komputer bisa
  // dipakai gantian oleh beberapa dokter). "Ingat saya" cuma memengaruhi
  // ermapp_remembered_username (auto-isi username di form login), TIDAK
  // lagi bikin sesi login bertahan lintas restart.
  // Landing page setelah login: Dashboard, KECUALI akun ini punya
  // allowed_modules eksplisit (diatur admin lewat AddUserModal) yg TIDAK
  // menyertakan 'dashboard' — hak akses dashboard sengaja bisa
  // dinyala/matikan per-akun (lihat availableModules di AddUserModal.tsx).
  const initialMenuFor = (u: AppUser): MenuKey => {
    if (u.allowed_modules) {
      return u.allowed_modules.split(',').filter(Boolean).includes('dashboard') ? 'dashboard' : 'menu-utama';
    }
    return 'dashboard';
  };

  const handleLogin = (u: AppUser, _remember: boolean) => {
    setUser(u);
    setActiveMenu(initialMenuFor(u));
    safeStorage.set('session', 'ermapp_user', JSON.stringify(u));
    safeStorage.remove('local', 'ermapp_user');
    catatAktivitas();
  };

  const handleLogout = () => {
    setUser(null);
    safeStorage.remove('local', 'ermapp_user');
    safeStorage.remove('session', 'ermapp_user');
    safeStorage.remove('session', 'ermapp_last_activity');
  };

  const canAccessMenu = (menu: MenuKey, role: AppUser['role']) => {
    // Use allowed_modules from database if available
    if (user && user.allowed_modules) {
      const allowedModules = user.allowed_modules.split(',').filter(Boolean);
      return allowedModules.includes(menu);
    }

    // Fallback to role-based access (for backward compatibility)
    switch (role) {
      case 'pendaftaran':
        return menu === 'dashboard' || menu === 'menu-utama' || menu === 'pendaftaran';
      case 'dokter':
        return menu === 'dashboard' || menu === 'menu-utama' || menu === 'rawat-jalan' || menu === 'rawat-inap' || menu === 'laporan';
      case 'farmasi':
        return menu === 'dashboard' || menu === 'menu-utama' || menu === 'farmasi' || menu === 'laporan';
      case 'kasir':
        return menu === 'dashboard' || menu === 'menu-utama' || menu === 'kasir' || menu === 'casemix' || menu === 'laporan';
      case 'rekam_medis':
      case 'rekam-medis':
        return menu === 'dashboard' || menu === 'menu-utama' || menu === 'rekam-medis' || menu === 'berkas-digital' || menu === 'laporan';
      case 'admin':
      default:
        return true;
    }
  };

  // If this is a display window, render the appropriate display component (no login required)
  if (displayType) {
    // Render specific display component based on type
    if (displayType === 'poli') {
      return <DisplayAntrianPoliView />;
    }
    if (displayType === 'apotek') {
      return <DisplayAntrianApotekView />;
    }
    if (displayType === 'operasi') {
      return <DisplayJadwalOperasiView />;
    }
    if (displayType === 'informasi') {
      return <DisplayLayananInformasiView />;
    }
    // For other display types, use generic DisplayAntrianView for now
    return <DisplayAntrianView type={displayType} />;
  }

  if (!user) {
    return authView === 'register' ? (
      <RegisterView onBackToLogin={() => setAuthView('login')} />
    ) : (
      <LoginView onLogin={handleLogin} onShowRegister={() => setAuthView('register')} />
    );
  }

  // Akun mandiri (hasil "Daftar", lihat RegisterView di atas) SELALU
  // dipaksa ke PresensiMobileView, walau login dari desktop —
  // PresensiMobileView sudah membatasi Menu Utama-nya ke Lembur/Cuti/Izin/
  // Tugas/Lapor IT saja (lihat LayananCard). Kalau cuma mengandalkan
  // isMobileLogin, akun ini bisa lolos lewat browser desktop lebar dan
  // mendarat di KepegawaianView (panel HR admin penuh, tanpa filter),
  // membocorkan akses yang seharusnya baru dibuka admin.
  // PENTING: dicek lewat `user.akun_mandiri`, BUKAN `user.role === 'pegawai'`
  // — sejak role akun mandiri diturunkan otomatis dari departemen (bisa
  // 'dokter'/'farmasi'/'radiologi'/dst, lihat auth_register_handler.go),
  // role sendiri sudah tidak cukup jadi penanda "ini akun mandiri".
  if (isMobileLogin || user.akun_mandiri) {
    return <PresensiMobileView user={user} onLogout={handleLogout} />;
  }

  // Jika ada pasien yang dipilih untuk pemeriksaan, tampilkan fullscreen tanpa sidebar/header
  if (selectedPatientForExam) {
    return (
      <PemeriksaanView
        patient={selectedPatientForExam}
        onBack={() => setSelectedPatientForExam(null)}
      />
    );
  }

  const visibleMenuItems = menuItems.filter(
    (m) => sidebarMenuKeys.includes(m.key) && canAccessMenu(m.key, user.role)
  );

  const renderContent = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <DashboardView user={user} />;
      case 'menu-utama':
        return <MenuUtamaView user={user} setActiveMenu={setActiveMenu} canAccessMenu={canAccessMenu} />;
      case 'pendaftaran':
        return <RegistrasiView />;
      case 'igd':
        return <IGDKView user={user} />;
      case 'rawat-jalan':
        return <RawatJalanView onSelectPatient={setSelectedPatientForExam} user={user} />;
      case 'rawat-inap':
        return <RawatInapView user={user} />;
      case 'farmasi':
        // Layout sendiri (sidebar + full layar), lepas dari shell aplikasi
        // sepenuhnya — persis pola BridgingBpjsView dipakai dari Bridging.tsx.
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
            <ApotekView onBack={() => setActiveMenu('menu-utama')} />
          </div>
        );
      case 'kasir':
        return (
          <section style={{ background: '#ffffff', borderRadius: 16, padding: 24, boxShadow: '0 10px 30px rgba(15,23,42,0.08)', border: '1px solid #e5e7eb' }}>
            <h2 style={{ marginTop: 0 }}>Kasir</h2>
            <p style={{ color: '#6b7280' }}>Billing pasien, pembayaran, dan rekapitulasi kas harian.</p>
          </section>
        );
      case 'casemix':
        return <CasemixView key={casemixResetKey} user={user} onBack={() => setActiveMenu('menu-utama')} />;
      case 'bridging':
        return <BridgingView key={bridgingResetKey} />;
      case 'radiologi':
        return <RadiologiView user={user} />;
      case 'laboratorium-pk':
        return <LaboratoriumPKView user={user} />;
      case 'laboratorium-pa':
        return <LaboratoriumPAView user={user} />;
      case 'kepegawaian':
        // Layout sendiri (sidebar + full layar), lepas dari shell aplikasi
        // sepenuhnya — persis pola ApotekView/BridgingBpjsView.
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
            <KepegawaianView onBack={() => setActiveMenu('menu-utama')} />
          </div>
        );
      case 'it-support':
        return <ItSupportView />;
      case 'anjungan-antrian':
        return <AntrianDashboardView />;
      case 'rekam-medis':
        return <RekamMedisView onBack={() => setActiveMenu('menu-utama')} />;
      case 'berkas-digital':
        return (
          <section style={{ background: '#ffffff', borderRadius: 16, padding: 24, boxShadow: '0 10px 30px rgba(15,23,42,0.08)', border: '1px solid #e5e7eb' }}>
            <h2 style={{ marginTop: 0 }}>Berkas Digital</h2>
            <p style={{ color: '#6b7280' }}>Arsip dokumen & berkas digital pasien</p>
          </section>
        );
      case 'jadwal-operasi':
        return <JadwalOperasiView />;
      case 'tarif-pelayanan':
        // Layout sendiri (sidebar + full layar), lepas dari shell aplikasi
        // sepenuhnya — persis pola ApotekView/KepegawaianView.
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
            <TarifPelayananView onBack={() => setActiveMenu('menu-utama')} />
          </div>
        );
      case 'laporan':
        return (
          <section style={{ background: '#ffffff', borderRadius: 16, padding: 24, boxShadow: '0 10px 30px rgba(15,23,42,0.08)', border: '1px solid #e5e7eb' }}>
            <h2 style={{ marginTop: 0 }}>Laporan</h2>
            <p style={{ color: '#6b7280' }}>
              Laporan kunjungan, BOR, LOS, pendapatan, dan pelaporan ke dinas/BPJS.
            </p>
          </section>
        );
      case 'admin':
        return <AdminView />;
      case 'satu-sehat':
        // Layout sendiri (sidebar + full layar), lepas dari shell aplikasi
        // sepenuhnya — persis pola ApotekView/BridgingBpjsView.
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
            <SatuSehatView onBack={() => setActiveMenu('menu-utama')} />
          </div>
        );
      case 'mapping-satu-sehat':
        return <MappingSatuSehatView />;
      default:
        return null;
    }
  };

  return (
    <div
      style={{
        fontFamily: 'Tahoma, Geneva, sans-serif',
        fontSize: 14,
        background: '#F9FAFB',
        minHeight: '100vh',
        display: 'flex'
      }}
    >
      {/* Overlay drawer sidebar, hanya muncul di layar compact (tablet portrait) saat dibuka */}
      {isCompact && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 40 }}
        />
      )}

      {/* Sidebar 2901,2996*/}
      <aside
        style={{
          // border-box: padding termasuk dlm lebar & tinggi 100vh — dulu
          // padding menambah tinggi sidebar shg seluruh halaman bisa
          // ter-scroll ±30px (header ikut terpotong).
          boxSizing: 'border-box',
          width: !isCompact && desktopSidebarCollapsed ? 0 : 248,
          background: '#ffffff',
          color: '#374151',
          display: 'flex',
          flexDirection: 'column',
          padding: !isCompact && desktopSidebarCollapsed ? 0 : '18px 14px 12px',
          height: '100vh',
          overflow: 'hidden',
          flexShrink: 0,
          ...(isCompact
            ? {
                position: 'fixed' as const,
                top: 0,
                left: 0,
                zIndex: 50,
                boxShadow: '2px 0 16px rgba(0,0,0,0.2)',
                transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
                transition: 'transform 0.25s ease'
              }
            : {
                position: 'sticky' as const,
                top: 0,
                // Tanpa border — pemisah dgn konten pakai bayangan halus ke
                // kanan; zIndex di atas header supaya bayangannya tidak tertutup.
                zIndex: 20,
                boxShadow: desktopSidebarCollapsed ? 'none' : '4px 0 16px rgba(15, 23, 42, 0.06)',
                transition: 'width 0.2s ease, padding 0.2s ease'
              })
        }}
      >
        {/* Hover/aktif menu lewat CSS (bukan onMouseEnter/Leave imperatif)
            supaya warna hover tidak "nyangkut" saat state aktif berubah. */}
        <style>{`
          .erm-nav-item { transition: background .15s ease, color .15s ease; }
          .erm-nav-item:hover { background: #f3f4f6 !important; }
          .erm-nav-item.aktif, .erm-nav-item.aktif:hover { background: #04C99E !important; color: #ffffff !important; font-weight: 400 !important; }
          .erm-user-btn:hover { background: rgba(255,255,255,0.14) !important; }
        `}</style>
        <div style={{ padding: '4px 8px 22px 8px', display: 'flex', alignItems: 'center', gap: 12 }}>
          {instansi?.logo_url && (
            <img
              src={instansi.logo_url}
              alt="Logo"
              style={{ width: 44, height: 44, objectFit: 'contain', flexShrink: 0 }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 0.6, color: '#04B58E', lineHeight: 1.1 }}>
              SIMRS
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#04C99E', letterSpacing: 0.3 }}>E-Medical Record</div>
          </div>
        </div>

        <nav style={{ marginTop: 16, flex: 1, overflowY: 'auto' }}>
          {(() => {
            const labChildren = visibleMenuItems.filter((i) => i.key === 'laboratorium-pk' || i.key === 'laboratorium-pa');
            const labActive = labChildren.some((i) => i.key === activeMenu);
            const labExpanded = labMenuOpen || labActive;

            const renderNavButton = (item: { key: MenuKey; label: string; icon: string | React.ReactNode }, indent = false) => {
              const active = activeMenu === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    // Klik ulang menu Casemix/Bridging (walau sudah aktif) reset kembali
                    // ke grid sub-menu-nya, karena tidak ada tombol "kembali" di dalamnya.
                    if (item.key === 'casemix') {
                      setCasemixResetKey((k) => k + 1);
                    }
                    if (item.key === 'bridging') {
                      setBridgingResetKey((k) => k + 1);
                    }
                    // Pindah ke menu LAIN (bukan salah satu anak Laboratorium)
                    // -> tutup accordion Laboratorium otomatis, supaya tidak
                    // nyangkut kebuka terus walau lagi di menu lain.
                    if (item.key !== 'laboratorium-pk' && item.key !== 'laboratorium-pa') {
                      setLabMenuOpen(false);
                    }
                    setActiveMenu(item.key);
                    if (isCompact) setSidebarOpen(false);
                  }}
                  className={`erm-nav-item${active ? ' aktif' : ''}`}
                  style={{
                    width: '100%',
                    minHeight: 38,
                    textAlign: 'left',
                    padding: indent ? '8px 12px 8px 44px' : '9px 12px',
                    marginBottom: 2,
                    borderRadius: 6,
                    border: 'none',
                    background: 'transparent',
                    color: '#374151',
                    cursor: 'pointer',
                    fontSize: indent ? 13 : 13.5,
                    fontWeight: 400,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  {!indent && (
                    <span style={{ fontSize: 16, lineHeight: 1, width: 20, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>{item.icon}</span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            };

            return visibleMenuItems.map((item) => {
              // "Laboratorium PA" tidak dirender sendiri — sudah ikut
              // ditampilkan sebagai anak accordion di posisi "laboratorium-pk".
              if (item.key === 'laboratorium-pa') return null;

              // Grup accordion "Laboratorium" — cuma dipakai kalau user
              // punya akses ke KEDUA anak (PK & PA). Kalau cuma satu yg
              // diizinkan (mis. lewat allowed_modules per akun), tampilkan
              // sbg tombol biasa spy tidak ada accordion kosong sebelah.
              if (item.key === 'laboratorium-pk' && labChildren.length >= 2) {
                // Grup lipat gaya referensi: induk = ikon + teks dgn chevron
                // di kanan, berwarna cyan saat salah satu anaknya aktif;
                // anak menjorok di bawahnya, anak aktif = latar cyan muda.
                return (
                  <div key="laboratorium-group" style={{ marginBottom: 2 }}>
                    <button
                      type="button"
                      onClick={() => {
                        // Klik induk "Laboratorium" — expand/collapse panelnya
                        // SEKALIGUS langsung buka Laboratorium PK sbg default.
                        setLabMenuOpen((v) => !v);
                        setActiveMenu('laboratorium-pk');
                        if (isCompact) setSidebarOpen(false);
                      }}
                      className="erm-nav-item"
                      style={{
                        width: '100%',
                        minHeight: 38,
                        textAlign: 'left',
                        padding: '9px 12px',
                        marginBottom: 2,
                        borderRadius: 6,
                        border: 'none',
                        background: 'transparent',
                        color: labActive ? '#04B58E' : '#374151',
                        cursor: 'pointer',
                        fontSize: 13.5,
                        fontWeight: 400,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 16, lineHeight: 1, width: 20, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>{item.icon}</span>
                        <span>Laboratorium</span>
                      </div>
                      <svg
                        width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2"
                        strokeLinecap="round" strokeLinejoin="round"
                        style={{ transform: labExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease', flexShrink: 0 }}
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>
                    {labExpanded && labChildren.map((child) => renderNavButton(child, true))}
                  </div>
                );
              }

              return renderNavButton(item);
            });
          })()}
        </nav>

        <div
          style={{
            marginTop: 8,
            padding: '10px 10px 0 10px',
            borderTop: '1px solid #f3f4f6',
            fontSize: 10.5,
            color: '#9ca3af'
          }}
        >
          <div>© 2026 Firdaus | All Rights Reserved</div>
          <div>SIMRS v1.0</div>
        </div>
      </aside>

      {/* Main area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        {/* Topbar */}
        <header
          style={{
            height: 56,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            // Hijau tosca solid — sama dgn header Display Informasi
            // (DISPLAY_GREEN di components/DisplayFrame.tsx) & ERM Tablet.
            background: '#04C99E',
            color: '#ffffff',
            position: 'sticky',
            top: 0,
            zIndex: 10,
            gap: 12,
            flexShrink: 0,
            boxShadow: '0 2px 8px rgba(4, 181, 142, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            {/* Hamburger — buka/tutup sidebar (compact: drawer overlay,
                desktop: collapse sidebar sticky). */}
            <button
              type="button"
              onClick={() => (isCompact ? setSidebarOpen((v) => !v) : setDesktopSidebarCollapsed((v) => !v))}
              aria-label={isCompact ? (sidebarOpen ? 'Tutup menu' : 'Buka menu') : (desktopSidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar')}
              title={isCompact ? (sidebarOpen ? 'Tutup menu' : 'Buka menu') : (desktopSidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar')}
              className="erm-user-btn"
              style={{
                width: 38,
                height: 38,
                background: 'transparent',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="7" x2="20" y2="7"></line>
                <line x1="4" y1="12" x2="20" y2="12"></line>
                <line x1="4" y1="17" x2="20" y2="17"></line>
              </svg>
            </button>

            {/* Breadcrumb — "Induk / Halaman" (mis. "Laboratorium /
                Laboratorium PK"), atau nama halaman saja kalau tanpa induk. */}
            {(() => {
              const label = menuItems.find((m) => m.key === activeMenu)?.label || '';
              const induk = activeMenu === 'laboratorium-pk' || activeMenu === 'laboratorium-pa' ? 'Laboratorium' : '';
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', minWidth: 0 }}>
                  {induk && (
                    <>
                      <span style={{ color: 'rgba(255,255,255,0.75)' }}>{induk}</span>
                      <span style={{ color: 'rgba(255,255,255,0.55)' }}>/</span>
                    </>
                  )}
                  <span style={{ fontWeight: 600, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
                </div>
              );
            })()}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
          {/* Notifikasi — lonceng + badge merah jumlah belum dibaca. Nanti
              diisi pesan WA Gateway; sekarang panelnya masih kosong. */}
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setShowNotif((v) => !v)}
              className="erm-user-btn"
              aria-label={jumlahNotifBaru ? `${jumlahNotifBaru} notifikasi baru` : 'Notifikasi'}
              title="Notifikasi"
              style={{
                position: 'relative',
                width: 40,
                height: 40,
                borderRadius: 999,
                border: 'none',
                background: showNotif ? 'rgba(255,255,255,0.14)' : 'transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {jumlahNotifBaru > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 1,
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 999,
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 700,
                    lineHeight: '18px',
                    textAlign: 'center',
                    boxSizing: 'border-box',
                    border: '2px solid #ffffff'
                  }}
                >
                  {jumlahNotifBaru > 99 ? '99+' : jumlahNotifBaru}
                </span>
              )}
            </button>

            {showNotif && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: 10,
                  width: 340,
                  maxWidth: 'calc(100vw - 32px)',
                  background: '#ffffff',
                  borderRadius: 12,
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.15)',
                  border: '1px solid #e5e7eb',
                  zIndex: 1000,
                  overflow: 'hidden',
                  color: '#111827'
                }}
              >
                <div style={{ padding: '12px 16px', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>Notifikasi</span>
                  {jumlahNotifBaru > 0 && (
                    <span style={{ fontSize: 12, color: '#04B58E' }}>{jumlahNotifBaru} baru</span>
                  )}
                </div>
                {notifikasi.length === 0 ? (
                  <div style={{ padding: '32px 16px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 8 }}>
                      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                    </svg>
                    <div>Belum ada notifikasi</div>
                  </div>
                ) : (
                  <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                    {notifikasi.map((n) => (
                      <div key={n.id} style={{ padding: '10px 16px', borderBottom: '1px solid #f3f4f6', background: n.dibaca ? '#ffffff' : '#f0f9ff' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{n.judul}</span>
                          <span style={{ fontSize: 11, color: '#9ca3af', whiteSpace: 'nowrap' }}>{n.waktu}</span>
                        </div>
                        <div style={{ fontSize: 12.5, color: '#4b5563', marginTop: 2 }}>{n.isi}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* User — avatar putih + nama + jabatan + chevron, satu tombol dropdown */}
          <div ref={userMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="erm-user-btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '5px 10px 5px 5px',
                border: 'none',
                borderRadius: 999,
                background: showUserMenu ? 'rgba(255,255,255,0.14)' : 'transparent',
                color: '#ffffff',
                cursor: 'pointer',
                textAlign: 'left'
              }}
            >
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '999px',
                  background: '#ffffff',
                  border: '2px solid rgba(255,255,255,0.85)',
                  boxSizing: 'border-box',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0
                }}
              >
                {profilePhoto && isUsablePhotoUrl(profilePhoto) ? (
                  <img
                    src={mediaUrl(profilePhoto)}
                    alt={user.full_name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z" fill="#04B58E" />
                    <path d="M12 14C6.47715 14 2 17.134 2 21C2 21.5523 2.44772 22 3 22H21C21.5523 22 22 21.5523 22 21C22 17.134 17.5228 14 12 14Z" fill="#04B58E" />
                  </svg>
                )}
              </span>
              {!isCompact && (
                <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2, minWidth: 0 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.full_name}</span>
                  <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.82)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {jabatan || user.role.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </span>
                </span>
              )}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ transform: showUserMenu ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {showUserMenu && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: 8,
                  background: '#ffffff',
                  borderRadius: 12,
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.15)',
                  border: '1px solid #e5e7eb',
                  minWidth: 180,
                  zIndex: 1000,
                  overflow: 'hidden'
                }}
              >
                {/* Menu Items */}
                <div style={{ padding: 6 }}>
                  <button
                    onClick={() => {
                      // Non-admin cuma boleh ganti password sendiri —
                      // AdminView (User, Bridging, Set Tarif, dll) khusus
                      // role 'admin'.
                      if (user.role === 'admin') {
                        setActiveMenu('admin');
                      } else {
                        setShowGantiPassword(true);
                      }
                      setShowUserMenu(false);
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: 'none',
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: 13,
                      color: '#374151',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      borderRadius: 8,
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#f3f4f6';
                      e.currentTarget.style.color = '#04C99E';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = '#374151';
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 48 48" fill="currentColor">
                      <path d="M 24 4 C 22.423103 4 20.902664 4.1994284 19.451172 4.5371094 A 1.50015 1.50015 0 0 0 18.300781 5.8359375 L 17.982422 8.7382812 C 17.878304 9.6893592 17.328913 10.530853 16.5 11.009766 C 15.672739 11.487724 14.66862 11.540667 13.792969 11.15625 L 13.791016 11.15625 L 11.125 9.9824219 A 1.50015 1.50015 0 0 0 9.4257812 10.330078 C 7.3532865 12.539588 5.7626807 15.215064 4.859375 18.201172 A 1.50015 1.50015 0 0 0 5.4082031 19.845703 L 7.7734375 21.580078 C 8.5457929 22.147918 9 23.042801 9 24 C 9 24.95771 8.5458041 25.853342 7.7734375 26.419922 L 5.4082031 28.152344 A 1.50015 1.50015 0 0 0 4.859375 29.796875 C 5.7625845 32.782665 7.3519262 35.460112 9.4257812 37.669922 A 1.50015 1.50015 0 0 0 11.125 38.015625 L 13.791016 36.841797 C 14.667094 36.456509 15.672169 36.511947 16.5 36.990234 C 17.328913 37.469147 17.878304 38.310641 17.982422 39.261719 L 18.300781 42.164062 A 1.50015 1.50015 0 0 0 19.449219 43.460938 C 20.901371 43.799844 22.423103 44 24 44 C 25.576897 44 27.097336 43.800572 28.548828 43.462891 A 1.50015 1.50015 0 0 0 29.699219 42.164062 L 30.017578 39.261719 C 30.121696 38.310641 30.671087 37.469147 31.5 36.990234 C 32.327261 36.512276 33.33138 36.45738 34.207031 36.841797 L 36.875 38.015625 A 1.50015 1.50015 0 0 0 38.574219 37.669922 C 40.646713 35.460412 42.237319 32.782983 43.140625 29.796875 A 1.50015 1.50015 0 0 0 42.591797 28.152344 L 40.226562 26.419922 C 39.454197 25.853342 39 24.95771 39 24 C 39 23.04229 39.454197 22.146658 40.226562 21.580078 L 42.591797 19.847656 A 1.50015 1.50015 0 0 0 43.140625 18.203125 C 42.237319 15.217017 40.646713 12.539588 38.574219 10.330078 A 1.50015 1.50015 0 0 0 36.875 9.984375 L 34.207031 11.158203 C 33.33138 11.54262 32.327261 11.487724 31.5 11.009766 C 30.671087 10.530853 30.121696 9.6893592 30.017578 8.7382812 L 29.699219 5.8359375 A 1.50015 1.50015 0 0 0 28.550781 4.5390625 C 27.098629 4.2001555 25.576897 4 24 4 z M 24 7 C 24.974302 7 25.90992 7.1748796 26.847656 7.3398438 L 27.035156 9.0644531 C 27.243038 10.963375 28.346913 12.652335 30 13.607422 C 31.654169 14.563134 33.668094 14.673009 35.416016 13.904297 L 37.001953 13.207031 C 38.219788 14.669402 39.183985 16.321182 39.857422 18.130859 L 38.451172 19.162109 C 36.911538 20.291529 36 22.08971 36 24 C 36 25.91029 36.911538 27.708471 38.451172 28.837891 L 39.857422 29.869141 C 39.183985 31.678818 38.219788 33.330598 37.001953 34.792969 L 35.416016 34.095703 C 33.668094 33.326991 31.654169 33.436866 30 34.392578 C 28.346913 35.347665 27.243038 37.036625 27.035156 38.935547 L 26.847656 40.660156 C 25.910002 40.82466 24.973817 41 24 41 C 23.025698 41 22.09008 40.82512 21.152344 40.660156 L 20.964844 38.935547 C 20.756962 37.036625 19.653087 35.347665 18 34.392578 C 16.345831 33.436866 14.331906 33.326991 12.583984 34.095703 L 10.998047 34.792969 C 9.7799772 33.330806 8.8159425 31.678964 8.1425781 29.869141 L 9.5488281 28.837891 C 11.088462 27.708471 12 25.91029 12 24 C 12 22.08971 11.087719 20.290363 9.5488281 19.160156 L 8.1425781 18.128906 C 8.8163325 16.318532 9.7814501 14.667839 11 13.205078 L 12.583984 13.902344 C 14.331906 14.671056 16.345831 14.563134 18 13.607422 C 19.653087 12.652335 20.756962 10.963375 20.964844 9.0644531 L 21.152344 7.3398438 C 22.089998 7.1753403 23.026183 7 24 7 z M 24 16 C 19.599487 16 16 19.59949 16 24 C 16 28.40051 19.599487 32 24 32 C 28.400513 32 32 28.40051 32 24 C 32 19.59949 28.400513 16 24 16 z M 24 19 C 26.779194 19 29 21.220808 29 24 C 29 26.779192 26.779194 29 24 29 C 21.220806 29 19 26.779192 19 24 C 19 21.220808 21.220806 19 24 19 z"></path>
                    </svg>
                    Pengaturan
                  </button>

                  <button
                    onClick={() => {
                      handleLogout();
                      setShowUserMenu(false);
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: 'none',
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: 13,
                      color: '#374151',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      borderRadius: 8,
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#fef2f2';
                      e.currentTarget.style.color = '#ef4444';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = '#374151';
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                      <polyline points="16 17 21 12 16 7"></polyline>
                      <line x1="21" y1="12" x2="9" y2="12"></line>
                    </svg>
                    Keluar
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>
        </header>

        {showGantiPassword && (
          <ModalGantiPassword userId={user.id} onClose={() => setShowGantiPassword(false)} />
        )}

        {/* Content */}
        <main
          style={{
            padding: '20px 20px 20px 24px',
            flex: 1,
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              // Dashboard: tanpa kotak putih pembungkus — tiap kartunya
              // langsung di atas latar halaman. Menu lain tetap dibungkus.
              ...(activeMenu === 'dashboard'
                ? { background: 'transparent', padding: 0, boxShadow: 'none', border: 'none' }
                : { background: '#ffffff', padding: 24, boxShadow: '0 1px 3px rgba(16, 24, 40, 0.06)', border: '1px solid #eef0f2' }),
              borderRadius: 12,
              height: 'calc(100vh - 96px)',
              overflowY: 'auto',
              boxSizing: 'border-box'
            }}
          >
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

