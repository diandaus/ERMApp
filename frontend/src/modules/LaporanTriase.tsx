import React from 'react';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import { localDateStr } from '../utils/date';
import { renderTriasePrimer, renderTriaseSekunder } from '../utils/triaseIgdDisplay';

// ============================================================================
// LaporanTriase.tsx — Modul Laporan Data Triase IGD pada Rekam Medis.
// Konsumsi GET /api/rekam-medis/laporan-triase (backend/
// rekam_medis_triase_handler.go). Menampilkan ringkasan jumlah pasien sesuai
// Kategori & Skala Triase:
//   - Triase Primer (Skala 1-2): Merah (1) & Oranye (2)
//   - Triase Sekunder (Skala 3-5): Kuning (3), Hijau (4), Putih/Hitam (5)
// beserta kepatuhan triase terhadap total kunjungan IGD, tren harian, rekap
// macam kasus & cara masuk, tabel detail pasien (preview lembar triase),
// export Excel (.xlsx), serta cetak laporan A4.
// ============================================================================

type ZonaKey = 'semua' | 'merah' | 'oranye' | 'kuning' | 'hijau' | 'putih_hitam';
type PresetKey = 'hari' | '7hari' | 'bulan' | 'bulan_lalu' | 'tahun' | 'custom';

type LaporanTriaseItem = {
  no_rawat: string;
  no_rkm_medis: string;
  nm_pasien: string;
  jk: string;
  umur: string;
  tgl_kunjungan: string;
  tanggaltriase: string;
  jalur: string;
  zona: 'merah' | 'oranye' | 'kuning' | 'hijau' | 'putih_hitam';
  plan: string;
  skala: number;
  skala_label: string;
  kode_kasus: string;
  macam_kasus: string;
  cara_masuk: string;
  alat_transportasi: string;
  alasan_kedatangan: string;
  keterangan_kedatangan: string;
  keluhan: string;
  kebutuhan_khusus: string;
  catatan: string;
  tekanan_darah: string;
  nadi: string;
  pernapasan: string;
  suhu: string;
  saturasi_o2: string;
  nyeri: string;
  nik_petugas: string;
  nama_petugas: string;
  kd_dokter: string;
  nm_dokter: string;
  kd_pj: string;
  png_jawab: string;
  status_lanjut: string;
  stts: string;
};

type LaporanTriaseRingkasan = {
  total_triase: number;
  merah: number;
  oranye: number;
  merah_resusitasi: number;
  merah_kritis: number;
  kuning: number;
  hijau: number;
  putih_hitam: number;
  primer: number;
  sekunder: number;
  skala1: number;
  skala2: number;
  skala3: number;
  skala4: number;
  skala5: number;
  total_kunjungan_igd: number;
  belum_triase: number;
  lanjut_ranap: number;
  pulang_ralan: number;
};

type KasusRow = {
  kode_kasus: string;
  macam_kasus: string;
  total: number;
  merah: number;
  oranye: number;
  kuning: number;
  hijau: number;
  putih_hitam: number;
};

type LabelCount = { label: string; total: number };

type TanggalRow = {
  tanggal: string;
  total: number;
  merah: number;
  oranye: number;
  kuning: number;
  hijau: number;
  putih_hitam: number;
};

type CaraBayarOpsi = { kd_pj: string; png_jawab: string };

type LaporanTriaseResponse = {
  tgl_dari: string;
  tgl_sampai: string;
  ringkasan: LaporanTriaseRingkasan;
  per_kasus: KasusRow[];
  per_cara_masuk: LabelCount[];
  per_tanggal: TanggalRow[];
  cara_bayar_opsi: CaraBayarOpsi[];
  items: LaporanTriaseItem[];
};

const EMPTY_RINGKASAN: LaporanTriaseRingkasan = {
  total_triase: 0,
  merah: 0,
  oranye: 0,
  merah_resusitasi: 0,
  merah_kritis: 0,
  kuning: 0,
  hijau: 0,
  putih_hitam: 0,
  primer: 0,
  sekunder: 0,
  skala1: 0,
  skala2: 0,
  skala3: 0,
  skala4: 0,
  skala5: 0,
  total_kunjungan_igd: 0,
  belum_triase: 0,
  lanjut_ranap: 0,
  pulang_ralan: 0,
};

const ZONA_META: Record<'merah' | 'oranye' | 'kuning' | 'hijau' | 'putih_hitam', { label: string; short: string; color: string; bg: string; border: string; text: string }> = {
  merah: { label: 'Merah (1)', short: 'Merah', color: '#dc2626', bg: '#fef2f2', border: '#fecaca', text: '#991b1b' },
  oranye: { label: 'Oranye (2)', short: 'Oranye', color: '#f97316', bg: '#fff7ed', border: '#fed7aa', text: '#9a3412' },
  kuning: { label: 'Kuning (3)', short: 'Kuning', color: '#eab308', bg: '#fefce8', border: '#fde047', text: '#854d0e' },
  hijau: { label: 'Hijau (4)', short: 'Hijau', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', text: '#166534' },
  putih_hitam: { label: 'Putih / Hitam (5)', short: 'Putih/Hitam', color: '#1e293b', bg: '#f8fafc', border: '#cbd5e1', text: '#0f172a' },
};

const SKALA_META: Record<number, { label: string; desc: string; color: string; bg: string }> = {
  1: { label: 'Skala 1', desc: 'Merah · Immediate / Segera', color: '#dc2626', bg: '#fef2f2' },
  2: { label: 'Skala 2', desc: 'Oranye · Emergensi', color: '#f97316', bg: '#fff7ed' },
  3: { label: 'Skala 3', desc: 'Kuning · Urgensi', color: '#ca8a04', bg: '#fefce8' },
  4: { label: 'Skala 4', desc: 'Hijau · Semi Urgensi', color: '#16a34a', bg: '#f0fdf4' },
  5: { label: 'Skala 5', desc: 'Putih/Hitam · Non Urgensi', color: '#1e293b', bg: '#f1f5f9' },
};

function getPresetRange(preset: Exclude<PresetKey, 'custom'>): { dari: string; sampai: string } {
  const now = new Date();
  const today = localDateStr(now);
  if (preset === 'hari') return { dari: today, sampai: today };
  if (preset === '7hari') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { dari: localDateStr(start), sampai: today };
  }
  if (preset === 'bulan') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { dari: localDateStr(start), sampai: today };
  }
  if (preset === 'bulan_lalu') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { dari: localDateStr(start), sampai: localDateStr(end) };
  }
  const start = new Date(now.getFullYear(), 0, 1);
  return { dari: localDateStr(start), sampai: today };
}

function fmtTanggal(raw?: string): string {
  if (!raw) return '-';
  const s = raw.trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}:\d{2}))?/);
  if (!m) return s;
  return m[4] ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

function fmtTglPendek(raw: string): string {
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}` : raw;
}

function pct(part: number, total: number): string {
  if (!total) return '0%';
  const v = (part / total) * 100;
  return v >= 10 || Number.isInteger(v) ? `${Math.round(v)}%` : `${v.toFixed(1)}%`;
}

// ── StepperIcon (seragam dengan ModalInputTriase / ModalInputAwalMedisIGD,
// memakai hijau tema utama #04C99E) ──
const StepperIcon: React.FC = () => (
  <span
    style={{
      width: 18,
      height: 18,
      borderRadius: 4,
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

type SelectOption = { value: string; label: string; dotColor?: string };

// ── CardSelect — pengganti <select> native dengan StepperIcon dan daftar
// opsi tampil dalam card putih melayang (bisa dicari bila opsinya banyak).
const CardSelect: React.FC<{
  value: string;
  options: SelectOption[];
  onChange: (val: string) => void;
  minWidth?: number;
  maxWidth?: number;
  searchable?: boolean;
  alignRight?: boolean;
}> = ({ value, options, onChange, minWidth = 150, maxWidth, searchable = false, alignRight = false }) => {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const wrapRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const selected = options.find((o) => o.value === value) || options[0];
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={wrapRef} style={{ position: 'relative', minWidth, maxWidth }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          height: 34,
          padding: '0 8px 0 11px',
          borderRadius: 8,
          border: `1px solid ${open ? '#04C99E' : '#cbd5e1'}`,
          boxShadow: open ? '0 0 0 3px rgba(4,201,158,0.16)' : 'none',
          background: '#ffffff',
          color: '#334155',
          fontSize: 12.5,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          boxSizing: 'border-box',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected?.dotColor && (
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: selected.dotColor, flexShrink: 0 }} />
          )}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected?.label || '-'}</span>
        </span>
        <StepperIcon />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            ...(alignRight ? { right: 0 } : { left: 0 }),
            minWidth: '100%',
            width: Math.max(minWidth, 210),
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 12,
            boxShadow: '0 14px 32px rgba(15,23,42,0.12)',
            padding: 6,
            zIndex: 80,
            boxSizing: 'border-box',
          }}
        >
          {searchable && (
            <div style={{ padding: '2px 2px 6px', borderBottom: '1px solid #f1f5f9', marginBottom: 4 }}>
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari opsi..."
                style={{
                  width: '100%',
                  height: 30,
                  padding: '0 9px',
                  borderRadius: 7,
                  border: '1px solid #cbd5e1',
                  fontSize: 12,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}
          <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '10px 10px', fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>Tidak ada opsi cocok</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: isSelected ? '#EBFAED' : 'transparent',
                      color: isSelected ? '#04B58E' : '#334155',
                      fontWeight: isSelected ? 600 : 400,
                      fontSize: 12.5,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = '#F4FBF8';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      {opt.dotColor && (
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: opt.dotColor, flexShrink: 0 }} />
                      )}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt.label}</span>
                    </span>
                    {isSelected && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#04B58E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Donut Chart SVG murni untuk proporsi Zona Triase ──
const ZonaDonutChart: React.FC<{ ringkasan: LaporanTriaseRingkasan }> = ({ ringkasan }) => {
  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 22;
  const radius = size / 2 - strokeWidth / 2 - 6;
  const total = ringkasan.total_triase;

  const segments = [
    { key: 'merah' as const, label: 'Merah (1)', value: ringkasan.merah, color: '#dc2626' },
    { key: 'oranye' as const, label: 'Oranye (2)', value: ringkasan.oranye, color: '#f97316' },
    { key: 'kuning' as const, label: 'Kuning (3)', value: ringkasan.kuning, color: '#eab308' },
    { key: 'hijau' as const, label: 'Hijau (4)', value: ringkasan.hijau, color: '#16a34a' },
    { key: 'putih_hitam' as const, label: 'Putih/Hitam (5)', value: ringkasan.putih_hitam, color: '#1e293b' },
  ].filter((s) => s.value > 0);

  if (total === 0) {
    return (
      <div style={{ width: size, height: size, borderRadius: '50%', border: '2px dashed #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 12, flexShrink: 0 }}>
        <span style={{ fontSize: 22, fontWeight: 700, color: '#cbd5e1' }}>0</span>
        <span>Belum ada data</span>
      </div>
    );
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const gapDeg = segments.length > 1 ? 5 : 0;
  let angle = -90;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#f1f5f9" strokeWidth={strokeWidth} />
        {segments.map((seg) => {
          const frac = seg.value / total;
          if (frac >= 0.999) {
            return <circle key={seg.key} cx={cx} cy={cy} r={radius} fill="none" stroke={seg.color} strokeWidth={strokeWidth} />;
          }
          const span = frac * 360;
          const start = angle + gapDeg / 2;
          const end = Math.max(start + 1.5, angle + span - gapDeg / 2);
          angle += span;
          const x1 = cx + radius * Math.cos(toRad(start));
          const y1 = cy + radius * Math.sin(toRad(start));
          const x2 = cx + radius * Math.cos(toRad(end));
          const y2 = cy + radius * Math.sin(toRad(end));
          const largeArc = end - start > 180 ? 1 : 0;
          return (
            <path
              key={seg.key}
              d={`M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>Total Triase</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: '#0f172a', lineHeight: 1.15 }}>{total.toLocaleString('id-ID')}</div>
        <div style={{ fontSize: 11, color: '#64748b' }}>pasien</div>
      </div>
    </div>
  );
};

// ── Stacked Bar Chart SVG untuk Tren Harian ──
const TrenHarianChart: React.FC<{ data: TanggalRow[] }> = ({ data }) => {
  const [hovered, setHovered] = React.useState<TanggalRow | null>(null);
  if (!data || data.length === 0) {
    return (
      <div style={{ height: 185, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 12.5, border: '1px dashed #e2e8f0', borderRadius: 12 }}>
        Belum ada data tren harian pada rentang tanggal ini
      </div>
    );
  }

  const visible = data.slice(-24);
  const maxVal = Math.max(...visible.map((d) => d.total), 1);
  const chartH = 148;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 20, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5, color: '#64748b', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#dc2626' }} />Merah (1)</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#f97316' }} />Oranye (2)</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#eab308' }} />Kuning (3)</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#16a34a' }} />Hijau (4)</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#1e293b' }} />Putih/Hitam (5)</span>
        </div>
        {hovered && (
          <div style={{ fontSize: 11.5, color: '#0f172a', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '2px 8px' }}>
            <b>{fmtTanggal(hovered.tanggal)}</b>: {hovered.total} (M:{hovered.merah} · O:{hovered.oranye} · K:{hovered.kuning} · H:{hovered.hijau}{hovered.putih_hitam ? ` · P/H:${hovered.putih_hitam}` : ''})
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: visible.length > 14 ? 4 : 8, height: chartH + 26, paddingTop: 14, borderBottom: '1px solid #e2e8f0', overflowX: 'auto' }}>
        {visible.map((d) => {
          const totalH = Math.max(6, Math.round((d.total / maxVal) * chartH));
          const merahH = d.total ? Math.round((d.merah / d.total) * totalH) : 0;
          const oranyeH = d.total ? Math.round((d.oranye / d.total) * totalH) : 0;
          const kuningH = d.total ? Math.round((d.kuning / d.total) * totalH) : 0;
          const hijauH = d.total ? Math.round((d.hijau / d.total) * totalH) : 0;
          const putihHitamH = Math.max(0, totalH - merahH - oranyeH - kuningH - hijauH);
          const isHov = hovered?.tanggal === d.tanggal;
          return (
            <div
              key={d.tanggal}
              onMouseEnter={() => setHovered(d)}
              onMouseLeave={() => setHovered(null)}
              style={{ flex: '1 1 20px', minWidth: 22, maxWidth: 44, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'default' }}
            >
              <div style={{ fontSize: 10.5, fontWeight: 600, color: isHov ? '#0f172a' : '#64748b' }}>{d.total}</div>
              <div
                style={{
                  width: '100%',
                  maxWidth: 28,
                  height: totalH,
                  borderRadius: '5px 5px 0 0',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column-reverse',
                  boxShadow: isHov ? '0 0 0 2px rgba(4,201,158,0.32)' : 'none',
                  transition: 'box-shadow 0.15s ease',
                }}
              >
                {merahH > 0 && <div style={{ height: merahH, background: '#dc2626' }} />}
                {oranyeH > 0 && <div style={{ height: oranyeH, background: '#f97316' }} />}
                {kuningH > 0 && <div style={{ height: kuningH, background: '#eab308' }} />}
                {hijauH > 0 && <div style={{ height: hijauH, background: '#16a34a' }} />}
                {putihHitamH > 0 && <div style={{ height: putihHitamH, background: '#1e293b' }} />}
              </div>
              <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap' }}>{fmtTglPendek(d.tanggal)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LaporanTriaseView: React.FC = () => {
  const initialRange = React.useMemo(() => getPresetRange('bulan'), []);
  const [preset, setPreset] = React.useState<PresetKey>('bulan');
  const [tglDari, setTglDari] = React.useState<string>(initialRange.dari);
  const [tglSampai, setTglSampai] = React.useState<string>(initialRange.sampai);
  const [filterZona, setFilterZona] = React.useState<ZonaKey>('semua');
  const [filterJalur, setFilterJalur] = React.useState<string>('semua');
  const [filterSkala, setFilterSkala] = React.useState<string>('semua');
  const [filterCaraBayar, setFilterCaraBayar] = React.useState<string>('');
  const [search, setSearch] = React.useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = React.useState<string>('');
  const [analyticsTab, setAnalyticsTab] = React.useState<'tren' | 'kasus' | 'masuk'>('tren');

  const [report, setReport] = React.useState<LaporanTriaseResponse | null>(null);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  // Modal detail lembar triase (fetch /api/triase-igd/{no_rawat})
  const [detailTarget, setDetailTarget] = React.useState<LaporanTriaseItem | null>(null);
  const [detailData, setDetailData] = React.useState<{ triase_primer?: any; triase_sekunder?: any } | null>(null);
  const [detailLoading, setDetailLoading] = React.useState<boolean>(false);

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchReport = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        tgl_dari: tglDari,
        tgl_sampai: tglSampai,
        zona: filterZona,
        jalur: filterJalur,
        skala: filterSkala,
      });
      if (filterCaraBayar) params.set('cara_bayar', filterCaraBayar);
      if (debouncedSearch) params.set('search', debouncedSearch);

      const res = await fetch(`/api/rekam-medis/laporan-triase?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat laporan data triase');
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat laporan');
    } finally {
      setLoading(false);
    }
  }, [tglDari, tglSampai, filterZona, filterJalur, filterSkala, filterCaraBayar, debouncedSearch]);

  React.useEffect(() => {
    void fetchReport();
  }, [fetchReport]);

  const handleSelectPreset = (p: Exclude<PresetKey, 'custom'>) => {
    const r = getPresetRange(p);
    setPreset(p);
    setTglDari(r.dari);
    setTglSampai(r.sampai);
  };

  const handleOpenDetail = async (item: LaporanTriaseItem) => {
    setDetailTarget(item);
    setDetailData(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/triase-igd/${encodeURIComponent(item.no_rawat)}`);
      const data = res.ok ? await res.json() : null;
      setDetailData(data);
    } catch {
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const ringkasan = report?.ringkasan ?? EMPTY_RINGKASAN;
  const items = report?.items ?? [];
  const perKasus = report?.per_kasus ?? [];
  const perCaraMasuk = report?.per_cara_masuk ?? [];
  const perTanggal = report?.per_tanggal ?? [];
  const caraBayarOpsi = report?.cara_bayar_opsi ?? [];

  const cakupanTriase = ringkasan.total_kunjungan_igd > 0
    ? Math.min(100, Math.round(((ringkasan.total_kunjungan_igd - ringkasan.belum_triase) / ringkasan.total_kunjungan_igd) * 100))
    : (ringkasan.total_triase > 0 ? 100 : 0);

  const hasActiveFilter = filterZona !== 'semua' || filterJalur !== 'semua' || filterSkala !== 'semua' || !!filterCaraBayar || !!search.trim();

  const handleResetFilters = () => {
    setFilterZona('semua');
    setFilterJalur('semua');
    setFilterSkala('semua');
    setFilterCaraBayar('');
    setSearch('');
  };

  // Export Excel (.xlsx) — 2 sheet: Ringkasan & Detail Pasien Triase
  const handleExportExcel = () => {
    if (!report) return;
    const wb = XLSX.utils.book_new();

    const summaryRows = [
      ['LAPORAN DATA TRIASE IGD — REKAM MEDIS'],
      ['Periode', `${fmtTanggal(tglDari)} s/d ${fmtTanggal(tglSampai)}`],
      [],
      ['Kategori & Skala Triase', 'Jumlah Pasien', 'Persentase'],
      ['Total Pasien Triase', ringkasan.total_triase, '100%'],
      ['Triase Primer (Skala 1–2)', ringkasan.primer, pct(ringkasan.primer, ringkasan.total_triase)],
      ['  - Merah (Skala 1 — Immediate/Segera)', ringkasan.merah, pct(ringkasan.merah, ringkasan.total_triase)],
      ['  - Oranye (Skala 2 — Emergensi)', ringkasan.oranye, pct(ringkasan.oranye, ringkasan.total_triase)],
      ['Triase Sekunder (Skala 3–5)', ringkasan.sekunder, pct(ringkasan.sekunder, ringkasan.total_triase)],
      ['  - Kuning (Skala 3 — Urgensi)', ringkasan.kuning, pct(ringkasan.kuning, ringkasan.total_triase)],
      ['  - Hijau (Skala 4 — Semi Urgensi)', ringkasan.hijau, pct(ringkasan.hijau, ringkasan.total_triase)],
      ['  - Putih / Hitam (Skala 5 — Non Urgensi)', ringkasan.putih_hitam, pct(ringkasan.putih_hitam, ringkasan.total_triase)],
      [],
      ['Plan Triase Primer', 'Jumlah Pasien', 'Persentase'],
      ['Ruang Resusitasi', ringkasan.merah_resusitasi, pct(ringkasan.merah_resusitasi, ringkasan.total_triase)],
      ['Ruang Kritis', ringkasan.merah_kritis, pct(ringkasan.merah_kritis, ringkasan.total_triase)],
      [],
      ['Kepatuhan & Tindak Lanjut IGD', 'Jumlah', 'Keterangan'],
      ['Total Kunjungan IGD', ringkasan.total_kunjungan_igd, 'Kunjungan non-batal'],
      ['Belum Diisi Triase', ringkasan.belum_triase, `Cakupan ${cakupanTriase}%`],
      ['Lanjut Rawat Inap (Ranap)', ringkasan.lanjut_ranap, pct(ringkasan.lanjut_ranap, ringkasan.total_triase)],
      ['Rawat Jalan / Pulang (Ralan)', ringkasan.pulang_ralan, pct(ringkasan.pulang_ralan, ringkasan.total_triase)],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 32 }, { wch: 16 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Triase');

    const detailHeader = [
      'No', 'Tgl Kunjungan', 'No. Rawat', 'No. RM', 'Nama Pasien', 'JK', 'Umur',
      'Jalur', 'Zona', 'Plan/Keputusan', 'Skala', 'Macam Kasus', 'Cara Masuk',
      'Transportasi', 'Keluhan / Anamnesa', 'TD', 'Nadi', 'RR', 'Suhu', 'SpO2',
      'Nyeri', 'Tindak Lanjut', 'Cara Bayar', 'Dokter', 'Petugas Triase', 'Catatan',
    ];
    const detailRows = items.map((it, idx) => [
      idx + 1,
      fmtTanggal(it.tgl_kunjungan),
      it.no_rawat,
      it.no_rkm_medis,
      it.nm_pasien,
      it.jk,
      it.umur,
      it.jalur === 'primer' ? 'Primer' : it.jalur === 'sekunder' ? 'Sekunder' : 'Lainnya',
      ZONA_META[it.zona]?.label || 'Putih / Hitam (5)',
      it.plan || '-',
      it.skala_label || '-',
      it.macam_kasus || '-',
      it.cara_masuk || '-',
      it.alat_transportasi || '-',
      it.keluhan || '-',
      it.tekanan_darah || '-',
      it.nadi || '-',
      it.pernapasan || '-',
      it.suhu || '-',
      it.saturasi_o2 || '-',
      it.nyeri || '-',
      it.status_lanjut === 'Ranap' ? 'Rawat Inap' : 'Rawat Jalan',
      it.png_jawab || '-',
      it.nm_dokter || '-',
      it.nama_petugas || it.nik_petugas || '-',
      it.catatan || '-',
    ]);
    const wsDetail = XLSX.utils.aoa_to_sheet([detailHeader, ...detailRows]);
    wsDetail['!cols'] = [
      { wch: 5 }, { wch: 17 }, { wch: 19 }, { wch: 10 }, { wch: 24 }, { wch: 4 }, { wch: 9 },
      { wch: 10 }, { wch: 13 }, { wch: 18 }, { wch: 20 }, { wch: 24 }, { wch: 12 },
      { wch: 12 }, { wch: 30 }, { wch: 9 }, { wch: 7 }, { wch: 7 }, { wch: 7 }, { wch: 7 },
      { wch: 7 }, { wch: 13 }, { wch: 14 }, { wch: 22 }, { wch: 22 }, { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail Pasien Triase');

    XLSX.writeFile(wb, `Laporan_Triase_IGD_${tglDari}_sd_${tglSampai}.xlsx`);
  };

  // Cetak Laporan (mengikuti pola CETAK_STANDAR.md — Tahoma, kop surat /api/admin/settings)
  const handleCetak = async () => {
    try {
      const settingsRes = await fetch('/api/admin/settings');
      const settings = settingsRes.ok ? await settingsRes.json() : {};
      const logoSrc = settings?.logo_url
        ? (settings.logo_url.startsWith('/') ? `${window.location.origin}${settings.logo_url}` : settings.logo_url)
        : '';
      const kontakEmail = [settings?.kontak, settings?.email_rs].filter(Boolean).join(' | ');
      const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      const rowsHtml = items.length === 0
        ? `<tr><td colspan="10" style="text-align:center;padding:12px;">Tidak ada data triase pada periode ini.</td></tr>`
        : items.map((it, i) => `
            <tr>
              <td style="text-align:center;">${i + 1}</td>
              <td>${esc(fmtTanggal(it.tgl_kunjungan))}</td>
              <td>${esc(it.no_rawat)}<br/>RM: ${esc(it.no_rkm_medis)}</td>
              <td>${esc(it.nm_pasien)} (${esc(it.jk)}/${esc(it.umur)})</td>
              <td>${esc(ZONA_META[it.zona]?.label || 'Putih / Hitam (5)')}<br/>${esc(it.plan || '-')}</td>
              <td>${esc(it.skala ? `Skala ${it.skala}` : '-')}</td>
              <td>${esc(it.macam_kasus || '-')}</td>
              <td>${esc(it.cara_masuk || '-')}</td>
              <td>${esc(it.status_lanjut === 'Ranap' ? 'Ranap' : 'Ralan')} / ${esc(it.png_jawab || '-')}</td>
              <td>${esc(it.nama_petugas || '-')}</td>
            </tr>
          `).join('');

      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Laporan Data Triase IGD</title>
  <style>
    @page { size: 297mm 210mm; margin-top: 14px; }
    body { font-family: Tahoma, Arial, sans-serif; font-size: 10pt; color: #000; padding: 0 16px 16px; }
    .rs-nama { font-size: 14pt; }
    .rs-alamat { font-size: 9pt; }
    .judul { font-size: 12pt; margin: 8px 0 4px; }
    .subjudul { font-size: 10pt; margin-bottom: 10px; }
    hr { border: none; border-top: 1px solid #000; margin: 6px 0; }
    table.rekap, table.detail { width: 100%; border-collapse: collapse; margin-top: 8px; }
    table.rekap td, table.rekap th, table.detail td, table.detail th { border: 1px solid #000; padding: 4px 6px; font-weight: normal; vertical-align: top; }
    table.rekap th, table.detail th { background: #f2f2f2; text-align: center; }
    table.detail { font-size: 9pt; }
  </style>
</head>
<body>
  <table width="100%" border="0" cellspacing="0" cellpadding="0">
    <tr>
      <td width="15%">${logoSrc ? `<img width="65" height="65" src="${logoSrc}" />` : ''}</td>
      <td width="70%" align="center">
        <div class="rs-nama">${esc(settings?.nama_instansi || 'RUMAH SAKIT')}</div>
        <div class="rs-alamat">${esc(settings?.alamat || '')}${kontakEmail ? `<br/>${esc(kontakEmail)}` : ''}</div>
      </td>
      <td width="15%"></td>
    </tr>
  </table>
  <hr/>
  <center>
    <div class="judul">LAPORAN DATA TRIASE IGD (REKAM MEDIS)</div>
    <div class="subjudul">Periode: ${esc(fmtTanggal(tglDari))} s/d ${esc(fmtTanggal(tglSampai))}</div>
  </center>

  <table class="rekap">
    <thead>
      <tr>
        <th rowspan="2">Total Triase</th>
        <th colspan="2">Triase Primer (Skala 1–2)</th>
        <th colspan="3">Triase Sekunder (Skala 3–5)</th>
        <th rowspan="2">Kunjungan IGD</th>
        <th rowspan="2">Belum Triase</th>
        <th rowspan="2">Lanjut Ranap</th>
        <th rowspan="2">Pulang / Ralan</th>
      </tr>
      <tr>
        <th>Merah (1)</th>
        <th>Oranye (2)</th>
        <th>Kuning (3)</th>
        <th>Hijau (4)</th>
        <th>Putih/Hitam (5)</th>
      </tr>
    </thead>
    <tbody>
      <tr style="text-align:center;">
        <td>${ringkasan.total_triase}</td>
        <td>${ringkasan.merah}</td>
        <td>${ringkasan.oranye}</td>
        <td>${ringkasan.kuning}</td>
        <td>${ringkasan.hijau}</td>
        <td>${ringkasan.putih_hitam}</td>
        <td>${ringkasan.total_kunjungan_igd}</td>
        <td>${ringkasan.belum_triase}</td>
        <td>${ringkasan.lanjut_ranap}</td>
        <td>${ringkasan.pulang_ralan}</td>
      </tr>
    </tbody>
  </table>

  <table class="detail">
    <thead>
      <tr>
        <th width="3%">No</th>
        <th width="10%">Tgl Kunjungan</th>
        <th width="13%">No. Rawat / RM</th>
        <th width="16%">Nama Pasien</th>
        <th width="12%">Zona & Plan</th>
        <th width="6%">Skala</th>
        <th width="13%">Macam Kasus</th>
        <th width="7%">Masuk</th>
        <th width="10%">Lanjut / Bayar</th>
        <th width="10%">Petugas</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

      const win = window.open('', '_blank', 'width=1100,height=800');
      if (!win) {
        Swal.fire({ icon: 'warning', title: 'Pop-up diblokir', text: 'Izinkan pop-up browser untuk mencetak laporan.' });
        return;
      }
      win.document.write(html);
      win.document.close();
      win.focus();
      win.onload = () => win.print();
    } catch {
      Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menyiapkan tampilan cetak.' });
    }
  };

  const skalaRows = [
    { num: 1, count: ringkasan.skala1 },
    { num: 2, count: ringkasan.skala2 },
    { num: 3, count: ringkasan.skala3 },
    { num: 4, count: ringkasan.skala4 },
    { num: 5, count: ringkasan.skala5 },
  ];

  const kpiCards: {
    key: ZonaKey;
    title: string;
    subtitle: string;
    value: number;
    pctText: string;
    accent: string;
    tint: string;
    border: string;
    footer: React.ReactNode;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'semua',
      title: 'Total Pasien Triase',
      subtitle: 'Primer (1–2) & Sekunder (3–5)',
      value: ringkasan.total_triase,
      pctText: `${cakupanTriase}% cakupan`,
      accent: '#2563eb',
      tint: '#eff6ff',
      border: '#bfdbfe',
      footer: (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
          <span>IGD: <b style={{ color: '#0f172a' }}>{ringkasan.total_kunjungan_igd}</b></span>
          <span style={{ color: ringkasan.belum_triase > 0 ? '#d97706' : '#2563eb', fontWeight: 500 }}>
            Belum: {ringkasan.belum_triase}
          </span>
        </div>
      ),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      ),
    },
    {
      key: 'merah',
      title: 'Merah (Skala 1)',
      subtitle: 'Triase Primer · Immediate / Resusitasi',
      value: ringkasan.merah,
      pctText: pct(ringkasan.merah, ringkasan.total_triase),
      accent: '#dc2626',
      tint: '#fef2f2',
      border: '#fecaca',
      footer: (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
          <span>Resusitasi: <b style={{ color: '#991b1b' }}>{ringkasan.merah_resusitasi}</b></span>
          <span>Primer</span>
        </div>
      ),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
    },
    {
      key: 'oranye',
      title: 'Oranye (Skala 2)',
      subtitle: 'Triase Primer · Emergensi / Kritis',
      value: ringkasan.oranye,
      pctText: pct(ringkasan.oranye, ringkasan.total_triase),
      accent: '#f97316',
      tint: '#fff7ed',
      border: '#fed7aa',
      footer: (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
          <span>Kritis: <b style={{ color: '#9a3412' }}>{ringkasan.merah_kritis}</b></span>
          <span>Primer</span>
        </div>
      ),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      ),
    },
    {
      key: 'kuning',
      title: 'Kuning (Skala 3)',
      subtitle: 'Triase Sekunder · Urgensi',
      value: ringkasan.kuning,
      pctText: pct(ringkasan.kuning, ringkasan.total_triase),
      accent: '#ca8a04',
      tint: '#fefce8',
      border: '#fde047',
      footer: (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
          <span>Zona Kuning</span>
          <span>Sekunder</span>
        </div>
      ),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
    {
      key: 'hijau',
      title: 'Hijau (Skala 4)',
      subtitle: 'Triase Sekunder · Semi Urgensi',
      value: ringkasan.hijau,
      pctText: pct(ringkasan.hijau, ringkasan.total_triase),
      accent: '#16a34a',
      tint: '#f0fdf4',
      border: '#bbf7d0',
      footer: (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
          <span>Zona Hijau</span>
          <span>Sekunder</span>
        </div>
      ),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
    },
    {
      key: 'putih_hitam',
      title: 'Putih / Hitam (5)',
      subtitle: 'Triase Sekunder · Non Urgensi / DOA',
      value: ringkasan.putih_hitam,
      pctText: pct(ringkasan.putih_hitam, ringkasan.total_triase),
      accent: '#1e293b',
      tint: '#f8fafc',
      border: '#cbd5e1',
      footer: (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
          <span>Ranap: <b style={{ color: '#0f172a' }}>{ringkasan.lanjut_ranap}</b></span>
          <span>Ralan: <b style={{ color: '#0f172a' }}>{ringkasan.pulang_ralan}</b></span>
        </div>
      ),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
        </svg>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Page Title & Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.2px' }}>
            Laporan Data Triase IGD
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
            Triase Primer (Skala 1–2: Merah & Oranye) dan Triase Sekunder (Skala 3–5: Kuning, Hijau, Putih/Hitam) beserta kepatuhan pengisian triase IGD.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => void fetchReport()}
            disabled={loading}
            style={{
              height: 36, padding: '0 13px', borderRadius: 10, border: '1px solid #e2e8f0',
              background: '#ffffff', color: '#334155', cursor: 'pointer', fontSize: 12.5, fontWeight: 500,
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!report || loading}
            style={{
              height: 36, padding: '0 14px', borderRadius: 10, border: '1px solid #bbf7d0',
              background: '#f0fdf4', color: '#166534', cursor: !report ? 'not-allowed' : 'pointer', fontSize: 12.5, fontWeight: 600,
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => void handleCetak()}
            disabled={!report || loading}
            style={{
              height: 36, padding: '0 15px', borderRadius: 10, border: 'none',
              background: '#04C99E', color: '#ffffff', cursor: !report ? 'not-allowed' : 'pointer', fontSize: 12.5, fontWeight: 600,
              display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 2px 6px rgba(4,201,158,0.28)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Filter Bar Card */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          {/* Quick Period Presets */}
          <div style={{ display: 'inline-flex', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 3, gap: 2, flexWrap: 'wrap' }}>
            {([
              { key: 'hari', label: 'Hari Ini' },
              { key: '7hari', label: '7 Hari' },
              { key: 'bulan', label: 'Bulan Ini' },
              { key: 'bulan_lalu', label: 'Bulan Lalu' },
              { key: 'tahun', label: 'Tahun Ini' },
            ] as const).map((p) => {
              const active = preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectPreset(p.key)}
                  style={{
                    padding: '6px 11px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    background: active ? '#04C99E' : 'transparent',
                    color: active ? '#ffffff' : '#475569',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Custom Date Range */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '4px 10px' }}>
              <span style={{ fontSize: 11.5, color: '#64748b' }}>Dari</span>
              <input
                type="date"
                value={tglDari}
                onChange={(e) => { setPreset('custom'); setTglDari(e.target.value); }}
                style={{ border: 'none', outline: 'none', fontSize: 12.5, color: '#0f172a', background: 'transparent' }}
              />
            </div>
            <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '4px 10px' }}>
              <span style={{ fontSize: 11.5, color: '#64748b' }}>Sampai</span>
              <input
                type="date"
                value={tglSampai}
                onChange={(e) => { setPreset('custom'); setTglSampai(e.target.value); }}
                style={{ border: 'none', outline: 'none', fontSize: 12.5, color: '#0f172a', background: 'transparent' }}
              />
            </div>
          </div>
        </div>

        {/* Secondary Filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 200 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama pasien, No. RM, No. Rawat, kasus, atau petugas..."
              style={{
                width: '100%', height: 34, padding: '0 12px 0 32px', borderRadius: 8,
                border: '1px solid #cbd5e1', background: '#ffffff', fontSize: 12.5, outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>

          <CardSelect
            value={filterJalur}
            onChange={setFilterJalur}
            minWidth={155}
            options={[
              { value: 'semua', label: 'Semua Jalur' },
              { value: 'primer', label: 'Triase Primer' },
              { value: 'sekunder', label: 'Triase Sekunder' },
            ]}
          />

          <CardSelect
            value={filterSkala}
            onChange={setFilterSkala}
            minWidth={195}
            options={[
              { value: 'semua', label: 'Semua Skala' },
              { value: '1', label: 'Skala 1 — Merah (Immediate)', dotColor: SKALA_META[1].color },
              { value: '2', label: 'Skala 2 — Oranye (Emergensi)', dotColor: SKALA_META[2].color },
              { value: '3', label: 'Skala 3 — Kuning (Urgensi)', dotColor: SKALA_META[3].color },
              { value: '4', label: 'Skala 4 — Hijau (Semi Urgensi)', dotColor: SKALA_META[4].color },
              { value: '5', label: 'Skala 5 — Putih/Hitam (Non Urgensi)', dotColor: SKALA_META[5].color },
            ]}
          />

          <CardSelect
            value={filterCaraBayar}
            onChange={setFilterCaraBayar}
            minWidth={185}
            maxWidth={220}
            searchable={caraBayarOpsi.length > 6}
            alignRight
            options={[
              { value: '', label: 'Semua Cara Bayar' },
              ...caraBayarOpsi.map((cb) => ({ value: cb.kd_pj, label: cb.png_jawab })),
            ]}
          />

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                height: 34, padding: '0 12px', borderRadius: 8, border: '1px solid #fecaca',
                background: '#fef2f2', color: '#b91c1c', fontSize: 12, fontWeight: 500, cursor: 'pointer',
              }}
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 14px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* KPI Summary Cards — klik kartu untuk memfilter tabel sesuai kategori */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
        {kpiCards.map((card) => {
          const isActive = filterZona === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setFilterZona((prev) => (prev === card.key && card.key !== 'semua' ? 'semua' : card.key))}
              style={{
                textAlign: 'left',
                background: '#ffffff',
                borderRadius: 14,
                padding: '16px 16px 14px',
                border: isActive ? `2px solid ${card.accent}` : '1px solid #e2e8f0',
                boxShadow: isActive ? `0 6px 18px -6px ${card.accent}40` : '0 1px 2px rgba(15,23,42,0.04)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                position: 'relative',
                overflow: 'hidden',
                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
              }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: card.accent }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: card.tint, border: `1px solid ${card.border}`, color: card.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {card.icon}
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: card.accent, background: card.tint, border: `1px solid ${card.border}`, padding: '2px 8px', borderRadius: 999 }}>
                  {card.pctText}
                </span>
              </div>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#334155' }}>{card.title}</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                  {loading && !report ? '—' : card.value.toLocaleString('id-ID')}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{card.subtitle}</div>
              </div>
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>{card.footer}</div>
            </button>
          );
        })}
      </div>

      {/* Analytics Row: Distribusi Zona & Skala + Tren / Kasus / Cara Masuk */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 14 }}>
        {/* Left Card: Donut + Skala ESI 1-5 */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Proporsi Zona & Skala ESI</div>
              <div style={{ fontSize: 11.5, color: '#64748b' }}>Klik skala untuk memfilter daftar pasien</div>
            </div>
            <span style={{ fontSize: 11, color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 999, padding: '3px 9px' }}>
              Primer {ringkasan.primer} · Sekunder {ringkasan.sekunder}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <ZonaDonutChart ringkasan={ringkasan} />
            <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 9 }}>
              {skalaRows.map(({ num, count }) => {
                const meta = SKALA_META[num];
                const widthPct = ringkasan.total_triase > 0 ? Math.round((count / ringkasan.total_triase) * 100) : 0;
                const active = filterSkala === String(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setFilterSkala((prev) => (prev === String(num) ? 'semua' : String(num)))}
                    style={{
                      textAlign: 'left', border: active ? `1px solid ${meta.color}` : '1px solid transparent',
                      background: active ? meta.bg : 'transparent', borderRadius: 8, padding: '4px 6px',
                      cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span style={{ color: '#334155', fontWeight: 500 }}>
                        <span style={{ color: meta.color, fontWeight: 700 }}>{meta.label}</span> · {meta.desc}
                      </span>
                      <span style={{ color: '#0f172a', fontWeight: 600 }}>
                        {count} <span style={{ color: '#94a3b8', fontWeight: 400 }}>({pct(count, ringkasan.total_triase)})</span>
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
                      <div style={{ width: `${widthPct}%`, height: '100%', background: meta.color, borderRadius: 999, transition: 'width 0.3s ease' }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Card: Switchable Analytics (Tren Harian / Macam Kasus / Cara Masuk) */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Analitik Triase</div>
              <div style={{ fontSize: 11.5, color: '#64748b' }}>Periode {fmtTanggal(tglDari)} – {fmtTanggal(tglSampai)}</div>
            </div>
            <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: 8, padding: 3, gap: 2 }}>
              {([
                { key: 'tren', label: 'Tren Harian' },
                { key: 'kasus', label: 'Macam Kasus' },
                { key: 'masuk', label: 'Cara Masuk' },
              ] as const).map((t) => {
                const active = analyticsTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setAnalyticsTab(t.key)}
                    style={{
                      padding: '4px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 11.5,
                      fontWeight: active ? 600 : 500,
                      background: active ? '#ffffff' : 'transparent',
                      color: active ? '#0f172a' : '#64748b',
                      boxShadow: active ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {analyticsTab === 'tren' && <TrenHarianChart data={perTanggal} />}

          {analyticsTab === 'kasus' && (
            <div style={{ maxHeight: 205, overflowY: 'auto' }}>
              {perKasus.length === 0 ? (
                <div style={{ padding: 36, textAlign: 'center', color: '#94a3b8', fontSize: 12.5 }}>Belum ada data macam kasus</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                      <th style={{ padding: '6px 4px', fontWeight: 600 }}>Macam Kasus</th>
                      <th style={{ padding: '6px 4px', textAlign: 'center', color: '#dc2626', fontWeight: 600 }} title="Merah (Skala 1)">M</th>
                      <th style={{ padding: '6px 4px', textAlign: 'center', color: '#f97316', fontWeight: 600 }} title="Oranye (Skala 2)">O</th>
                      <th style={{ padding: '6px 4px', textAlign: 'center', color: '#ca8a04', fontWeight: 600 }} title="Kuning (Skala 3)">K</th>
                      <th style={{ padding: '6px 4px', textAlign: 'center', color: '#16a34a', fontWeight: 600 }} title="Hijau (Skala 4)">H</th>
                      <th style={{ padding: '6px 4px', textAlign: 'center', color: '#1e293b', fontWeight: 600 }} title="Putih / Hitam (Skala 5)">P/H</th>
                      <th style={{ padding: '6px 4px', textAlign: 'right', fontWeight: 600 }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perKasus.slice(0, 10).map((k) => (
                      <tr key={k.kode_kasus} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '7px 4px', color: '#0f172a', fontWeight: 500 }}>{k.macam_kasus}</td>
                        <td style={{ padding: '7px 4px', textAlign: 'center', color: k.merah ? '#dc2626' : '#cbd5e1', fontWeight: k.merah ? 600 : 400 }}>{k.merah}</td>
                        <td style={{ padding: '7px 4px', textAlign: 'center', color: k.oranye ? '#f97316' : '#cbd5e1', fontWeight: k.oranye ? 600 : 400 }}>{k.oranye}</td>
                        <td style={{ padding: '7px 4px', textAlign: 'center', color: k.kuning ? '#ca8a04' : '#cbd5e1', fontWeight: k.kuning ? 600 : 400 }}>{k.kuning}</td>
                        <td style={{ padding: '7px 4px', textAlign: 'center', color: k.hijau ? '#16a34a' : '#cbd5e1', fontWeight: k.hijau ? 600 : 400 }}>{k.hijau}</td>
                        <td style={{ padding: '7px 4px', textAlign: 'center', color: k.putih_hitam ? '#1e293b' : '#cbd5e1', fontWeight: k.putih_hitam ? 600 : 400 }}>{k.putih_hitam}</td>
                        <td style={{ padding: '7px 4px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>{k.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {analyticsTab === 'masuk' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {perCaraMasuk.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 12.5 }}>Belum ada data cara masuk</div>
                ) : (
                  perCaraMasuk.map((cm) => (
                    <div key={cm.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span style={{ color: '#334155', fontWeight: 500 }}>{cm.label}</span>
                        <span style={{ color: '#0f172a', fontWeight: 600 }}>{cm.total} <span style={{ color: '#94a3b8', fontWeight: 400 }}>({pct(cm.total, ringkasan.total_triase)})</span></span>
                      </div>
                      <div style={{ height: 7, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
                        <div style={{ width: `${ringkasan.total_triase ? Math.round((cm.total / ringkasan.total_triase) * 100) : 0}%`, height: '100%', background: '#04C99E', borderRadius: 999 }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div style={{ padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Lanjut Rawat Inap</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                    {ringkasan.lanjut_ranap} <span style={{ fontSize: 11.5, color: '#04B58E', fontWeight: 500 }}>({pct(ringkasan.lanjut_ranap, ringkasan.total_triase)})</span>
                  </div>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Rawat Jalan / Pulang</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                    {ringkasan.pulang_ralan} <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 500 }}>({pct(ringkasan.pulang_ralan, ringkasan.total_triase)})</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail Table Card */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Daftar Pasien Triase</div>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#04B58E', background: '#EBFAED', border: '1px solid #A7F3D0', borderRadius: 999, padding: '2px 9px' }}>
              {items.length.toLocaleString('id-ID')} data
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {([
              { key: 'semua', label: 'Semua', count: ringkasan.total_triase, color: '#04C99E' },
              { key: 'merah', label: 'Merah (1)', count: ringkasan.merah, color: '#dc2626' },
              { key: 'oranye', label: 'Oranye (2)', count: ringkasan.oranye, color: '#f97316' },
              { key: 'kuning', label: 'Kuning (3)', count: ringkasan.kuning, color: '#ca8a04' },
              { key: 'hijau', label: 'Hijau (4)', count: ringkasan.hijau, color: '#16a34a' },
              { key: 'putih_hitam', label: 'Putih/Hitam (5)', count: ringkasan.putih_hitam, color: '#1e293b' },
            ] as const).map((pill) => {
              const active = filterZona === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setFilterZona(pill.key)}
                  style={{
                    padding: '4px 10px', borderRadius: 999, cursor: 'pointer', fontSize: 11.5,
                    fontWeight: active ? 600 : 500,
                    border: `1px solid ${active ? pill.color : '#e2e8f0'}`,
                    background: active ? pill.color : '#ffffff',
                    color: active ? '#ffffff' : '#475569',
                  }}
                >
                  {pill.label} ({pill.count})
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', textAlign: 'left', fontSize: 11.5 }}>
                <th style={{ padding: '10px 12px', fontWeight: 600, width: 42 }}>No</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Tgl Kunjungan</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Pasien & No. Rawat</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Zona & Plan</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Skala</th>
                <th style={{ padding: '10px 12px', fontWeight: 600 }}>Macam Kasus & Keluhan</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Tanda Vital</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Lanjut / Bayar</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Petugas</th>
                <th style={{ padding: '10px 12px', fontWeight: 600, textAlign: 'center', width: 72 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
                    Memuat laporan data triase...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ padding: 44, textAlign: 'center', color: '#64748b' }}>
                    <div style={{ fontWeight: 600, color: '#334155', marginBottom: 4 }}>Tidak ada data triase ditemukan</div>
                    <div style={{ fontSize: 12 }}>Sesuaikan rentang tanggal atau ubah filter pencarian di atas.</div>
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => {
                  const zm = ZONA_META[it.zona] || ZONA_META.putih_hitam;
                  const sm = it.skala ? SKALA_META[it.skala] : null;
                  return (
                    <tr
                      key={it.no_rawat}
                      style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#F4FBF8'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = idx % 2 === 0 ? '#ffffff' : '#fcfcfd'; }}
                    >
                      <td style={{ padding: '10px 12px', color: '#64748b' }}>{idx + 1}</td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', color: '#334155' }}>
                        <div style={{ fontWeight: 500 }}>{fmtTanggal(it.tgl_kunjungan)}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>{it.cara_masuk || '-'}{it.alat_transportasi && it.alat_transportasi !== '-' ? ` · ${it.alat_transportasi}` : ''}</div>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {it.nm_pasien || '-'} <span style={{ fontWeight: 400, color: '#64748b', fontSize: 11.5 }}>({it.jk || '-'}/{it.umur || '-'})</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{it.no_rawat} · RM {it.no_rkm_medis}</div>
                      </td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 999, background: zm.bg, border: `1px solid ${zm.border}`, color: zm.text, fontSize: 11.5, fontWeight: 600 }}>
                          <span style={{ width: 7, height: 7, borderRadius: '50%', background: zm.color }} />
                          {zm.label}
                        </span>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                          {it.plan || '-'} · {it.jalur === 'primer' ? 'Primer' : it.jalur === 'sekunder' ? 'Sekunder' : 'Lainnya'}
                        </div>
                      </td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                        {sm ? (
                          <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 6, background: sm.bg, color: sm.color, fontSize: 11.5, fontWeight: 600 }}>
                            {sm.label}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 12px', maxWidth: 250 }}>
                        <div style={{ fontWeight: 500, color: '#0f172a' }}>{it.macam_kasus || '-'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 240 }} title={it.keluhan}>
                          {it.keluhan || '-'}
                        </div>
                      </td>
                      <td style={{ padding: '10px 12px', fontSize: 11.5, color: '#334155', whiteSpace: 'nowrap' }}>
                        <div>TD: <b>{it.tekanan_darah || '-'}</b> · N: <b>{it.nadi || '-'}</b></div>
                        <div style={{ color: '#64748b' }}>RR: {it.pernapasan || '-'} · S: {it.suhu || '-'}° · SpO₂: {it.saturasi_o2 || '-'}%</div>
                      </td>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                        <span style={{
                          display: 'inline-block', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                          background: it.status_lanjut === 'Ranap' ? '#eff6ff' : '#f1f5f9',
                          color: it.status_lanjut === 'Ranap' ? '#1d4ed8' : '#475569',
                        }}>
                          {it.status_lanjut === 'Ranap' ? 'Rawat Inap' : 'Rawat Jalan'}
                        </span>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{it.png_jawab || '-'}</div>
                      </td>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#334155' }}>
                        <div>{it.nama_petugas || '-'}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>{it.nm_dokter || '-'}</div>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(it)}
                          style={{
                            padding: '5px 10px', borderRadius: 7, border: '1px solid #cbd5e1',
                            background: '#ffffff', color: '#0f172a', cursor: 'pointer', fontSize: 11.5, fontWeight: 500,
                          }}
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail Lembar Triase Pasien */}
      {detailTarget && (
        <div
          onClick={() => setDetailTarget(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', zIndex: 10050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 820, maxHeight: '88vh', background: '#ffffff', borderRadius: 16, boxShadow: '0 24px 48px rgba(15,23,42,0.2)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
          >
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>Detail Lembar Triase IGD</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  {detailTarget.nm_pasien} · RM {detailTarget.no_rkm_medis} · {detailTarget.no_rawat}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                style={{ width: 30, height: 30, borderRadius: '50%', border: '1px solid #e2e8f0', background: '#ffffff', cursor: 'pointer', fontSize: 18, color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                &times;
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#f8fafc' }}>
              {detailLoading ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Memuat detail triase...</div>
              ) : !detailData?.triase_primer && !detailData?.triase_sekunder ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Detail lembar triase tidak tersedia.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {detailData.triase_primer && (
                    <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                      {renderTriasePrimer(detailData.triase_primer)}
                    </div>
                  )}
                  {detailData.triase_sekunder && (
                    <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                      {renderTriaseSekunder(detailData.triase_sekunder)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
