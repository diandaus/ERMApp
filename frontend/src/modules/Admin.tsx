import React from 'react';
import { ModalCariPetugas } from '../components/ModalCariPetugas';
import { TabletRilisTab } from '../components/TabletRilisTab';
import { JENIS_MAPPING_PETUGAS, type JenisMappingPetugas } from '../utils/mappingPetugas';
import Swal from 'sweetalert2';
import { AddUserModal } from '../components/AddUserModal';
import { ModalCariDokter } from '../components/ModalCariDokter';
import { ModalCariPoli } from '../components/ModalCariPoli';

type AppUser = {
  id: number;
  username: string;
  full_name: string;
  role: string;
  is_active?: boolean;
  allowed_modules?: string;
  nip?: string;
  kd_dokter?: string;
};

type BridgingConfig = {
  kode: string;
  nama: string;
  grp: string;
  enabled: boolean;
  config: Record<string, string>;
};

type FieldType = 'url' | 'text' | 'secret' | 'port' | 'toggle';
type FieldDef = { key: string; label: string; type: FieldType; placeholder?: string };
type ServiceDef = { kode: string; nama: string; grp: string; fields: FieldDef[] };

const BRIDGING_DEFS: ServiceDef[] = [
  {
    kode: 'bpjs_vclaim', nama: 'VClaim', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn.bpjs-kesehatan.go.id/vclaim-rest/' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
      { key: 'USERKEY', label: 'User Key', type: 'secret' },
      { key: 'USERCODE', label: 'Kode User (dikirim sebagai "user" ke Insert/Update SEP)', type: 'text', placeholder: 'Maks. 9 karakter, tanpa spasi' },
    ],
  },
  {
    kode: 'bpjs_aplicare', nama: 'Aplicare', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn.bpjs-kesehatan.go.id/aplicaresapp/' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
    ],
  },
  {
    kode: 'bpjs_mobilejkn', nama: 'Mobile JKN (RS)', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn.bpjs-kesehatan.go.id/mobilejkn/' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
      { key: 'USERKEY', label: 'User Key', type: 'secret' },
    ],
  },
  {
    kode: 'bpjs_mobilejknfktp', nama: 'Mobile JKN (FKTP)', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn.bpjs-kesehatan.go.id/mobilejknfktp/' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
      { key: 'USERNAME', label: 'Username', type: 'text' },
      { key: 'PASSWORD', label: 'Password', type: 'secret' },
    ],
  },
  {
    kode: 'bpjs_apotek', nama: 'Apotek Online', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn.bpjs-kesehatan.go.id/apotek/' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
      { key: 'DIAGNOSARUJUKANMASUK', label: 'Diagnosa Rujukan Masuk', type: 'toggle' },
      { key: 'JADIKANBOOKINGSURATKONTROL', label: 'Jadikan Booking Surat Kontrol', type: 'toggle' },
      { key: 'ADDANTRIAN', label: 'Add Antrian', type: 'toggle' },
    ],
  },
  {
    // I-Care BPJS ternyata API bersignature (sama skema dgn VClaim/HFIS —
    // URL+Consumer ID+Secret Key+User Key), BUKAN portal login manual.
    // Padanan entry Khanza: URLAPIICARE/CONSIDAPIICARE/SECRETKEYAPIICARE/
    // USERKEYAPIICARE — key di sini disederhanakan tanpa suffix "APIICARE"
    // krn sudah discope lewat kode 'bpjs_icare' (konvensi sama dgn
    // bpjs_vclaim/bpjs_aplicare/bpjs_mobilejkn di atas).
    kode: 'bpjs_icare', nama: 'I-Care BPJS', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn-dev.bpjs-kesehatan.go.id/ihs_dev/api/rs' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
      { key: 'USERKEY', label: 'User Key', type: 'secret' },
    ],
  },
  {
    kode: 'bpjs_smartclaim', nama: 'Smart Claim', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://apijkn.bpjs-kesehatan.go.id/smartclaim/' },
      { key: 'CONSID', label: 'Consumer ID', type: 'text' },
      { key: 'SECRETKEY', label: 'Secret Key', type: 'secret' },
    ],
  },
  {
    kode: 'bpjs_pcare', nama: 'PCare', grp: 'bpjs',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url', placeholder: 'https://new-api.bpjs-kesehatan.go.id/apotek/' },
      { key: 'USERNAME', label: 'Username', type: 'text' },
      { key: 'PASSWORD', label: 'Password', type: 'secret' },
    ],
  },
  {
    kode: 'satu_sehat', nama: 'Satu Sehat', grp: 'satusehat',
    fields: [
      { key: 'CLIENTIDSATUSEHAT', label: 'Client ID', type: 'text' },
      { key: 'SECRETKEYSATUSEHAT', label: 'Secret Key', type: 'secret' },
      { key: 'URLAUTHSATUSEHAT', label: 'URL Auth', type: 'url', placeholder: 'https://api-satusehat.kemkes.go.id/oauth2/v1' },
      { key: 'URLFHIRSATUSEHAT', label: 'URL FHIR', type: 'url', placeholder: 'https://api-satusehat.kemkes.go.id/fhir-r4/v1' },
      { key: 'IDSATUSEHAT', label: 'Organization ID', type: 'text' },
      { key: 'KELURAHANSATUSEHAT', label: 'Kode Kelurahan', type: 'text' },
      { key: 'KECAMATANSATUSEHAT', label: 'Kode Kecamatan', type: 'text' },
      { key: 'KABUPATENSATUSEHAT', label: 'Kode Kabupaten', type: 'text' },
      { key: 'PROPINSISATUSEHAT', label: 'Kode Provinsi', type: 'text' },
      { key: 'KODEPOSSATUSEHAT', label: 'Kode Pos', type: 'text' },
    ],
  },
  {
    kode: 'sisrute', nama: 'SISRUTE', grp: 'kemkes',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url' },
      { key: 'USERNAME', label: 'Username', type: 'text' },
      { key: 'PASSWORD', label: 'Password', type: 'secret' },
    ],
  },
  {
    kode: 'sirs', nama: 'SIRS Online', grp: 'kemkes',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url' },
      { key: 'USERNAME', label: 'Username', type: 'text' },
      { key: 'PASSWORD', label: 'Password', type: 'secret' },
    ],
  },
  {
    kode: 'sitt', nama: 'SITT (TB)', grp: 'kemkes',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url' },
      { key: 'USERNAME', label: 'Username', type: 'text' },
      { key: 'PASSWORD', label: 'Password', type: 'secret' },
    ],
  },
  {
    kode: 'corona', nama: 'Covid-19 Kemenkes', grp: 'kemkes',
    fields: [
      { key: 'URL', label: 'URL / Base URL', type: 'url' },
      { key: 'USERNAME', label: 'Username', type: 'text' },
      { key: 'PASSWORD', label: 'Password', type: 'secret' },
    ],
  },
  {
    // E-Klaim (grouper resmi iDRG/INACBG Kemenkes) — server TERPISAH di
    // jaringan RS (biasanya http://<ip-server-eklaim>/E-Klaim/ws.php),
    // Encryption Key di-generate lewat menu Setup > Integrasi > SIMRS di
    // Aplikasi E-Klaim itu sendiri (256-bit/64 karakter hex), lihat
    // backend/eklaim_handler.go.
    kode: 'eklaim', nama: 'E-Klaim (iDRG/INACBG)', grp: 'kemkes',
    fields: [
      { key: 'URL', label: 'URL Web Service', type: 'url', placeholder: 'http://192.168.1.x/E-Klaim/ws.php' },
      { key: 'KEY', label: 'Encryption Key (256-bit hex)', type: 'secret' },
      // Payplan ID & Code dari aplikasi E-Klaim > Setup > Jaminan — tetap
      // per-RS (bukan per-klaim), jadi cukup diisi sekali di sini, dipakai
      // otomatis oleh backend/eklaim_handler.go tiap set_claim_data.
      { key: 'PAYOR_ID', label: 'Payor ID', type: 'text', placeholder: 'dari E-Klaim > Setup > Jaminan, mis. 3' },
      { key: 'PAYOR_CD', label: 'Payor Code', type: 'text', placeholder: 'mis. JKN' },
      { key: 'KODE_TARIF', label: 'Kode Tarif', type: 'text', placeholder: 'mis. DS' },
    ],
  },
  {
    // wa-gateway/ — servis Node.js/Baileys terpisah (WhatsApp Web tidak
    // resmi, gratis — bukan WhatsApp Business API resmi), lihat
    // backend/wa_gateway_handler.go. URL = alamat servis itu (mis.
    // http://localhost:3200), API Key harus sama persis dgn API_KEY di
    // wa-gateway/.env. Setelah diisi & disimpan, pairing (scan QR) dilakukan
    // lewat halaman terpisah (belum ada tab-nya di sini).
    kode: 'wa_gateway', nama: 'WhatsApp Gateway', grp: 'lainnya',
    fields: [
      { key: 'URL', label: 'URL Servis wa-gateway', type: 'url', placeholder: 'http://localhost:3200' },
      { key: 'APIKEY', label: 'API Key', type: 'secret' },
    ],
  },
];

const GROUPS = [
  { id: 'bpjs',      label: 'BPJS Kesehatan',  color: '#16a34a', icon: '🏥', bgLight: '#f0fdf4', borderColor: '#86efac' },
  { id: 'satusehat', label: 'Satu Sehat',       color: '#2563eb', icon: '🇮🇩', bgLight: '#eff6ff', borderColor: '#93c5fd' },
  { id: 'kemkes',    label: 'Kemkes Lainnya',   color: '#ea580c', icon: '🏛️', bgLight: '#fff7ed', borderColor: '#fed7aa' },
  { id: 'lainnya',   label: 'Integrasi Lainnya', color: '#0d9488', icon: '🔌', bgLight: '#f0fdfa', borderColor: '#5eead4' },
];

// Set Penggunaan Tarif — padanan setting/DlgSetTarif.java. 11 saklar
// Yes/No system-wide (tabel set_tarif, SELALU tepat satu baris) yang
// mengontrol apakah menu pemeriksaan/tarif di modul lain difilter
// berdasarkan poli/ruang/jenis-bayar/kelas pasien. Nama field & urutan
// PERSIS kolom DB (bukan urutan bebas) supaya gampang dicocokkan ke
// backend/set_tarif_handler.go.
type SetTarifKey =
  | 'poli_ralan' | 'cara_bayar_ralan' | 'ruang_ranap' | 'cara_bayar_ranap'
  | 'cara_bayar_lab' | 'cara_bayar_radiologi' | 'cara_bayar_operasi'
  | 'kelas_ranap' | 'kelas_lab' | 'kelas_radiologi' | 'kelas_operasi';

const SET_TARIF_ITEMS: { key: SetTarifKey; label: string }[] = [
  { key: 'poli_ralan', label: 'Per Poli Ralan' },
  { key: 'cara_bayar_ralan', label: 'Per Jenis Bayar Ralan' },
  { key: 'ruang_ranap', label: 'Per Ruang Ranap' },
  { key: 'cara_bayar_ranap', label: 'Per Jenis Bayar Ranap' },
  { key: 'cara_bayar_lab', label: 'Per Jenis Bayar Laborat' },
  { key: 'cara_bayar_radiologi', label: 'Per Jenis Bayar Radiologi' },
  { key: 'cara_bayar_operasi', label: 'Per Jenis Bayar Operasi' },
  { key: 'kelas_ranap', label: 'Per Kelas Ranap' },
  { key: 'kelas_lab', label: 'Per Kelas Laborat' },
  { key: 'kelas_radiologi', label: 'Per Kelas Radiologi' },
  { key: 'kelas_operasi', label: 'Per Kelas Operasi' },
];

const SET_TARIF_DEFAULT: Record<SetTarifKey, 'Yes' | 'No'> = {
  poli_ralan: 'No', cara_bayar_ralan: 'No', ruang_ranap: 'No', cara_bayar_ranap: 'No',
  cara_bayar_lab: 'No', cara_bayar_radiologi: 'No', cara_bayar_operasi: 'No',
  kelas_ranap: 'No', kelas_lab: 'No', kelas_radiologi: 'No', kelas_operasi: 'No',
};

export const AdminView: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<'users' | 'settings' | 'bridging' | 'set-tarif' | 'poli-dokter' | 'petugas-mapping' | 'tablet'>('users');
  const [users, setUsers] = React.useState<AppUser[]>([]);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savingId, setSavingId] = React.useState<number | null>(null);

  const [showModal, setShowModal] = React.useState<boolean>(false);
  const [editingUser, setEditingUser] = React.useState<AppUser | null>(null);

  const [namaInstansi, setNamaInstansi] = React.useState<string>('');
  const [alamatInstansi, setAlamatInstansi] = React.useState<string>('');
  const [kotaRs, setKotaRs] = React.useState<string>('');
  const [kontak, setKontak] = React.useState<string>('');
  const [emailRs, setEmailRs] = React.useState<string>('');
  const [kodePpkBpjs, setKodePpkBpjs] = React.useState<string>('');
  const [kodePpkKemenkes, setKodePpkKemenkes] = React.useState<string>('');
  const [nomorIzinSarana, setNomorIzinSarana] = React.useState<string>('');
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [logoPreview, setLogoPreview] = React.useState<string>('');
  const [savingSettings, setSavingSettings] = React.useState<boolean>(false);

  // Bridging state
  const [bridgingList, setBridgingList]         = React.useState<BridgingConfig[]>([]);
  const [bridgingDraft, setBridgingDraft]       = React.useState<Record<string, Record<string, string>>>({});
  const [bridgingEnabled, setBridgingEnabled]   = React.useState<Record<string, boolean>>({});
  const [savingBridging, setSavingBridging]     = React.useState<string | null>(null);
  const [expandedService, setExpandedService]   = React.useState<Set<string>>(new Set());
  const [showSecret, setShowSecret]             = React.useState<Record<string, boolean>>({});

  // WhatsApp Gateway pairing state — modal scan QR (lihat renderWaPairingModal)
  const [showWaPairing, setShowWaPairing] = React.useState(false);
  const [waStatus, setWaStatus] = React.useState<{ state: string; connected: boolean; number: string | null } | null>(null);
  const [waQr, setWaQr] = React.useState<string | null>(null);
  const [waError, setWaError] = React.useState('');

  // E-Klaim — Kelola Coder NIK (master data inacbg_coder_nik, dipakai
  // Grouping INACBG utk pilih Coder NIK per klaim, bukan diketik manual)
  const [showCoderNik, setShowCoderNik] = React.useState(false);
  const [coderList, setCoderList] = React.useState<{ nik: string; nama: string; no_ik: string }[]>([]);
  const [coderSearch, setCoderSearch] = React.useState('');
  const [coderLoading, setCoderLoading] = React.useState(false);
  const [coderError, setCoderError] = React.useState('');
  const [coderEditingNik, setCoderEditingNik] = React.useState<string | null>(null);
  const [coderNoIkDraft, setCoderNoIkDraft] = React.useState('');
  const [coderAdding, setCoderAdding] = React.useState(false);
  const [pegawaiSearch, setPegawaiSearch] = React.useState('');
  const [pegawaiOptions, setPegawaiOptions] = React.useState<{ nik: string; nama: string; jbtn: string }[]>([]);
  const [pegawaiPicked, setPegawaiPicked] = React.useState<{ nik: string; nama: string } | null>(null);
  const [coderSaving, setCoderSaving] = React.useState(false);
  const [loadingWa, setLoadingWa] = React.useState(false);

  // Set Penggunaan Tarif state — padanan set_tarif.java, 11 saklar Yes/No.
  const [setTarif, setSetTarif] = React.useState<Record<SetTarifKey, 'Yes' | 'No'>>(SET_TARIF_DEFAULT);
  const [loadingSetTarif, setLoadingSetTarif] = React.useState(false);
  const [savingSetTarif, setSavingSetTarif] = React.useState(false);

  // Mapping Dokter Poliklinik — petakan poliklinik -> dokter (bisa lebih
  // dari 1 dokter per poli), dipakai fitur Rujuk (RujukanInternalModal.tsx
  // via Pemeriksaan.tsx) supaya dokter tujuan otomatis tersaring begitu
  // poli dituju dipilih.
  const [poliDokterList, setPoliDokterList] = React.useState<{ id: number; kd_poli: string; nm_poli: string; kd_dokter: string; nm_dokter: string }[]>([]);
  const [loadingPoliDokter, setLoadingPoliDokter] = React.useState(false);
  const [pdmKdPoli, setPdmKdPoli] = React.useState('');
  const [pdmNmPoli, setPdmNmPoli] = React.useState('');
  const [pdmKdDokter, setPdmKdDokter] = React.useState('');
  const [pdmNmDokter, setPdmNmDokter] = React.useState('');
  const [showPdmPoliPicker, setShowPdmPoliPicker] = React.useState(false);
  const [showPdmDokterPicker, setShowPdmDokterPicker] = React.useState(false);
  const [savingPoliDokter, setSavingPoliDokter] = React.useState(false);

  // Mapping Petugas — petugas default per jenis input hasil (USG,
  // Radiologi, Lab PK/PA), dipakai resolvePetugasDefault
  // (utils/mappingPetugas.ts) di modal2 input hasil.
  const [petugasMapList, setPetugasMapList] = React.useState<{ jenis: string; nip: string; nama: string }[]>([]);
  const [loadingPetugasMap, setLoadingPetugasMap] = React.useState(false);
  const [pmJenis, setPmJenis] = React.useState<JenisMappingPetugas>('usg');
  const [pmNip, setPmNip] = React.useState('');
  const [pmNama, setPmNama] = React.useState('');
  const [showPmPetugasPicker, setShowPmPetugasPicker] = React.useState(false);
  const [savingPetugasMap, setSavingPetugasMap] = React.useState(false);

  // ─── User Management ─────────────────────────────────────────────────────

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/users');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengambil data user');
      setUsers(data as AppUser[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { void loadUsers(); }, []);

  const handleUpdate = async (u: AppUser) => {
    setSavingId(u.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: u.full_name, role: u.role, is_active: u.is_active ?? true })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error || 'Gagal menyimpan perubahan user');
      await loadUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat menyimpan user');
    } finally {
      setSavingId(null);
    }
  };

  const handleResetPassword = async (u: AppUser) => {
    const confirmReset = window.confirm(`Reset password user "${u.username}" ke nilai default "123456"?`);
    if (!confirmReset) return;
    setSavingId(u.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: '123456' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error || 'Gagal reset password');
      alert(`Password user "${u.username}" telah direset ke: 123456`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat reset password');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    const user = users.find((u) => u.id === id);
    if (!user) return;
    const result = await Swal.fire({
      title: 'Hapus User?',
      html: `Apakah Anda yakin ingin menghapus user <strong>${user.username}</strong> (${user.full_name})?<br/><br/><span style="color: #dc2626; font-weight: 500;">Data yang dihapus tidak dapat dikembalikan!</span>`,
      icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#dc2626', cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus', cancelButtonText: 'Batal'
    });
    if (!result.isConfirmed) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as any).error || 'Gagal menghapus user');
      }
      await Swal.fire({ title: 'Berhasil!', text: `User ${user.username} telah dihapus`, icon: 'success', confirmButtonColor: '#2563eb' });
      await loadUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat menghapus user');
      await Swal.fire({ title: 'Gagal!', text: e instanceof Error ? e.message : 'Terjadi kesalahan', icon: 'error', confirmButtonColor: '#dc2626' });
    }
  };

  const handleToggleActive = (id: number, value: boolean) =>
    setUsers((prev) => prev.map((u) => u.id === id ? { ...u, is_active: value } : u));

  const handleRoleChange = (id: number, role: AppUser['role']) =>
    setUsers((prev) => prev.map((u) => u.id === id ? { ...u, role } : u));

  // ─── Settings ────────────────────────────────────────────────────────────

  const loadSettings = async () => {
    try {
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (res.ok) {
        setNamaInstansi(data.nama_instansi || '');
        setAlamatInstansi(data.alamat || '');
        setKotaRs(data.kota_rs || '');
        setKontak(data.kontak || '');
        setEmailRs(data.email_rs || '');
        setKodePpkBpjs(data.kode_ppk_bpjs || '');
        setKodePpkKemenkes(data.kode_ppk_kemenkes || '');
        setNomorIzinSarana(data.nomor_izin_sarana || '');
        if (data.logo_url) setLogoPreview(data.logo_url);
      }
    } catch (e) {
      console.error('Gagal load settings:', e);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'settings') void loadSettings();
  }, [activeTab]);

  // WhatsApp Gateway pairing — poll status+QR tiap 3 detik selama modal
  // terbuka & belum terhubung, biar QR yg tampil selalu yg terbaru (Baileys
  // ganti QR tiap ~20 detik kalau belum di-scan) dan berhenti otomatis begitu
  // status jadi connected.
  React.useEffect(() => {
    if (!showWaPairing) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const [statusRes, qrRes] = await Promise.all([
          fetch('/api/wa-gateway/status'),
          fetch('/api/wa-gateway/qr'),
        ]);
        const statusData = await statusRes.json();
        const qrData = await qrRes.json();
        if (cancelled) return;
        if (!statusRes.ok) {
          setWaError(statusData.error || 'Gagal menghubungi WhatsApp Gateway');
          setWaStatus(null);
          setWaQr(null);
          return;
        }
        setWaError('');
        setWaStatus(statusData);
        setWaQr(qrData.qr || null);
      } catch {
        if (!cancelled) setWaError('Gagal menghubungi server');
      } finally {
        if (!cancelled) setLoadingWa(false);
      }
    };
    setLoadingWa(true);
    void poll();
    const interval = setInterval(poll, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [showWaPairing]);

  const handleWaLogout = async () => {
    const confirm = await Swal.fire({
      title: 'Putuskan sesi WhatsApp?',
      text: 'Nomor yang terhubung akan logout, perlu scan QR baru untuk pairing ulang.',
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Ya, Putuskan', cancelButtonText: 'Batal', confirmButtonColor: '#dc2626',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch('/api/wa-gateway/logout', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memutuskan sesi');
      setWaStatus(null);
      setWaQr(null);
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan' });
    }
  };

  // Kelola Coder NIK (E-Klaim) — muat ulang tiap modal dibuka / kata kunci
  // cari berubah (debounce ringan spy tidak nembak request tiap ketikan).
  React.useEffect(() => {
    if (!showCoderNik) return;
    const t = setTimeout(async () => {
      setCoderLoading(true);
      setCoderError('');
      try {
        const res = await fetch(`/api/bridging/eklaim/coder-nik/list?q=${encodeURIComponent(coderSearch)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar Coder NIK');
        setCoderList(Array.isArray(data) ? data : []);
      } catch (e) {
        setCoderError(e instanceof Error ? e.message : 'Terjadi kesalahan');
      } finally {
        setCoderLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [showCoderNik, coderSearch]);

  // Pencarian pegawai utk dipilih saat "+ Tambah Coder" (endpoint /api/pegawai
  // yg sudah dipakai fitur lain — search by nik/nama/jbtn).
  React.useEffect(() => {
    if (!coderAdding || pegawaiSearch.trim() === '') { setPegawaiOptions([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/pegawai?search=${encodeURIComponent(pegawaiSearch)}`);
        const data = await res.json();
        if (res.ok) setPegawaiOptions(Array.isArray(data) ? data : []);
      } catch { /* biarkan opsi kosong, bukan error fatal */ }
    }, 300);
    return () => clearTimeout(t);
  }, [coderAdding, pegawaiSearch]);

  const resetCoderForm = () => {
    setCoderAdding(false);
    setCoderEditingNik(null);
    setCoderNoIkDraft('');
    setPegawaiPicked(null);
    setPegawaiSearch('');
    setPegawaiOptions([]);
  };

  const handleSaveCoder = async (nik: string) => {
    if (!coderNoIkDraft.trim()) return;
    setCoderSaving(true);
    try {
      const res = await fetch('/api/bridging/eklaim/coder-nik', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nik, no_ik: coderNoIkDraft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan');
      resetCoderForm();
      const r2 = await fetch(`/api/bridging/eklaim/coder-nik/list?q=${encodeURIComponent(coderSearch)}`);
      const d2 = await r2.json();
      if (r2.ok) setCoderList(Array.isArray(d2) ? d2 : []);
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan' });
    } finally {
      setCoderSaving(false);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setLogoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('nama_instansi', namaInstansi);
      formData.append('alamat', alamatInstansi);
      formData.append('kota_rs', kotaRs);
      formData.append('kontak', kontak);
      formData.append('email_rs', emailRs);
      formData.append('kode_ppk_bpjs', kodePpkBpjs);
      formData.append('kode_ppk_kemenkes', kodePpkKemenkes);
      formData.append('nomor_izin_sarana', nomorIzinSarana);
      if (logoFile) formData.append('logo', logoFile);
      const res = await fetch('/api/admin/settings', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan');
      await Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Pengaturan instansi berhasil disimpan', confirmButtonText: 'OK', confirmButtonColor: '#2563eb' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setSavingSettings(false);
    }
  };

  // ─── Bridging ─────────────────────────────────────────────────────────────

  const loadBridging = async () => {
    try {
      const res = await fetch('/api/admin/bridging');
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) return;
      setBridgingList(data as BridgingConfig[]);
      const draft: Record<string, Record<string, string>> = {};
      const enabled: Record<string, boolean> = {};
      (data as BridgingConfig[]).forEach(b => {
        draft[b.kode] = { ...(b.config ?? {}) };
        enabled[b.kode] = b.enabled;
      });
      setBridgingDraft(draft);
      setBridgingEnabled(enabled);
    } catch { /* silent */ }
  };

  React.useEffect(() => {
    if (activeTab === 'bridging') void loadBridging();
  }, [activeTab]);

  const setConfigDraft = (kode: string, field: string, val: string) =>
    setBridgingDraft(prev => ({ ...prev, [kode]: { ...(prev[kode] ?? {}), [field]: val } }));

  const toggleEnabled = (kode: string) =>
    setBridgingEnabled(prev => ({ ...prev, [kode]: !prev[kode] }));

  const toggleSecret = (key: string) =>
    setShowSecret(prev => ({ ...prev, [key]: !prev[key] }));

  const toggleExpanded = (kode: string) =>
    setExpandedService(prev => {
      const next = new Set(prev);
      next.has(kode) ? next.delete(kode) : next.add(kode);
      return next;
    });

  const handleSaveBridging = async (kode: string) => {
    // Kalau belum pernah tersimpan (belum ada baris di setting_bridging),
    // bridgingList tidak akan punya entri untuk kode ini — pakai metadata
    // statis dari BRIDGING_DEFS supaya penyimpanan pertama kali tetap jalan.
    const existing = bridgingList.find(x => x.kode === kode);
    const def = BRIDGING_DEFS.find(d => d.kode === kode);
    if (!existing && !def) return;
    const nama = existing?.nama ?? def!.nama;
    const grp = existing?.grp ?? def!.grp;
    setSavingBridging(kode);
    try {
      const payload: BridgingConfig = {
        kode,
        nama,
        grp,
        enabled: bridgingEnabled[kode] ?? existing?.enabled ?? true,
        config: bridgingDraft[kode] ?? {},
      };
      const res = await fetch('/api/admin/bridging', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan');
      await Swal.fire({ icon: 'success', title: 'Berhasil!', text: `Konfigurasi ${nama} berhasil disimpan`, confirmButtonColor: '#2563eb', timer: 1500, showConfirmButton: false });
      await loadBridging();
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan', confirmButtonColor: '#2563eb' });
    } finally {
      setSavingBridging(null);
    }
  };

  // ─── Render Helpers ───────────────────────────────────────────────────────

  const renderField = (kode: string, field: FieldDef, grpColor: string) => {
    const draft = bridgingDraft[kode] ?? {};
    const secretKey = `${kode}_${field.key}`;
    const visible = showSecret[secretKey];
    const val = draft[field.key] ?? '';

    if (field.type === 'toggle') {
      const isOn = val === 'true' || val === '1' || val === 'yes';
      return (
        <div key={field.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
          <span style={{ fontSize: 13, color: '#374151' }}>{field.label}</span>
          <div
            onClick={() => setConfigDraft(kode, field.key, isOn ? 'false' : 'true')}
            style={{ width: 36, height: 20, borderRadius: 10, position: 'relative', cursor: 'pointer', background: isOn ? grpColor : '#d1d5db', transition: 'background 0.2s', flexShrink: 0 }}
          >
            <div style={{ position: 'absolute', top: 2, left: isOn ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
          </div>
        </div>
      );
    }

    const isSecret = field.type === 'secret';
    return (
      <div key={field.key}>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 500, color: '#6b7280', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          {field.label}
        </label>
        <div style={{ position: 'relative' }}>
          <input
            type={isSecret && !visible ? 'password' : 'text'}
            value={val}
            onChange={e => setConfigDraft(kode, field.key, e.target.value)}
            placeholder={field.placeholder ?? (field.type === 'port' ? '8080' : `Masukkan ${field.label}`)}
            style={{
              width: '100%', padding: isSecret ? '8px 36px 8px 10px' : '8px 10px',
              borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none',
              boxSizing: 'border-box',
              fontFamily: field.type === 'url' || field.type === 'port' ? 'monospace' : 'inherit',
            }}
          />
          {isSecret && (
            <button
              type="button"
              onClick={() => toggleSecret(secretKey)}
              style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', padding: 0, display: 'flex' }}
            >
              {visible
                ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderServiceCard = (def: ServiceDef, grp: typeof GROUPS[number]) => {
    const b = Array.isArray(bridgingList) ? bridgingList.find(x => x.kode === def.kode) : undefined;
    const enabled = bridgingEnabled[def.kode] ?? false;
    const expanded = expandedService.has(def.kode);
    const saving = savingBridging === def.kode;
    const toggleFields = def.fields.filter(f => f.type === 'toggle');
    const inputFields  = def.fields.filter(f => f.type !== 'toggle');

    return (
      <div key={def.kode} style={{ borderRadius: 10, border: `1px solid ${grp.borderColor}`, overflow: 'hidden', background: '#fff' }}>
        {/* Service header */}
        <div
          onClick={() => toggleExpanded(def.kode)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: expanded ? grp.bgLight : '#fafafa', cursor: 'pointer', userSelect: 'none' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={grp.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s', flexShrink: 0 }}>
              <polyline points="9 18 15 12 9 6"/>
            </svg>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{def.nama}</span>
            {!b && <span style={{ fontSize: 11, color: '#9ca3af', fontStyle: 'italic' }}>(belum tersinkron)</span>}
            {b && enabled && <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 20, background: grp.bgLight, color: grp.color, fontWeight: 600, border: `1px solid ${grp.borderColor}` }}>Aktif</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} onClick={e => e.stopPropagation()}>
            <div
              onClick={() => toggleEnabled(def.kode)}
              style={{ width: 32, height: 18, borderRadius: 9, position: 'relative', cursor: 'pointer', background: enabled ? grp.color : '#d1d5db', transition: 'background 0.2s' }}
            >
              <div style={{ position: 'absolute', top: 2, left: enabled ? 16 : 2, width: 14, height: 14, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            </div>
          </div>
        </div>

        {/* Expanded content */}
        {expanded && (
          <div style={{ padding: 14, borderTop: `1px solid ${grp.borderColor}` }}>
            {/* Input fields grid */}
            {inputFields.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '10px 16px', marginBottom: toggleFields.length > 0 ? 14 : 0 }}>
                {inputFields.map(f => renderField(def.kode, f, grp.color))}
              </div>
            )}

            {/* Toggle fields */}
            {toggleFields.length > 0 && (
              <div style={{ borderRadius: 8, border: '1px solid #f3f4f6', padding: '4px 12px', marginBottom: 12, background: '#fafafa' }}>
                {toggleFields.map(f => renderField(def.kode, f, grp.color))}
              </div>
            )}

            {/* Save button (+ Pairing khusus WhatsApp Gateway) */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              {def.kode === 'wa_gateway' && (
                <button
                  onClick={() => setShowWaPairing(true)}
                  style={{ padding: '7px 20px', borderRadius: 8, border: `1px solid ${grp.color}`, background: '#fff', color: grp.color, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
                >
                  Pairing (Scan QR)
                </button>
              )}
              {def.kode === 'eklaim' && (
                <button
                  onClick={() => setShowCoderNik(true)}
                  style={{ padding: '7px 20px', borderRadius: 8, border: `1px solid ${grp.color}`, background: '#fff', color: grp.color, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
                >
                  Kelola Coder NIK
                </button>
              )}
              <button
                onClick={() => void handleSaveBridging(def.kode)}
                disabled={saving}
                style={{ padding: '7px 20px', borderRadius: 8, border: 'none', background: saving ? '#9ca3af' : grp.color, color: '#fff', fontSize: 13, fontWeight: 500, cursor: saving ? 'not-allowed' : 'pointer' }}
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── Set Penggunaan Tarif ─────────────────────────────────────────────────

  const loadSetTarif = async () => {
    setLoadingSetTarif(true);
    try {
      const res = await fetch('/api/pengaturan/tarif');
      const data = await res.json();
      if (res.ok && data) setSetTarif({ ...SET_TARIF_DEFAULT, ...data });
    } catch { /* silent */ } finally {
      setLoadingSetTarif(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'set-tarif') void loadSetTarif();
  }, [activeTab]);

  const toggleSetTarif = (key: SetTarifKey) =>
    setSetTarif(prev => ({ ...prev, [key]: prev[key] === 'Yes' ? 'No' : 'Yes' }));

  const handleSaveSetTarif = async () => {
    setSavingSetTarif(true);
    try {
      const res = await fetch('/api/pengaturan/tarif', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(setTarif),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan tarif');
      await Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Pengaturan tarif berhasil disimpan', confirmButtonColor: '#2563eb', timer: 1500, showConfirmButton: false });
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan', confirmButtonColor: '#2563eb' });
    } finally {
      setSavingSetTarif(false);
    }
  };

  // ─── Mapping Dokter Poliklinik ────────────────────────────────────────────

  const loadPoliDokterMapping = async () => {
    setLoadingPoliDokter(true);
    try {
      const res = await fetch('/api/poli-dokter-mapping');
      const data = await res.json();
      if (res.ok) setPoliDokterList(Array.isArray(data) ? data : []);
    } catch { /* silent */ } finally {
      setLoadingPoliDokter(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'poli-dokter') void loadPoliDokterMapping();
  }, [activeTab]);

  const resetPdmForm = () => {
    setPdmKdPoli(''); setPdmNmPoli('');
    setPdmKdDokter(''); setPdmNmDokter('');
  };

  const handleAddPoliDokterMapping = async () => {
    if (!pdmKdPoli || !pdmKdDokter) {
      Swal.fire({ icon: 'warning', title: 'Pilih poliklinik dan dokter dulu', confirmButtonColor: '#2563eb' });
      return;
    }
    setSavingPoliDokter(true);
    try {
      const res = await fetch('/api/poli-dokter-mapping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kd_poli: pdmKdPoli, kd_dokter: pdmKdDokter }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal simpan mapping');
      resetPdmForm();
      await loadPoliDokterMapping();
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan', confirmButtonColor: '#2563eb' });
    } finally {
      setSavingPoliDokter(false);
    }
  };

  const handleHapusPoliDokterMapping = async (id: number, nmPoli: string, nmDokter: string) => {
    const confirm = await Swal.fire({
      icon: 'warning', title: 'Hapus mapping ini?', text: `${nmDokter} — ${nmPoli}`,
      showCancelButton: true, confirmButtonText: 'Hapus', cancelButtonText: 'Batal', confirmButtonColor: '#dc2626',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/poli-dokter-mapping/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal hapus mapping');
      await loadPoliDokterMapping();
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan', confirmButtonColor: '#2563eb' });
    }
  };

  // ─── Mapping Petugas ──────────────────────────────────────────────────────

  const loadPetugasMapping = async () => {
    setLoadingPetugasMap(true);
    try {
      const res = await fetch('/api/mapping-petugas');
      const data = await res.json();
      if (res.ok) setPetugasMapList(Array.isArray(data) ? data : []);
    } catch { /* silent */ } finally {
      setLoadingPetugasMap(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'petugas-mapping') void loadPetugasMapping();
  }, [activeTab]);

  const handleSimpanPetugasMapping = async () => {
    if (!pmNip) {
      Swal.fire({ icon: 'warning', title: 'Pilih petugas dulu', confirmButtonColor: '#2563eb' });
      return;
    }
    setSavingPetugasMap(true);
    try {
      const res = await fetch('/api/mapping-petugas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jenis: pmJenis, nip: pmNip }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal simpan mapping');
      setPmNip(''); setPmNama('');
      await loadPetugasMapping();
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan', confirmButtonColor: '#2563eb' });
    } finally {
      setSavingPetugasMap(false);
    }
  };

  const handleHapusPetugasMapping = async (jenis: string, label: string, nama: string) => {
    const confirm = await Swal.fire({
      icon: 'warning', title: 'Hapus mapping ini?', text: `${label} — ${nama}`,
      showCancelButton: true, confirmButtonText: 'Hapus', cancelButtonText: 'Batal', confirmButtonColor: '#dc2626',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/mapping-petugas/${encodeURIComponent(jenis)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal hapus mapping');
      await loadPetugasMapping();
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan', confirmButtonColor: '#2563eb' });
    }
  };

  // ─── Main Render ──────────────────────────────────────────────────────────

  return (
    <section style={{ background: '#ffffff', borderRadius: 16, padding: 24, boxShadow: '0 10px 30px rgba(15,23,42,0.08)', border: '1px solid #e5e7eb' }}>
      {/* Tab Navigation */}
      <div style={{ marginBottom: 24, borderBottom: '2px solid #e5e7eb' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['users', 'settings', 'bridging', 'set-tarif', 'poli-dokter', 'petugas-mapping', 'tablet'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '12px 24px', border: 'none', background: 'transparent',
                color: activeTab === tab ? '#2563eb' : '#6b7280',
                fontSize: 14, fontWeight: activeTab === tab ? 600 : 400,
                cursor: 'pointer',
                borderBottom: activeTab === tab ? '2px solid #2563eb' : '2px solid transparent',
                marginBottom: -2, transition: 'all 0.2s'
              }}
            >
              {tab === 'users' ? 'Manajemen User' : tab === 'settings' ? 'Pengaturan Instansi' : tab === 'bridging' ? 'Pengaturan Bridging' : tab === 'set-tarif' ? 'Set Penggunaan Tarif' : tab === 'poli-dokter' ? 'Mapping Dokter Poliklinik' : tab === 'petugas-mapping' ? 'Mapping Petugas' : 'Aplikasi Tablet'}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Users */}
      {activeTab === 'users' && (
        <>
          {error && (
            <div style={{ marginBottom: 16, padding: 12, borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 13 }}>
              {error}
            </div>
          )}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#111827' }}>Daftar User</h3>
              <button
                onClick={() => setShowModal(true)}
                style={{ padding: '10px 20px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 2px 4px rgba(37,99,235,0.2)' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                User Baru
              </button>
            </div>
            <div style={{ borderRadius: 8, border: '1px solid #e5e7eb', overflow: 'hidden', background: '#fff' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Username</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Nama Lengkap</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>NIP Petugas Klinis</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Kode Dokter</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Role</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Hak Akses Modul</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Status</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#374151' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <td style={{ padding: '12px 16px', color: '#111827' }}>{u.username}</td>
                      <td style={{ padding: '12px 16px', color: '#111827' }}>{u.full_name}</td>
                      <td style={{ padding: '12px 16px', color: u.nip ? '#111827' : '#9ca3af', fontStyle: u.nip ? 'normal' : 'italic' }}>{u.nip || 'Belum di-link'}</td>
                      <td style={{ padding: '12px 16px', color: u.kd_dokter ? '#111827' : (u.role === 'dokter' ? '#dc2626' : '#9ca3af'), fontStyle: u.kd_dokter ? 'normal' : 'italic' }}>
                        {u.kd_dokter || 'Belum di-link'}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 500,
                          background: u.role === 'admin' ? '#fee2e2' : u.role === 'dokter' ? '#dbeafe' : u.role === 'farmasi' ? '#dcfce7' : u.role === 'kasir' ? '#fef3c7' : u.role === 'rekam_medis' ? '#EBFAED' : u.role === 'pendaftaran' ? '#f3f4f6' : '#ede9fe',
                          color: u.role === 'admin' ? '#dc2626' : u.role === 'dokter' ? '#2563eb' : u.role === 'farmasi' ? '#16a34a' : u.role === 'kasir' ? '#ca8a04' : u.role === 'rekam_medis' ? '#04B58E' : u.role === 'pendaftaran' ? '#6b7280' : '#6d28d9'
                        }}>
                          {u.role === 'pendaftaran' ? 'Pendaftaran' : u.role === 'dokter' ? 'Dokter' : u.role === 'farmasi' ? 'Farmasi' : u.role === 'kasir' ? 'Kasir' : u.role === 'rekam_medis' ? 'Rekam Medis' : u.role === 'admin' ? 'Admin' : u.role}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 300, maxHeight: 80, overflow: 'auto' }}>
                          {u.allowed_modules ? (
                            u.allowed_modules.split(',').map((mod) => (
                              <span key={mod} style={{ padding: '2px 8px', borderRadius: 4, background: '#dbeafe', color: '#1e40af', fontSize: 11, fontWeight: 500, whiteSpace: 'nowrap' }}>
                                {mod}
                              </span>
                            ))
                          ) : (
                            <span style={{ fontSize: 11, color: '#9ca3af', fontStyle: 'italic' }}>Tidak ada modul</span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                          <input type="checkbox" checked={u.is_active ?? true} onChange={(e) => handleToggleActive(u.id, e.target.checked)} style={{ cursor: 'pointer' }} />
                          {u.is_active ?? true ? 'Aktif' : 'Nonaktif'}
                        </label>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            onClick={() => { setEditingUser(u); setShowModal(true); }}
                            style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500 }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => void handleDelete(u.id)}
                            style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#dc2626', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500 }}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && !loading && (
                    <tr>
                      <td colSpan={8} style={{ padding: '24px 8px', textAlign: 'center', color: '#9ca3af', borderTop: '1px solid #e5e7eb' }}>
                        Belum ada user lain selain admin default.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <AddUserModal
        show={showModal}
        onClose={() => { setShowModal(false); setEditingUser(null); }}
        onSuccess={loadUsers}
        setError={setError}
        editUser={editingUser}
      />

      {/* Modal Pairing WhatsApp Gateway — scan QR spt WhatsApp Web */}
      {showWaPairing && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 20 }}
          onClick={() => setShowWaPairing(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, padding: 24, maxWidth: 380, width: '95%', display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>Pairing WhatsApp Gateway</span>
              <button
                type="button" onClick={() => setShowWaPairing(false)}
                style={{
                  width: 28, height: 28, borderRadius: '50%', border: '1px solid #e5e7eb',
                  background: '#ffffff', boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 18, lineHeight: 1, cursor: 'pointer', color: '#6b7280', padding: 0,
                }}
              >
                &times;
              </button>
            </div>

            {waError ? (
              <div style={{ fontSize: 12, color: '#991b1b', padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, width: '100%', boxSizing: 'border-box' }}>
                {waError}. Pastikan URL & API Key sudah diisi benar di atas dan servis wa-gateway sedang berjalan.
              </div>
            ) : loadingWa && !waStatus ? (
              <div style={{ padding: 30, color: '#6b7280', fontSize: 13 }}>Memuat...</div>
            ) : waStatus?.connected ? (
              <>
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6 9 17l-5-5"></path>
                  </svg>
                </div>
                <div style={{ fontSize: 13, color: '#111827', fontWeight: 600 }}>Terhubung</div>
                {waStatus.number && <div style={{ fontSize: 12, color: '#6b7280' }}>Nomor: {waStatus.number}</div>}
                <button
                  type="button" onClick={handleWaLogout}
                  style={{ padding: '8px 18px', borderRadius: 8, border: '1px solid #dc2626', background: '#fff', color: '#dc2626', cursor: 'pointer', fontSize: 13, fontWeight: 500 }}
                >
                  Putuskan / Ganti Nomor
                </button>
              </>
            ) : waQr ? (
              <>
                <img src={waQr} alt="QR WhatsApp" style={{ width: 240, height: 240, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                <div style={{ fontSize: 12, color: '#6b7280', textAlign: 'center' }}>
                  Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat, lalu scan QR ini.
                </div>
              </>
            ) : (
              <div style={{ padding: 30, color: '#6b7280', fontSize: 13 }}>Menunggu QR dari WhatsApp Gateway...</div>
            )}
          </div>
        </div>
      )}

      {/* Modal Kelola Coder NIK (E-Klaim) — master data inacbg_coder_nik,
          dipakai form Grouping INACBG utk pilih Coder NIK per klaim */}
      {showCoderNik && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 20 }}
          onClick={() => { setShowCoderNik(false); resetCoderForm(); }}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, padding: 24, maxWidth: 560, width: '95%', maxHeight: '85vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>Kelola Coder NIK</span>
              <button
                type="button" onClick={() => { setShowCoderNik(false); resetCoderForm(); }}
                style={{ width: 28, height: 28, borderRadius: '50%', border: '1px solid #e5e7eb', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, lineHeight: 1, cursor: 'pointer', color: '#6b7280', padding: 0 }}
              >
                &times;
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#6b7280' }}>
              Daftar pegawai yang terdaftar sebagai coder di E-Klaim (No. IK = nomor izin kerja coder yang terdaftar di aplikasi E-Klaim). Dipakai sebagai pilihan Coder NIK di form Grouping INACBG.
            </p>

            <input
              type="text" value={coderSearch} onChange={(e) => setCoderSearch(e.target.value)}
              placeholder="Cari nama / NIK / No. IK..."
              style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none' }}
            />

            {coderError && (
              <div style={{ fontSize: 12, color: '#991b1b', padding: '8px 10px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8 }}>{coderError}</div>
            )}

            <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
              {coderLoading ? (
                <div style={{ padding: 20, textAlign: 'center', color: '#6b7280', fontSize: 13 }}>Memuat...</div>
              ) : coderList.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>Belum ada coder terdaftar.</div>
              ) : (
                coderList.map((c) => (
                  <div key={c.nik} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderBottom: '1px solid #f3f4f6' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{c.nama}</div>
                      <div style={{ fontSize: 11.5, color: '#9ca3af' }}>NIK {c.nik}</div>
                    </div>
                    {coderEditingNik === c.nik ? (
                      <>
                        <input
                          autoFocus type="text" value={coderNoIkDraft} onChange={(e) => setCoderNoIkDraft(e.target.value)}
                          placeholder="No. IK" style={{ width: 150, padding: '6px 8px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 12.5, outline: 'none' }}
                        />
                        <button type="button" disabled={coderSaving} onClick={() => void handleSaveCoder(c.nik)} style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Simpan</button>
                        <button type="button" onClick={resetCoderForm} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff', color: '#374151', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
                      </>
                    ) : (
                      <>
                        <div style={{ fontSize: 12.5, color: '#374151' }}>No. IK: {c.no_ik || '-'}</div>
                        <button
                          type="button"
                          onClick={() => { resetCoderForm(); setCoderEditingNik(c.nik); setCoderNoIkDraft(c.no_ik); }}
                          style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff', color: '#374151', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                        >
                          Edit
                        </button>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>

            {coderAdding ? (
              <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>Tambah Coder</div>
                {pegawaiPicked ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, fontSize: 13, color: '#111827' }}>{pegawaiPicked.nama} <span style={{ color: '#9ca3af', fontSize: 11.5 }}>(NIK {pegawaiPicked.nik})</span></div>
                    <button type="button" onClick={() => setPegawaiPicked(null)} style={{ fontSize: 11.5, color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer' }}>Ganti</button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text" value={pegawaiSearch} onChange={(e) => setPegawaiSearch(e.target.value)}
                      placeholder="Cari nama/NIK pegawai..." autoFocus
                      style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 12.5, outline: 'none' }}
                    />
                    {pegawaiOptions.length > 0 && (
                      <div style={{ border: '1px solid #e5e7eb', borderRadius: 6, maxHeight: 160, overflowY: 'auto' }}>
                        {pegawaiOptions.map((p) => (
                          <div
                            key={p.nik} onClick={() => setPegawaiPicked({ nik: p.nik, nama: p.nama })}
                            style={{ padding: '7px 10px', fontSize: 12.5, cursor: 'pointer', borderBottom: '1px solid #f3f4f6' }}
                          >
                            {p.nama} <span style={{ color: '#9ca3af' }}>— {p.jbtn} — NIK {p.nik}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {pegawaiPicked && (
                  <input
                    type="text" value={coderNoIkDraft} onChange={(e) => setCoderNoIkDraft(e.target.value)}
                    placeholder="No. IK (nomor izin kerja di E-Klaim)"
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 12.5, outline: 'none' }}
                  />
                )}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" onClick={resetCoderForm} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff', color: '#374151', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
                  <button
                    type="button" disabled={!pegawaiPicked || coderSaving}
                    onClick={() => pegawaiPicked && void handleSaveCoder(pegawaiPicked.nik)}
                    style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: pegawaiPicked ? '#2563eb' : '#d1d5db', color: '#fff', fontSize: 12, fontWeight: 600, cursor: pegawaiPicked ? 'pointer' : 'not-allowed' }}
                  >
                    Simpan
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button" onClick={() => { resetCoderForm(); setCoderAdding(true); }}
                style={{ padding: '8px 16px', borderRadius: 8, border: '1px dashed #9ca3af', background: '#fff', color: '#374151', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
              >
                + Tambah Coder
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === 'settings' && (
        <div>
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ marginTop: 0, marginBottom: 4 }}>Pengaturan Instansi</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
              Atur informasi dasar rumah sakit seperti nama, alamat, dan logo yang akan ditampilkan pada sistem.
            </p>
          </div>
          {error && (
            <div style={{ marginBottom: 16, padding: 12, borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 13 }}>{error}</div>
          )}
          <form onSubmit={handleSaveSettings}>
            <div style={{ display: 'grid', gap: 20, maxWidth: 600 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Nama Instansi</label>
                <input type="text" value={namaInstansi} onChange={(e) => setNamaInstansi(e.target.value)} placeholder="Contoh: RS Harapan Sehat" required style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Alamat</label>
                <textarea value={alamatInstansi} onChange={(e) => setAlamatInstansi(e.target.value)} placeholder="Contoh: Jl. Merdeka No. 123, Jakarta Pusat" required rows={3} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', resize: 'vertical' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Kota/Kabupaten RS</label>
                <input type="text" value={kotaRs} onChange={(e) => setKotaRs(e.target.value)} placeholder="Contoh: Sigli" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                <div style={{ marginTop: 4, fontSize: 11.5, color: '#9ca3af' }}>Dipakai di blok "Dikeluarkan di ..., Kabupaten/Kota ..." pada tanda tangan elektronik cetakan PDF.</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Kontak</label>
                  <input type="text" value={kontak} onChange={(e) => setKontak(e.target.value)} placeholder="Contoh: (0653) 123456" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Email</label>
                  <input type="email" value={emailRs} onChange={(e) => setEmailRs(e.target.value)} placeholder="Contoh: info@rsharapansehat.id" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Kode PPK BPJS</label>
                  <input type="text" value={kodePpkBpjs} onChange={(e) => setKodePpkBpjs(e.target.value)} placeholder="Contoh: 0301R001" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Kode PPK Kemenkes</label>
                  <input type="text" value={kodePpkKemenkes} onChange={(e) => setKodePpkKemenkes(e.target.value)} placeholder="Kode Fasyankes" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Nomor Izin Sarana</label>
                <input type="text" value={nomorIzinSarana} onChange={(e) => setNomorIzinSarana(e.target.value)} placeholder="Contoh: 503/001/IOSK/DPMPTSP/2024" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                <div style={{ marginTop: 4, fontSize: 11.5, color: '#9ca3af' }}>Nomor izin operasional sarana kesehatan (Dinkes/DPMPTSP) — bisa dipakai identitas legal RS di kop cetakan resmi.</div>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: '#374151' }}>Logo Instansi</label>
                <input type="file" accept="image/*" onChange={handleLogoChange} style={{ display: 'block', width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, boxSizing: 'border-box' }} />
                {logoPreview && <div style={{ marginTop: 12 }}><img src={logoPreview} alt="Logo Preview" style={{ maxWidth: 200, maxHeight: 200, borderRadius: 8, border: '1px solid #e5e7eb' }} /></div>}
              </div>
              <div>
                <button type="submit" disabled={savingSettings} style={{ padding: '10px 24px', borderRadius: 8, border: 'none', background: savingSettings ? '#9ca3af' : '#2563eb', color: '#fff', cursor: savingSettings ? 'default' : 'pointer', fontSize: 13, fontWeight: 500 }}>
                  {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Tab: Bridging */}
      {activeTab === 'bridging' && (
        <div>
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: '0 0 4px' }}>Pengaturan Bridging</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
              Konfigurasi integrasi dengan sistem eksternal. Klik nama layanan untuk mengatur koneksinya.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {GROUPS.map(grp => {
              const grpDefs = BRIDGING_DEFS.filter(d => d.grp === grp.id);
              if (grpDefs.length === 0) return null;
              return (
                <div key={grp.id}>
                  {/* Group header */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <span style={{ fontSize: 18 }}>{grp.icon}</span>
                    <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: grp.color }}>{grp.label}</h3>
                    <div style={{ flex: 1, height: 1, background: grp.borderColor }} />
                    <span style={{ fontSize: 11, color: '#9ca3af' }}>
                      {grpDefs.filter(d => bridgingEnabled[d.kode]).length}/{grpDefs.length} aktif
                    </span>
                  </div>

                  {/* Service cards */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {grpDefs.map(def => renderServiceCard(def, grp))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Set Penggunaan Tarif */}
      {activeTab === 'set-tarif' && (
        <div>
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: '0 0 4px' }}>Set Penggunaan Tarif</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
              Atur apakah menu pemeriksaan/tarif di modul lain (Rawat Jalan, Rawat Inap, Laborat, Radiologi, Operasi)
              difilter berdasarkan poli/ruang/jenis-bayar/kelas pasien. Padanan Set Tarif di Khanza Desktop.
            </p>
          </div>

          {loadingSetTarif ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#6b7280', fontSize: 13 }}>Memuat...</div>
          ) : (
            <>
              <div style={{ border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
                {SET_TARIF_ITEMS.map((item, idx) => {
                  const active = setTarif[item.key] === 'Yes';
                  return (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '12px 16px',
                        borderBottom: idx < SET_TARIF_ITEMS.length - 1 ? '1px solid #f3f4f6' : 'none',
                        background: idx % 2 === 0 ? '#fafafa' : '#ffffff',
                      }}
                    >
                      <span style={{ fontSize: 13, color: '#111827' }}>{item.label}</span>
                      <div
                        onClick={() => toggleSetTarif(item.key)}
                        style={{ width: 40, height: 22, borderRadius: 11, position: 'relative', cursor: 'pointer', background: active ? '#16a34a' : '#d1d5db', transition: 'background 0.2s', flexShrink: 0 }}
                        title={active ? 'Yes' : 'No'}
                      >
                        <div style={{ position: 'absolute', top: 2, left: active ? 20 : 2, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                <button
                  type="button"
                  onClick={handleSaveSetTarif}
                  disabled={savingSetTarif}
                  style={{
                    padding: '10px 24px', borderRadius: 8, border: 'none',
                    background: savingSetTarif ? '#9ca3af' : '#2563eb', color: '#fff',
                    fontSize: 13, fontWeight: 600, cursor: savingSetTarif ? 'not-allowed' : 'pointer',
                  }}
                >
                  {savingSetTarif ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab: Mapping Dokter Poliklinik — petakan poliklinik -> dokter
          (bisa lebih dari 1 dokter per poli), dipakai fitur Rujuk
          (RujukanInternalModal.tsx) supaya dokter tujuan otomatis
          tersaring begitu poli dituju dipilih. */}
      {activeTab === 'poli-dokter' && (
        <div>

          {/* Form tambah mapping */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 24 }}>
            <div style={{ width: 220 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 6, color: '#374151' }}>Poliklinik</label>
              <button
                type="button"
                onClick={() => setShowPdmPoliPicker(true)}
                style={{
                  width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8,
                  border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontSize: 13,
                  color: pdmNmPoli ? '#111827' : '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {pdmNmPoli || 'Pilih poliklinik...'}
              </button>
            </div>
            <div style={{ width: 220 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 6, color: '#374151' }}>Dokter</label>
              <button
                type="button"
                onClick={() => setShowPdmDokterPicker(true)}
                style={{
                  width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8,
                  border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontSize: 13,
                  color: pdmNmDokter ? '#111827' : '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {pdmNmDokter || 'Pilih dokter...'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleAddPoliDokterMapping}
              disabled={savingPoliDokter}
              style={{
                padding: '9px 20px', borderRadius: 8, border: 'none',
                background: savingPoliDokter ? '#9ca3af' : '#2563eb', color: '#fff',
                fontSize: 13, fontWeight: 600, cursor: savingPoliDokter ? 'not-allowed' : 'pointer', flexShrink: 0,
              }}
            >
              {savingPoliDokter ? 'Menyimpan...' : 'Tambah'}
            </button>
          </div>

          {/* Daftar mapping — tabel Nama Poliklinik | Nama Dokter | Aksi */}
          {loadingPoliDokter ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#6b7280', fontSize: 13 }}>Memuat...</div>
          ) : poliDokterList.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: 13, border: '1px dashed #d1d5db', borderRadius: 10 }}>
              Belum ada mapping poliklinik-dokter.
            </div>
          ) : (
            <div style={{ border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden', maxWidth: 560 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f9fafb' }}>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>Nama Poliklinik</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>Nama Dokter</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {poliDokterList.map((item, idx) => (
                    <tr key={item.id} style={{ borderTop: idx === 0 ? 'none' : '1px solid #f3f4f6' }}>
                      <td style={{ padding: '10px 16px', color: '#374151' }}>{item.nm_poli || item.kd_poli}</td>
                      <td style={{ padding: '10px 16px', color: '#374151' }}>{item.nm_dokter || item.kd_dokter}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <button
                          type="button"
                          onClick={() => handleHapusPoliDokterMapping(item.id, item.nm_poli, item.nm_dokter)}
                          style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fff', color: '#dc2626', cursor: 'pointer', fontSize: 12 }}
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Mapping Petugas — petugas default per jenis input hasil
          (USG, Radiologi, Lab PK/PA); satu petugas per jenis. */}
      {activeTab === 'petugas-mapping' && (
        <div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 24 }}>
            <div style={{ width: 240 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 6, color: '#374151' }}>Input Hasil</label>
              <select
                value={pmJenis}
                onChange={(e) => setPmJenis(e.target.value as JenisMappingPetugas)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: '#fff', fontSize: 13, color: '#111827' }}
              >
                {JENIS_MAPPING_PETUGAS.map((j) => (
                  <option key={j.jenis} value={j.jenis}>{j.label}</option>
                ))}
              </select>
            </div>
            <div style={{ width: 240 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 6, color: '#374151' }}>Petugas</label>
              <button
                type="button"
                onClick={() => setShowPmPetugasPicker(true)}
                style={{
                  width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8,
                  border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontSize: 13,
                  color: pmNama ? '#111827' : '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {pmNama || 'Pilih petugas...'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleSimpanPetugasMapping}
              disabled={savingPetugasMap}
              style={{
                padding: '9px 20px', borderRadius: 8, border: 'none',
                background: savingPetugasMap ? '#9ca3af' : '#2563eb', color: '#fff',
                fontSize: 13, fontWeight: 600, cursor: savingPetugasMap ? 'not-allowed' : 'pointer', flexShrink: 0,
              }}
            >
              {savingPetugasMap ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
          <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 12 }}>
            Petugas ini otomatis terisi saat membuka form input hasil. Jika belum di-mapping, dipakai akun yang sedang login.
          </div>

          {loadingPetugasMap ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#6b7280', fontSize: 13 }}>Memuat...</div>
          ) : (
            <div style={{ border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden', maxWidth: 640 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f9fafb' }}>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>Input Hasil</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>Nama Petugas</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {JENIS_MAPPING_PETUGAS.map((j, idx) => {
                    const m = petugasMapList.find((x) => x.jenis === j.jenis);
                    return (
                      <tr key={j.jenis} style={{ borderTop: idx === 0 ? 'none' : '1px solid #f3f4f6' }}>
                        <td style={{ padding: '10px 16px', color: '#374151' }}>{j.label}</td>
                        <td style={{ padding: '10px 16px', color: m ? '#374151' : '#9ca3af' }}>{m ? (m.nama || m.nip) : 'Belum di-mapping (akun login)'}</td>
                        <td style={{ padding: '10px 16px' }}>
                          {m && (
                            <button
                              type="button"
                              onClick={() => handleHapusPetugasMapping(j.jenis, j.label, m.nama || m.nip)}
                              style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fff', color: '#dc2626', cursor: 'pointer', fontSize: 12 }}
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'tablet' && <TabletRilisTab />}

      <ModalCariPetugas
        isOpen={showPmPetugasPicker}
        onClose={() => setShowPmPetugasPicker(false)}
        onSelect={(nip, nama) => { setPmNip(nip); setPmNama(nama); }}
      />

      <ModalCariPoli
        isOpen={showPdmPoliPicker}
        onClose={() => setShowPdmPoliPicker(false)}
        onSelect={(kode, nama) => { setPdmKdPoli(kode); setPdmNmPoli(nama); setShowPdmPoliPicker(false); }}
      />
      <ModalCariDokter
        isOpen={showPdmDokterPicker}
        onClose={() => setShowPdmDokterPicker(false)}
        onSelect={(kode, nama) => { setPdmKdDokter(kode); setPdmNmDokter(nama); setShowPdmDokterPicker(false); }}
      />
    </section>
  );
};
