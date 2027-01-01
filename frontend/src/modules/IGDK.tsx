import React from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { ModalRegistrasiIGD } from '../components/ModalRegistrasiIGD';
import { ModalPengajuanSEP, type SepItem } from '../components/ModalPengajuanSEP';
import { HistoriPelayananBpjsModal } from '../components/HistoriPelayananBpjsModal';
import { SepPrintView } from '../components/SepPrintView';
import { PemeriksaanIGDView } from './PemeriksaanIGD';
import { localDateStr } from '../utils/date';
import { MenuNoRawat } from '../components/MenuNoRawat';

// IGDK.tsx — hasil copy dari Registrasi.tsx (RegistrasiView), view
// tersendiri buat menu IGD (App.tsx) supaya bisa dikembangkan lebih
// lanjut (triase, tindakan emergensi) tanpa ikut mengubah Pendaftaran.
// Satu-satunya beda dari RegistrasiView saat ini: fetchPatients selalu
// kirim `igd=1` ke /api/registrasi/list, jadi daftarnya dibalik ke HANYA
// kunjungan kd_poli='IGDK' (Pendaftaran biasa justru mengecualikannya,
// lihat komentar getRegistrasiList di backend/main.go).

export type Patient = {
  no_reg: string;
  no_rawat: string;
  tgl_registrasi: string;
  jam_reg: string;
  kd_dokter: string;
  nm_dokter: string;
  no_rkm_medis: string;
  nm_pasien: string;
  jk: string;
  umur: string;
  nm_poli: string;
  p_jawab: string;
  almt_pj: string;
  hubunganpj: string;
  biaya_reg: number;
  stts_daftar: string;
  png_jawab: string;
  no_tlp: string;
  stts: string;
  status_poli: string;
  kd_poli: string;
  kd_pj: string;
  status_bayar: string;
  no_sep: string | null;
  no_kartu: string | null;
  tmp_lahir?: string;
  tgl_lahir?: string;
  alamat?: string;
  gol_darah?: string;
  pekerjaan?: string;
  // true = kunjungan IGD ini sudah lanjut Rawat Inap (backend getRegistrasiList).
  dirawat?: boolean;
};

type Poli = {
  kd_poli: string;
  nm_poli: string;
  registrasi?: number;
};

type Dokter = {
  kd_dokter: string;
  nm_dokter: string;
};

type Penjab = {
  kd_pj: string;
  nm_pj: string;
};

type PatientBrief = {
  no_rkm_medis: string;
  nm_pasien: string;
  alamat: string;
  jk: string;
  tgl_lahir: string;
};

type AppUser = {
  username: string;
  full_name: string;
  role: string;
};

type IGDKViewProps = {
  user?: AppUser;
};

export const IGDKView: React.FC<IGDKViewProps> = ({ user }) => {
  const [searchText, setSearchText] = React.useState<string>('');
  const [showFilterDropdown, setShowFilterDropdown] = React.useState<boolean>(false);
  const [tglDari, setTglDari] = React.useState<string>(localDateStr());
  const [tglSampai, setTglSampai] = React.useState<string>(localDateStr());
  const [patients, setPatients] = React.useState<Patient[]>([]);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = React.useState<Patient | null>(null);
  const [periksaPatient, setPeriksaPatient] = React.useState<Patient | null>(null);
  const filterDropdownRef = React.useRef<HTMLDivElement>(null);

  // Menu titik tiga vertikal (⋮) per baris untuk aksi Edit & Hapus
  const [rowActionMenu, setRowActionMenu] = React.useState<{ patient: Patient; top: number; right: number; openUp: boolean } | null>(null);
  const rowActionMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!rowActionMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (rowActionMenuRef.current && !rowActionMenuRef.current.contains(e.target as Node)) {
        setRowActionMenu(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRowActionMenu(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [rowActionMenu]);

  const handleEditPatient = (patient: Patient) => {
    setRowActionMenu(null);
    setSelectedPatient(patient);
    console.log('Edit patient:', patient);
    // TODO: Implement edit functionality
  };

  const handleDeletePatient = async (patient: Patient) => {
    setRowActionMenu(null);
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Konfirmasi Hapus',
      html: `Apakah Anda yakin ingin menghapus data registrasi:<br><strong>${patient.nm_pasien}</strong><br>(${patient.no_rawat})?`,
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`/api/registrasi/${patient.no_rawat}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: data.error || 'Gagal menghapus data', confirmButtonColor: '#04C99E' });
          return;
        }
        Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Data registrasi berhasil dihapus', showConfirmButton: false, timer: 2000 });
        fetchPatients();
        if (selectedPatient?.no_rawat === patient.no_rawat) setSelectedPatient(null);
      } catch {
        Swal.fire({ icon: 'error', title: 'Error', text: 'Terjadi kesalahan saat menghapus', confirmButtonColor: '#04C99E' });
      }
    }
  };

  // Dropdown "[BPJS] > Cetak SEP / Riwayat Kunjungan" — pola persis dgn
  // dropdown kolom Dokter di RawatJalanView (App.tsx): posisi dihitung dari
  // getBoundingClientRect saat tombol diklik, tutup lewat listener
  // mousedown di luar elemen dropdown-nya.
  const [showBpjsDropdown, setShowBpjsDropdown] = React.useState<string | null>(null);
  const [bpjsDropdownPos, setBpjsDropdownPos] = React.useState<{ top: number; left: number; alignBottom?: boolean } | null>(null);
  const bpjsDropdownRef = React.useRef<HTMLDivElement>(null);
  // historiPelayananPatient — "[BPJS] > Riwayat Kunjungan": histori
  // pelayanan BPJS 90 hari terakhir (live VClaim by No. Kartu), BUKAN
  // riwayat kunjungan pasien lokal.
  const [historiPelayananPatient, setHistoriPelayananPatient] = React.useState<Patient | null>(null);
  // sepPrintNoRawat — "[BPJS] > Lihat SEP": tampilkan Surat Elegibilitas
  // Peserta (SEP) yg SUDAH terbit (hanya aktif kalau patient.no_sep
  // terisi), beda dari "Cetak SEP" yg buka form Input/Update.
  const [sepPrintNoRawat, setSepPrintNoRawat] = React.useState<string | null>(null);
  // sepModal — buka ModalPengajuanSEP (form Input/Update SEP yg sama dgn modul
  // Bridging > SEP): mode 'edit' kalau kunjungan ini SUDAH punya SEP
  // (patient.no_sep terisi, data lengkap di-fetch dulu by no_rawat), mode
  // 'new' kalau belum, prefill dari data baris + mapping DPJP BPJS.
  const [sepModal, setSepModal] = React.useState<{ mode: 'new'; initialData: Partial<SepItem> } | { mode: 'edit'; item: SepItem } | null>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (bpjsDropdownRef.current && !bpjsDropdownRef.current.contains(event.target as Node)) {
        setShowBpjsDropdown(null);
      }
    };
    if (showBpjsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showBpjsDropdown]);

  // handleOpenSep — dipicu "[BPJS] > Cetak SEP". Kalau kunjungan ini sudah
  // punya SEP (patient.no_sep terisi, dari join bridging_sep di
  // /api/registrasi/list), buka ModalPengajuanSEP mode Update dgn data LENGKAP
  // (di-fetch dulu by no_rawat, list utama cuma bawa no_sep-nya saja).
  // Kalau belum, buka mode Input baru, prefill No.Rawat/RM/nama/poli/dokter
  // dari baris + DPJP Layanan hasil lookup Mapping Dokter DPJP VCLAIM
  // (Bridging > Pengaturan) — kalau dokternya belum di-mapping, dibiarkan
  // kosong, staf isi manual (bukan error, mapping memang opsional per dokter).
  const handleOpenSep = async (patient: Patient) => {
    setShowBpjsDropdown(null);
    Swal.fire({ title: 'Memuat data SEP...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
      if (patient.no_sep) {
        const res = await fetch(`/api/bridging/sep/by-no-rawat/${encodeURIComponent(patient.no_rawat)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal mengambil data SEP');
        Swal.close();
        setSepModal({ mode: 'edit', item: data });
        return;
      }

      // Padanan persis setNoRm2() di BPJSDataSEP.java (dipanggil DlgReg.java
      // MnSEPActionPerformed): Poli Tujuan & Dokter DPJP TIDAK diisi
      // langsung dari kode/nama poli-dokter lokal, tapi selalu dicari lewat
      // mapping BPJS (maping_poli_bpjs / maping_dokter_dpjpvclaim) — BPJS
      // butuh kode versi BPJS-nya, bukan kode internal RS. Kalau dokter/poli
      // itu belum di-mapping (Pengaturan > Bridging BPJS), dibiarkan kosong
      // supaya staf sadar perlu mapping dulu, bukan diam-diam terisi kode
      // lokal yang salah format buat BPJS.
      let kdpolitujuan = '';
      let nmpolitujuan = '';
      try {
        const mapPoliRes = await fetch(`/api/bpjs/mapping-poli?q=${encodeURIComponent(patient.kd_poli)}`);
        if (mapPoliRes.ok) {
          const mapPoliData = await mapPoliRes.json();
          const match = (mapPoliData?.list || []).find((m: any) => m.kd_poli === patient.kd_poli);
          if (match) {
            kdpolitujuan = match.kd_poli_bpjs || '';
            nmpolitujuan = match.nm_poli_bpjs || '';
          }
        }
      } catch {
        // Mapping opsional — kalau gagal diambil, staf tetap bisa isi manual.
      }

      let kddpjp = '';
      let nmdpdjp = '';
      try {
        const mapDokterRes = await fetch(`/api/bpjs/mapping-dokter?q=${encodeURIComponent(patient.kd_dokter)}`);
        if (mapDokterRes.ok) {
          const mapDokterData = await mapDokterRes.json();
          const match = (mapDokterData?.list || []).find((m: any) => m.kd_dokter === patient.kd_dokter);
          if (match) {
            kddpjp = match.kd_dokter_bpjs || '';
            nmdpdjp = match.nm_dokter_bpjs || '';
          }
        }
      } catch {
        // Mapping opsional — kalau gagal diambil, staf tetap bisa isi manual.
      }

      Swal.close();
      setSepModal({
        mode: 'new',
        initialData: {
          no_rawat: patient.no_rawat,
          nomr: patient.no_rkm_medis,
          nama_pasien: patient.nm_pasien,
          jkel: patient.jk,
          // No. Kartu BPJS dari master pasien (pasien.no_peserta, diisi staf
          // saat Pendaftaran) — supaya tidak perlu ketik ulang di form SEP.
          no_kartu: patient.no_kartu || '',
          // Pendaftaran = selalu kunjungan rawat jalan (Java kirim literal
          // "2. Ralan" ke setNoRm2 dari MnSEPActionPerformed).
          jnspelayanan: '2',
          kdpolitujuan,
          nmpolitujuan,
          kddpjp,
          nmdpdjp,
        },
      });
    } catch (err) {
      Swal.close();
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Terjadi kesalahan' });
    }
  };

  // Form input states
  const [noRkmMedis, setNoRkmMedis] = React.useState<string>('');
  const [selectedPoli, setSelectedPoli] = React.useState<string>('');
  const [selectedDokter, setSelectedDokter] = React.useState<string>('');
  const [kdPj, setKdPj] = React.useState<string>('');
  const [biayaReg, setBiayaReg] = React.useState<number>(0);
  const [pJawab, setPJawab] = React.useState<string>('');
  const [hubunganPj, setHubunganPj] = React.useState<string>('');
  const [almtPj, setAlmtPj] = React.useState<string>('');
  const [asalRujukan, setAsalRujukan] = React.useState<string>('-');
  const [statusDaftar, setStatusDaftar] = React.useState<string>('Baru');
  const [saving, setSaving] = React.useState<boolean>(false);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [showModal, setShowModal] = React.useState<boolean>(false);

  // Registration result states (displayed after successful registration)
  const [registrationResult, setRegistrationResult] = React.useState<{
    no_reg: string;
    no_rawat: string;
    tgl_registrasi: string;
    jam_reg: string;
  } | null>(null);

  // Master data states
  const [poli, setPoli] = React.useState<Poli[]>([]);
  const [dokter, setDokter] = React.useState<Dokter[]>([]);
  const [penjab, setPenjab] = React.useState<Penjab[]>([]);

  // Patient data states
  const [patient, setPatient] = React.useState<PatientBrief | null>(null);
  const [patientLoading, setPatientLoading] = React.useState<boolean>(false);
  const [patientError, setPatientError] = React.useState<string | null>(null);

  // Load master data on mount
  React.useEffect(() => {
    const loadMasterData = async () => {
      try {
        const [poliRes, dokterRes, penjabRes] = await Promise.all([
          fetch('/api/pendaftaran/poli'),
          fetch('/api/pendaftaran/dokter'),
          fetch('/api/pendaftaran/penjab')
        ]);

        if (poliRes.ok && dokterRes.ok && penjabRes.ok) {
          const [poliData, dokterData, penjabData] = await Promise.all([
            poliRes.json(),
            dokterRes.json(),
            penjabRes.json()
          ]);

          setPoli(Array.isArray(poliData) ? poliData : []);
          setDokter(Array.isArray(dokterData) ? dokterData : []);
          setPenjab(Array.isArray(penjabData) ? penjabData : []);

          // Set default penjab
          if (Array.isArray(penjabData) && penjabData.length > 0) {
            setKdPj(penjabData[0].kd_pj);
          }
        }
      } catch (err) {
        console.error('Error loading master data:', err);
      }
    };

    loadMasterData();
  }, []);

  // Update biaya_reg when poli is selected
  React.useEffect(() => {
    const fetchBiayaReg = async () => {
      if (!selectedPoli) {
        setBiayaReg(0);
        return;
      }
      try {
        const res = await fetch(`/api/pendaftaran/poli/${selectedPoli}`);
        if (res.ok) {
          const data: Poli = await res.json();
          setBiayaReg(data.registrasi || 0);
        }
      } catch (err) {
        console.error('Error fetching biaya:', err);
      }
    };
    fetchBiayaReg();
  }, [selectedPoli]);

  // Fetch patient by No RM
  const fetchPatient = async (no: string) => {
    setPatient(null);
    setPatientError(null);
    if (!no) {
      return;
    }
    setPatientLoading(true);
    try {
      const res = await fetch(`/api/pendaftaran/pasien/${encodeURIComponent(no)}`);
      if (res.status === 404) {
        setPatientError('Pasien tidak ditemukan');
        return;
      }
      if (!res.ok) {
        throw new Error('Gagal mengambil data pasien');
      }
      const data: PatientBrief = await res.json();
      setPatient(data);
    } catch (e) {
      setPatientError(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setPatientLoading(false);
    }
  };

  // Submit registrasi
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!noRkmMedis || !selectedPoli || !selectedDokter || !kdPj) {
      setError('Lengkapi No. RM, Poli, Dokter, dan Cara Bayar.');
      return;
    }

    if (!patient) {
      setError('Data pasien belum valid. Mohon cek No. RM terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/pendaftaran/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_rkm_medis: noRkmMedis,
          kd_poli: selectedPoli,
          kd_dokter: selectedDokter,
          kd_pj: kdPj,
          p_jawab: pJawab,
          hubunganpj: hubunganPj,
          almt_pj: almtPj,
          stts_daftar: statusDaftar
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pendaftaran');
      }

      // Set registration result for display
      setRegistrationResult({
        no_reg: data.no_reg,
        no_rawat: data.no_rawat,
        tgl_registrasi: data.tgl_registrasi,
        jam_reg: data.jam_reg
      });

      setSuccessMsg(
        `Pendaftaran berhasil! No. Reg: ${data.no_reg} | No. Rawat: ${data.no_rawat} | Biaya: Rp ${data.biaya_reg?.toLocaleString('id-ID') || '0'}`
      );

      // Clear form
      setNoRkmMedis('');
      setSelectedPoli('');
      setSelectedDokter('');
      setBiayaReg(0);
      setPJawab('');
      setHubunganPj('');
      setAlmtPj('');
      setPatient(null);

      // Refresh data registrasi
      fetchPatients();

      // Close modal after 2 seconds
      setTimeout(() => {
        setShowModal(false);
        setSuccessMsg(null);
      }, 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setSaving(false);
    }
  };

  // Fetch data from API — mode dikunci ke 'registrasi-awal' & igd=1
  // fixed: HANYA kunjungan kd_poli='IGDK' (lihat komentar
  // getRegistrasiList di backend/main.go). Tanpa tab Registrasi
  // Awal/Rujukan Internal Poli — IGD cukup satu daftar saja.
  const fetchPatients = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/registrasi/list?mode=registrasi-awal&igd=1`;
      if (tglDari && tglSampai) {
        url += `&tgl_dari=${tglDari}&tgl_sampai=${tglSampai}`;
      }
      if (searchText) {
        url += `&search=${encodeURIComponent(searchText)}`;
      }

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Gagal mengambil data registrasi');
      }
      const data = await response.json();
      setPatients(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
      setPatients([]);
    } finally {
      setLoading(false);
    }
  }, [tglDari, tglSampai, searchText]);

  // Load data on mount and when filters change
  React.useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(event.target as Node)) {
        setShowFilterDropdown(false);
      }
    };

    if (showFilterDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showFilterDropdown]);

  if (periksaPatient) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
        <PemeriksaanIGDView
          patient={periksaPatient}
          onBack={() => setPeriksaPatient(null)}
          user={user}
        />
      </div>
    );
  }

  return (
    <>
      {/* Modal Component */}
      <ModalRegistrasiIGD
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={fetchPatients}
      />

      {/* Content Section — langsung di atas background, tanpa card */}
      <section style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Toolbar */}
        <div style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          marginBottom: 14,
          flexShrink: 0,
          flexWrap: 'wrap',
          gap: 10
        }}>
          {/* Right Section: Primary CTA | Search + Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {/* Primary CTA — satu-satunya tombol solid hijau */}
            <button
              type="button"
              onClick={() => setShowModal(true)}
              style={{
                height: 36,
                padding: '0 14px',
                borderRadius: 0,
                border: 'none',
                background: '#04C99E',
                color: '#ffffff',
                cursor: 'pointer',
                fontSize: 12.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                whiteSpace: 'nowrap',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#04B58E'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#04C99E'; }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Registrasi
            </button>

            {/* Search Box */}
            <input
              type="text"
              placeholder="Cari pasien..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#04C99E'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db'; }}
              style={{
                height: 36,
                padding: '0 12px',
                borderRadius: 0,
                border: '1px solid #d1d5db',
                fontSize: 12.5,
                width: 240,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />

            {/* Filter Button with Dropdown */}
            <div ref={filterDropdownRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                style={{
                  height: 36,
                  padding: '0 14px',
                  borderRadius: 0,
                  border: showFilterDropdown ? '1px solid #04C99E' : '1px solid #d1d5db',
                  background: showFilterDropdown ? '#F4FBF8' : '#ffffff',
                  color: showFilterDropdown ? '#04B58E' : '#374151',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <span>Filter</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M10 8L20 8" stroke="currentColor" strokeLinecap="round" />
                  <path d="M4 16L14 16" stroke="currentColor" strokeLinecap="round" />
                  <ellipse cx="7" cy="8" rx="3" ry="3" transform="rotate(90 7 8)" stroke="currentColor" strokeLinecap="round" />
                  <ellipse cx="17" cy="16" rx="3" ry="3" transform="rotate(90 17 16)" stroke="currentColor" strokeLinecap="round" />
                </svg>
              </button>

              {/* Dropdown Filter */}
              {showFilterDropdown && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: 4,
                    padding: 12,
                    background: '#ffffff',
                    border: '1px solid #d1d5db',
                    borderRadius: 0,
                    boxShadow: '0 6px 18px rgba(15,23,42,0.12)',
                    zIndex: 100,
                    width: 168
                  }}
                >
                  <div style={{ marginBottom: 8 }}>
                    <label style={{ display: 'block', fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Dari Tanggal</label>
                    <input
                      type="date"
                      value={tglDari}
                      onChange={(e) => setTglDari(e.target.value)}
                      style={{
                        width: '100%',
                        height: 32,
                        padding: '0 8px',
                        borderRadius: 0,
                        border: '1px solid #d1d5db',
                        fontSize: 12,
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Sampai Tanggal</label>
                    <input
                      type="date"
                      value={tglSampai}
                      onChange={(e) => setTglSampai(e.target.value)}
                      style={{
                        width: '100%',
                        height: 32,
                        padding: '0 8px',
                        borderRadius: 0,
                        border: '1px solid #d1d5db',
                        fontSize: 12,
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div
            style={{
              padding: 12,
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 8,
              color: '#991b1b',
              marginBottom: 16,
              fontSize: 13,
              flexShrink: 0
            }}
          >
            {error}
          </div>
        )}

        {/* Patient List Table */}
        <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
          <div style={{ borderRadius: 0, border: '1px solid #e5e7eb', background: '#ffffff', overflow: 'auto', height: '100%' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead style={{ position: 'sticky', top: 0, background: '#f3f4f6', zIndex: 1 }}>
              <tr>
                {/* width 1% + nowrap → kolom selebar isinya saja, supaya Nama
                    Pasien tidak terdorong jauh (sisa lebar tabel ke kolom lain). */}
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', width: '1%', whiteSpace: 'nowrap' }}>No. RM</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>Nama Pasien</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', width: '1%', whiteSpace: 'nowrap' }}>No. Rawat</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>Tgl. Registrasi</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>Jam</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>Dokter</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>Jenis Bayar</th>
                <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>Status</th>
                <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', width: '1%', whiteSpace: 'nowrap' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ padding: '24px', textAlign: 'center', color: '#6b7280' }}>
                    Memuat data...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={9} style={{ padding: '24px', textAlign: 'center', color: '#dc2626' }}>
                    {error}
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: '24px', textAlign: 'center', color: '#6b7280' }}>
                    Tidak ada data registrasi
                  </td>
                </tr>
              ) : (
                patients.map((patient, index) => {
                  const isSelected = selectedPatient?.no_rawat === patient.no_rawat;
                  const baseBg = index % 2 === 0 ? '#ffffff' : '#f9fafb';

                  // Format tanggal DD-MM-YYYY
                  const formatDate = (dateStr: string) => {
                    if (!dateStr || dateStr === '0000-00-00') return '-';
                    const date = new Date(dateStr);
                    const day = String(date.getDate()).padStart(2, '0');
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const year = date.getFullYear();
                    return `${day}-${month}-${year}`;
                  };

                  return (
                    <tr
                      key={patient.no_rawat}
                      onClick={() => {
                        setSelectedPatient(patient);
                      }}
                      style={{
                        background: isSelected ? '#EBFAED' : baseBg,
                        cursor: 'pointer',
                        transition: 'background 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.background = '#F4FBF8';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.background = baseBg;
                        }
                      }}
                    >
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          title="Klik untuk membuka Pemeriksaan IGD"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPatient(patient);
                            setPeriksaPatient(patient);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            height: 28,
                            padding: '0 9px',
                            borderRadius: 0,
                            border: 'none',
                            background: '#2563eb',
                            color: '#ffffff',
                            fontSize: 11.5,
                            fontWeight: 600,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                            cursor: 'pointer',
                            transition: 'background 0.12s ease',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#1d4ed8'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#2563eb'; }}
                        >
                          {patient.no_rkm_medis}
                        </button>
                      </td>
                      <td
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPatient(patient);
                          setPeriksaPatient(patient);
                        }}
                        title="Klik untuk membuka Pemeriksaan IGD"
                        style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', cursor: 'pointer' }}
                        onMouseEnter={(e) => {
                          const el = e.currentTarget.firstElementChild as HTMLElement | null;
                          if (el) {
                            el.style.color = '#2563eb';
                          }
                        }}
                        onMouseLeave={(e) => {
                          const el = e.currentTarget.firstElementChild as HTMLElement | null;
                          if (el) {
                            el.style.color = '#000000';
                          }
                        }}
                      >
                        <div style={{ fontSize: 12, color: '#000000', fontWeight: 700, transition: 'color 0.15s' }}>
                          {patient.nm_pasien} <span style={{ color: '#6b7280', fontWeight: 400 }}>({patient.umur})</span>
                        </div>
                      </td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>
                        <MenuNoRawat
                          noRawat={patient.no_rawat}
                          namaPasien={patient.nm_pasien}
                          noRm={patient.no_rkm_medis}
                        />
                      </td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', fontSize: 12, color: '#374151' }}>
                        {formatDate(patient.tgl_registrasi)}
                      </td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', fontSize: 12, color: '#374151' }}>
                        {patient.jam_reg}
                      </td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', fontSize: 12, color: '#374151' }}>
                        {patient.nm_dokter}
                      </td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', fontSize: 12, color: '#374151' }}>
                        {patient.png_jawab === 'BPJS' ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ position: 'relative', display: 'inline-block' }}>
                            <button
                              onClick={(e) => {
                                if (showBpjsDropdown === patient.no_rawat) {
                                  setShowBpjsDropdown(null);
                                  setBpjsDropdownPos(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const spaceBelow = window.innerHeight - rect.bottom;
                                  if (spaceBelow < 150) {
                                    setBpjsDropdownPos({ top: rect.top, left: rect.left, alignBottom: true });
                                  } else {
                                    setBpjsDropdownPos({ top: rect.bottom, left: rect.left, alignBottom: false });
                                  }
                                  setShowBpjsDropdown(patient.no_rawat);
                                }
                              }}
                              style={{
                                height: 28, padding: '0 9px', borderRadius: 0, border: '1px solid #2563eb',
                                background: '#ffffff', color: '#2563eb', cursor: 'pointer',
                                fontSize: 11.5, fontWeight: 600, transition: 'all 0.15s ease',
                                display: 'inline-flex', alignItems: 'center', gap: 4,
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#2563eb'; e.currentTarget.style.color = '#ffffff'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.color = '#2563eb'; }}
                            >
                              BPJS
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="6 9 12 15 18 9"></polyline>
                              </svg>
                            </button>
                            {showBpjsDropdown === patient.no_rawat && bpjsDropdownPos && (
                              <div
                                ref={bpjsDropdownRef}
                                style={{
                                  position: 'fixed', top: bpjsDropdownPos.top, left: bpjsDropdownPos.left,
                                  transform: bpjsDropdownPos.alignBottom ? 'translateY(-100%)' : 'none',
                                  background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 6,
                                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 9999, minWidth: 180,
                                }}
                              >
                                <button
                                  onClick={() => handleOpenSep(patient)}
                                  style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 12px', border: 'none', background: 'transparent', color: '#374151', fontSize: 12, textAlign: 'left', cursor: 'pointer' }}
                                  onMouseEnter={(e) => { e.currentTarget.style.background = '#EBFAED'; e.currentTarget.style.color = '#04C99E'; }}
                                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#374151'; }}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M6 9V2h12v7"></path>
                                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                    <rect x="6" y="14" width="12" height="8"></rect>
                                  </svg>
                                  <span>Pembuatan SEP</span>
                                </button>
                                <button
                                  onClick={() => { setShowBpjsDropdown(null); setHistoriPelayananPatient(patient); }}
                                  style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 12px', border: 'none', background: 'transparent', color: '#374151', fontSize: 12, textAlign: 'left', cursor: 'pointer' }}
                                  onMouseEnter={(e) => { e.currentTarget.style.background = '#EBFAED'; e.currentTarget.style.color = '#04C99E'; }}
                                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#374151'; }}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                                    <path d="M3 3v5h5"></path>
                                    <path d="M12 7v5l4 2"></path>
                                  </svg>
                                  <span>Riwayat Kunjungan</span>
                                </button>
                              </div>
                            )}
                          </div>
                          {patient.no_sep && (
                            <button
                              onClick={() => setSepPrintNoRawat(patient.no_rawat)}
                              title="Lihat SEP"
                              style={{
                                padding: '4px 8px', borderRadius: 2, border: '1px solid #16a34a',
                                background: '#ffffff', color: '#16a34a', cursor: 'pointer',
                                fontSize: 11, fontWeight: 600, transition: 'all 0.2s ease',
                                display: 'flex', alignItems: 'center', gap: 4,
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#16a34a'; e.currentTarget.style.color = '#ffffff'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.color = '#16a34a'; }}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                              </svg>
                            </button>
                          )}
                          </div>
                        ) : (
                          patient.png_jawab && patient.png_jawab.trim() !== '-'
                            ? patient.png_jawab
                            : <span style={{ color: '#9ca3af' }}>Belum ditentukan</span>
                        )}
                      </td>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>
                        {(() => {
                          const st = patient.stts || '-';
                          const badge =
                            st === 'Sudah' ? { bg: '#ecfdf3', color: '#166534' } :
                            st === 'Belum' ? { bg: '#fef3c7', color: '#92400e' } :
                            st === 'Batal' ? { bg: '#fee2e2', color: '#991b1b' } :
                            st === 'Dirujuk' ? { bg: '#dbeafe', color: '#1e40af' } :
                            st === 'Dirawat' ? { bg: '#f3e8ff', color: '#6b21a8' } :
                            { bg: '#f3f4f6', color: '#374151' };
                          return (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ padding: '3px 8px', borderRadius: 0, background: badge.bg, color: badge.color, fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
                                {st}
                              </span>
                              {patient.dirawat && st !== 'Dirawat' && (
                                <span
                                  title="Pasien sudah lanjut Rawat Inap"
                                  style={{ padding: '3px 8px', borderRadius: 0, background: '#16a34a', color: '#ffffff', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}
                                >
                                  Dirawat
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td
                        style={{ padding: '4px 8px', borderBottom: '1px solid #e5e7eb', textAlign: 'center', width: '1%', whiteSpace: 'nowrap' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(() => {
                          const menuOpen = rowActionMenu?.patient.no_rawat === patient.no_rawat;
                          return (
                            <button
                              type="button"
                              aria-label={`Aksi untuk ${patient.nm_pasien}`}
                              title="Edit / Hapus"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (menuOpen) {
                                  setRowActionMenu(null);
                                  return;
                                }
                                const rect = e.currentTarget.getBoundingClientRect();
                                const spaceBelow = window.innerHeight - rect.bottom - 12;
                                const openUp = spaceBelow < 110;
                                setSelectedPatient(patient);
                                setRowActionMenu({
                                  patient,
                                  top: openUp ? rect.top - 4 : rect.bottom + 4,
                                  right: Math.max(12, window.innerWidth - rect.right),
                                  openUp,
                                });
                              }}
                              style={{
                                width: 30,
                                height: 30,
                                padding: 0,
                                borderRadius: 0,
                                border: menuOpen ? '1px solid #04C99E' : '1px solid transparent',
                                background: menuOpen ? '#EBFAED' : 'transparent',
                                color: menuOpen ? '#047857' : '#4b5563',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                              onMouseEnter={(e) => {
                                if (!menuOpen) {
                                  e.currentTarget.style.background = '#f3f4f6';
                                  e.currentTarget.style.color = '#111827';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!menuOpen) {
                                  e.currentTarget.style.background = 'transparent';
                                  e.currentTarget.style.color = '#4b5563';
                                }
                              }}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <circle cx="12" cy="5" r="1.8" />
                                <circle cx="12" cy="12" r="1.8" />
                                <circle cx="12" cy="19" r="1.8" />
                              </svg>
                            </button>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
          {!loading && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 4,
                padding: '2px 8px',
                fontSize: 11,
                color: '#6b7280',
                pointerEvents: 'none',
              }}
            >
              {patients.length} Pasien
            </div>
          )}
        </div>
      </section>

      {rowActionMenu && createPortal(
        <div
          ref={rowActionMenuRef}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: rowActionMenu.top,
            right: rowActionMenu.right,
            transform: rowActionMenu.openUp ? 'translateY(-100%)' : 'none',
            minWidth: 148,
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 8px 20px rgba(15,23,42,0.14)',
            zIndex: 9999,
          }}
        >
          <button
            type="button"
            onClick={() => handleEditPatient(rowActionMenu.patient)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              width: '100%',
              padding: '9px 12px',
              border: 'none',
              borderBottom: '1px solid #f1f5f9',
              background: '#ffffff',
              color: '#374151',
              fontSize: 12.5,
              fontWeight: 500,
              textAlign: 'left',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#F4FBF8'; e.currentTarget.style.color = '#04B58E'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.color = '#374151'; }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDeletePatient(rowActionMenu.patient)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              width: '100%',
              padding: '9px 12px',
              border: 'none',
              background: '#ffffff',
              color: '#dc2626',
              fontSize: 12.5,
              fontWeight: 500,
              textAlign: 'left',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
            <span>Hapus</span>
          </button>
        </div>,
        document.body
      )}

      {historiPelayananPatient && (
        <HistoriPelayananBpjsModal
          noKartu={historiPelayananPatient.no_kartu || ''}
          namaPasien={historiPelayananPatient.nm_pasien}
          onClose={() => setHistoriPelayananPatient(null)}
        />
      )}
      {sepModal && (
        <ModalPengajuanSEP
          editingItem={sepModal.mode === 'edit' ? sepModal.item : null}
          initialData={sepModal.mode === 'new' ? sepModal.initialData : undefined}
          onClose={() => setSepModal(null)}
          onSaved={fetchPatients}
        />
      )}
      {sepPrintNoRawat && (
        <SepPrintView noRawat={sepPrintNoRawat} onClose={() => setSepPrintNoRawat(null)} />
      )}
    </>
  );
};
