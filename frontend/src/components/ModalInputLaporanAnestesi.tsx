import React from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { localDateStr } from '../utils/date';
import type { BookingOperasiRow } from '../modules/JadwalOperasi';
import type {
  LaporanAnestesiPayload,
  LaporanAnestesiRecord,
} from '../utils/laporanAnestesiPdf';

// ============================================================================
// ModalInputLaporanAnestesi.tsx — Modal input & edit Laporan Anestesi (OK).
// Mengikuti standar anti-ai-ui ERMApp: sudut siku tegas (borderRadius: 0),
// header flat putih, footer sticky di luar form, warna klinis #1AB1E5,
// dropdown card putih dengan StepperIcon, dukungan tombol Escape, dan
// SweetAlert sukses auto-close 2 detik.
// ============================================================================

type DokterOption = { kd_dokter: string; nm_dokter: string };
type PetugasOption = { nip: string; nama: string };
type PersonOption = { kode: string; nama: string };
type StepKey = 'petugas' | 'fisik' | 'induksi' | 'observasi';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  row: BookingOperasiRow;
  editRecord?: LaporanAnestesiRecord | null;
  onSuccess: () => void;
}

const STEPS: { key: StepKey; label: string }[] = [
  { key: 'petugas', label: '1. Petugas & Diagnosa' },
  { key: 'fisik', label: '2. Fisik & TTV' },
  { key: 'induksi', label: '3. Induksi, Obat & Vena' },
  { key: 'observasi', label: '4. Observasi & Catatan' },
];

const JENIS_ANESTESI_OPSI = [
  'Anestesi General',
  'Anestesi Regional (Spinal)',
  'Anestesi Regional (Epidural)',
  'Anestesi Combined (Spinal + Epidural)',
  'Sedasi',
  'Anestesi Lokal',
  'Blok Perifer',
];

const AIRWAY_OPSI = ['GA', 'ETT', 'LMA', 'Face Mask', 'Nasal Kanul', 'Non-Rebreathing Mask', 'Spontan'];
const POSISI_PASIEN_OPSI = ['Supin', 'Prone', 'Lateral Kanan', 'Lateral Kiri', 'Litotomi', 'Trendelenburg', 'Reverse Trendelenburg', 'Fowler'];
const KEADAAN_PASIEN_OPSI = ['Baik', 'Tampak sakit ringan', 'Tampak sakit sedang', 'Tampak sakit berat'];
const IVCAT_OPSI = ['14 G', '16 G', '18 G', '20 G', '22 G', '24 G'];

const pad2 = (n: number) => String(n).padStart(2, '0');
const nowHMS = () => {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};
const nowDateTimeHM = () => {
  const d = new Date();
  return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const hitungImt = (bbStr: string, tbStr: string): string => {
  const bb = parseFloat(bbStr.replace(',', '.'));
  const tb = parseFloat(tbStr.replace(',', '.'));
  if (!bb || !tb || tb <= 0) return '';
  const m = tb / 100;
  const val = bb / (m * m);
  if (!Number.isFinite(val)) return '';
  const rounded = Math.round(val * 10) / 10;
  const kat = rounded < 18.5 ? 'Kurus' : rounded < 25 ? 'Ideal' : rounded < 30 ? 'Gemuk' : 'Obesitas';
  return `${rounded} (${kat})`;
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 500,
  color: '#374151',
  marginBottom: 4,
};

const fieldStyle: React.CSSProperties = {
  width: '100%',
  height: 32,
  padding: '0 9px',
  borderRadius: 0,
  border: '1px solid #d1d5db',
  fontSize: 12.5,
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

const SectionTitle: React.FC<{ title: string; right?: React.ReactNode }> = ({ title, right }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      padding: '6px 10px',
      background: '#F5F6FA',
      border: '1px solid #e5e7eb',
      marginBottom: 10,
    }}
  >
    <span style={{ fontSize: 12, fontWeight: 700, color: '#2E50B2' }}>{title}</span>
    {right}
  </div>
);

const FlatSelect: React.FC<{
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder?: string;
}> = ({ value, onChange, options, placeholder = 'Pilih...' }) => {
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc, true);
    };
  }, [open]);

  const toggle = () => {
    if (open) { setOpen(false); return; }
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < 200 && rect.top > spaceBelow;
    setPos({ top: openUp ? rect.top - 2 : rect.bottom + 2, left: rect.left, width: rect.width, openUp });
    setOpen(true);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        style={{
          ...fieldStyle,
          padding: '0 6px 0 9px',
          borderColor: open ? '#1AB1E5' : '#d1d5db',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: value ? '#111827' : '#9ca3af' }}>
          {value || placeholder}
        </span>
        <StepperIcon />
      </button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: Math.max(pos.width, 160),
            transform: pos.openUp ? 'translateY(-100%)' : 'none',
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 8px 20px rgba(15,23,42,0.16)',
            zIndex: 20000,
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {options.map((opt) => {
            const active = opt === value;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => { onChange(opt); setOpen(false); }}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  border: 'none',
                  borderRadius: 0,
                  background: active ? '#e0f2fe' : '#ffffff',
                  color: active ? '#0369a1' : '#111827',
                  fontSize: 12,
                  fontWeight: active ? 600 : 400,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f3f4f6'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = '#ffffff'; }}
              >
                {opt}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </>
  );
};

const PersonPicker: React.FC<{
  kode: string;
  nama: string;
  options: PersonOption[];
  placeholder: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  kodePlaceholder?: string;
  clearable?: boolean;
  onChange: (kode: string, nama: string) => void;
}> = ({
  kode,
  nama,
  options,
  placeholder,
  searchPlaceholder = 'Cari nama atau kode...',
  emptyLabel = 'Data tidak ditemukan',
  kodePlaceholder = 'Kode',
  clearable = true,
  onChange,
}) => {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const [pos, setPos] = React.useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Fallback tampilkan kode bila data lama hanya menyimpan nama
  const displayKode = React.useMemo(() => {
    if (kode && kode !== '-') return kode;
    if (!nama || nama === '-') return '';
    const match = options.find((o) => o.nama.toLowerCase() === nama.trim().toLowerCase());
    return match ? match.kode : '';
  }, [kode, nama, options]);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || wrapRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc, true);
    };
  }, [open]);

  const toggle = () => {
    if (open) { setOpen(false); return; }
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < 220 && rect.top > spaceBelow;
    setPos({ top: openUp ? rect.top - 2 : rect.bottom + 2, left: rect.left, width: rect.width, openUp });
    setQ('');
    setOpen(true);
  };

  const filtered = React.useMemo(() => {
    const valid = options.filter((o) => o.nama && o.nama.trim() !== '-' && o.kode && o.kode.trim() !== '-');
    const s = q.trim().toLowerCase();
    if (!s) return valid;
    return valid.filter((o) => o.nama.toLowerCase().includes(s) || o.kode.toLowerCase().includes(s));
  }, [options, q]);

  return (
    <>
      <div ref={wrapRef} style={{ display: 'flex', gap: 5 }}>
        <input
          readOnly
          value={displayKode}
          placeholder={kodePlaceholder}
          onClick={toggle}
          style={{ ...fieldStyle, width: 102, flexShrink: 0, background: '#f9fafb', color: '#4b5563', cursor: 'pointer', fontVariantNumeric: 'tabular-nums' }}
        />
        <button
          type="button"
          onClick={toggle}
          style={{
            ...fieldStyle,
            flex: 1,
            minWidth: 0,
            padding: '0 6px 0 9px',
            borderColor: open ? '#1AB1E5' : '#d1d5db',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: nama && nama !== '-' ? '#111827' : '#9ca3af' }}>
            {nama && nama !== '-' ? nama : placeholder}
          </span>
          <StepperIcon />
        </button>
      </div>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: Math.max(pos.width, 300),
            transform: pos.openUp ? 'translateY(-100%)' : 'none',
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 8px 24px rgba(15,23,42,0.16)',
            zIndex: 20000,
            display: 'flex',
            flexDirection: 'column',
            maxHeight: 240,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: 6, borderBottom: '1px solid #e5e7eb', background: '#f9fafb' }}>
            <input
              type="text"
              autoFocus
              placeholder={searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ ...fieldStyle, height: 28, fontSize: 12 }}
            />
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {clearable && (nama || displayKode) && (
              <button
                type="button"
                onClick={() => { onChange('', ''); setOpen(false); }}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  border: 'none',
                  borderBottom: '1px solid #f1f5f9',
                  borderRadius: 0,
                  background: '#ffffff',
                  color: '#6b7280',
                  fontSize: 11.5,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.color = '#dc2626'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.color = '#6b7280'; }}
              >
                — Kosongkan pilihan —
              </button>
            )}
            {filtered.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280' }}>{emptyLabel}</div>
            ) : filtered.map((o) => {
              const active = o.kode === displayKode;
              return (
                <button
                  key={o.kode}
                  type="button"
                  onClick={() => { onChange(o.kode, o.nama); setOpen(false); }}
                  style={{
                    width: '100%',
                    padding: '7px 10px',
                    border: 'none',
                    borderRadius: 0,
                    background: active ? '#e0f2fe' : '#ffffff',
                    color: active ? '#0369a1' : '#111827',
                    fontSize: 12,
                    fontWeight: active ? 600 : 400,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#f3f4f6'; }}
                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = '#ffffff'; }}
                >
                  <span style={{ width: 96, flexShrink: 0, color: '#6b7280', fontWeight: 600, fontVariantNumeric: 'tabular-nums', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.kode}</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.nama}</span>
                </button>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

const LOCAL_HISTORY_KEY = 'erm_laporan_anestesi_history_v1';

const DEFAULT_SUGGESTIONS: Record<string, string[]> = {
  sistolik: ['120', '110', '100', '130', '140', '90'],
  diastolik: ['80', '70', '60', '90', '50'],
  nadi: ['80', '84', '88', '76', '72', '90', '96'],
  rr: ['20', '18', '16', '22', '24', '25'],
  spo2: ['99', '100', '98', '97', '96'],
  suhu: ['36.5', '36.6', '36.7', '36.4', '36.8', '36.0', '37.0'],
  pupil: ['2/2 mm', '3/3 mm', '2/2 mm isokor', '3/3 mm isokor'],
  reaksi_cahaya: ['+/+', '+/-', '-/+', '-/-'],
  nyeri_p: ['Ditekan', 'Bergerak', 'Luka operasi', 'Spontan', 'Tidak ada'],
  nyeri_q: ['Berdenyut', 'Tertusuk', 'Tumpul', 'Seperti ditekan', 'Terbakar'],
  nyeri_r: ['Satu tempat', 'Menjalar', 'Area operasi', 'Abdomen', 'Punggung'],
  nyeri_s: ['0 (Tidak Nyeri)', '2 (VAS Nyeri Ringan)', '4 (VAS Nyeri Sedang)', '6 (VAS Nyeri Sedang)', '8 (VAS Nyeri Berat)'],
  nyeri_t: ['Hilang timbul', 'Terus menerus', 'Saat bergerak', 'Saat istirahat'],
  obat: [
    'Ondansentron Injeksi 2mg/ml @2ml',
    'Ketorolak Injeksi 30mg/@1ml',
    'Fentanyl Injeksi 0,5mg/10 ml @10ml',
    'Propofol Injeksi 10mg/ml @20 ml',
    'Midazolam Injeksi 5mg/5ml',
    'Rocuronium Injeksi 50mg/5ml',
    'Atracurium Injeksi 25mg/2,5ml',
    'Bupivacaine Heavy 0,5% 4ml',
    'Asam Traneksamat Injeksi 500mg/5ml',
    'Dexamethasone Injeksi 5mg/ml',
    'RL (Ringer Laktat) 500ml',
    'NaCl 0,9% 500ml',
  ],
  satuan: ['ampul', 'vial', 'ml', 'mg', 'mcg', 'flabot', 'kolf'],
  letak: ['TANGAN', 'LENGAN', 'PUNGGUNG TANGAN', 'KAKI', 'LEHER'],
  posisi_manset: ['Radialis Sinistra', 'Radialis Dextra', 'Brachialis Sinistra', 'Brachialis Dextra'],
  monitor: ['EKG, NIBP, SpO2, Suhu', 'EKG, NIBP, SpO2, Suhu, EtCO2', 'NIBP, SpO2, Nadi'],
  jumlah_pendarahan: ['- cc', '10 cc', '20 cc', '50 cc', '100 cc', '150 cc', '200 cc'],
};

function readLocalHistory(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalHistory(payload: LaporanAnestesiPayload) {
  try {
    const cur = readLocalHistory();
    const push = (k: string, v?: string) => {
      const val = (v || '').trim();
      if (!val || val === '-') return;
      const arr = Array.isArray(cur[k]) ? cur[k] : [];
      cur[k] = [val, ...arr.filter((x) => x !== val)].slice(0, 20);
    };
    push('dpjp', payload.dpjp);
    push('asisten_bedah_1', payload.asisten_bedah_1);
    push('asisten_bedah_2', payload.asisten_bedah_2);
    push('asisten_anestesi', payload.asisten_anestesi);
    push('dokter_anestesi_tambahan', payload.dokter_anestesi_tambahan);
    push('asisten_anestesi_tambahan', payload.asisten_anestesi_tambahan);
    push('petugas_instrumen', payload.petugas_instrumen);
    push('petugas_sirkuler', payload.petugas_sirkuler);
    push('sistolik', payload.td_sistolik);
    push('diastolik', payload.td_diastolik);
    push('nadi', payload.nadi);
    push('rr', payload.pernapasan);
    push('suhu', payload.suhu);
    push('spo2', payload.spo2);
    push('pupil', payload.pupil);
    push('reaksi_cahaya', payload.reaksi_cahaya);
    push('nyeri_p', payload.nyeri_p);
    push('nyeri_q', payload.nyeri_q);
    push('nyeri_r', payload.nyeri_r);
    push('nyeri_s', payload.nyeri_s);
    push('nyeri_t', payload.nyeri_t);
    push('airway_ket', payload.airway_ket);
    push('posisi_manset', payload.posisi_manset);
    push('monitor', payload.monitor);
    push('jumlah_pendarahan', payload.jumlah_pendarahan);
    push('catatan', payload.catatan);
    payload.diagnosis_pra_op.forEach((d) => push('diagnosis', d.diagnosis));
    payload.obat_induksi.forEach((o) => { push('obat', o.obat); push('satuan', o.satuan); });
    payload.akses_vena.forEach((a) => push('letak', a.letak));
    payload.observasi_ttv.forEach((t) => {
      push('sistolik', t.sistolik);
      push('diastolik', t.diastolik);
      push('nadi', t.nadi);
      push('rr', t.laju_pernafasan);
      push('spo2', t.spo2);
      push('suhu', t.suhu);
    });
    payload.pemberian_obat.forEach((p) => { push('obat', p.obat); push('satuan', p.satuan); });
    window.localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(cur));
  } catch { /* abaikan */ }
}

const AutoInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  placeholder?: string;
  style?: React.CSSProperties;
}> = ({ value, onChange, suggestions, placeholder, style }) => {
  const [open, setOpen] = React.useState(false);
  const [hl, setHl] = React.useState(-1);
  const [pos, setPos] = React.useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const filtered = React.useMemo(() => {
    const q = value.trim().toLowerCase();
    const list = q ? suggestions.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q) : suggestions;
    return list.slice(0, 12);
  }, [suggestions, value]);

  const recalcPos = React.useCallback(() => {
    const rect = inputRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < 180 && rect.top > spaceBelow;
    setPos({ top: openUp ? rect.top - 2 : rect.bottom + 2, left: rect.left, width: Math.max(rect.width, 130), openUp });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || inputRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc, true);
    };
  }, [open]);

  const showMenu = open && pos && filtered.length > 0;

  return (
    <>
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => { recalcPos(); setHl(-1); setOpen(true); }}
        onClick={() => { recalcPos(); setOpen(true); }}
        onChange={(e) => { onChange(e.target.value); recalcPos(); setHl(-1); setOpen(true); }}
        onKeyDown={(e) => {
          if (!showMenu) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHl((prev) => (prev + 1) % filtered.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHl((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
          } else if (e.key === 'Enter' && hl >= 0 && filtered[hl]) {
            e.preventDefault();
            onChange(filtered[hl]);
            setOpen(false);
          } else if (e.key === 'Tab') {
            setOpen(false);
          }
        }}
        style={{
          ...fieldStyle,
          borderColor: open ? '#1AB1E5' : '#d1d5db',
          ...style,
        }}
      />
      {showMenu && createPortal(
        <div
          ref={menuRef}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: pos.width,
            maxWidth: 'min(360px, calc(100vw - 24px))',
            transform: pos.openUp ? 'translateY(-100%)' : 'none',
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 0,
            boxShadow: '0 8px 20px rgba(15,23,42,0.16)',
            zIndex: 20000,
            maxHeight: 200,
            overflowY: 'auto',
          }}
        >
          {filtered.map((item, idx) => {
            const active = idx === hl;
            return (
              <button
                key={item}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(item);
                  setOpen(false);
                }}
                onMouseEnter={() => setHl(idx)}
                style={{
                  width: '100%',
                  padding: '6px 9px',
                  border: 'none',
                  borderBottom: idx < filtered.length - 1 ? '1px solid #f3f4f6' : 'none',
                  borderRadius: 0,
                  background: active ? '#e0f2fe' : '#ffffff',
                  color: active ? '#0369a1' : '#111827',
                  fontSize: 12,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'block',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={item}
              >
                {item}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </>
  );
};

function createInitialPayload(row: BookingOperasiRow): LaporanAnestesiPayload {
  const tglIso = row.tanggal || localDateStr();
  const [y, m, d] = tglIso.split('-');
  const tglDMY = y && m && d ? `${d}-${m}-${y}` : nowDateTimeHM().slice(0, 10);
  const jamMulaiHM = row.jam_mulai ? row.jam_mulai.slice(0, 5) : nowHMS().slice(0, 5);
  const jamSelesaiHM = row.jam_selesai && row.jam_selesai !== '00:00:00' ? row.jam_selesai.slice(0, 5) : '';

  return {
    kd_dpjp: row.kode_operator || '',
    dpjp: row.operator || '',
    kd_dokter_bedah: row.kode_operator || '',
    dokter_bedah: row.operator || '',
    nip_asisten_bedah_1: '',
    asisten_bedah_1: '',
    nip_asisten_bedah_2: '',
    asisten_bedah_2: '',
    kd_dokter_anestesi: '',
    dokter_anestesi: '',
    nip_asisten_anestesi: '',
    asisten_anestesi: '',
    kd_dokter_anestesi_tambahan: '',
    dokter_anestesi_tambahan: '',
    nip_asisten_anestesi_tambahan: '',
    asisten_anestesi_tambahan: '',
    nip_petugas_instrumen: '',
    petugas_instrumen: '',
    nip_petugas_sirkuler: '',
    petugas_sirkuler: '',
    diagnosis_pra_op: row.diagnosa
      ? [{ tipe: 'ICD', diagnosis: row.diagnosa, urutan: 'Diagnosa Utama' }]
      : [{ tipe: 'NON ICD', diagnosis: '', urutan: 'Diagnosa Utama' }],
    berat_badan: '',
    tinggi_badan: '',
    imt: '',
    keadaan_pasien: 'Tampak sakit ringan',
    td_sistolik: '',
    td_diastolik: '',
    pernapasan: '',
    nadi: '',
    suhu: '',
    spo2: '',
    pupil: '2/2 mm',
    reaksi_cahaya: '+/+',
    nyeri_p: '',
    nyeri_q: '',
    nyeri_r: '',
    nyeri_s: '',
    nyeri_t: '',
    jenis_anestesi: 'Anestesi General',
    jam_mulai_anestesi: row.jam_mulai || nowHMS(),
    airway: 'GA',
    airway_ket: '',
    obat_induksi: [],
    akses_vena: [{ akses_vena: 'Akses Vena 1', ukuran_ivcat: '20 G', letak: 'TANGAN', posisi: 'Kanan' }],
    posisi_manset: '',
    posisi_pasien: 'Supin',
    monitor: 'EKG, NIBP, SpO2, Suhu',
    observasi_ttv: [],
    pemberian_obat: [],
    tanggal_anestesi: tglIso,
    mulai_anestesi: `${tglDMY} ${jamMulaiHM}`,
    selesai_anestesi: jamSelesaiHM ? `${tglDMY} ${jamSelesaiHM}` : '',
    jumlah_pendarahan: '- cc',
    catatan: '',
  };
}

export const ModalInputLaporanAnestesi: React.FC<Props> = ({ isOpen, onClose, row, editRecord, onSuccess }) => {
  const [step, setStep] = React.useState<StepKey>('petugas');
  const [form, setForm] = React.useState<LaporanAnestesiPayload>(() => createInitialPayload(row));
  const [dokterList, setDokterList] = React.useState<DokterOption[]>([]);
  const [petugasList, setPetugasList] = React.useState<PetugasOption[]>([]);
  const [serverHistory, setServerHistory] = React.useState<Record<string, string[]>>({});
  const [localHistory, setLocalHistory] = React.useState<Record<string, string[]>>({});
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setStep('petugas');
    setError(null);
    setLocalHistory(readLocalHistory());
    if (editRecord?.payload) {
      setForm({ ...createInitialPayload(row), ...editRecord.payload });
    } else {
      setForm(createInitialPayload(row));
    }
  }, [isOpen, editRecord, row]);

  React.useEffect(() => {
    if (!isOpen) return;
    fetch('/api/dokter')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (Array.isArray(d)) setDokterList(d); })
      .catch(() => {});
    fetch('/api/petugas')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (Array.isArray(d)) setPetugasList(d); })
      .catch(() => {});
    fetch('/api/laporan-anestesi-riwayat')
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => { if (d && typeof d === 'object') setServerHistory(d as Record<string, string[]>); })
      .catch(() => {});
  }, [isOpen]);

  const dokterOptions = React.useMemo<PersonOption[]>(
    () => dokterList.map((d) => ({ kode: d.kd_dokter, nama: d.nm_dokter })),
    [dokterList]
  );
  const petugasOptions = React.useMemo<PersonOption[]>(
    () => petugasList.map((p) => ({ kode: p.nip, nama: p.nama })),
    [petugasList]
  );

  // Gabungkan urutan prioritas: nilai yg baru diisi di form ini → riwayat
  // lokal browser → riwayat lintas PC di server → rekomendasi klinis default.
  const getSugg = React.useCallback((key: string, extra: string[] = []): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    const pushAll = (list?: string[]) => {
      if (!list) return;
      for (const raw of list) {
        const v = (raw || '').trim();
        if (!v || v === '-' || seen.has(v)) continue;
        seen.add(v);
        out.push(v);
      }
    };
    pushAll(extra);
    pushAll(localHistory[key]);
    pushAll(serverHistory[key]);
    pushAll(DEFAULT_SUGGESTIONS[key]);
    return out;
  }, [localHistory, serverHistory]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const setField = <K extends keyof LaporanAnestesiPayload>(k: K, v: LaporanAnestesiPayload[K]) => {
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  const handleBbTbChange = (key: 'berat_badan' | 'tinggi_badan', val: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      const auto = hitungImt(next.berat_badan, next.tinggi_badan);
      return { ...next, imt: auto || next.imt };
    });
  };

  const handleSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.tanggal_anestesi) {
      setError('Tanggal anestesi wajib diisi.');
      setStep('observasi');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const cleanedPayload: LaporanAnestesiPayload = {
        ...form,
        diagnosis_pra_op: form.diagnosis_pra_op.filter((d) => d.diagnosis.trim() !== ''),
        obat_induksi: form.obat_induksi.filter((o) => o.obat.trim() !== ''),
        akses_vena: form.akses_vena.filter((a) => a.akses_vena.trim() !== '' || a.ukuran_ivcat.trim() !== ''),
        observasi_ttv: form.observasi_ttv.filter((t) =>
          [t.sistolik, t.diastolik, t.nadi, t.laju_pernafasan, t.spo2, t.suhu, t.jam_pemeriksaan].some((v) => v.trim() !== '')
        ),
        pemberian_obat: form.pemberian_obat.filter((p) => p.obat.trim() !== ''),
      };

      const isEdit = !!editRecord?.id;
      const endpoint = isEdit ? `/api/laporan-anestesi/${editRecord!.id}` : '/api/laporan-anestesi';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_rawat: row.no_rawat,
          tanggal_anestesi: form.tanggal_anestesi,
          kd_dokter_anestesi: form.kd_dokter_anestesi,
          nm_dokter_anestesi: form.dokter_anestesi,
          kd_dokter_bedah: form.kd_dokter_bedah,
          nm_dokter_bedah: form.dokter_bedah,
          jenis_anestesi: form.jenis_anestesi,
          mulai_anestesi: form.mulai_anestesi,
          selesai_anestesi: form.selesai_anestesi,
          payload: cleanedPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan laporan anestesi');

      saveLocalHistory(cleanedPayload);
      onSuccess();
      onClose();
      Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: isEdit ? 'Laporan anestesi berhasil diperbarui' : 'Laporan anestesi berhasil disimpan',
        showConfirmButton: false,
        timer: 2000,
      });
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan saat menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  const smallAddBtn: React.CSSProperties = {
    height: 26,
    padding: '0 10px',
    borderRadius: 0,
    border: '1px solid #1AB1E5',
    background: '#ffffff',
    color: '#0369a1',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  };

  const smallDelBtn: React.CSSProperties = {
    height: 30,
    width: 30,
    borderRadius: 0,
    border: '1px solid #fecaca',
    background: '#ffffff',
    color: '#dc2626',
    fontSize: 14,
    cursor: 'pointer',
    flexShrink: 0,
  };

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.48)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
        padding: 16,
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: 0,
          border: '1px solid #d1d5db',
          width: '100%',
          maxWidth: 940,
          height: '90vh',
          boxShadow: '0 12px 32px rgba(15,23,42,0.2)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header flat putih bersih */}
        <div
          style={{
            padding: '13px 20px',
            borderBottom: '1px solid #e5e7eb',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
              {editRecord ? 'Edit Laporan Anestesi' : 'Input Laporan Anestesi'}
            </div>
            <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
              {row.nama_pasien} · RM {row.no_rkm_medis} · {row.no_rawat} · {row.operasi}
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={onClose}
            disabled={saving}
            style={{ width: 28, height: 28, border: 'none', background: 'transparent', fontSize: 20, color: '#6b7280', cursor: 'pointer', lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        {/* Bar Tab Langkah */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', background: '#f9fafb', padding: '0 16px', flexShrink: 0, overflowX: 'auto' }}>
          {STEPS.map((s) => {
            const active = s.key === step;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setStep(s.key)}
                style={{
                  padding: '9px 14px',
                  border: 'none',
                  borderBottom: active ? '2px solid #1AB1E5' : '2px solid transparent',
                  background: active ? '#ffffff' : 'transparent',
                  color: active ? '#0369a1' : '#4b5563',
                  fontSize: 12.5,
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Body Scrollable */}
        <form id="form-laporan-anestesi" onSubmit={handleSimpan} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && (
            <div style={{ padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 12.5 }}>
              {error}
            </div>
          )}

          {/* ── STEP 1: PETUGAS & DIAGNOSA ── */}
          {step === 'petugas' && (
            <>
              <div>
                <SectionTitle title="PETUGAS KAMAR OPERASI & ANESTESI" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 14px' }}>
                  <div>
                    <label style={labelStyle}>DPJP</label>
                    <PersonPicker
                      kode={form.kd_dpjp || ''}
                      nama={form.dpjp}
                      options={dokterOptions}
                      placeholder="Pilih DPJP"
                      searchPlaceholder="Cari nama atau kode dokter..."
                      emptyLabel="Dokter tidak ditemukan"
                      onChange={(k, n) => setForm((p) => ({ ...p, kd_dpjp: k, dpjp: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Dokter Bedah</label>
                    <PersonPicker
                      kode={form.kd_dokter_bedah}
                      nama={form.dokter_bedah}
                      options={dokterOptions}
                      placeholder="Pilih Dokter Bedah"
                      searchPlaceholder="Cari nama atau kode dokter..."
                      emptyLabel="Dokter tidak ditemukan"
                      onChange={(k, n) => setForm((p) => ({ ...p, kd_dokter_bedah: k, dokter_bedah: n, kd_dpjp: p.kd_dpjp || k, dpjp: p.dpjp || n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Dokter Anestesi</label>
                    <PersonPicker
                      kode={form.kd_dokter_anestesi}
                      nama={form.dokter_anestesi}
                      options={dokterOptions}
                      placeholder="Pilih Dokter Anestesi"
                      searchPlaceholder="Cari nama atau kode dokter..."
                      emptyLabel="Dokter tidak ditemukan"
                      onChange={(k, n) => setForm((p) => ({ ...p, kd_dokter_anestesi: k, dokter_anestesi: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Asisten Anestesi</label>
                    <PersonPicker
                      kode={form.nip_asisten_anestesi || ''}
                      nama={form.asisten_anestesi}
                      options={petugasOptions}
                      placeholder="Pilih Asisten Anestesi"
                      searchPlaceholder="Cari nama atau NIP petugas..."
                      emptyLabel="Petugas tidak ditemukan"
                      kodePlaceholder="NIP"
                      onChange={(k, n) => setForm((p) => ({ ...p, nip_asisten_anestesi: k, asisten_anestesi: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Asisten Bedah 1</label>
                    <PersonPicker
                      kode={form.nip_asisten_bedah_1 || ''}
                      nama={form.asisten_bedah_1}
                      options={petugasOptions}
                      placeholder="Pilih Asisten Bedah 1"
                      searchPlaceholder="Cari nama atau NIP petugas..."
                      emptyLabel="Petugas tidak ditemukan"
                      kodePlaceholder="NIP"
                      onChange={(k, n) => setForm((p) => ({ ...p, nip_asisten_bedah_1: k, asisten_bedah_1: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Asisten Bedah 2</label>
                    <PersonPicker
                      kode={form.nip_asisten_bedah_2 || ''}
                      nama={form.asisten_bedah_2}
                      options={petugasOptions}
                      placeholder="Pilih Asisten Bedah 2 (opsional)"
                      searchPlaceholder="Cari nama atau NIP petugas..."
                      emptyLabel="Petugas tidak ditemukan"
                      kodePlaceholder="NIP"
                      onChange={(k, n) => setForm((p) => ({ ...p, nip_asisten_bedah_2: k, asisten_bedah_2: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Dokter Anestesi Tambahan</label>
                    <PersonPicker
                      kode={form.kd_dokter_anestesi_tambahan || ''}
                      nama={form.dokter_anestesi_tambahan}
                      options={dokterOptions}
                      placeholder="Pilih Dokter Anestesi Tambahan (opsional)"
                      searchPlaceholder="Cari nama atau kode dokter..."
                      emptyLabel="Dokter tidak ditemukan"
                      onChange={(k, n) => setForm((p) => ({ ...p, kd_dokter_anestesi_tambahan: k, dokter_anestesi_tambahan: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Asisten Anestesi Tambahan</label>
                    <PersonPicker
                      kode={form.nip_asisten_anestesi_tambahan || ''}
                      nama={form.asisten_anestesi_tambahan}
                      options={petugasOptions}
                      placeholder="Pilih Asisten Anestesi Tambahan (opsional)"
                      searchPlaceholder="Cari nama atau NIP petugas..."
                      emptyLabel="Petugas tidak ditemukan"
                      kodePlaceholder="NIP"
                      onChange={(k, n) => setForm((p) => ({ ...p, nip_asisten_anestesi_tambahan: k, asisten_anestesi_tambahan: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Petugas Instrumen</label>
                    <PersonPicker
                      kode={form.nip_petugas_instrumen || ''}
                      nama={form.petugas_instrumen}
                      options={petugasOptions}
                      placeholder="Pilih Petugas Instrumen"
                      searchPlaceholder="Cari nama atau NIP petugas..."
                      emptyLabel="Petugas tidak ditemukan"
                      kodePlaceholder="NIP"
                      onChange={(k, n) => setForm((p) => ({ ...p, nip_petugas_instrumen: k, petugas_instrumen: n }))}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Petugas Sirkuler</label>
                    <PersonPicker
                      kode={form.nip_petugas_sirkuler || ''}
                      nama={form.petugas_sirkuler}
                      options={petugasOptions}
                      placeholder="Pilih Petugas Sirkuler"
                      searchPlaceholder="Cari nama atau NIP petugas..."
                      emptyLabel="Petugas tidak ditemukan"
                      kodePlaceholder="NIP"
                      onChange={(k, n) => setForm((p) => ({ ...p, nip_petugas_sirkuler: k, petugas_sirkuler: n }))}
                    />
                  </div>
                </div>
              </div>

              <div>
                <SectionTitle
                  title="DIAGNOSIS SEBELUM OPERASI"
                  right={
                    <button
                      type="button"
                      style={smallAddBtn}
                      onClick={() => setField('diagnosis_pra_op', [...form.diagnosis_pra_op, { tipe: 'NON ICD', diagnosis: '', urutan: form.diagnosis_pra_op.length === 0 ? 'Diagnosa Utama' : 'Diagnosa Sekunder' }])}
                    >
                      + Tambah Diagnosis
                    </button>
                  }
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {form.diagnosis_pra_op.map((d, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '125px 1fr 165px 30px', gap: 6, alignItems: 'center' }}>
                      <FlatSelect
                        value={d.tipe}
                        options={['ICD', 'NON ICD']}
                        onChange={(val) => {
                          const next = [...form.diagnosis_pra_op];
                          next[idx] = { ...next[idx], tipe: val };
                          setField('diagnosis_pra_op', next);
                        }}
                      />
                      <AutoInput
                        value={d.diagnosis}
                        placeholder="Ketik diagnosis sebelum operasi..."
                        suggestions={getSugg('diagnosis')}
                        onChange={(val) => {
                          const next = [...form.diagnosis_pra_op];
                          next[idx] = { ...next[idx], diagnosis: val };
                          setField('diagnosis_pra_op', next);
                        }}
                      />
                      <FlatSelect
                        value={d.urutan}
                        options={['Diagnosa Utama', 'Diagnosa Sekunder']}
                        onChange={(val) => {
                          const next = [...form.diagnosis_pra_op];
                          next[idx] = { ...next[idx], urutan: val };
                          setField('diagnosis_pra_op', next);
                        }}
                      />
                      <button
                        type="button"
                        title="Hapus baris"
                        style={smallDelBtn}
                        onClick={() => setField('diagnosis_pra_op', form.diagnosis_pra_op.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── STEP 2: PEMERIKSAAN FISIK & TTV ── */}
          {step === 'fisik' && (
            <>
              <div>
                <SectionTitle title="PEMERIKSAAN FISIK" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                  <div>
                    <label style={labelStyle}>Berat Badan (Kg)</label>
                    <input value={form.berat_badan} onChange={(e) => handleBbTbChange('berat_badan', e.target.value)} style={fieldStyle} placeholder="mis. 46" />
                  </div>
                  <div>
                    <label style={labelStyle}>Tinggi Badan (Cm)</label>
                    <input value={form.tinggi_badan} onChange={(e) => handleBbTbChange('tinggi_badan', e.target.value)} style={fieldStyle} placeholder="mis. 150" />
                  </div>
                  <div>
                    <label style={labelStyle}>IMT (otomatis)</label>
                    <input value={form.imt} onChange={(e) => setField('imt', e.target.value)} style={{ ...fieldStyle, background: '#f9fafb' }} placeholder="mis. 20 (Ideal)" />
                  </div>
                </div>
              </div>

              <div>
                <SectionTitle title="TANDA TANDA VITAL (PRA-INDUKSI)" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px 12px', marginBottom: 12 }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>Keadaan Pasien</label>
                    <FlatSelect value={form.keadaan_pasien} options={KEADAAN_PASIEN_OPSI} onChange={(v) => setField('keadaan_pasien', v)} />
                  </div>
                  <div>
                    <label style={labelStyle}>TD Sistolik (mmHg)</label>
                    <AutoInput value={form.td_sistolik} onChange={(v) => setField('td_sistolik', v)} suggestions={getSugg('sistolik')} placeholder="mis. 100" />
                  </div>
                  <div>
                    <label style={labelStyle}>TD Diastolik (mmHg)</label>
                    <AutoInput value={form.td_diastolik} onChange={(v) => setField('td_diastolik', v)} suggestions={getSugg('diastolik')} placeholder="mis. 80" />
                  </div>
                  <div>
                    <label style={labelStyle}>Nadi (x/mt)</label>
                    <AutoInput value={form.nadi} onChange={(v) => setField('nadi', v)} suggestions={getSugg('nadi')} placeholder="mis. 80" />
                  </div>
                  <div>
                    <label style={labelStyle}>Pernapasan (x/mt)</label>
                    <AutoInput value={form.pernapasan} onChange={(v) => setField('pernapasan', v)} suggestions={getSugg('rr')} placeholder="mis. 20" />
                  </div>
                  <div>
                    <label style={labelStyle}>Suhu (°C)</label>
                    <AutoInput value={form.suhu} onChange={(v) => setField('suhu', v)} suggestions={getSugg('suhu')} placeholder="mis. 36.5" />
                  </div>
                  <div>
                    <label style={labelStyle}>SpO2 (%)</label>
                    <AutoInput value={form.spo2} onChange={(v) => setField('spo2', v)} suggestions={getSugg('spo2')} placeholder="mis. 99" />
                  </div>
                  <div>
                    <label style={labelStyle}>Pupil</label>
                    <AutoInput value={form.pupil} onChange={(v) => setField('pupil', v)} suggestions={getSugg('pupil')} placeholder="mis. 2/2 mm" />
                  </div>
                  <div>
                    <label style={labelStyle}>Reaksi Cahaya</label>
                    <AutoInput value={form.reaksi_cahaya} onChange={(v) => setField('reaksi_cahaya', v)} suggestions={getSugg('reaksi_cahaya')} placeholder="mis. +/+" />
                  </div>
                </div>

                <SectionTitle title="SKALA NYERI (PQRST)" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px 12px' }}>
                  <div>
                    <label style={labelStyle}>P — Penyebab / Provokasi</label>
                    <AutoInput value={form.nyeri_p} onChange={(v) => setField('nyeri_p', v)} suggestions={getSugg('nyeri_p')} placeholder="mis. Ditekan" />
                  </div>
                  <div>
                    <label style={labelStyle}>Q — Kualitas Nyeri</label>
                    <AutoInput value={form.nyeri_q} onChange={(v) => setField('nyeri_q', v)} suggestions={getSugg('nyeri_q')} placeholder="mis. Berdenyut" />
                  </div>
                  <div>
                    <label style={labelStyle}>R — Lokasi / Region</label>
                    <AutoInput value={form.nyeri_r} onChange={(v) => setField('nyeri_r', v)} suggestions={getSugg('nyeri_r')} placeholder="mis. Satu tempat" />
                  </div>
                  <div>
                    <label style={labelStyle}>S — Skala / Severity</label>
                    <AutoInput value={form.nyeri_s} onChange={(v) => setField('nyeri_s', v)} suggestions={getSugg('nyeri_s')} placeholder="mis. 4 (VAS Nyeri Sedang)" />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>T — Waktu / Time</label>
                    <AutoInput value={form.nyeri_t} onChange={(v) => setField('nyeri_t', v)} suggestions={getSugg('nyeri_t')} placeholder="mis. Hilang timbul" />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── STEP 3: INDUKSI, OBAT INDUKSI, AKSES VENA & POSISI ── */}
          {step === 'induksi' && (
            <>
              <div>
                <SectionTitle title="INDUKSI ANESTESI" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 12px' }}>
                  <div>
                    <label style={labelStyle}>Jenis Anestesi</label>
                    <FlatSelect value={form.jenis_anestesi} options={JENIS_ANESTESI_OPSI} onChange={(v) => setField('jenis_anestesi', v)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Jam Mulai Anestesi</label>
                    <input type="time" step="1" value={form.jam_mulai_anestesi} onChange={(e) => setField('jam_mulai_anestesi', e.target.value)} style={fieldStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Airway</label>
                    <FlatSelect value={form.airway} options={AIRWAY_OPSI} onChange={(v) => setField('airway', v)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Keterangan Airway</label>
                    <AutoInput value={form.airway_ket} onChange={(v) => setField('airway_ket', v)} suggestions={getSugg('airway_ket')} placeholder="mis. ETT No. 7.0, cuff +, kedalaman 20 cm" />
                  </div>
                </div>
              </div>

              <div>
                <SectionTitle
                  title="OBAT INDUKSI"
                  right={
                    <button
                      type="button"
                      style={smallAddBtn}
                      onClick={() => setField('obat_induksi', [...form.obat_induksi, { obat: '', jumlah: '1', satuan: 'ampul', jam_pemberian: form.jam_mulai_anestesi || nowHMS() }])}
                    >
                      + Tambah Obat
                    </button>
                  }
                />
                {form.obat_induksi.length === 0 ? (
                  <div style={{ padding: '10px 12px', background: '#f9fafb', border: '1px dashed #d1d5db', fontSize: 12, color: '#6b7280' }}>
                    Belum ada obat induksi ditambahkan.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {form.obat_induksi.map((o, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 75px 95px 120px 30px', gap: 6, alignItems: 'center' }}>
                        <AutoInput
                          value={o.obat}
                          placeholder="Nama obat (mis. Propofol Injeksi 10mg/ml)"
                          suggestions={getSugg('obat')}
                          onChange={(val) => { const n = [...form.obat_induksi]; n[idx] = { ...n[idx], obat: val }; setField('obat_induksi', n); }}
                        />
                        <input
                          value={o.jumlah}
                          placeholder="Jml"
                          onChange={(e) => { const n = [...form.obat_induksi]; n[idx] = { ...n[idx], jumlah: e.target.value }; setField('obat_induksi', n); }}
                          style={fieldStyle}
                        />
                        <AutoInput
                          value={o.satuan}
                          placeholder="Satuan"
                          suggestions={getSugg('satuan')}
                          onChange={(val) => { const n = [...form.obat_induksi]; n[idx] = { ...n[idx], satuan: val }; setField('obat_induksi', n); }}
                        />
                        <input
                          type="time"
                          step="1"
                          value={o.jam_pemberian}
                          onChange={(e) => { const n = [...form.obat_induksi]; n[idx] = { ...n[idx], jam_pemberian: e.target.value }; setField('obat_induksi', n); }}
                          style={fieldStyle}
                        />
                        <button type="button" style={smallDelBtn} onClick={() => setField('obat_induksi', form.obat_induksi.filter((_, i) => i !== idx))}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <SectionTitle
                  title="AKSES VENA"
                  right={
                    <button
                      type="button"
                      style={smallAddBtn}
                      onClick={() => setField('akses_vena', [...form.akses_vena, { akses_vena: `Akses Vena ${form.akses_vena.length + 1}`, ukuran_ivcat: '20 G', letak: 'TANGAN', posisi: 'Kanan' }])}
                    >
                      + Tambah Akses Vena
                    </button>
                  }
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {form.akses_vena.map((v, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 110px 1fr 110px 30px', gap: 6, alignItems: 'center' }}>
                      <input
                        value={v.akses_vena}
                        placeholder="Akses Vena"
                        onChange={(e) => { const n = [...form.akses_vena]; n[idx] = { ...n[idx], akses_vena: e.target.value }; setField('akses_vena', n); }}
                        style={fieldStyle}
                      />
                      <FlatSelect
                        value={v.ukuran_ivcat}
                        options={IVCAT_OPSI}
                        onChange={(val) => { const n = [...form.akses_vena]; n[idx] = { ...n[idx], ukuran_ivcat: val }; setField('akses_vena', n); }}
                      />
                      <AutoInput
                        value={v.letak}
                        placeholder="Letak (TANGAN/LENGAN/KAKI)"
                        suggestions={getSugg('letak')}
                        onChange={(val) => { const n = [...form.akses_vena]; n[idx] = { ...n[idx], letak: val }; setField('akses_vena', n); }}
                      />
                      <FlatSelect
                        value={v.posisi}
                        options={['Kanan', 'Kiri']}
                        onChange={(val) => { const n = [...form.akses_vena]; n[idx] = { ...n[idx], posisi: val }; setField('akses_vena', n); }}
                      />
                      <button type="button" style={smallDelBtn} onClick={() => setField('akses_vena', form.akses_vena.filter((_, i) => i !== idx))}>×</button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <SectionTitle title="POSISI PASIEN" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={labelStyle}>Posisi Manset Tekanan Darah</label>
                    <AutoInput value={form.posisi_manset} onChange={(v) => setField('posisi_manset', v)} suggestions={getSugg('posisi_manset')} placeholder="mis. Radialis Sinistra / Brachialis Dextra" />
                  </div>
                  <div>
                    <label style={labelStyle}>Posisi Pasien</label>
                    <FlatSelect value={form.posisi_pasien} options={POSISI_PASIEN_OPSI} onChange={(v) => setField('posisi_pasien', v)} />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── STEP 4: OBSERVASI, PEMBERIAN OBAT & CATATAN ── */}
          {step === 'observasi' && (
            <>
              <div>
                <SectionTitle title="OBSERVASI & MONITOR" />
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>Monitor Terpasang</label>
                  <AutoInput value={form.monitor} onChange={(v) => setField('monitor', v)} suggestions={getSugg('monitor')} placeholder="mis. EKG, NIBP, SpO2, Suhu, EtCO2" />
                </div>

                <SectionTitle
                  title="TANDA TANDA VITAL OBSERVASI"
                  right={
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(form.td_sistolik || form.td_diastolik || form.nadi || form.pernapasan || form.spo2 || form.suhu) && (
                        <button
                          type="button"
                          style={{ ...smallAddBtn, borderColor: '#d1d5db', color: '#374151' }}
                          onClick={() => setField('observasi_ttv', [
                            ...form.observasi_ttv,
                            {
                              sistolik: form.td_sistolik,
                              diastolik: form.td_diastolik,
                              nadi: form.nadi,
                              laju_pernafasan: form.pernapasan,
                              spo2: form.spo2,
                              suhu: form.suhu,
                              jam_pemeriksaan: nowHMS(),
                            },
                          ])}
                        >
                          Salin TTV Pra-Induksi
                        </button>
                      )}
                      {form.observasi_ttv.length > 0 && (
                        <button
                          type="button"
                          style={{ ...smallAddBtn, borderColor: '#d1d5db', color: '#374151' }}
                          onClick={() => {
                            const last = form.observasi_ttv[form.observasi_ttv.length - 1];
                            setField('observasi_ttv', [...form.observasi_ttv, { ...last, jam_pemeriksaan: nowHMS() }]);
                          }}
                        >
                          Duplikat Baris Terakhir
                        </button>
                      )}
                      <button
                        type="button"
                        style={smallAddBtn}
                        onClick={() => setField('observasi_ttv', [...form.observasi_ttv, { sistolik: '', diastolik: '', nadi: '', laju_pernafasan: '', spo2: '', suhu: '', jam_pemeriksaan: nowHMS() }])}
                      >
                        + Tambah Observasi
                      </button>
                    </div>
                  }
                />
                {form.observasi_ttv.length === 0 ? (
                  <div style={{ padding: '10px 12px', background: '#f9fafb', border: '1px dashed #d1d5db', fontSize: 12, color: '#6b7280' }}>
                    Belum ada baris observasi tanda vital.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr) 115px 30px', gap: 5, fontSize: 11, color: '#6b7280', fontWeight: 600 }}>
                      <span>Sistolik</span><span>Diastolik</span><span>Nadi</span><span>RR</span><span>SpO2 (%)</span><span>Suhu (°C)</span><span>Jam</span><span />
                    </div>
                    {form.observasi_ttv.map((t, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr) 115px 30px', gap: 5, alignItems: 'center' }}>
                        <AutoInput value={t.sistolik} placeholder="120" suggestions={getSugg('sistolik', [form.td_sistolik, ...form.observasi_ttv.map((x) => x.sistolik)])} onChange={(val) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], sistolik: val }; setField('observasi_ttv', n); }} />
                        <AutoInput value={t.diastolik} placeholder="80" suggestions={getSugg('diastolik', [form.td_diastolik, ...form.observasi_ttv.map((x) => x.diastolik)])} onChange={(val) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], diastolik: val }; setField('observasi_ttv', n); }} />
                        <AutoInput value={t.nadi} placeholder="80" suggestions={getSugg('nadi', [form.nadi, ...form.observasi_ttv.map((x) => x.nadi)])} onChange={(val) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], nadi: val }; setField('observasi_ttv', n); }} />
                        <AutoInput value={t.laju_pernafasan} placeholder="20" suggestions={getSugg('rr', [form.pernapasan, ...form.observasi_ttv.map((x) => x.laju_pernafasan)])} onChange={(val) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], laju_pernafasan: val }; setField('observasi_ttv', n); }} />
                        <AutoInput value={t.spo2} placeholder="99" suggestions={getSugg('spo2', [form.spo2, ...form.observasi_ttv.map((x) => x.spo2)])} onChange={(val) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], spo2: val }; setField('observasi_ttv', n); }} />
                        <AutoInput value={t.suhu} placeholder="36.5" suggestions={getSugg('suhu', [form.suhu, ...form.observasi_ttv.map((x) => x.suhu)])} onChange={(val) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], suhu: val }; setField('observasi_ttv', n); }} />
                        <input type="time" step="1" value={t.jam_pemeriksaan} onChange={(e) => { const n = [...form.observasi_ttv]; n[idx] = { ...n[idx], jam_pemeriksaan: e.target.value }; setField('observasi_ttv', n); }} style={fieldStyle} />
                        <button type="button" style={smallDelBtn} onClick={() => setField('observasi_ttv', form.observasi_ttv.filter((_, i) => i !== idx))}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <SectionTitle
                  title="PEMBERIAN CAIRAN / OBAT"
                  right={
                    <div style={{ display: 'flex', gap: 6 }}>
                      {form.obat_induksi.length > 0 && (
                        <button
                          type="button"
                          style={{ ...smallAddBtn, borderColor: '#d1d5db', color: '#374151' }}
                          onClick={() => {
                            const copied = form.obat_induksi
                              .filter((o) => o.obat.trim())
                              .map((o) => ({
                                obat: o.obat,
                                waktu: `${form.tanggal_anestesi} ${o.jam_pemberian.slice(0, 5)}`,
                                jumlah: o.jumlah,
                                satuan: o.satuan,
                              }));
                            setField('pemberian_obat', [...form.pemberian_obat, ...copied]);
                          }}
                        >
                          Salin dari Obat Induksi
                        </button>
                      )}
                      <button
                        type="button"
                        style={smallAddBtn}
                        onClick={() => setField('pemberian_obat', [...form.pemberian_obat, { obat: '', waktu: `${form.tanggal_anestesi} ${nowHMS().slice(0, 5)}`, jumlah: '1', satuan: 'ampul' }])}
                      >
                        + Tambah Cairan/Obat
                      </button>
                    </div>
                  }
                />
                {form.pemberian_obat.length === 0 ? (
                  <div style={{ padding: '10px 12px', background: '#f9fafb', border: '1px dashed #d1d5db', fontSize: 12, color: '#6b7280' }}>
                    Belum ada catatan pemberian cairan/obat.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {form.pemberian_obat.map((p, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 160px 70px 90px 30px', gap: 6, alignItems: 'center' }}>
                        <AutoInput value={p.obat} placeholder="Nama cairan / obat" suggestions={getSugg('obat', form.obat_induksi.map((x) => x.obat))} onChange={(val) => { const n = [...form.pemberian_obat]; n[idx] = { ...n[idx], obat: val }; setField('pemberian_obat', n); }} />
                        <input value={p.waktu} placeholder="YYYY-MM-DD HH:MM" onChange={(e) => { const n = [...form.pemberian_obat]; n[idx] = { ...n[idx], waktu: e.target.value }; setField('pemberian_obat', n); }} style={fieldStyle} />
                        <input value={p.jumlah} placeholder="Jml" onChange={(e) => { const n = [...form.pemberian_obat]; n[idx] = { ...n[idx], jumlah: e.target.value }; setField('pemberian_obat', n); }} style={fieldStyle} />
                        <AutoInput value={p.satuan} placeholder="Satuan" suggestions={getSugg('satuan')} onChange={(val) => { const n = [...form.pemberian_obat]; n[idx] = { ...n[idx], satuan: val }; setField('pemberian_obat', n); }} />
                        <button type="button" style={smallDelBtn} onClick={() => setField('pemberian_obat', form.pemberian_obat.filter((_, i) => i !== idx))}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <SectionTitle title="CATATAN AKHIR ANESTESI" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 12px' }}>
                  <div>
                    <label style={labelStyle}>Tanggal Anestesi</label>
                    <input type="date" value={form.tanggal_anestesi} onChange={(e) => setField('tanggal_anestesi', e.target.value)} style={fieldStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Jumlah Pendarahan</label>
                    <AutoInput value={form.jumlah_pendarahan} onChange={(v) => setField('jumlah_pendarahan', v)} suggestions={getSugg('jumlah_pendarahan')} placeholder="mis. 50 cc atau - cc" />
                  </div>
                  <div>
                    <label style={labelStyle}>Mulai Anestesi (Tanggal & Jam)</label>
                    <input value={form.mulai_anestesi} onChange={(e) => setField('mulai_anestesi', e.target.value)} style={fieldStyle} placeholder="DD-MM-YYYY HH:MM" />
                  </div>
                  <div>
                    <label style={labelStyle}>Selesai Anestesi (Tanggal & Jam)</label>
                    <input value={form.selesai_anestesi} onChange={(e) => setField('selesai_anestesi', e.target.value)} style={fieldStyle} placeholder="DD-MM-YYYY HH:MM" />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>Catatan Tambahan</label>
                    <textarea
                      rows={3}
                      value={form.catatan}
                      onChange={(e) => setField('catatan', e.target.value)}
                      placeholder="Catatan khusus selama atau sesudah tindakan anestesi..."
                      style={{ ...fieldStyle, height: 'auto', padding: '7px 9px', resize: 'vertical', lineHeight: 1.4 }}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </form>

        {/* Footer sticky — navigasi langkah + Batal + Simpan */}
        <div
          style={{
            padding: '11px 20px',
            borderTop: '1px solid #e5e7eb',
            background: '#f9fafb',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: 6 }}>
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStep(STEPS[stepIndex - 1].key)}
                style={{ height: 34, padding: '0 14px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#374151', fontSize: 12.5, cursor: 'pointer' }}
              >
                ← Sebelumnya
              </button>
            )}
            {stepIndex < STEPS.length - 1 && (
              <button
                type="button"
                onClick={() => setStep(STEPS[stepIndex + 1].key)}
                style={{ height: 34, padding: '0 14px', borderRadius: 0, border: '1px solid #1AB1E5', background: '#e0f2fe', color: '#0369a1', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
              >
                Berikutnya →
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              style={{ height: 34, padding: '0 16px', borderRadius: 0, border: '1px solid #d1d5db', background: '#ffffff', color: '#374151', fontSize: 12.5, fontWeight: 500, cursor: 'pointer' }}
            >
              Batal
            </button>
            <button
              type="submit"
              form="form-laporan-anestesi"
              disabled={saving}
              style={{ height: 34, padding: '0 20px', borderRadius: 0, border: 'none', background: saving ? '#9ca3af' : '#1AB1E5', color: '#ffffff', fontSize: 12.5, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer' }}
              onMouseOver={(e) => { if (!saving) e.currentTarget.style.background = '#0891B2'; }}
              onMouseOut={(e) => { if (!saving) e.currentTarget.style.background = '#1AB1E5'; }}
            >
              {saving ? 'Menyimpan...' : editRecord ? 'Simpan Perubahan' : 'Simpan Laporan Anestesi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
