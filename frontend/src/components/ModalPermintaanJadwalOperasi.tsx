import React from 'react';
import Swal from 'sweetalert2';
import { localDateStr } from '../utils/date';

// ============================================================================
// ModalPermintaanJadwalOperasi.tsx — Modal input & daftar permintaan jadwal
// operasi (tabel booking_operasi SIMRS Khanza), dibuka dari tombol "Jadwal
// Operasi" di sidebar PemeriksaanIGD.tsx.
// Endpoint:
//   - GET  /api/booking-operasi/paket-operasi?search=
//   - GET  /api/booking-operasi/ruang-ok
//   - GET  /api/dokter?search=
//   - GET  /api/booking-operasi/pasien/*no_rawat
//   - POST /api/booking-operasi
//   - PUT  /api/booking-operasi/edit
//   - DELETE /api/booking-operasi
// ============================================================================

type PaketOperasiOption = {
  kode_paket: string;
  nm_perawatan: string;
  kategori: string;
  kelas: string;
};

type RuangOKOption = {
  kd_ruang_ok: string;
  nm_ruang_ok: string;
};

type DokterOption = {
  kd_dokter: string;
  nm_dokter: string;
};

type BookingOperasiItem = {
  no_rawat: string;
  kode_paket: string;
  nm_perawatan: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  status: string;
  kd_dokter: string;
  nm_dokter: string;
  kd_ruang_ok: string;
  nm_ruang_ok: string;
};

interface ModalPermintaanJadwalOperasiProps {
  isOpen: boolean;
  onClose: () => void;
  patient: {
    no_rawat: string;
    no_rkm_medis?: string;
    nm_pasien?: string;
    umur?: string;
    jk?: string;
    kd_dokter?: string;
    nm_dokter?: string;
    png_jawab?: string;
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const nowTimeHHMM = (offsetHours = 0) => {
  const d = new Date();
  d.setHours(d.getHours() + offsetHours);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const trimHHMM = (t?: string) => (t || '').slice(0, 5);
const formatTglIndo = (iso?: string) => {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 500,
  color: '#374151',
  marginBottom: 5,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: 34,
  padding: '6px 10px',
  borderRadius: 0,
  border: '1px solid #d1d5db',
  fontSize: 13,
  color: '#111827',
  background: '#ffffff',
  outline: 'none',
  boxSizing: 'border-box',
};

const StepperIcon: React.FC = () => (
  <span
    style={{
      width: 18,
      height: 18,
      borderRadius: 0,
      background: '#1AB1E5',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }}
  >
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 8.5 12 3.5 7 8.5" />
      <polyline points="7 15.5 12 20.5 17 15.5" />
    </svg>
  </span>
);

const statusStyle = (status: string): { bg: string; fg: string; border: string } => {
  if (status === 'Menunggu') return { bg: '#fff7ed', fg: '#c2410c', border: '#fed7aa' };
  if (status === 'Proses Operasi') return { bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe' };
  if (status === 'Selesai') return { bg: '#f0fdf4', fg: '#15803d', border: '#bbf7d0' };
  return { bg: '#f3f4f6', fg: '#4b5563', border: '#e5e7eb' };
};

const STATUS_OPTIONS = ['Menunggu', 'Proses Operasi', 'Selesai'];

// CardDropdown — dropdown card putih dengan StepperIcon (#1AB1E5)
const CardDropdown: React.FC<{
  value: string;
  options: { value: string; label: string; sub?: string }[];
  onChange: (v: string) => void;
  placeholder?: string;
}> = ({ value, options, onChange, placeholder = 'Pilih...' }) => {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          ...inputStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          cursor: 'pointer',
          paddingRight: 7,
          borderColor: open ? '#1AB1E5' : '#d1d5db',
          boxShadow: open ? '0 0 0 3px rgba(26,177,229,0.15)' : 'none',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: current ? '#111827' : '#9ca3af' }}>
          {current ? current.label : placeholder}
        </span>
        <StepperIcon />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 2px)',
            left: 0,
            right: 0,
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 10px 24px rgba(15,23,42,0.12)',
            padding: 4,
            maxHeight: 220,
            overflowY: 'auto',
            zIndex: 80,
          }}
        >
          {options.length === 0 ? (
            <div style={{ padding: '10px 12px', fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>Tidak ada data</div>
          ) : (
            options.map((o) => {
              const active = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 0,
                    border: 'none',
                    background: active ? '#e0f2fe' : 'transparent',
                    color: active ? '#0369a1' : '#374151',
                    fontWeight: active ? 600 : 400,
                    fontSize: 12.5,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f8fafc'; }}
                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
                >
                  <div>
                    <div>{o.label}</div>
                    {o.sub && <div style={{ fontSize: 11, color: '#9ca3af' }}>{o.sub}</div>}
                  </div>
                  {active && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0891B2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export const ModalPermintaanJadwalOperasi: React.FC<ModalPermintaanJadwalOperasiProps> = ({ isOpen, onClose, patient }) => {
  // Master options
  const [ruangOkList, setRuangOkList] = React.useState<RuangOKOption[]>([]);
  const [paketResults, setPaketResults] = React.useState<PaketOperasiOption[]>([]);
  const [showPaketDropdown, setShowPaketDropdown] = React.useState(false);
  const paketRef = React.useRef<HTMLDivElement>(null);

  const [dokterResults, setDokterResults] = React.useState<DokterOption[]>([]);
  const [showDokterDropdown, setShowDokterDropdown] = React.useState(false);
  const dokterRef = React.useRef<HTMLDivElement>(null);

  // Form states
  const [kodePaket, setKodePaket] = React.useState('');
  const [namaPaket, setNamaPaket] = React.useState('');
  const [kdDokter, setKdDokter] = React.useState('');
  const [nmDokter, setNmDokter] = React.useState('');
  const [kdRuangOk, setKdRuangOk] = React.useState('-');
  const [tanggal, setTanggal] = React.useState(() => localDateStr());
  const [jamMulai, setJamMulai] = React.useState(() => nowTimeHHMM(0));
  const [jamSelesai, setJamSelesai] = React.useState(() => nowTimeHHMM(1));
  const [status, setStatus] = React.useState('Menunggu');

  // Edit mode key (composite PK lama)
  const [editingKey, setEditingKey] = React.useState<{ kode_paket: string; tanggal: string; jam_mulai: string } | null>(null);

  // Daftar booking operasi pasien ini
  const [bookingList, setBookingList] = React.useState<BookingOperasiItem[]>([]);
  const [loadingList, setLoadingList] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const fetchBookingPasien = React.useCallback(async () => {
    if (!patient?.no_rawat) return;
    setLoadingList(true);
    try {
      const res = await fetch(`/api/booking-operasi/pasien/${encodeURIComponent(patient.no_rawat)}`);
      const data = res.ok ? await res.json() : [];
      setBookingList(Array.isArray(data) ? data : []);
    } catch {
      setBookingList([]);
    } finally {
      setLoadingList(false);
    }
  }, [patient?.no_rawat]);

  const searchPaket = React.useCallback(async (q: string) => {
    try {
      const res = await fetch(`/api/booking-operasi/paket-operasi?search=${encodeURIComponent(q)}`);
      const data = res.ok ? await res.json() : [];
      setPaketResults(Array.isArray(data) ? data : []);
    } catch {
      setPaketResults([]);
    }
  }, []);

  const searchDokter = React.useCallback(async (q: string) => {
    try {
      const res = await fetch(`/api/dokter?search=${encodeURIComponent(q)}`);
      const data = res.ok ? await res.json() : [];
      setDokterResults(Array.isArray(data) ? data : []);
    } catch {
      setDokterResults([]);
    }
  }, []);

  const resetForm = React.useCallback((ruangList?: RuangOKOption[]) => {
    setEditingKey(null);
    setKodePaket('');
    setNamaPaket('');
    setKdDokter(patient?.kd_dokter || '');
    setNmDokter(patient?.nm_dokter || '');
    setTanggal(localDateStr());
    setJamMulai(nowTimeHHMM(0));
    setJamSelesai(nowTimeHHMM(1));
    setStatus('Menunggu');
    const list = ruangList ?? ruangOkList;
    const preferred = list.find((r) => r.kd_ruang_ok !== '-') || list[0];
    setKdRuangOk(preferred ? preferred.kd_ruang_ok : '-');
  }, [patient?.kd_dokter, patient?.nm_dokter, ruangOkList]);

  // Load master + daftar booking tiap kali modal dibuka
  React.useEffect(() => {
    if (!isOpen) return;
    void fetchBookingPasien();
    void searchPaket('');
    fetch('/api/booking-operasi/ruang-ok')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: RuangOKOption[]) => {
        const arr = Array.isArray(list) ? list : [];
        setRuangOkList(arr);
        resetForm(arr);
      })
      .catch(() => {
        setRuangOkList([]);
        resetForm([]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, patient?.no_rawat]);

  // Debounce pencarian paket operasi
  React.useEffect(() => {
    if (!showPaketDropdown) return;
    const t = window.setTimeout(() => { void searchPaket(namaPaket.trim()); }, 200);
    return () => window.clearTimeout(t);
  }, [namaPaket, showPaketDropdown, searchPaket]);

  // Debounce pencarian dokter operator
  React.useEffect(() => {
    if (!showDokterDropdown) return;
    const t = window.setTimeout(() => { void searchDokter(nmDokter.trim()); }, 200);
    return () => window.clearTimeout(t);
  }, [nmDokter, showDokterDropdown, searchDokter]);

  // Tutup dropdown saat klik di luar
  React.useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (showPaketDropdown && paketRef.current && !paketRef.current.contains(target)) setShowPaketDropdown(false);
      if (showDokterDropdown && dokterRef.current && !dokterRef.current.contains(target)) setShowDokterDropdown(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [showPaketDropdown, showDokterDropdown]);

  // Esc tutup modal
  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showPaketDropdown) { setShowPaketDropdown(false); return; }
        if (showDokterDropdown) { setShowDokterDropdown(false); return; }
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, showPaketDropdown, showDokterDropdown]);

  const handleEditItem = (item: BookingOperasiItem) => {
    setEditingKey({ kode_paket: item.kode_paket, tanggal: item.tanggal, jam_mulai: item.jam_mulai });
    setKodePaket(item.kode_paket);
    setNamaPaket(item.nm_perawatan || item.kode_paket);
    setKdDokter(item.kd_dokter);
    setNmDokter(item.nm_dokter || item.kd_dokter);
    setKdRuangOk(item.kd_ruang_ok || '-');
    setTanggal(item.tanggal);
    setJamMulai(trimHHMM(item.jam_mulai));
    setJamSelesai(trimHHMM(item.jam_selesai));
    setStatus(item.status || 'Menunggu');
  };

  const handleSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kodePaket) {
      Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Paket / Tindakan Operasi wajib dipilih.', confirmButtonColor: '#1AB1E5' });
      return;
    }
    if (!kdDokter) {
      Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Dokter Operator wajib dipilih.', confirmButtonColor: '#1AB1E5' });
      return;
    }
    if (!tanggal || !jamMulai) {
      Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Tanggal dan Jam Mulai operasi wajib diisi.', confirmButtonColor: '#1AB1E5' });
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(editingKey);
      const url = isEdit ? '/api/booking-operasi/edit' : '/api/booking-operasi';
      const body = isEdit
        ? {
            no_rawat: patient.no_rawat,
            kode_paket_lama: editingKey!.kode_paket,
            tanggal_lama: editingKey!.tanggal,
            jam_mulai_lama: editingKey!.jam_mulai,
            kode_paket: kodePaket,
            tanggal,
            jam_mulai: jamMulai,
            jam_selesai: jamSelesai,
            status,
            kd_dokter: kdDokter,
            kd_ruang_ok: kdRuangOk || '-',
          }
        : {
            no_rawat: patient.no_rawat,
            kode_paket: kodePaket,
            tanggal,
            jam_mulai: jamMulai,
            jam_selesai: jamSelesai,
            status,
            kd_dokter: kdDokter,
            kd_ruang_ok: kdRuangOk || '-',
          };

      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan permintaan jadwal operasi');

      Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: isEdit ? 'Permintaan jadwal operasi berhasil diperbarui' : 'Permintaan jadwal operasi berhasil disimpan',
        showConfirmButton: false,
        timer: 2000,
      });
      resetForm();
      void fetchBookingPasien();
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Gagal',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan',
        confirmButtonColor: '#1AB1E5',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleHapus = async (item: BookingOperasiItem) => {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'Hapus Jadwal Operasi?',
      html: `Hapus permintaan operasi <b>${item.nm_perawatan || item.kode_paket}</b><br/>Tanggal ${formatTglIndo(item.tanggal)} pukul ${trimHHMM(item.jam_mulai)}?`,
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
    });
    if (!confirm.isConfirmed) return;

    try {
      const params = new URLSearchParams({
        no_rawat: item.no_rawat,
        kode_paket: item.kode_paket,
        tanggal: item.tanggal,
        jam_mulai: item.jam_mulai,
      });
      const res = await fetch(`/api/booking-operasi?${params.toString()}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus jadwal operasi');
      if (
        editingKey &&
        editingKey.kode_paket === item.kode_paket &&
        editingKey.tanggal === item.tanggal &&
        editingKey.jam_mulai === item.jam_mulai
      ) {
        resetForm();
      }
      Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Permintaan jadwal operasi berhasil dihapus', showConfirmButton: false, timer: 2000 });
      void fetchBookingPasien();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Gagal menghapus data', confirmButtonColor: '#1AB1E5' });
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.5)',
        zIndex: 10020,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 880,
          maxHeight: '90vh',
          background: '#ffffff',
          borderRadius: 0,
          border: '1px solid #e5e7eb',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header — gaya flat putih 0 border-radius */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: '#ffffff', flexShrink: 0 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
              Permintaan Jadwal Operasi
            </div>
            <div style={{ fontSize: 12, color: '#6b7280', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
              <span style={{ color: '#0891B2', fontWeight: 600 }}>{patient.no_rawat}</span>
              <span>|</span>
              <span>RM {patient.no_rkm_medis || '-'}</span>
              <span>|</span>
              <span style={{ color: '#111827', fontWeight: 600 }}>{patient.nm_pasien || '-'}</span>
              {patient.umur && <span>({patient.umur})</span>}
              {patient.png_jawab && (
                <span style={{ padding: '1px 7px', borderRadius: 0, background: '#e0f2fe', color: '#0369a1', fontSize: 10.5, fontWeight: 600 }}>
                  {patient.png_jawab}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 28, height: 28, borderRadius: 0, border: 'none',
              background: 'transparent', color: '#6b7280', fontSize: 22, lineHeight: 1,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              padding: 0,
            }}
          >
            &times;
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Form Permintaan */}
          <form onSubmit={handleSimpan} style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 0, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                {editingKey ? 'Edit Permintaan Jadwal Operasi' : 'Buat Permintaan Baru'}
              </div>
              {editingKey && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  style={{ padding: '5px 12px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#374151', fontSize: 12, cursor: 'pointer' }}
                >
                  Batal Edit
                </button>
              )}
            </div>

            {/* Baris 1: Paket Operasi + Dokter Operator */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              <div ref={paketRef} style={{ position: 'relative' }}>
                <label style={labelStyle}>Paket / Tindakan Operasi <span style={{ color: '#dc2626' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    value={namaPaket}
                    onChange={(e) => { setNamaPaket(e.target.value); setKodePaket(''); setShowPaketDropdown(true); }}
                    onFocus={() => { setShowPaketDropdown(true); void searchPaket(''); }}
                    placeholder="Cari nama / kode paket operasi..."
                    autoComplete="off"
                    style={{
                      ...inputStyle,
                      paddingRight: 34,
                      borderColor: showPaketDropdown ? '#1AB1E5' : '#d1d5db',
                      boxShadow: showPaketDropdown ? '0 0 0 3px rgba(26,177,229,0.15)' : 'none',
                    }}
                  />
                  <div style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                    <StepperIcon />
                  </div>
                </div>
                {showPaketDropdown && (
                  <div style={{ position: 'absolute', top: 'calc(100% + 2px)', left: 0, right: 0, background: '#ffffff', border: '1px solid #d1d5db', borderRadius: 0, boxShadow: '0 10px 24px rgba(15,23,42,0.12)', padding: 4, maxHeight: 220, overflowY: 'auto', zIndex: 90 }}>
                    {paketResults.length === 0 ? (
                      <div style={{ padding: '10px 12px', fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>Paket operasi tidak ditemukan</div>
                    ) : (
                      paketResults.map((p) => {
                        const active = p.kode_paket === kodePaket;
                        return (
                          <div
                            key={p.kode_paket}
                            onMouseDown={() => { setKodePaket(p.kode_paket); setNamaPaket(p.nm_perawatan); setShowPaketDropdown(false); }}
                            style={{ padding: '8px 10px', borderRadius: 0, cursor: 'pointer', background: active ? '#e0f2fe' : 'transparent' }}
                            onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f8fafc'; }}
                            onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
                          >
                            <div style={{ fontSize: 12.5, fontWeight: active ? 600 : 500, color: active ? '#0369a1' : '#111827' }}>{p.nm_perawatan}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {p.kode_paket}{p.kategori ? ` · ${p.kategori}` : ''}{p.kelas && p.kelas !== '-' ? ` · ${p.kelas}` : ''}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div ref={dokterRef} style={{ position: 'relative' }}>
                <label style={labelStyle}>Dokter Operator <span style={{ color: '#dc2626' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    value={nmDokter}
                    onChange={(e) => { setNmDokter(e.target.value); setKdDokter(''); setShowDokterDropdown(true); }}
                    onFocus={() => { setShowDokterDropdown(true); void searchDokter(''); }}
                    placeholder="Cari dokter operator..."
                    autoComplete="off"
                    style={{
                      ...inputStyle,
                      paddingRight: 34,
                      borderColor: showDokterDropdown ? '#1AB1E5' : '#d1d5db',
                      boxShadow: showDokterDropdown ? '0 0 0 3px rgba(26,177,229,0.15)' : 'none',
                    }}
                  />
                  <div style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                    <StepperIcon />
                  </div>
                </div>
                {showDokterDropdown && (
                  <div style={{ position: 'absolute', top: 'calc(100% + 2px)', left: 0, right: 0, background: '#ffffff', border: '1px solid #d1d5db', borderRadius: 0, boxShadow: '0 10px 24px rgba(15,23,42,0.12)', padding: 4, maxHeight: 220, overflowY: 'auto', zIndex: 90 }}>
                    {dokterResults.length === 0 ? (
                      <div style={{ padding: '10px 12px', fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>Dokter tidak ditemukan</div>
                    ) : (
                      dokterResults.map((d) => {
                        const active = d.kd_dokter === kdDokter;
                        return (
                          <div
                            key={d.kd_dokter}
                            onMouseDown={() => { setKdDokter(d.kd_dokter); setNmDokter(d.nm_dokter); setShowDokterDropdown(false); }}
                            style={{ padding: '8px 10px', borderRadius: 0, cursor: 'pointer', background: active ? '#e0f2fe' : 'transparent' }}
                            onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f8fafc'; }}
                            onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
                          >
                            <div style={{ fontSize: 12.5, fontWeight: active ? 600 : 500, color: active ? '#0369a1' : '#111827' }}>{d.nm_dokter}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{d.kd_dokter}</div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Baris 2: Tanggal, Jam Mulai, Jam Selesai, Ruang OK, Status */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 12 }}>
              <div>
                <label style={labelStyle}>Tanggal Operasi <span style={{ color: '#dc2626' }}>*</span></label>
                <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Jam Mulai <span style={{ color: '#dc2626' }}>*</span></label>
                <input type="time" value={jamMulai} onChange={(e) => setJamMulai(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Perkiraan Selesai</label>
                <input type="time" value={jamSelesai} onChange={(e) => setJamSelesai(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Ruang OK</label>
                <CardDropdown
                  value={kdRuangOk}
                  onChange={setKdRuangOk}
                  placeholder="Pilih Ruang OK"
                  options={ruangOkList.map((r) => ({
                    value: r.kd_ruang_ok,
                    label: r.nm_ruang_ok && r.nm_ruang_ok !== '-' ? r.nm_ruang_ok : `${r.kd_ruang_ok} (Belum ditentukan)`,
                    sub: r.kd_ruang_ok !== '-' ? `Kode: ${r.kd_ruang_ok}` : undefined,
                  }))}
                />
              </div>
              <div>
                <label style={labelStyle}>Status</label>
                <CardDropdown
                  value={status}
                  onChange={setStatus}
                  options={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6, borderTop: '1px solid #f3f4f6' }}>
              <button
                type="submit"
                disabled={saving}
                style={{
                  height: 36,
                  padding: '0 18px',
                  borderRadius: 0,
                  border: 'none',
                  background: saving ? '#9ca3af' : '#1AB1E5',
                  color: '#ffffff',
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: saving ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {saving ? 'Menyimpan...' : editingKey ? 'Simpan Perubahan' : 'Simpan Permintaan'}
              </button>
            </div>
          </form>

          {/* Daftar Permintaan Jadwal Operasi Pasien Ini */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                Riwayat Permintaan Jadwal Operasi Kunjungan Ini
              </div>
              <span style={{ fontSize: 11.5, color: '#6b7280' }}>{bookingList.length} jadwal</span>
            </div>

            <div style={{ border: '1px solid #e5e7eb', borderRadius: 0, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb', color: '#4b5563', textAlign: 'left', fontSize: 11.5 }}>
                      <th style={{ padding: '8px 10px', fontWeight: 600 }}>Tanggal & Jam</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600 }}>Paket Operasi</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600 }}>Dokter Operator</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600 }}>Ruang OK</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600, textAlign: 'center', width: 112 }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingList ? (
                      <tr><td colSpan={6} style={{ padding: 20, textAlign: 'center', color: '#6b7280' }}>Memuat jadwal operasi...</td></tr>
                    ) : bookingList.length === 0 ? (
                      <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#9ca3af' }}>Belum ada permintaan jadwal operasi untuk kunjungan ini.</td></tr>
                    ) : (
                      bookingList.map((it) => {
                        const st = statusStyle(it.status);
                        const rowKey = `${it.kode_paket}-${it.tanggal}-${it.jam_mulai}`;
                        return (
                          <tr key={rowKey} style={{ borderBottom: '1px solid #f3f4f6' }}>
                            <td style={{ padding: '9px 10px', whiteSpace: 'nowrap', color: '#111827' }}>
                              <div style={{ fontWeight: 600 }}>{formatTglIndo(it.tanggal)}</div>
                              <div style={{ fontSize: 11, color: '#6b7280' }}>
                                {trimHHMM(it.jam_mulai)}{it.jam_selesai ? ` – ${trimHHMM(it.jam_selesai)}` : ''}
                              </div>
                            </td>
                            <td style={{ padding: '9px 10px', color: '#111827' }}>
                              <div style={{ fontWeight: 500 }}>{it.nm_perawatan || it.kode_paket}</div>
                              <div style={{ fontSize: 11, color: '#9ca3af' }}>{it.kode_paket}</div>
                            </td>
                            <td style={{ padding: '9px 10px', color: '#374151' }}>{it.nm_dokter || it.kd_dokter}</td>
                            <td style={{ padding: '9px 10px', color: '#374151', whiteSpace: 'nowrap' }}>
                              {it.nm_ruang_ok && it.nm_ruang_ok !== '-' ? it.nm_ruang_ok : '-'}
                            </td>
                            <td style={{ padding: '9px 10px', whiteSpace: 'nowrap' }}>
                              <span style={{ display: 'inline-block', padding: '2px 9px', borderRadius: 0, background: st.bg, border: `1px solid ${st.border}`, color: st.fg, fontSize: 11, fontWeight: 600 }}>
                                {it.status}
                              </span>
                            </td>
                            <td style={{ padding: '9px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', gap: 6 }}>
                                <button
                                  type="button"
                                  onClick={() => handleEditItem(it)}
                                  style={{ padding: '4px 9px', borderRadius: 0, border: '1px solid #f59e0b', background: '#fffbeb', color: '#b45309', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleHapus(it)}
                                  style={{ padding: '4px 9px', borderRadius: 0, border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
