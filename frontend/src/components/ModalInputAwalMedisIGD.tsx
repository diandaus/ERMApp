import React from 'react';
import Swal from 'sweetalert2';
import { TextareaSaran, useSaran, muatUlangSaranSoap } from './TextareaSaran';

type AppUser = {
  username: string;
  full_name: string;
  role: string;
};

interface ModalInputAwalMedisIGDProps {
  isOpen: boolean;
  onClose: () => void;
  patient: any;
  onSuccess?: () => void;
  user?: AppUser;
  editData?: any | null;
}

const splitDateTimeAwalMedis = (raw?: string): { date: string; time: string } => {
  const s = (raw || '').trim();
  const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}:\d{2})/);
  if (dmy) return { date: `${dmy[3]}-${dmy[2]}-${dmy[1]}`, time: dmy[4] };
  const iso = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
  if (iso) return { date: iso[1], time: iso[2] };
  return { date: localDateStr(), time: localTimeStr() };
};

// Enum PERSIS kolom penilaian_medis_igd (DESCRIBE, dicek langsung ke DB —
// bukan tebakan) & pilihan ComboBox di RMPenilaianAwalMedisIGD.java.
const ANAMNESIS_OPTIONS = ['Autoanamnesis', 'Alloanamnesis'];
const KEADAAN_OPTIONS = ['Sehat', 'Sakit Ringan', 'Sakit Sedang', 'Sakit Berat'];
const KESADARAN_OPTIONS = ['Compos Mentis', 'Apatis', 'Somnolen', 'Sopor', 'Koma'];
const FISIK_OPTIONS = ['Normal', 'Abnormal', 'Tidak Diperiksa'];

const localDateStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const localTimeStr = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const labelStyle: React.CSSProperties = { display: 'block', fontSize: 12, marginBottom: 4, color: '#374151', fontWeight: 400 };
const inputStyle: React.CSSProperties = { width: '100%', height: 30, padding: '5px 10px', borderRadius: 4, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box', background: '#fff' };
const headerInputStyle: React.CSSProperties = { padding: '4px 6px', borderRadius: 4, border: '1px solid #d1d5db', fontSize: 12, outline: 'none', background: '#fff', boxSizing: 'border-box' };
const selectStyle: React.CSSProperties = { ...inputStyle, paddingRight: 32, appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer' };
const textareaStyle: React.CSSProperties = { ...inputStyle, height: 'auto', resize: 'vertical', minHeight: 64, fontFamily: 'inherit' };

// Fokus kolom = border + ring biru tosca (#1AB1E5), konsisten dgn tema
// PemeriksaanIGD.tsx/ModalInputTriase.tsx.
const handleFieldFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
  e.currentTarget.style.borderColor = '#1AB1E5';
  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(26,177,229,0.15)';
};
const handleFieldBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
  e.currentTarget.style.borderColor = '#d1d5db';
  e.currentTarget.style.boxShadow = 'none';
};

const StepperIcon: React.FC = () => (
  <div style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, borderRadius: 4, background: '#1AB1E5', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 8.5 12 3.5 7 8.5"></polyline>
      <polyline points="7 15.5 12 20.5 17 15.5"></polyline>
    </svg>
  </div>
);

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontSize: 13, color: '#111827', paddingBottom: 8, borderBottom: '1px solid #e5e7eb' }}>{children}</div>
);

// ModalInputAwalMedisIGD.tsx — form input "Pengkajian Awal Medis IGD",
// dibuka dari tab "Awal Medis" di PemeriksaanIGD.tsx (tombol "+ Input
// Awal Medis"). Gaya SAMA persis dgn ModalInputTriase.tsx — panel
// full-height slide-in dari kanan, header info pasien identik (no_rawat/
// no_rkm_medis/nm_pasien/umur + Tanggal & Jam di header).
//
// Field & alur PERSIS RMPenilaianAwalMedisIGD.java (SIMRS Khanza Desktop,
// src/rekammedis/RMPenilaianAwalMedisIGD.java) — layout diverifikasi
// langsung dari setBounds() tiap komponen (bukan tebakan) supaya urutan
// baris/kolom sama persis referensi cetak (utils/awalMedisIgdDisplay.tsx):
// I. RIWAYAT KESEHATAN (Keluhan Utama|RPS, RPK|RPD, RPO|Alergi),
// II. PEMERIKSAAN FISIK (Keadaan/Kesadaran/GCS/TB/BB, TD/Nadi/RR/Suhu/
// SpO2, grid Kepala-Thoraks/Mata-Abdomen/Gigi&Mulut-Genital&Anus/Leher-
// Ekstremitas + Ket.Fisik di kanan), III. STATUS LOKALIS (gambar diagram
// tubuh statis + Keterangan bebas — TIDAK interaktif spt PanelWall Java yg
// bisa diklik per titik, disederhanakan jadi catatan teks saja),
// IV. PEMERIKSAAN PENUNJANG (EKG/Radiologi/Laborat), V. DIAGNOSIS/ASESMEN,
// VI. TATALAKSANA. Validasi wajib PERSIS BtnSimpanActionPerformed (urutan:
// Dokter, Keluhan Utama, RPS, RPK, RPD, RPO — sisanya opsional krn
// dropdown selalu punya default & field lain tidak dicek Java). Simpan ->
// POST /api/asuhan-medis-igd/simpan (INSERT SAJA, no_rawat PRIMARY KEY —
// padanan BtnSimpan/simpan() Java, BUKAN BtnEdit/ganti() krn belum ada
// alur koreksi data tersimpan).
export const ModalInputAwalMedisIGD: React.FC<ModalInputAwalMedisIGDProps> = ({ isOpen, onClose, patient, onSuccess, user, editData }) => {
  const isEdit = Boolean(editData);
  const [mounted, setMounted] = React.useState(false);
  const [visible, setVisible] = React.useState(false);

  const [tglAsuhan, setTglAsuhan] = React.useState(() => localDateStr());
  const [jamAsuhan, setJamAsuhan] = React.useState(() => localTimeStr());

  const [dokterKode, setDokterKode] = React.useState('');
  const [dokterNama, setDokterNama] = React.useState('');
  // Saran ketik/dropdown dari riwayat Asesmen Awal Medis IGD dokter ini.
  const saran = useSaran(dokterKode, 'awal_medis');
  // Combobox pencarian dokter (ganti ModalCariDokter) — PERSIS pola "Cari
  // Obat" di ResepModal.tsx: ketik -> auto-search (min 2 karakter) ->
  // dropdown hasil -> klik utk pilih. dokterNama dobel-fungsi sbg teks
  // input yg diketik SEKALIGUS nama tersimpan setelah dipilih (dokterKode
  // dikosongkan tiap kali user mengetik, supaya validasi "Dokter wajib
  // dipilih" tetap ketat sampai user benar2 klik salah satu hasil).
  const [dokterResults, setDokterResults] = React.useState<{ kd_dokter: string; nm_dokter: string }[]>([]);
  const [showDokterDropdown, setShowDokterDropdown] = React.useState(false);
  const dokterFieldRef = React.useRef<HTMLDivElement>(null);

  const [anamnesis, setAnamnesis] = React.useState(ANAMNESIS_OPTIONS[0]);
  const [hubungan, setHubungan] = React.useState('');

  const [keluhanUtama, setKeluhanUtama] = React.useState('');
  const [rps, setRps] = React.useState('');
  const [rpk, setRpk] = React.useState('');
  const [rpd, setRpd] = React.useState('');
  const [rpo, setRpo] = React.useState('');
  const [alergi, setAlergi] = React.useState('');

  const [keadaan, setKeadaan] = React.useState(KEADAAN_OPTIONS[0]);
  const [kesadaran, setKesadaran] = React.useState(KESADARAN_OPTIONS[0]);
  const [gcs, setGcs] = React.useState('');
  const [tb, setTb] = React.useState('');
  const [bb, setBb] = React.useState('');
  const [td, setTd] = React.useState('');
  const [nadi, setNadi] = React.useState('');
  const [rr, setRr] = React.useState('');
  const [suhu, setSuhu] = React.useState('');
  const [spo, setSpo] = React.useState('');

  const [kepala, setKepala] = React.useState(FISIK_OPTIONS[0]);
  const [mata, setMata] = React.useState(FISIK_OPTIONS[0]);
  const [gigi, setGigi] = React.useState(FISIK_OPTIONS[0]);
  const [leher, setLeher] = React.useState(FISIK_OPTIONS[0]);
  const [thoraks, setThoraks] = React.useState(FISIK_OPTIONS[0]);
  const [abdomen, setAbdomen] = React.useState(FISIK_OPTIONS[0]);
  const [genital, setGenital] = React.useState(FISIK_OPTIONS[0]);
  const [ekstremitas, setEkstremitas] = React.useState(FISIK_OPTIONS[0]);
  const [ketFisik, setKetFisik] = React.useState('');

  const [ketLokalis, setKetLokalis] = React.useState('');

  const [ekg, setEkg] = React.useState('');
  const [rad, setRad] = React.useState('');
  const [lab, setLab] = React.useState('');
  const [diagnosis, setDiagnosis] = React.useState('');
  const [tata, setTata] = React.useState('');

  const [saving, setSaving] = React.useState(false);
  // Keterangan sumber isi otomatis (null = tidak ada data yg bisa diambil).
  const [infoOtomatis, setInfoOtomatis] = React.useState<string | null>(null);
  const [memuatOtomatis, setMemuatOtomatis] = React.useState(false);

  // Dokter default = user yang login (konvensi username akun = kd_dokter) —
  // hanya dijalankan pada mode input baru (bukan mode edit).
  React.useEffect(() => {
    if (!isOpen || isEdit || !user?.username || user.role === 'admin') return;
    (async () => {
      const res = await fetch(`/api/dokter?search=${encodeURIComponent(user.username)}`);
      if (!res.ok) return;
      const list: { kd_dokter: string; nm_dokter: string }[] = await res.json();
      const match = list.find((d) => d.kd_dokter === user.username);
      if (match) {
        setDokterKode(match.kd_dokter);
        setDokterNama(match.nm_dokter);
      }
    })();
  }, [isOpen, isEdit, user]);

  // searchDokterList — query kosong = backend kembalikan SEMUA dokter aktif
  // (LIMIT 100, urut nama), dipakai onFocus supaya begitu kursor masuk
  // kolom Dokter langsung tampil semua dokter (bukan nunggu ketikan).
  const searchDokterList = async (q: string) => {
    try {
      const res = await fetch(`/api/dokter?search=${encodeURIComponent(q)}`);
      const data = res.ok ? await res.json() : [];
      setDokterResults(Array.isArray(data) ? data : []);
    } catch {
      setDokterResults([]);
    }
  };

  // Auto-search combobox Dokter saat mengetik — debounce 250ms, PERSIS pola
  // auto-search "Cari Obat" di ResepModal.tsx. Dependency SENGAJA cuma
  // dokterNama (bukan ikut showDokterDropdown) supaya effect ini HANYA
  // jalan krn ketikan, TIDAK ikut ke-trigger ulang oleh onFocus (yg sudah
  // langsung panggil searchDokterList('') sendiri di bawah — kalau effect
  // ini ikut dengar showDokterDropdown, hasil "semua dokter" dari onFocus
  // bisa langsung ketiban hasil filter nama lama krn dokterNama belum
  // berubah). Guard showDokterDropdown di dalam body tetap dipertahankan
  // supaya tidak ikut nge-fetch gara2 setDokterNama() programatik
  // (auto-detect dokter login) sebelum dropdown pernah dibuka user.
  React.useEffect(() => {
    if (!showDokterDropdown) return;
    const t = setTimeout(() => { searchDokterList(dokterNama.trim()); }, 250);
    return () => clearTimeout(t);
  }, [dokterNama]);

  // Tutup dropdown Dokter saat klik di luar field-nya.
  React.useEffect(() => {
    if (!showDokterDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dokterFieldRef.current && !dokterFieldRef.current.contains(e.target as Node)) {
        setShowDokterDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDokterDropdown]);

  const pilihDokter = (d: { kd_dokter: string; nm_dokter: string }) => {
    setDokterKode(d.kd_dokter);
    setDokterNama(d.nm_dokter);
    setShowDokterDropdown(false);
  };

  React.useEffect(() => {
    if (isOpen) {
      setMounted(true);
      const t = setTimeout(() => setVisible(true), 10);
      return () => clearTimeout(t);
    }
    setVisible(false);
    const t = setTimeout(() => setMounted(false), 300);
    return () => clearTimeout(t);
  }, [isOpen]);

  // Isi otomatis — data yg SUDAH diinput petugas lain di kunjungan ini
  // dipakai ulang supaya dokter tidak mengetik dua kali:
  //   Triase IGD (primer/sekunder) → Keluhan Utama, TD, Nadi, RR, Suhu, SpO2
  //   Asesmen Awal Keperawatan IGD → RPD, RPO (& Keluhan Utama bila triase kosong)
  //   Kunjungan terakhir pasien    → RPD (bila keperawatan kunjungan ini kosong;
  //                                  GET /api/riwayat-rpd, semua tabel asesmen)
  // timpa=false (otomatis saat modal dibuka) hanya mengisi kolom yg masih
  // KOSONG; timpa=true (tombol "Isi ulang") menimpa dgn data sumber.
  const isiOtomatis = React.useCallback(async (timpa: boolean) => {
    const noRawat = patient?.no_rawat;
    if (!noRawat) return;
    setMemuatOtomatis(true);
    try {
      const ambilJson = async (url: string) => {
        try {
          const r = await fetch(url);
          return r.ok ? await r.json() : null;
        } catch { return null; }
      };
      const [triase, kep, rpdLalu] = await Promise.all([
        ambilJson(`/api/triase-igd/${noRawat}`),
        ambilJson(`/api/asuhan-keperawatan-igd/${noRawat}`),
        ambilJson(`/api/riwayat-rpd/${noRawat}`),
      ]);
      const t = triase?.triase_primer || triase?.triase_sekunder || null;
      const bersih = (v?: string) => { const x = (v || '').trim(); return x && x !== '-' ? x : ''; };
      const isi = (setter: React.Dispatch<React.SetStateAction<string>>, nilai: string) => {
        if (!nilai) return false;
        setter((prev) => (timpa || !prev.trim() ? nilai : prev));
        return true;
      };
      const sumber: string[] = [];
      if (t) {
        const jenis = triase?.triase_primer ? 'Triase Primer' : 'Triase Sekunder';
        const ada = [
          isi(setKeluhanUtama, bersih(t.keluhan_utama || t.anamnesa_singkat)),
          isi(setTd, bersih(t.tekanan_darah)),
          isi(setNadi, bersih(t.nadi)),
          isi(setRr, bersih(t.pernapasan)),
          isi(setSuhu, bersih(t.suhu)),
          isi(setSpo, bersih(t.saturasi_o2)),
        ].some(Boolean);
        if (ada) sumber.push(`${jenis} (keluhan & TTV)`);
      }
      if (kep && !kep.error) {
        const ada = [
          !t || !bersih(t.keluhan_utama || t.anamnesa_singkat) ? isi(setKeluhanUtama, bersih(kep.keluhan_utama)) : false,
          isi(setRpd, bersih(kep.rpd)),
          isi(setRpo, bersih(kep.rpo)),
        ].some(Boolean);
        if (ada) sumber.push('Asesmen Awal Keperawatan (RPD/RPO)');
      }
      // RPD kunjungan terakhir — hanya kalau keperawatan kunjungan ini
      // tidak punya RPD (RPD kunjungan sekarang lebih mutakhir).
      if (!(kep && !kep.error && bersih(kep.rpd)) && isi(setRpd, bersih(rpdLalu?.rpd))) {
        sumber.push(`kunjungan terakhir ${rpdLalu.tanggal} — ${rpdLalu.sumber} (RPD)`);
      }
      setInfoOtomatis(sumber.length ? sumber.join(' dan ') : null);
      if (timpa && !sumber.length) {
        Swal.fire({ icon: 'info', title: 'Tidak ada data', text: 'Triase, Asesmen Awal Keperawatan, dan RPD kunjungan sebelumnya belum ada.', confirmButtonColor: '#1AB1E5' });
      }
    } finally {
      setMemuatOtomatis(false);
    }
  }, [patient?.no_rawat]);

  // Inisialisasi form saat modal dibuka:
  // - Mode edit (editData ada): prefill seluruh kolom dari data tersimpan
  //   (tanpa menjalankan auto-fill dari Triase/Keperawatan).
  // - Mode input baru (editData null): reset ke default bersih lalu jalankan
  //   isiOtomatis(false) untuk mengisi kolom kosong dari Triase/Keperawatan.
  React.useEffect(() => {
    if (!isOpen) return;
    if (editData) {
      const dt = splitDateTimeAwalMedis(editData.tanggal);
      setTglAsuhan(dt.date);
      setJamAsuhan(dt.time);
      setDokterKode(editData.kd_dokter || '');
      setDokterNama(editData.nm_dokter || '');
      setAnamnesis(editData.anamnesis || ANAMNESIS_OPTIONS[0]);
      setHubungan(editData.hubungan || '');
      setKeluhanUtama(editData.keluhan_utama || '');
      setRps(editData.rps || '');
      setRpk(editData.rpk || '');
      setRpd(editData.rpd || '');
      setRpo(editData.rpo || '');
      setAlergi(editData.alergi || '');
      setKeadaan(editData.keadaan || KEADAAN_OPTIONS[0]);
      setKesadaran(editData.kesadaran || KESADARAN_OPTIONS[0]);
      setGcs(editData.gcs || '');
      setTb(editData.tb || '');
      setBb(editData.bb || '');
      setTd(editData.td || '');
      setNadi(editData.nadi || '');
      setRr(editData.rr || '');
      setSuhu(editData.suhu || '');
      setSpo(editData.spo || '');
      setKepala(editData.kepala || FISIK_OPTIONS[0]);
      setMata(editData.mata || FISIK_OPTIONS[0]);
      setGigi(editData.gigi || FISIK_OPTIONS[0]);
      setLeher(editData.leher || FISIK_OPTIONS[0]);
      setThoraks(editData.thoraks || FISIK_OPTIONS[0]);
      setAbdomen(editData.abdomen || FISIK_OPTIONS[0]);
      setGenital(editData.genital || FISIK_OPTIONS[0]);
      setEkstremitas(editData.ekstremitas || FISIK_OPTIONS[0]);
      setKetFisik(editData.ket_fisik || '');
      setKetLokalis(editData.ket_lokalis || '');
      setEkg(editData.ekg || '');
      setRad(editData.rad || '');
      setLab(editData.lab || '');
      setDiagnosis(editData.diagnosis || '');
      setTata(editData.tata || '');
      setInfoOtomatis(null);
      return;
    }

    setTglAsuhan(localDateStr());
    setJamAsuhan(localTimeStr());
    setDokterKode('');
    setDokterNama('');
    setAnamnesis(ANAMNESIS_OPTIONS[0]);
    setHubungan('');
    setKeluhanUtama('');
    setRps('');
    setRpk('');
    setRpd('');
    setRpo('');
    setAlergi('');
    setKeadaan(KEADAAN_OPTIONS[0]);
    setKesadaran(KESADARAN_OPTIONS[0]);
    setGcs('');
    setTb('');
    setBb('');
    setTd('');
    setNadi('');
    setRr('');
    setSuhu('');
    setSpo('');
    setKepala(FISIK_OPTIONS[0]);
    setMata(FISIK_OPTIONS[0]);
    setGigi(FISIK_OPTIONS[0]);
    setLeher(FISIK_OPTIONS[0]);
    setThoraks(FISIK_OPTIONS[0]);
    setAbdomen(FISIK_OPTIONS[0]);
    setGenital(FISIK_OPTIONS[0]);
    setEkstremitas(FISIK_OPTIONS[0]);
    setKetFisik('');
    setKetLokalis('');
    setEkg('');
    setRad('');
    setLab('');
    setDiagnosis('');
    setTata('');
    setInfoOtomatis(null);
    void isiOtomatis(false);
  }, [isOpen, editData, isiOtomatis]);

  // Validasi urutan sama dgn BtnSimpanActionPerformed (RMPenilaianAwalMedisIGD.java).
  const validationError = (): string | null => {
    if (!dokterKode) return 'Dokter wajib dipilih';
    if (!keluhanUtama.trim()) return 'Keluhan Utama wajib diisi';
    if (!rps.trim()) return 'Riwayat Penyakit Sekarang wajib diisi';
    if (!rpk.trim()) return 'Riwayat Penyakit Keluarga wajib diisi';
    if (!rpd.trim()) return 'Riwayat Penyakit Dahulu wajib diisi';
    if (!rpo.trim()) return 'Riwayat Penggunaan Obat wajib diisi';
    return null;
  };

  const handleSimpan = async () => {
    const err = validationError();
    if (err) {
      Swal.fire({ icon: 'warning', title: 'Peringatan', text: err, confirmButtonColor: '#1AB1E5' });
      return;
    }

    const payload = {
      no_rawat: patient?.no_rawat,
      tanggal: `${tglAsuhan} ${jamAsuhan}:00`,
      kd_dokter: dokterKode,
      anamnesis,
      hubungan,
      keluhan_utama: keluhanUtama,
      rps,
      rpd,
      rpk,
      rpo,
      alergi,
      keadaan,
      gcs,
      kesadaran,
      td,
      nadi,
      rr,
      suhu,
      spo,
      bb,
      tb,
      kepala,
      mata,
      gigi,
      leher,
      thoraks,
      abdomen,
      genital,
      ekstremitas,
      ket_fisik: ketFisik,
      ket_lokalis: ketLokalis,
      ekg,
      rad,
      lab,
      diagnosis,
      tata,
    };

    setSaving(true);
    try {
      const endpoint = isEdit ? '/api/asuhan-medis-igd/update' : '/api/asuhan-medis-igd/simpan';
      const res = await fetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (isEdit ? 'Gagal memperbarui awal medis' : 'Gagal menyimpan awal medis'));
      Swal.fire({ icon: 'success', title: 'Berhasil', text: isEdit ? 'Awal medis berhasil diperbarui' : 'Awal medis berhasil disimpan', showConfirmButton: false, timer: 2000 });
      muatUlangSaranSoap();
      onSuccess?.();
      onClose();
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan saat menyimpan', confirmButtonColor: '#1AB1E5' });
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.5)', zIndex: 1000, opacity: visible ? 1 : 0, transition: 'opacity 0.3s ease' }}
      onClick={onClose}
    >
      {/* Panel — anchor kanan, full height, slide dari kanan ke kiri, PERSIS ModalInputTriase.tsx */}
      <div
        style={{
          position: 'absolute', top: 0, right: 0, bottom: 0, width: '50vw', maxWidth: '90vw',
          background: '#ffffff', boxShadow: '-8px 0 24px rgba(0,0,0,0.15)',
          display: 'flex', flexDirection: 'column',
          transform: visible ? 'translateX(0)' : 'translateX(100%)', transition: 'transform 0.3s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — identik ModalInputTriase.tsx */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <div style={{ fontSize: 12, color: '#000000', display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: 2 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1AB1E5" strokeWidth="2.5" style={{ flexShrink: 0 }}>
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
            </svg>
            {[patient?.no_rawat, patient?.no_rkm_medis, patient?.nm_pasien, patient?.umur]
              .filter(Boolean)
              .map((v, i, arr) => (
                <React.Fragment key={i}>
                  <span>{v}</span>
                  {i < arr.length - 1 && <span>|</span>}
                </React.Fragment>
              ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <input type="date" value={tglAsuhan} onChange={(e) => setTglAsuhan(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={headerInputStyle} />
            <input type="time" value={jamAsuhan} onChange={(e) => setJamAsuhan(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={headerInputStyle} />
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 28, height: 28, borderRadius: '50%', border: '1px solid #e5e7eb',
              background: '#ffffff', boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 18, lineHeight: 1, cursor: 'pointer', color: '#6b7280', padding: 0,
              flexShrink: 0,
            }}
          >
            &times;
          </button>
        </div>

        {/* Body — scrollable */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Info isi otomatis dari Triase / Asesmen Awal Keperawatan */}
          {(infoOtomatis || memuatOtomatis) && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '8px 12px', background: '#ecfdf5', border: '1px solid #6ee7b7', color: '#065f46', fontSize: 12 }}>
              <span>
                {memuatOtomatis && !infoOtomatis
                  ? 'Memeriksa data Triase & Asesmen Keperawatan...'
                  : <>Kolom kosong diisi otomatis dari <strong>{infoOtomatis}</strong>. Periksa kembali sebelum menyimpan.</>}
              </span>
              {infoOtomatis && (
                <button
                  type="button"
                  onClick={() => void isiOtomatis(true)}
                  disabled={memuatOtomatis}
                  title="Timpa kolom dengan data Triase / Asesmen Keperawatan / RPD kunjungan terakhir"
                  style={{ padding: '4px 10px', borderRadius: 0, border: '1px solid #059669', background: '#fff', color: '#065f46', cursor: memuatOtomatis ? 'default' : 'pointer', fontSize: 12, whiteSpace: 'nowrap' }}
                >
                  Isi ulang
                </button>
              )}
            </div>
          )}

          {/* Dokter + Anamnesis + Hubungan */}
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1.4 }}>
              <label style={labelStyle}>Dokter</label>
              <div ref={dokterFieldRef} style={{ position: 'relative' }}>
                <input
                  type="text"
                  value={dokterNama}
                  onChange={(e) => { setDokterNama(e.target.value); setDokterKode(''); setShowDokterDropdown(true); }}
                  onFocus={(e) => { handleFieldFocus(e); setShowDokterDropdown(true); searchDokterList(''); }}
                  onBlur={handleFieldBlur}
                  placeholder="Cari dokter..."
                  autoComplete="off"
                  style={{ ...inputStyle, width: '100%', paddingRight: 32 }}
                />
                <StepperIcon />
                {showDokterDropdown && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 4, boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', maxHeight: 220, overflowY: 'auto', zIndex: 50 }}>
                    {dokterResults.length === 0 ? (
                      <div style={{ padding: '10px 12px', fontSize: 12, color: '#9ca3af' }}>Tidak ada dokter ditemukan</div>
                    ) : (
                      dokterResults.map((d) => (
                        <div
                          key={d.kd_dokter}
                          onMouseDown={() => pilihDokter(d)}
                          style={{ padding: '8px 12px', fontSize: 13, color: '#374151', cursor: 'pointer', borderBottom: '1px solid #f3f4f6' }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#f0f9ff'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                        >
                          {d.nm_dokter}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Anamnesis</label>
              <div style={{ position: 'relative' }}>
                <select value={anamnesis} onChange={(e) => setAnamnesis(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                  {ANAMNESIS_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <StepperIcon />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Hubungan</label>
              <TextareaSaran multiline={false} saran={saran.hubungan} value={hubungan} onChange={setHubungan} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={30} placeholder="Hubungan dgn pasien..." style={inputStyle} />
            </div>
          </div>

          <SectionTitle>I. RIWAYAT KESEHATAN</SectionTitle>
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Keluhan Utama</label>
              <TextareaSaran saran={saran.keluhan_utama} value={keluhanUtama} onChange={setKeluhanUtama} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Riwayat Penyakit Sekarang</label>
              <TextareaSaran saran={saran.rps} value={rps} onChange={setRps} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Riwayat Penyakit Keluarga</label>
              <TextareaSaran saran={saran.rpk} value={rpk} onChange={setRpk} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={1000} style={textareaStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Riwayat Penyakit Dahulu</label>
              <TextareaSaran saran={saran.rpd} value={rpd} onChange={setRpd} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={1000} style={textareaStyle} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Riwayat Penggunaan Obat</label>
              <TextareaSaran saran={saran.rpo} value={rpo} onChange={setRpo} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={1000} style={textareaStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Riwayat Alergi</label>
              <TextareaSaran multiline={false} saran={saran.alergi} value={alergi} onChange={setAlergi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={100} style={inputStyle} />
            </div>
          </div>

          <SectionTitle>II. PEMERIKSAAN FISIK</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
            <div>
              <label style={labelStyle}>Keadaan Umum</label>
              <div style={{ position: 'relative' }}>
                <select value={keadaan} onChange={(e) => setKeadaan(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                  {KEADAAN_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <StepperIcon />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Kesadaran</label>
              <div style={{ position: 'relative' }}>
                <select value={kesadaran} onChange={(e) => setKesadaran(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                  {KESADARAN_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <StepperIcon />
              </div>
            </div>
            <div>
              <label style={labelStyle}>GCS(E,V,M)</label>
              <TextareaSaran multiline={false} saran={saran.gcs} value={gcs} onChange={setGcs} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={10} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>TB (cm)</label>
              <TextareaSaran multiline={false} saran={saran.tb} value={tb} onChange={setTb} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>BB (Kg)</label>
              <TextareaSaran multiline={false} saran={saran.bb} value={bb} onChange={setBb} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
            <div>
              <label style={labelStyle}>TD (mmHg)</label>
              <TextareaSaran multiline={false} saran={saran.td} value={td} onChange={setTd} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={8} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Nadi (x/menit)</label>
              <TextareaSaran multiline={false} saran={saran.nadi} value={nadi} onChange={setNadi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>RR (x/menit)</label>
              <TextareaSaran multiline={false} saran={saran.rr} value={rr} onChange={setRr} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Suhu (°C)</label>
              <TextareaSaran multiline={false} saran={saran.suhu} value={suhu} onChange={setSuhu} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>SpO2 (%)</label>
              <TextareaSaran multiline={false} saran={saran.spo} value={spo} onChange={setSpo} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
          </div>

          {/* Grid Kepala/Thoraks/Mata/Abdomen/Gigi&Mulut/Genital&Anus/Leher/Ekstremitas
              (kiri, 2 kolom x 4 baris) + Ket.Fisik (kanan, textarea tinggi
              menyamai grid) — PERSIS tata letak setBounds() Java / referensi
              cetak Khanza Desktop (grid + kolom lebar di kanan, hemat ruang
              vertikal — dikonfirmasi user via screenshot PDF Khanza asli). */}
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignContent: 'start' }}>
              <div>
                <label style={labelStyle}>Kepala</label>
                <div style={{ position: 'relative' }}>
                  <select value={kepala} onChange={(e) => setKepala(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Thoraks</label>
                <div style={{ position: 'relative' }}>
                  <select value={thoraks} onChange={(e) => setThoraks(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Mata</label>
                <div style={{ position: 'relative' }}>
                  <select value={mata} onChange={(e) => setMata(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Abdomen</label>
                <div style={{ position: 'relative' }}>
                  <select value={abdomen} onChange={(e) => setAbdomen(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Gigi & Mulut</label>
                <div style={{ position: 'relative' }}>
                  <select value={gigi} onChange={(e) => setGigi(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Genital & Anus</label>
                <div style={{ position: 'relative' }}>
                  <select value={genital} onChange={(e) => setGenital(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Leher</label>
                <div style={{ position: 'relative' }}>
                  <select value={leher} onChange={(e) => setLeher(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Ekstremitas</label>
                <div style={{ position: 'relative' }}>
                  <select value={ekstremitas} onChange={(e) => setEkstremitas(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                    {FISIK_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <StepperIcon />
                </div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Ket. Pemeriksaan Fisik</label>
              <TextareaSaran wrapperStyle={{ height: '100%' }} saran={saran.ket_fisik} value={ketFisik} onChange={setKetFisik} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5000} style={{ ...textareaStyle, minHeight: 176, height: '100%' }} />
            </div>
          </div>

          <SectionTitle>III. STATUS LOKALIS</SectionTitle>
          <div style={{ textAlign: 'center' }}>
            <img src="/asuhan-medis-igd/semua.png" alt="Gambar Lokalis" style={{ width: '100%', maxWidth: 500, height: 'auto' }} />
          </div>
          <div>
            <label style={labelStyle}>Keterangan</label>
            <TextareaSaran saran={saran.ket_lokalis} value={ketLokalis} onChange={setKetLokalis} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={3000} style={textareaStyle} />
          </div>

          <SectionTitle>IV. PEMERIKSAAN PENUNJANG</SectionTitle>
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>EKG</label>
              <TextareaSaran saran={saran.ekg} value={ekg} onChange={setEkg} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={3000} style={textareaStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Radiologi</label>
              <TextareaSaran saran={saran.rad} value={rad} onChange={setRad} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={textareaStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Laborat</label>
              <TextareaSaran saran={saran.lab} value={lab} onChange={setLab} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={textareaStyle} />
            </div>
          </div>

          <SectionTitle>V. DIAGNOSIS/ASESMEN</SectionTitle>
          <TextareaSaran saran={saran.diagnosis} value={diagnosis} onChange={setDiagnosis} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={500} style={textareaStyle} />

          <SectionTitle>VI. TATALAKSANA</SectionTitle>
          <TextareaSaran saran={saran.tata} value={tata} onChange={setTata} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5000} style={{ ...textareaStyle, minHeight: 120 }} />
        </div>

        {/* Footer — sticky */}
        <div style={{ padding: 16, borderTop: '1px solid #e5e7eb', flexShrink: 0 }}>
          <button
            type="button"
            onClick={handleSimpan}
            disabled={saving}
            style={{ width: '100%', padding: '12px 16px', borderRadius: 4, border: 'none', background: saving ? '#9ca3af' : '#1AB1E5', color: '#fff', cursor: saving ? 'not-allowed' : 'pointer', fontSize: 14, fontWeight: 400 }}
            onMouseOver={(e) => { if (!saving) e.currentTarget.style.background = '#0891B2'; }}
            onMouseOut={(e) => { if (!saving) e.currentTarget.style.background = '#1AB1E5'; }}
          >
            {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan Awal Medis' : 'Simpan Awal Medis'}
          </button>
        </div>
      </div>
    </div>
  );
};
