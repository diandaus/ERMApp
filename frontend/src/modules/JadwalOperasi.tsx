import React from 'react';
import { createPortal } from 'react-dom';
import { DetailOperasiPasienView } from './DetailOperasiPasien';

// ============================================================================
// KAMAR OPERASI (OK) — Jadwal Operasi, padanan tab "tampil()" di
// DlgBookingOperasi.java (Khanza): 4 filter status (Menunggu, Proses
// Operasi, rentang tanggal [semua status], Selesai + rentang tanggal),
// pencarian bebas, dan tabel booking_operasi lengkap dgn info
// pasien/dokter/ruang OK/rujukan asal/diagnosa. Baca-saja (booking
// operasinya sendiri masih dibuat lewat modul lain) — lihat
// backend/booking_operasi_handler.go.
// ============================================================================

export type BookingOperasiRow = {
  no_rawat: string;
  no_rkm_medis: string;
  nama_pasien: string;
  umur: string;
  jk: string;
  tmp_lahir?: string;
  tgl_lahir: string;
  alamat_pasien: string;
  gol_darah?: string;
  pekerjaan?: string;
  p_jawab?: string;
  hubunganpj?: string;
  almt_pj?: string;
  no_tlp?: string;
  png_jawab?: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  status: string;
  rujukan_dari: string;
  diagnosa: string;
  kode_operasi: string;
  operasi: string;
  kode_operator: string;
  operator: string;
  order: string;
  kode_ok: string;
  nama_ruang_operasi: string;
};

type Filter = 'menunggu' | 'proses' | 'tanggal' | 'selesai';

const FILTER_OPTIONS: { key: Filter; label: string }[] = [
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'proses', label: 'Proses Operasi' },
  { key: 'tanggal', label: 'Rentang Tanggal' },
  { key: 'selesai', label: 'Selesai' },
];

const inputStyle: React.CSSProperties = {
  height: 36,
  padding: '0 10px',
  borderRadius: 4,
  border: '1px solid #d1d5db',
  fontSize: 12.5,
  outline: 'none',
  boxSizing: 'border-box',
  background: '#ffffff',
  color: '#111827',
};

const TH: React.CSSProperties = {
  padding: '8px 10px', textAlign: 'left', fontSize: 11,
  fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb',
  whiteSpace: 'nowrap', background: '#f9fafb',
};

const TD: React.CSSProperties = {
  padding: '7px 10px', fontSize: 12, borderBottom: '1px solid #f3f4f6',
  whiteSpace: 'nowrap', color: '#374151',
};

const statusBadge = (status: string): { bg: string; fg: string; border: string } => {
  if (status === 'Menunggu') return { bg: '#f97316', fg: '#ffffff', border: '#ea580c' };
  if (status === 'Proses Operasi') return { bg: '#2563eb', fg: '#ffffff', border: '#1d4ed8' };
  if (status === 'Selesai') return { bg: '#059669', fg: '#ffffff', border: '#047857' };
  return { bg: '#f3f4f6', fg: '#6b7280', border: '#d1d5db' };
};

// Status yang masih bisa diklik utk buka modal update (Selesai = final,
// tidak ada langkah lanjutan lagi).
const isStatusEditable = (status: string) => status === 'Menunggu' || status === 'Proses Operasi';

// new Date().toISOString() memakai UTC, BUKAN tanggal lokal — bug nyata
// yang bikin "hari ini" salah selisih 1 hari untuk WIB (UTC+7) tiap
// dini hari sebelum jam 07:00 pagi. Ambil komponen tanggal lokal
// (getFullYear/getMonth/getDate) langsung, bukan lewat toISOString().
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const pad2 = (n: number) => String(n).padStart(2, '0');

const tanggalIndo = (isoTanggal: string) => {
  const [y, m, d] = isoTanggal.split('-');
  if (!y || !m || !d) return isoTanggal;
  return `${d}/${m}/${y}`;
};

const normalizeTimeHMS = (val: string): string => {
  const parts = (val || '00:00:00').split(':');
  const h = pad2(parseInt(parts[0], 10) || 0);
  const m = pad2(parseInt(parts[1], 10) || 0);
  const s = pad2(parseInt(parts[2], 10) || 0);
  return `${h}:${m}:${s}`;
};

const hitungDurasiTeks = (mulai: string, selesai: string): string => {
  if (!mulai || !selesai || selesai === '00:00:00') return '-';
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

const StepperIcon: React.FC = () => (
  <span
    style={{
      width: 18,
      height: 18,
      borderRadius: 0,
      background: '#04C99E',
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

const STATUS_OPSI: { value: string; label: string; dot: string }[] = [
  { value: 'Menunggu', label: 'Menunggu', dot: '#f97316' },
  { value: 'Proses Operasi', label: 'Proses Operasi', dot: '#2563eb' },
  { value: 'Selesai', label: 'Selesai', dot: '#16a34a' },
];

type DetailModalProps = {
  row: BookingOperasiRow;
  onClose: () => void;
  onSaved: () => void;
};

type RuangOKOption = { kd_ruang_ok: string; nm_ruang_ok: string };
type DokterOption = { kd_dokter: string; nm_dokter: string };
type PaketOperasiOption = { kode_paket: string; nm_perawatan: string; kategori: string; kelas: string };

type DropdownKey = 'ruang-ok' | 'status' | 'operator' | 'paket' | null;
type PopPos = { top: number; left: number; width: number; openUp: boolean };

const modalFieldStyle: React.CSSProperties = {
  width: '100%',
  height: 34,
  padding: '0 10px',
  borderRadius: 0,
  border: '1px solid #d1d5db',
  fontSize: 13,
  color: '#111827',
  background: '#ffffff',
  outline: 'none',
  boxSizing: 'border-box',
  fontVariantNumeric: 'tabular-nums',
};

const modalLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 500,
  color: '#374151',
  marginBottom: 5,
};

const DetailBookingModal: React.FC<DetailModalProps> = ({ row, onClose, onSaved }) => {
  const [tanggal, setTanggal] = React.useState(row.tanggal || todayStr());
  const [jamMulai, setJamMulai] = React.useState(() => normalizeTimeHMS(row.jam_mulai));
  const [jamSelesai, setJamSelesai] = React.useState(() => normalizeTimeHMS(row.jam_selesai));
  const [status, setStatus] = React.useState(row.status);

  const [kdRuangOK, setKdRuangOK] = React.useState(row.kode_ok || '');
  const [nmRuangOK, setNmRuangOK] = React.useState(row.nama_ruang_operasi || '');
  const [kdDokter, setKdDokter] = React.useState(row.kode_operator || '');
  const [nmDokter, setNmDokter] = React.useState(row.operator || '');
  const [kodePaket, setKodePaket] = React.useState(row.kode_operasi || '');
  const [nmPaket, setNmPaket] = React.useState(row.operasi || '');

  const [ruangList, setRuangList] = React.useState<RuangOKOption[]>([]);
  const [dokterList, setDokterList] = React.useState<DokterOption[]>([]);
  const [paketList, setPaketList] = React.useState<PaketOperasiOption[]>([]);
  const [loadingPaket, setLoadingPaket] = React.useState(false);

  const [dokterQuery, setDokterQuery] = React.useState('');
  const [paketQuery, setPaketQuery] = React.useState('');

  const [openDrop, setOpenDrop] = React.useState<DropdownKey>(null);
  const [dropPos, setDropPos] = React.useState<PopPos | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const dropPanelRef = React.useRef<HTMLDivElement>(null);
  const triggerRefs = React.useRef<Record<string, HTMLElement | null>>({});

  // Muat master Ruang OK & Dokter sekali saat modal dibuka
  React.useEffect(() => {
    let active = true;
    fetch('/api/booking-operasi/ruang-ok')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (active && Array.isArray(d)) setRuangList(d); })
      .catch(() => {});
    fetch('/api/dokter')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (active && Array.isArray(d)) setDokterList(d); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Muat paket operasi (debounced sesuai pencarian saat dropdown paket dibuka)
  React.useEffect(() => {
    if (openDrop !== 'paket') return;
    let active = true;
    setLoadingPaket(true);
    const t = setTimeout(() => {
      const q = paketQuery.trim() ? `?search=${encodeURIComponent(paketQuery.trim())}` : '';
      fetch(`/api/booking-operasi/paket-operasi${q}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => { if (active && Array.isArray(d)) setPaketList(d); })
        .catch(() => { if (active) setPaketList([]); })
        .finally(() => { if (active) setLoadingPaket(false); });
    }, 180);
    return () => { active = false; clearTimeout(t); };
  }, [openDrop, paketQuery]);

  const toggleDropdown = (key: Exclude<DropdownKey, null>, el: HTMLElement) => {
    if (openDrop === key) {
      setOpenDrop(null);
      setDropPos(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < 240 && rect.top > spaceBelow;
    setDropPos({
      top: openUp ? rect.top - 3 : rect.bottom + 3,
      left: rect.left,
      width: rect.width,
      openUp,
    });
    if (key === 'operator') setDokterQuery('');
    if (key === 'paket') setPaketQuery('');
    setOpenDrop(key);
  };

  // Tutup dropdown saat klik luar
  React.useEffect(() => {
    if (!openDrop) return;
    const onClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (dropPanelRef.current?.contains(t)) return;
      const btn = triggerRefs.current[openDrop];
      if (btn?.contains(t)) return;
      setOpenDrop(null);
      setDropPos(null);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [openDrop]);

  // Escape menutup dropdown dulu, lalu menutup modal
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (openDrop) {
        setOpenDrop(null);
        setDropPos(null);
      } else if (!saving) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openDrop, saving, onClose]);

  const filteredDokter = React.useMemo(() => {
    const q = dokterQuery.trim().toLowerCase();
    if (!q) return dokterList;
    return dokterList.filter(
      (d) => d.nm_dokter.toLowerCase().includes(q) || d.kd_dokter.toLowerCase().includes(q)
    );
  }, [dokterList, dokterQuery]);

  const handleSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tanggal || !jamMulai || !kdRuangOK || !kdDokter || !kodePaket) {
      setError('Tanggal, jam mulai, ruang OK, operator, dan tindakan operasi wajib diisi.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/booking-operasi/edit', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_rawat: row.no_rawat,
          kode_paket_lama: row.kode_operasi,
          tanggal_lama: row.tanggal,
          jam_mulai_lama: row.jam_mulai,
          kode_paket: kodePaket,
          tanggal,
          jam_mulai: normalizeTimeHMS(jamMulai),
          jam_selesai: normalizeTimeHMS(jamSelesai),
          status,
          kd_dokter: kdDokter,
          kd_ruang_ok: kdRuangOK,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan jadwal operasi');
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setSaving(false);
    }
  };

  const activeStatusOpt = STATUS_OPSI.find((o) => o.value === status) || STATUS_OPSI[0];

  const triggerBtnStyle = (isOpen: boolean): React.CSSProperties => ({
    width: '100%',
    height: 34,
    padding: '0 8px 0 10px',
    borderRadius: 0,
    border: isOpen ? '1px solid #04C99E' : '1px solid #d1d5db',
    background: '#ffffff',
    color: '#111827',
    fontSize: 13,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    boxSizing: 'border-box',
    textAlign: 'left',
  });

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16,
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: 0,
          border: '1px solid #d1d5db',
          width: '100%',
          maxWidth: 680,
          boxShadow: '0 12px 32px rgba(15,23,42,0.18)',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        {/* Header flat putih bersih */}
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid #e5e7eb',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#111827', lineHeight: 1.3 }}>
              Detail Jadwal Operasi
            </div>
            <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
              {row.nama_pasien} · {row.no_rawat} · {row.rujukan_dari || '-'}{row.order ? ` (${row.order})` : ''}
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={onClose}
            disabled={saving}
            style={{
              width: 28,
              height: 28,
              border: 'none',
              background: 'transparent',
              fontSize: 20,
              cursor: saving ? 'default' : 'pointer',
              color: '#6b7280',
              padding: 0,
              lineHeight: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#111827'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#6b7280'; }}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <form id="form-detail-jadwal-operasi" onSubmit={handleSimpan} style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Baris 1: Tanggal, Jam Mulai, Jam Selesai */}
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
              <div>
                <label htmlFor="jadwal-tanggal" style={modalLabelStyle}>Tanggal Operasi</label>
                <input
                  id="jadwal-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#04C99E'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db'; }}
                  style={modalFieldStyle}
                />
              </div>
              <div>
                <label htmlFor="jadwal-jam-mulai" style={modalLabelStyle}>Jam Mulai</label>
                <input
                  id="jadwal-jam-mulai"
                  type="time"
                  step="1"
                  value={jamMulai}
                  onChange={(e) => setJamMulai(e.target.value)}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#04C99E'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db'; }}
                  style={modalFieldStyle}
                />
              </div>
              <div>
                <label htmlFor="jadwal-jam-selesai" style={modalLabelStyle}>Jam Selesai</label>
                <input
                  id="jadwal-jam-selesai"
                  type="time"
                  step="1"
                  value={jamSelesai}
                  onChange={(e) => setJamSelesai(e.target.value)}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#04C99E'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db'; }}
                  style={modalFieldStyle}
                />
              </div>
            </div>
            <div style={{ marginTop: 6, fontSize: 11.5, color: '#6b7280' }}>
              Estimasi durasi: <strong style={{ color: '#111827' }}>{hitungDurasiTeks(jamMulai, jamSelesai)}</strong>
            </div>
          </div>

          {/* Baris 2: Ruang OK (Kode | Nama) & Status Operasi */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={modalLabelStyle}>Ruang OK</label>
              <div
                ref={(el) => { triggerRefs.current['ruang-ok'] = el; }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  readOnly
                  value={kdRuangOK}
                  placeholder="Kode"
                  onClick={() => { const el = triggerRefs.current['ruang-ok']; if (el) toggleDropdown('ruang-ok', el); }}
                  style={{ ...modalFieldStyle, width: 72, flexShrink: 0, background: '#f9fafb', color: '#374151', cursor: 'pointer' }}
                />
                <button
                  type="button"
                  onClick={() => { const el = triggerRefs.current['ruang-ok']; if (el) toggleDropdown('ruang-ok', el); }}
                  style={{ ...triggerBtnStyle(openDrop === 'ruang-ok'), flex: 1, minWidth: 0 }}
                >
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {nmRuangOK || 'Pilih Ruang OK'}
                  </span>
                  <StepperIcon />
                </button>
              </div>
            </div>

            <div>
              <label style={modalLabelStyle}>Status Operasi</label>
              <button
                ref={(el) => { triggerRefs.current['status'] = el; }}
                type="button"
                onClick={(e) => toggleDropdown('status', e.currentTarget)}
                style={triggerBtnStyle(openDrop === 'status')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <span style={{ width: 8, height: 8, background: activeStatusOpt.dot, flexShrink: 0 }} />
                  <span>{activeStatusOpt.label}</span>
                </span>
                <StepperIcon />
              </button>
            </div>
          </div>

          {/* Baris 3: Dokter Operator (Kode | Nama) */}
          <div>
            <label style={modalLabelStyle}>Dokter Operator</label>
            <div
              ref={(el) => { triggerRefs.current['operator'] = el; }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                readOnly
                value={kdDokter}
                placeholder="Kode"
                onClick={() => { const el = triggerRefs.current['operator']; if (el) toggleDropdown('operator', el); }}
                style={{ ...modalFieldStyle, width: 120, flexShrink: 0, background: '#f9fafb', color: '#374151', cursor: 'pointer' }}
              />
              <button
                type="button"
                onClick={() => { const el = triggerRefs.current['operator']; if (el) toggleDropdown('operator', el); }}
                style={{ ...triggerBtnStyle(openDrop === 'operator'), flex: 1, minWidth: 0 }}
              >
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {nmDokter || 'Pilih Dokter Operator'}
                </span>
                <StepperIcon />
              </button>
            </div>
          </div>

          {/* Baris 4: Tindakan / Operasi (Kode | Nama) */}
          <div>
            <label style={modalLabelStyle}>Tindakan / Operasi</label>
            <div
              ref={(el) => { triggerRefs.current['paket'] = el; }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                readOnly
                value={kodePaket}
                placeholder="Kode"
                onClick={() => { const el = triggerRefs.current['paket']; if (el) toggleDropdown('paket', el); }}
                style={{ ...modalFieldStyle, width: 120, flexShrink: 0, background: '#f9fafb', color: '#374151', cursor: 'pointer' }}
              />
              <button
                type="button"
                onClick={() => { const el = triggerRefs.current['paket']; if (el) toggleDropdown('paket', el); }}
                style={{ ...triggerBtnStyle(openDrop === 'paket'), flex: 1, minWidth: 0 }}
              >
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {nmPaket || 'Pilih Tindakan / Paket Operasi'}
                </span>
                <StepperIcon />
              </button>
            </div>
          </div>

          {error && (
            <div style={{ padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 0, color: '#991b1b', fontSize: 12.5 }}>
              {error}
            </div>
          )}
        </form>

        {/* Footer — terpisah garis atas, warna primer #04C99E */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #e5e7eb',
            background: '#f9fafb',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            style={{
              height: 36,
              padding: '0 16px',
              borderRadius: 0,
              border: '1px solid #d1d5db',
              background: '#ffffff',
              color: '#374151',
              cursor: saving ? 'default' : 'pointer',
              fontSize: 13,
              fontWeight: 500,
            }}
            onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = '#f3f4f6'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; }}
          >
            Batal
          </button>
          <button
            type="submit"
            form="form-detail-jadwal-operasi"
            disabled={saving}
            style={{
              height: 36,
              padding: '0 20px',
              borderRadius: 0,
              border: 'none',
              background: saving ? '#9ca3af' : '#04C99E',
              color: '#ffffff',
              cursor: saving ? 'not-allowed' : 'pointer',
              fontSize: 13,
              fontWeight: 600,
            }}
            onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = '#04B58E'; }}
            onMouseLeave={(e) => { if (!saving) e.currentTarget.style.background = '#04C99E'; }}
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>

      {/* Portal Floating White-Card Dropdowns — tidak pernah terpotong overflow modal */}
      {openDrop && dropPos && createPortal(
        <div
          ref={dropPanelRef}
          style={{
            position: 'fixed',
            top: dropPos.top,
            left: dropPos.left,
            width: dropPos.width,
            transform: dropPos.openUp ? 'translateY(-100%)' : 'none',
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 8px 24px rgba(15,23,42,0.16)',
            zIndex: 2000,
            display: 'flex',
            flexDirection: 'column',
            maxHeight: 260,
            overflow: 'hidden',
          }}
        >
          {openDrop === 'ruang-ok' && (
            <div style={{ overflowY: 'auto' }}>
              {ruangList.length === 0 ? (
                <div style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280' }}>Tidak ada data ruang OK</div>
              ) : ruangList.map((rk) => {
                const active = rk.kd_ruang_ok === kdRuangOK;
                return (
                  <button
                    key={rk.kd_ruang_ok}
                    type="button"
                    onClick={() => { setKdRuangOK(rk.kd_ruang_ok); setNmRuangOK(rk.nm_ruang_ok); setOpenDrop(null); setDropPos(null); }}
                    style={{
                      width: '100%', padding: '8px 10px', border: 'none', borderRadius: 0,
                      background: active ? '#EBFAED' : '#ffffff', color: active ? '#047857' : '#111827',
                      fontSize: 12.5, fontWeight: active ? 600 : 400, cursor: 'pointer', textAlign: 'left',
                      display: 'flex', alignItems: 'center', gap: 8,
                    }}
                    onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#F4FBF8'; }}
                    onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = '#ffffff'; }}
                  >
                    <span style={{ color: '#6b7280', fontWeight: 600, minWidth: 36 }}>{rk.kd_ruang_ok}</span>
                    <span>{rk.nm_ruang_ok}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openDrop === 'status' && (
            <div>
              {STATUS_OPSI.map((opt) => {
                const active = opt.value === status;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => { setStatus(opt.value); setOpenDrop(null); setDropPos(null); }}
                    style={{
                      width: '100%', padding: '8px 10px', border: 'none', borderRadius: 0,
                      background: active ? '#EBFAED' : '#ffffff', color: active ? '#047857' : '#111827',
                      fontSize: 12.5, fontWeight: active ? 600 : 400, cursor: 'pointer', textAlign: 'left',
                      display: 'flex', alignItems: 'center', gap: 8,
                    }}
                    onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#F4FBF8'; }}
                    onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = '#ffffff'; }}
                  >
                    <span style={{ width: 8, height: 8, background: opt.dot, flexShrink: 0 }} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openDrop === 'operator' && (
            <>
              <div style={{ padding: 6, borderBottom: '1px solid #e5e7eb', background: '#f9fafb' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Cari nama atau kode dokter..."
                  value={dokterQuery}
                  onChange={(e) => setDokterQuery(e.target.value)}
                  style={{ ...modalFieldStyle, height: 30, fontSize: 12 }}
                />
              </div>
              <div style={{ overflowY: 'auto', flex: 1 }}>
                {filteredDokter.length === 0 ? (
                  <div style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280' }}>Dokter tidak ditemukan</div>
                ) : filteredDokter.map((d) => {
                  const active = d.kd_dokter === kdDokter;
                  return (
                    <button
                      key={d.kd_dokter}
                      type="button"
                      onClick={() => { setKdDokter(d.kd_dokter); setNmDokter(d.nm_dokter); setOpenDrop(null); setDropPos(null); }}
                      style={{
                        width: '100%', padding: '8px 10px', border: 'none', borderRadius: 0,
                        background: active ? '#EBFAED' : '#ffffff', color: active ? '#047857' : '#111827',
                        fontSize: 12.5, fontWeight: active ? 600 : 400, cursor: 'pointer', textAlign: 'left',
                        display: 'flex', alignItems: 'center', gap: 10,
                      }}
                      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#F4FBF8'; }}
                      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = '#ffffff'; }}
                    >
                      <span style={{ width: 108, flexShrink: 0, fontSize: 12, color: '#6b7280', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{d.kd_dokter}</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nm_dokter}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {openDrop === 'paket' && (
            <>
              <div style={{ padding: 6, borderBottom: '1px solid #e5e7eb', background: '#f9fafb' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Cari nama tindakan atau kode paket..."
                  value={paketQuery}
                  onChange={(e) => setPaketQuery(e.target.value)}
                  style={{ ...modalFieldStyle, height: 30, fontSize: 12 }}
                />
              </div>
              <div style={{ overflowY: 'auto', flex: 1 }}>
                {loadingPaket ? (
                  <div style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280' }}>Memuat daftar paket operasi...</div>
                ) : paketList.length === 0 ? (
                  <div style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280' }}>Tindakan operasi tidak ditemukan</div>
                ) : paketList.map((p) => {
                  const active = p.kode_paket === kodePaket;
                  return (
                    <button
                      key={p.kode_paket}
                      type="button"
                      onClick={() => { setKodePaket(p.kode_paket); setNmPaket(p.nm_perawatan); setOpenDrop(null); setDropPos(null); }}
                      style={{
                        width: '100%', padding: '8px 10px', border: 'none', borderRadius: 0,
                        background: active ? '#EBFAED' : '#ffffff', color: active ? '#047857' : '#111827',
                        fontSize: 12.5, fontWeight: active ? 600 : 400, cursor: 'pointer', textAlign: 'left',
                        display: 'flex', alignItems: 'flex-start', gap: 10,
                      }}
                      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#F4FBF8'; }}
                      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = '#ffffff'; }}
                    >
                      <span style={{ width: 108, flexShrink: 0, fontSize: 12, color: '#6b7280', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{p.kode_paket}</span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <div>{p.nm_perawatan}</div>
                        {(p.kategori || p.kelas) && (
                          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 1 }}>
                            {[p.kategori, p.kelas].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

export const JadwalOperasiView: React.FC = () => {
  const [filter, setFilter] = React.useState<Filter>('menunggu');
  const [tglAwal, setTglAwal] = React.useState(todayStr());
  const [tglAkhir, setTglAkhir] = React.useState(todayStr());
  const [search, setSearch] = React.useState('');
  const [rows, setRows] = React.useState<BookingOperasiRow[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [detailRow, setDetailRow] = React.useState<BookingOperasiRow | null>(null);
  const [pasienRow, setPasienRow] = React.useState<BookingOperasiRow | null>(null);

  const butuhTanggal = filter === 'tanggal' || filter === 'selesai';

  const fetchData = React.useCallback(async () => {
    if (butuhTanggal && (!tglAwal || !tglAkhir)) return;
    setLoading(true);
    setError(null);
    try {
      let url = `/api/booking-operasi/list?filter=${filter}`;
      if (butuhTanggal) url += `&tanggal_awal=${tglAwal}&tanggal_akhir=${tglAkhir}`;
      if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat jadwal operasi');
      setRows(Array.isArray(data.list) ? data.list : []);
    } catch (err: any) {
      setRows([]);
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, tglAwal, tglAkhir, search]);

  const isFirst = React.useRef(true);
  React.useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      fetchData();
      return;
    }
    const t = setTimeout(() => fetchData(), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, tglAwal, tglAkhir, search]);

  // Detail Operasi Pasien — halaman penuh terpisah, lepas dari shell
  // aplikasi sepenuhnya, persis pola PemeriksaanRanapView dibuka dari
  // RawatInap.tsx.
  if (pasienRow) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
        <DetailOperasiPasienView row={pasienRow} onBack={() => setPasienRow(null)} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', flexShrink: 0 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Status</label>
          <div style={{ display: 'inline-flex', background: '#f3f4f6', borderRadius: 4, padding: 3, gap: 2 }}>
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                style={{
                  height: 30,
                  padding: '0 14px',
                  borderRadius: 3,
                  border: filter === opt.key ? '1px solid #d1d5db' : '1px solid transparent',
                  background: filter === opt.key ? '#ffffff' : 'transparent',
                  color: filter === opt.key ? '#04B58E' : '#4b5563',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: filter === opt.key ? 600 : 400,
                  transition: 'all 0.15s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {butuhTanggal && (
          <>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Dari Tanggal</label>
              <input type="date" style={inputStyle} value={tglAwal} onChange={(e) => setTglAwal(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Sampai Tanggal</label>
              <input type="date" style={inputStyle} value={tglAkhir} onChange={(e) => setTglAkhir(e.target.value)} />
            </div>
          </>
        )}

        <div style={{ minWidth: 220, flex: 1 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Cari</label>
          <input
            style={{ ...inputStyle, width: '100%' }}
            placeholder="No. Rawat / Nama Pasien / Dokter / Ruang OK..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, color: '#991b1b', fontSize: 13, flexShrink: 0 }}>
          {error}
        </div>
      )}

      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
      <div style={{ borderRadius: 8, border: '1px solid #e5e7eb', overflow: 'auto', height: '100%' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th style={TH}>No.</th>
              <th style={TH}>No. Rawat</th>
              <th style={TH}>Nama Pasien</th>
              <th style={TH}>Umur</th>
              <th style={TH}>J.K.</th>
              <th style={TH}>Tanggal</th>
              <th style={TH}>Mulai</th>
              <th style={TH}>Selesai</th>
              <th style={TH}>Status</th>
              <th style={TH}>Rujukan Dari</th>
              <th style={TH}>Diagnosa</th>
              <th style={TH}>Operasi</th>
              <th style={TH}>Operator</th>
              <th style={TH}>Kode OK</th>
              <th style={TH}>Nama Ruang Operasi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={15} style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Memuat data...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={15} style={{ padding: 24, textAlign: 'center', color: '#9ca3af' }}>Tidak ada data</td></tr>
            ) : (
              rows.map((row, index) => {
                const badge = statusBadge(row.status);
                return (
                  <tr key={`${row.no_rawat}-${row.kode_operasi}-${row.tanggal}`} style={{ background: index % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                    <td style={TD}>{index + 1}.</td>
                    <td style={TD}>
                      <button
                        type="button"
                        onClick={() => setPasienRow(row)}
                        style={{ padding: '2px 10px', borderRadius: 2, fontSize: 11, fontWeight: 600, background: '#2563eb', color: '#ffffff', border: '1px solid #1d4ed8', cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        {row.no_rawat}
                      </button>
                    </td>
                    <td style={{ ...TD, fontWeight: 600, color: '#111827' }}>{row.nama_pasien}</td>
                    <td style={TD}>{row.umur}</td>
                    <td style={TD}>{row.jk}</td>
                    <td style={TD}>{row.tanggal}</td>
                    <td style={TD}>{row.jam_mulai}</td>
                    <td style={TD}>{row.jam_selesai}</td>
                    <td style={TD}>
                      {isStatusEditable(row.status) ? (
                        <button
                          type="button"
                          onClick={() => setDetailRow(row)}
                          style={{ padding: '2px 10px', borderRadius: 2, fontSize: 11, fontWeight: 600, background: badge.bg, color: badge.fg, border: `1px solid ${badge.border}`, cursor: 'pointer' }}
                        >
                          {row.status}
                        </button>
                      ) : (
                        <span style={{ padding: '2px 8px', borderRadius:2, fontSize: 11, fontWeight: 600, background: badge.bg, color: badge.fg }}>{row.status}</span>
                      )}
                    </td>
                    <td style={TD}>{row.rujukan_dari}</td>
                    <td style={{ ...TD, whiteSpace: 'normal', minWidth: 180 }}>{row.diagnosa}</td>
                    <td style={{ ...TD, whiteSpace: 'normal', minWidth: 160 }}>{row.operasi}</td>
                    <td style={TD}>{row.operator}</td>
                    <td style={TD}>{row.kode_ok}</td>
                    <td style={TD}>{row.nama_ruang_operasi}</td>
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
            position: 'absolute', top: '100%', right: 0, marginTop: 4,
            padding: '2px 8px', borderRadius: 10,
            fontSize: 11, color: '#6b7280', pointerEvents: 'none',
          }}
        >
          {rows.length} data
        </div>
      )}
      </div>

      {detailRow && (
        <DetailBookingModal
          row={detailRow}
          onClose={() => setDetailRow(null)}
          onSaved={fetchData}
        />
      )}
    </div>
  );
};
