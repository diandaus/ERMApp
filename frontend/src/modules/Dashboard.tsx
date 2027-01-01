import React from 'react';

// Dashboard.tsx — ringkasan kunjungan pasien (hari ini/bulan ini/tahun ini) +
// distribusi cara bayar untuk Poliklinik/Rawat Jalan & Rawat Inap.
// Data dari GET /api/dashboard/stats (backend/dashboard_handler.go).

type CaraBayarItem = { label: string; total: number };

type DashboardStats = {
  kunjungan_hari_ini: number;
  kunjungan_bulan_ini: number;
  kunjungan_tahun_ini: number;
  kunjungan_kemarin?: number;
  kunjungan_bulan_lalu?: number;
  kunjungan_tahun_lalu?: number;
  cara_bayar_poli_hari_ini: CaraBayarItem[];
  cara_bayar_poli_bulan_ini: CaraBayarItem[];
  cara_bayar_poli_tahun_ini: CaraBayarItem[];
  cara_bayar_ranap_hari_ini: CaraBayarItem[];
  cara_bayar_ranap_bulan_ini: CaraBayarItem[];
  cara_bayar_ranap_tahun_ini: CaraBayarItem[];
};

type Periode = 'hari' | 'bulan' | 'tahun';

const PERIODE_OPTIONS: { key: Periode; label: string }[] = [
  { key: 'hari', label: 'Hari Ini' },
  { key: 'bulan', label: 'Bulan Ini' },
  { key: 'tahun', label: 'Tahun Ini' },
];

const PERIODE_KOSONG: Record<Periode, string> = {
  hari: 'Belum ada kunjungan hari ini',
  bulan: 'Belum ada kunjungan bulan ini',
  tahun: 'Belum ada kunjungan tahun ini',
};

// Normalisasi label mentah dari DB (kosong / "-") -> "Belum Ditentukan" dan
// gabungkan jika ada duplikat agar legend bersih tanpa strip mentah.
function normalizeCaraBayar(items: CaraBayarItem[]): CaraBayarItem[] {
  const map = new Map<string, number>();
  for (const item of items) {
    const raw = (item.label || '').trim();
    const label = !raw || raw === '-' ? 'Belum Ditentukan' : raw;
    map.set(label, (map.get(label) || 0) + (item.total || 0));
  }
  return Array.from(map.entries())
    .map(([label, total]) => ({ label, total }))
    .sort((a, b) => b.total - a.total);
}

// Palet klinis harmonis (selaras tema ERMApp, tanpa ungu/pink neon):
// BPJS hijau utama, UMUM biru klinis, PLN amber, Belum Ditentukan abu-slate.
const FIXED_PIE_COLORS: { match: (label: string) => boolean; color: string }[] = [
  { match: (l) => l.trim().toUpperCase() === 'BPJS', color: '#04C99E' },
  { match: (l) => l.trim().toUpperCase() === 'UMUM', color: '#1AB1E5' },
  { match: (l) => l.trim().toUpperCase().includes('PLN'), color: '#F59E0B' },
  { match: (l) => l.trim().toUpperCase() === 'BELUM DITENTUKAN', color: '#94A3B8' },
];
const OTHER_PIE_COLORS = ['#2E50B2', '#059669', '#D97706', '#64748B', '#DC2626', '#0284C7'];

function getCaraBayarColors(data: CaraBayarItem[]): string[] {
  let otherIdx = 0;
  return data.map((d) => {
    const fixed = FIXED_PIE_COLORS.find((f) => f.match(d.label));
    if (fixed) return fixed.color;
    const color = OTHER_PIE_COLORS[otherIdx % OTHER_PIE_COLORS.length];
    otherIdx++;
    return color;
  });
}

// StatCard — kartu ringkasan KPI yang padat, tegas, dan mudah dipindai.
const StatCard: React.FC<{
  label: string;
  value: number;
  pembanding?: number;
  teksPembanding: string; // mis. "kemarin", "bulan lalu", "tahun lalu"
  icon: React.ReactNode;
  color: string;
  tint: string;
}> = ({ label, value, pembanding, teksPembanding, icon, color, tint }) => {
  let tren: React.ReactNode = null;
  if (pembanding !== undefined) {
    const selisih = value - pembanding;
    if (selisih === 0) {
      tren = <span style={{ color: '#6b7280' }}>Sama dengan {teksPembanding}</span>;
    } else {
      const naik = selisih > 0;
      const warna = naik ? '#04B58E' : '#dc2626';
      const angka = pembanding > 0
        ? `${Math.round((Math.abs(selisih) / pembanding) * 100)}%`
        : Math.abs(selisih).toLocaleString('id-ID');
      tren = (
        <>
          <span style={{ color: warna, fontWeight: 600 }}>{naik ? '↑' : '↓'} {angka}</span>
          <span style={{ color: '#6b7280' }}> dibanding {teksPembanding}</span>
        </>
      );
    }
  }
  return (
    <div
      style={{
        flex: '1 1 250px',
        minWidth: 230,
        background: '#ffffff',
        borderRadius: 4,
        padding: '16px 20px',
        border: '1px solid #e5e7eb',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 4,
          background: tint,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12.5, color: '#4b5563', fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: '#111827', lineHeight: 1.2, margin: '2px 0 3px', fontVariantNumeric: 'tabular-nums' }}>
          {value.toLocaleString('id-ID')}
        </div>
        {tren && <div style={{ fontSize: 12 }}>{tren}</div>}
      </div>
    </div>
  );
};

// DonutChart — SVG ring chart untuk komposisi cara bayar.
const DonutChart: React.FC<{ data: CaraBayarItem[]; total: number; size?: number }> = ({ data, total, size = 152 }) => {
  const scale = size / 220;
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 24 * scale;
  const tickOuterR = size / 2 - 2;
  const tickInnerR = tickOuterR - 4 * scale;
  const ringR = tickInnerR - 5 * scale - strokeWidth / 2;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const gapDeg = data.length > 1 ? 7 : 0;
  const colors = getCaraBayarColors(data);

  let cumulativeAngle = -90;
  const slices = data.map((d, i) => {
    const fraction = d.total / total;
    if (fraction >= 0.999) {
      return <circle key={i} cx={cx} cy={cy} r={ringR} fill="none" stroke={colors[i]} strokeWidth={strokeWidth} />;
    }

    const sliceAngle = fraction * 360;
    const rawStart = cumulativeAngle;
    const rawEnd = cumulativeAngle + sliceAngle;
    cumulativeAngle = rawEnd;

    let drawStart = rawStart + gapDeg / 2;
    let drawEnd = rawEnd - gapDeg / 2;
    if (drawEnd <= drawStart) drawEnd = drawStart + 1;

    const x1 = cx + ringR * Math.cos(toRad(drawStart));
    const y1 = cy + ringR * Math.sin(toRad(drawStart));
    const x2 = cx + ringR * Math.cos(toRad(drawEnd));
    const y2 = cy + ringR * Math.sin(toRad(drawEnd));
    const largeArc = drawEnd - drawStart > 180 ? 1 : 0;

    const path = `M ${x1} ${y1} A ${ringR} ${ringR} 0 ${largeArc} 1 ${x2} ${y2}`;
    return <path key={i} d={path} fill="none" stroke={colors[i]} strokeWidth={strokeWidth} strokeLinecap="butt" />;
  });

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={ringR} fill="none" stroke="#f3f4f6" strokeWidth={strokeWidth} />
      {slices}
      <text x={cx} y={cy - 14 * scale} textAnchor="middle" fontSize={12 * scale} fill="#6b7280">Total</text>
      <text x={cx} y={cy + 12 * scale} textAnchor="middle" fontSize={28 * scale} fontWeight={700} fill="#111827">{total.toLocaleString('id-ID')}</text>
      <text x={cx} y={cy + 30 * scale} textAnchor="middle" fontSize={12 * scale} fill="#6b7280">Pasien</text>
    </svg>
  );
};

// CaraBayarCard — 3 kartu distribusi cara bayar (Hari Ini, Bulan Ini, Tahun Ini).
// Kartu kosong dibuat ringkas (tanpa lingkaran raksasa + teks duplikat) agar
// layar tetap padat dan cepat dipindai.
const CaraBayarCard: React.FC<{ title: string; byPeriode: Record<Periode, CaraBayarItem[]> }> = ({ title, byPeriode }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: '#111827' }}>{title}</h4>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
      {PERIODE_OPTIONS.map((p) => {
        const data = normalizeCaraBayar(byPeriode[p.key]);
        const totalData = data.reduce((sum, d) => sum + d.total, 0);
        const colors = getCaraBayarColors(data);
        return (
          <div
            key={p.key}
            style={{
              background: '#ffffff',
              borderRadius: 4,
              padding: '14px 16px',
              border: '1px solid #e5e7eb',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: totalData === 0 ? 'center' : 'flex-start',
              gap: 12,
              minHeight: 224,
              boxSizing: 'border-box',
            }}
          >
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>{p.label}</span>
              <span style={{ fontSize: 11.5, color: '#6b7280', fontVariantNumeric: 'tabular-nums' }}>
                {totalData.toLocaleString('id-ID')} pasien
              </span>
            </div>

            {totalData === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '12px 0' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', border: '2px dashed #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 700, color: '#9ca3af' }}>
                  0
                </div>
                <div style={{ fontSize: 12, color: '#6b7280', textAlign: 'center' }}>{PERIODE_KOSONG[p.key]}</div>
              </div>
            ) : (
              <>
                <DonutChart data={data} total={totalData} size={148} />
                <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: '6px 14px', width: '100%' }}>
                  {data.map((d, i) => {
                    const pct = totalData > 0 ? Math.round((d.total / totalData) * 100) : 0;
                    return (
                      <div key={d.label} style={{ display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                        <span style={{ width: 8, height: 8, borderRadius: 0, background: colors[i], flexShrink: 0 }} />
                        <span style={{ fontSize: 11.5, color: '#374151' }}>{d.label}</span>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#111827', fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
                        <span style={{ fontSize: 11.5, color: '#6b7280', fontVariantNumeric: 'tabular-nums' }}>({d.total})</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

type DashboardUser = {
  username: string;
  role: string;
  kd_dokter?: string;
};

export const DashboardView: React.FC<{ user: DashboardUser }> = ({ user }) => {
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [lastUpdated, setLastUpdated] = React.useState<string>('');

  const isDokter = user?.role === 'dokter';
  const url = isDokter ? `/api/dashboard/stats?kd_dokter=${encodeURIComponent(user.kd_dokter || '')}` : '/api/dashboard/stats';

  const fetchStats = React.useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    return fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setStats(data);
          const now = new Date();
          const hh = String(now.getHours()).padStart(2, '0');
          const mm = String(now.getMinutes()).padStart(2, '0');
          setLastUpdated(`${hh}:${mm}`);
        }
      })
      .catch(() => {})
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [url]);

  React.useEffect(() => {
    setLoading(true);
    void fetchStats(false);
  }, [fetchStats]);

  const caraBayarPoli: Record<Periode, CaraBayarItem[]> = {
    hari: stats?.cara_bayar_poli_hari_ini || [],
    bulan: stats?.cara_bayar_poli_bulan_ini || [],
    tahun: stats?.cara_bayar_poli_tahun_ini || [],
  };
  const caraBayarRanap: Record<Periode, CaraBayarItem[]> = {
    hari: stats?.cara_bayar_ranap_hari_ini || [],
    bulan: stats?.cara_bayar_ranap_bulan_ini || [],
    tahun: stats?.cara_bayar_ranap_tahun_ini || [],
  };

  if (loading) {
    return <div style={{ padding: 48, textAlign: 'center', color: '#6b7280', fontSize: 13 }}>Memuat data dashboard...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Baris kontrol ringkas: waktu pembaruan + tombol segarkan */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ fontSize: 12, color: '#6b7280' }}>
          {lastUpdated ? `Data diperbarui pukul ${lastUpdated}` : 'Ringkasan kunjungan'}
        </span>
        <button
          type="button"
          onClick={() => void fetchStats(true)}
          disabled={refreshing}
          style={{
            height: 34,
            padding: '0 12px',
            borderRadius: 0,
            border: '1px solid #d1d5db',
            background: '#ffffff',
            color: '#374151',
            cursor: refreshing ? 'default' : 'pointer',
            fontSize: 12,
            fontWeight: 500,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            opacity: refreshing ? 0.6 : 1,
          }}
          onMouseEnter={(e) => { if (!refreshing) e.currentTarget.style.background = '#F4FBF8'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
          <span>{refreshing ? 'Memuat...' : 'Segarkan'}</span>
        </button>
      </div>

      {/* Kunjungan Pasien */}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <StatCard
          label="Kunjungan Hari Ini"
          value={stats?.kunjungan_hari_ini || 0}
          pembanding={stats?.kunjungan_kemarin}
          teksPembanding="kemarin"
          color="#0891B2"
          tint="#e0f2fe"
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" /></svg>}
        />
        <StatCard
          label="Kunjungan Bulan Ini"
          value={stats?.kunjungan_bulan_ini || 0}
          pembanding={stats?.kunjungan_bulan_lalu}
          teksPembanding="bulan lalu"
          color="#d97706"
          tint="#fef3c7"
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>}
        />
        <StatCard
          label="Kunjungan Tahun Ini"
          value={stats?.kunjungan_tahun_ini || 0}
          pembanding={stats?.kunjungan_tahun_lalu}
          teksPembanding="tahun lalu"
          color="#04B58E"
          tint="#EBFAED"
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 17 9 11 13 15 21 7" /><polyline points="15 7 21 7 21 13" /></svg>}
        />
      </div>

      <CaraBayarCard title="Poliklinik / Rawat Jalan" byPeriode={caraBayarPoli} />
      <CaraBayarCard title="Rawat Inap" byPeriode={caraBayarRanap} />
    </div>
  );
};
