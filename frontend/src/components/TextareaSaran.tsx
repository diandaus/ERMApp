import React from 'react';

// TextareaSaran — textarea SOAP/CPPT dgn saran ketik (autocomplete) dari
// teks yg PERNAH ditulis dokter/petugas ini sendiri (GET /api/soap/saran,
// pemeriksaan_ralan + pemeriksaan_ranap 2 thn terakhir, urut terbanyak
// dipakai). Daftar muncul saat kolom diklik/fokus (spt dropdown Poli) &
// tersaring sambil mengetik:
//   klik saran · ↑/↓ pilih lalu Tab/Enter pakai · Esc tutup.
// Tab/Enter HANYA memakai saran yg sudah dipilih dgn ↑/↓ — tanpa itu Tab
// tetap pindah kolom & Enter tetap baris baru. multiline=false → <input>
// satu baris (kolom TTV: Suhu, Tensi, Nadi, dst).

export type KolomSaranSoap =
  | 'keluhan' | 'pemeriksaan' | 'penilaian' | 'rtl' | 'instruksi' | 'evaluasi'
  | 'suhu_tubuh' | 'tensi' | 'nadi' | 'respirasi' | 'tinggi' | 'berat' | 'spo2' | 'gcs' | 'lingkar_perut' | 'alergi';
export type SaranSoap = Record<KolomSaranSoap, string[]>;

const KOSONG: SaranSoap = {
  keluhan: [], pemeriksaan: [], penilaian: [], rtl: [], instruksi: [], evaluasi: [],
  suhu_tubuh: [], tensi: [], nadi: [], respirasi: [], tinggi: [], berat: [], spo2: [], gcs: [], lingkar_perut: [], alergi: [],
};

// Jenis form sumber saran (lihat saranForm di backend soap_saran_handler.go).
export type FormSaran = 'soap' | 'triase' | 'awal_medis' | 'awal_keperawatan';

// Cache per form+nip (satu fetch per dokter per sesi halaman); dimuat ulang
// otomatis setelah data disimpan lewat muatUlangSaranSoap().
const cache = new Map<string, Promise<Record<string, string[]>>>();
const pendengar = new Set<() => void>();

const ambil = (nip: string, form: FormSaran): Promise<Record<string, string[]>> => {
  const kunci = `${form}|${nip}`;
  let p = cache.get(kunci);
  if (!p) {
    p = fetch(`/api/soap/saran?form=${form}&nip=${encodeURIComponent(nip)}`)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
    cache.set(kunci, p);
  }
  return p;
};

// Panggil setelah simpan supaya teks yg baru ditulis ikut jadi saran.
export const muatUlangSaranSoap = (nip?: string) => {
  if (nip) {
    for (const k of Array.from(cache.keys())) if (k.endsWith(`|${nip}`)) cache.delete(k);
  } else {
    cache.clear();
  }
  pendengar.forEach((f) => f());
};

// Saran untuk satu form; kolom yg tidak ada → [] (pakai s.nama ?? []).
export const useSaran = (nip: string | undefined, form: FormSaran): Record<string, string[]> => {
  const [data, setData] = React.useState<Record<string, string[]>>({});
  const [versi, setVersi] = React.useState(0);
  React.useEffect(() => {
    const f = () => setVersi((v) => v + 1);
    pendengar.add(f);
    return () => { pendengar.delete(f); };
  }, []);
  React.useEffect(() => {
    if (!nip) { setData({}); return; }
    let batal = false;
    ambil(nip, form).then((d) => { if (!batal) setData(d || {}); });
    return () => { batal = true; };
  }, [nip, form, versi]);
  return data;
};

export const useSaranSoap = (nip?: string): SaranSoap => {
  const d = useSaran(nip, 'soap');
  return React.useMemo(() => ({ ...KOSONG, ...d }) as SaranSoap, [d]);
};

// Saran yg diawali teks ketikan dulu, lalu yg mengandungnya; teks yg sama
// persis dgn isian sekarang tidak ditampilkan.
export const saringSaran = (daftar: string[], input: string, maks = 8): string[] => {
  const q = input.trim().toLowerCase();
  if (!q) return daftar.slice(0, maks);
  const awal: string[] = [];
  const isi: string[] = [];
  for (const s of daftar) {
    const l = s.toLowerCase();
    if (l === q) continue;
    if (l.startsWith(q)) awal.push(s);
    else if (l.includes(q)) isi.push(s);
    if (awal.length >= maks) break;
  }
  return [...awal, ...isi].slice(0, maks);
};

type Props = {
  value: string;
  onChange: (v: string) => void;
  saran?: string[];
  // false → <input type="text"> satu baris (TTV). Default textarea.
  multiline?: boolean;
  onFocus?: React.FocusEventHandler<HTMLInputElement & HTMLTextAreaElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement & HTMLTextAreaElement>;
  maxLength?: number;
  placeholder?: string;
  readOnly?: boolean;
  style?: React.CSSProperties;
  // Style pembungkus (mis. { height: '100%' } utk textarea yg tingginya 100%).
  wrapperStyle?: React.CSSProperties;
  // Jumlah maksimum pilihan yg ditampilkan (default 8 textarea / 10 input).
  // Pakai angka besar utk daftar pilihan lengkap yg di-scroll (mis. kecamatan).
  maksSaran?: number;
};

export const TextareaSaran: React.FC<Props> = ({ value, onChange, saran = [], multiline = true, onFocus, onBlur, wrapperStyle, maksSaran, ...rest }) => {
  const [buka, setBuka] = React.useState(false);
  const [sorot, setSorot] = React.useState(-1);
  const daftar = React.useMemo(() => (buka ? saringSaran(saran, value, maksSaran ?? (multiline ? 8 : 10)) : []), [buka, saran, value, multiline, maksSaran]);
  const tampil = buka && daftar.length > 0;

  const pakai = (s: string) => {
    onChange(s);
    setBuka(false);
    setSorot(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'ArrowDown') {
      if (!buka) { if (saran.length) { e.preventDefault(); setBuka(true); setSorot(0); } return; }
      if (tampil) { e.preventDefault(); setSorot((i) => Math.min(i + 1, daftar.length - 1)); }
      return;
    }
    if (!tampil) return;
    if (e.key === 'ArrowUp') { e.preventDefault(); setSorot((i) => Math.max(i - 1, 0)); return; }
    if (e.key === 'Escape') { e.preventDefault(); setBuka(false); setSorot(-1); return; }
    if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && sorot >= 0) {
      e.preventDefault();
      pakai(daftar[sorot]);
      return;
    }
    if (e.key === 'Tab') setBuka(false);
  };

  const common = {
    ...rest,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { onChange(e.target.value); setBuka(true); setSorot(-1); },
    onKeyDown: handleKeyDown,
    onFocus: (e: React.FocusEvent<HTMLInputElement & HTMLTextAreaElement>) => { if (!rest.readOnly) setBuka(true); onFocus?.(e); },
    onBlur: (e: React.FocusEvent<HTMLInputElement & HTMLTextAreaElement>) => { setTimeout(() => { setBuka(false); setSorot(-1); }, 150); onBlur?.(e); },
    autoComplete: 'off',
  };

  return (
    <div style={{ position: 'relative', ...wrapperStyle }}>
      {multiline ? <textarea {...common} /> : <input type="text" {...common} />}
      {tampil && (
        <div
          style={{ position: 'absolute', top: '100%', left: 0, minWidth: '100%', width: multiline ? '100%' : 'max-content', maxWidth: multiline ? undefined : 260, marginTop: 2, background: '#fff', border: '1px solid #d1d5db', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', maxHeight: 240, overflowY: 'auto', zIndex: 1000 }}
        >
          {daftar.map((s, i) => (
            <div
              key={i}
              onMouseDown={(e) => { e.preventDefault(); pakai(s); }}
              title={s}
              style={{
                padding: '6px 10px', fontSize: 12, cursor: 'pointer', color: '#111827',
                background: i === sorot ? '#e0f2fe' : '#fff',
                borderBottom: i < daftar.length - 1 ? '1px solid #f3f4f6' : 'none',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}
              onMouseEnter={(e) => { if (i !== sorot) e.currentTarget.style.background = '#f3f4f6'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = i === sorot ? '#e0f2fe' : '#fff'; }}
            >
              {s.replace(/\s*\n\s*/g, ' · ')}
            </div>
          ))}
          {multiline && (
            <div style={{ padding: '4px 10px', fontSize: 10.5, color: '#9ca3af', background: '#f9fafb', borderTop: '1px solid #e5e7eb' }}>
              Klik saran · ↑/↓ lalu Tab/Enter · Esc tutup
            </div>
          )}
        </div>
      )}
    </div>
  );
};
