import React from 'react';

// Dashboard.tsx — menu baru di sidebar (App.tsx), di atas "Menu Utama".
// Nampilin ringkasan kunjungan pasien (hari ini/bulan ini/tahun ini) +
// 2 card perbandingan cara bayar per periode yg sama, dipecah per jenis
// kunjungan: Pasien Poliklinik/Rawat Jalan & Pasien Rawat Inap. Data dari
// GET /api/dashboard/stats (backend/dashboard_handler.go). Donut chart
// dibikin manual pakai SVG (tanpa library tambahan), sama pola dgn mini
// line chart Grafik TTV di PemeriksaanRanap.tsx.

type DashboardStats = {
  kunjungan_hari_ini: number;
  kunjungan_bulan_ini: number;
  kunjungan_tahun_ini: number;
  // Pembanding tren (periode sebanding, lihat dashboard_handler.go).
  kunjungan_kemarin?: number;
  kunjungan_bulan_lalu?: number;
  kunjungan_tahun_lalu?: number;
  cara_bayar_poli_hari_ini: { label: string; total: number }[];
  cara_bayar_poli_bulan_ini: { label: string; total: number }[];
  cara_bayar_poli_tahun_ini: { label: string; total: number }[];
  cara_bayar_ranap_hari_ini: { label: string; total: number }[];
  cara_bayar_ranap_bulan_ini: { label: string; total: number }[];
  cara_bayar_ranap_tahun_ini: { label: string; total: number }[];
};

type Periode = 'hari' | 'bulan' | 'tahun';

const PERIODE_OPTIONS: { key: Periode; label: string }[] = [
  { key: 'hari', label: 'Hari Ini' },
  { key: 'bulan', label: 'Bulan Ini' },
  { key: 'tahun', label: 'Tahun Ini' },
];

const PERIODE_KOSONG: Record<Periode, string> = {
  hari: 'Belum ada kunjungan hari ini.',
  bulan: 'Belum ada kunjungan bulan ini.',
  tahun: 'Belum ada kunjungan tahun ini.',
};

// Warna cara bayar — 3 kategori besar dapat warna TETAP (gampang dikenali
// user tiap lihat dashboard, tidak berubah-ubah cuma krn urutan/rank total
// beda tiap periode): UMUM ungu, BPJS hijau, PLN kuning/oranye. Kategori
// lain (Asuransi, PT lain, dst) bebas — dapat warna bergiliran dari
// OTHER_PIE_COLORS berdasar urutan kemunculan di data.
const FIXED_PIE_COLORS: { match: (label: string) => boolean; color: string }[] = [
  { match: (l) => l.trim().toUpperCase() === 'UMUM', color: '#8b5cf6' }, // ungu
  { match: (l) => l.trim().toUpperCase() === 'BPJS', color: '#10b981' }, // hijau
  { match: (l) => l.trim().toUpperCase().includes('PLN'), color: '#f59e0b' }, // kuning/oranye
];
const OTHER_PIE_COLORS = ['#3b82f6', '#ec4899', '#6366f1', '#6b7280', '#14b8a6', '#ef4444'];

function getCaraBayarColors(data: { label: string; total: number }[]): string[] {
  let otherIdx = 0;
  return data.map((d) => {
    const fixed = FIXED_PIE_COLORS.find((f) => f.match(d.label));
    if (fixed) return fixed.color;
    const color = OTHER_PIE_COLORS[otherIdx % OTHER_PIE_COLORS.length];
    otherIdx++;
    return color;
  });
}

// StatCard — kartu ringkasan: ikon dalam lingkaran berwarna muda, label,
// angka besar, lalu tren vs periode pembanding ("↑ +20% dari kemarin").
// Naik = hijau tosca, turun = merah, sama = abu-abu.
const StatCard: React.FC<{
  label: string;
  value: number;
  pembanding?: number;
  teksPembanding: string; // mis. "dari kemarin"
  icon: React.ReactNode;
  color: string; // warna ikon
  tint: string; // latar lingkaran ikon
}> = ({ label, value, pembanding, teksPembanding, icon, color, tint }) => {
  let tren: React.ReactNode = null;
  if (pembanding !== undefined) {
    const selisih = value - pembanding;
    if (selisih === 0) {
      tren = <span style={{ color: '#6b7280' }}>— sama {teksPembanding.replace(/^dari /, 'dengan ')}</span>;
    } else {
      const naik = selisih > 0;
      const warna = naik ? '#0d9488' : '#dc2626';
      // Pembanding 0 → persen tak terdefinisi, tampilkan selisih absolut.
      const angka = pembanding > 0
        ? `${naik ? '+' : '−'}${Math.round((Math.abs(selisih) / pembanding) * 100)}%`
        : `${naik ? '+' : '−'}${Math.abs(selisih).toLocaleString('id-ID')}`;
      tren = (
        <>
          <span style={{ color: warna, fontWeight: 500 }}>{naik ? '↑' : '↓'} {angka}</span>
          <span style={{ color: '#4b5563' }}> {teksPembanding}</span>
        </>
      );
    }
  }
  return (
    <div style={{ flex: '1 1 260px', minWidth: 240, background: '#ffffff', borderRadius: 16, padding: '22px 24px', border: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', gap: 22 }}>
      <div style={{ width: 64, height: 64, borderRadius: '50%', background: tint, color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, color: '#374151' }}>{label}</div>
        <div style={{ fontSize: 30, fontWeight: 700, color: '#0f172a', lineHeight: 1.25, margin: '2px 0 4px' }}>{value.toLocaleString('id-ID')}</div>
        {tren && <div style={{ fontSize: 13 }}>{tren}</div>}
      </div>
    </div>
  );
};

// DonutChart — SVG murni ala "gauge ring": cincin tebal ujung membulat
// dgn celah antar-slice, dikelilingi garis-garis tick putus-putus, teks
// total di tengah. Tiap slice dihitung dari sudut kumulatif (mulai dari
// jam 12 / -90deg, searah jarum jam). Kalau cuma 1 kategori (mis. cuma
// BPJS), cincin digambar penuh tanpa celah.
const DonutChart: React.FC<{ data: { label: string; total: number }[]; total: number; size?: number }> = ({ data, total, size = 220 }) => {
  const scale = size / 220;
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 26 * scale;
  const tickOuterR = size / 2 - 2;
  const tickInnerR = tickOuterR - 5 * scale;
  const ringR = tickInnerR - 6 * scale - strokeWidth / 2;

  if (total === 0) {
    return (
      <div style={{ width: size, height: size, borderRadius: '50%', border: '1px dashed #d1d5db', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: 12, textAlign: 'center', padding: 12, boxSizing: 'border-box' }}>
        Belum ada data
      </div>
    );
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const gapDeg = data.length > 1 ? 8 : 0;
  const colors = getCaraBayarColors(data);

  let cumulativeAngle = -90; // mulai dari jam 12
  const slices = data.map((d, i) => {
    const fraction = d.total / total;

    // Cara bayar tunggal (100%) — arc SVG start===end tidak bisa gambar
    // lingkaran penuh (cuma keluar titik krn strokeLinecap round di 1
    // koordinat yg sama), gambar sbg <circle> stroke biasa.
    if (fraction >= 0.999) {
      return <circle key={i} cx={cx} cy={cy} r={ringR} fill="none" stroke={colors[i]} strokeWidth={strokeWidth} />;
    }

    const sliceAngle = fraction * 360;
    const rawStart = cumulativeAngle;
    const rawEnd = cumulativeAngle + sliceAngle;
    cumulativeAngle = rawEnd;

    let drawStart = rawStart + gapDeg / 2;
    let drawEnd = rawEnd - gapDeg / 2;
    if (drawEnd <= drawStart) drawEnd = drawStart + 1; // slice kecil tetap kelihatan

    const x1 = cx + ringR * Math.cos(toRad(drawStart));
    const y1 = cy + ringR * Math.sin(toRad(drawStart));
    const x2 = cx + ringR * Math.cos(toRad(drawEnd));
    const y2 = cy + ringR * Math.sin(toRad(drawEnd));
    const largeArc = drawEnd - drawStart > 180 ? 1 : 0;

    const path = `M ${x1} ${y1} A ${ringR} ${ringR} 0 ${largeArc} 1 ${x2} ${y2}`;
    return <path key={i} d={path} fill="none" stroke={colors[i]} strokeWidth={strokeWidth} strokeLinecap="round" />;
  });

  // Tick putus-putus di luar cincin, statis 5deg sekali (72 garis).
  const ticks = [];
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = toRad(deg);
    ticks.push(
      <line
        key={deg}
        x1={cx + tickInnerR * Math.cos(rad)}
        y1={cy + tickInnerR * Math.sin(rad)}
        x2={cx + tickOuterR * Math.cos(rad)}
        y2={cy + tickOuterR * Math.sin(rad)}
        stroke="#e5e7eb"
        strokeWidth={1.5}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {ticks}
      {slices}
      <text x={cx} y={cy - 14 * scale} textAnchor="middle" fontSize={12 * scale} fill="#9ca3af">Total</text>
      <text x={cx} y={cy + 12 * scale} textAnchor="middle" fontSize={28 * scale} fontWeight={700} fill="#111827">{total.toLocaleString('id-ID')}</text>
      <text x={cx} y={cy + 30 * scale} textAnchor="middle" fontSize={12 * scale} fill="#9ca3af">Pasien</text>
    </svg>
  );
};

// CaraBayarCard — section "Pasien Poliklinik/Rawat Jalan" atau "Pasien
// Rawat Inap", isinya 3 CARD TERPISAH (Hari Ini/Bulan Ini/Tahun Ini)
// bersebelahan, masing-masing donut chart + legend cara bayar sendiri.
// Dipakai 2x di DashboardView dgn data yg sudah difilter status_lanjut
// ('Ralan'/'Ranap') dari backend. Warna aksen (border/judul) samain dgn
// sidebar (App.tsx: judul biru #2563eb, border biru #bfdbfe + shadow tipis
// spy card kelihatan jelas batasnya, bukan nempel langsung ke BG halaman
// yg sama-sama putih).
const CaraBayarCard: React.FC<{ title: string; byPeriode: Record<Periode, { label: string; total: number }[]> }> = ({ title, byPeriode }) => (
  <div>
    <div style={{ fontSize: 14, fontWeight: 400, color: '#2563eb', marginBottom: 12 }}>{title}</div>
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      {PERIODE_OPTIONS.map((p) => {
        const data = byPeriode[p.key];
        const totalData = data.reduce((sum, d) => sum + d.total, 0);
        const colors = getCaraBayarColors(data);
        return (
          <div key={p.key} style={{ flex: '1 1 240px', minWidth: 220, background: '#ffffff', borderRadius: 12, padding: 20, border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 400, color: '#374151' }}>{p.label}</div>
            <DonutChart data={data} total={totalData} size={170} />
            <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 16px', width: '100%' }}>
              {data.length === 0 ? (
                <div style={{ fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>{PERIODE_KOSONG[p.key]}</div>
              ) : (
                data.map((d, i) => {
                  const pct = totalData > 0 ? Math.round((d.total / totalData) * 100) : 0;
                  return (
                    <div key={d.label} style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: colors[i], flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: '#374151' }}>{d.label}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{pct}%</span>
                      <span style={{ fontSize: 12, color: '#9ca3af' }}>({d.total})</span>
                    </div>
                  );
                })
              )}
            </div>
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

  // Role dokter — pakai user.kd_dokter (field eksplisit app_users, di-link
  // admin lewat Pengaturan > User), BUKAN username. Sama persis dgn
  // lockedKdDokter di RawatJalan.tsx: username KADANG kebetulan sama dgn
  // kd_dokter saat akun dibuat, tapi itu cuma konvensi penamaan, bukan
  // link eksplisit yg bisa diandalkan. Kalau kd_dokter belum di-link,
  // param tetap dikirim (walau kosong) supaya hasilnya konsisten kosong
  // dgn RawatJalan.tsx — bukan malah nampilin data dokter lain.
  const isDokter = user?.role === 'dokter';
  const url = isDokter ? `/api/dashboard/stats?kd_dokter=${encodeURIComponent(user.kd_dokter || '')}` : '/api/dashboard/stats';

  React.useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (!cancelled && data) setStats(data); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [url]);

  const caraBayarPoli: Record<Periode, { label: string; total: number }[]> = {
    hari: stats?.cara_bayar_poli_hari_ini || [],
    bulan: stats?.cara_bayar_poli_bulan_ini || [],
    tahun: stats?.cara_bayar_poli_tahun_ini || [],
  };
  const caraBayarRanap: Record<Periode, { label: string; total: number }[]> = {
    hari: stats?.cara_bayar_ranap_hari_ini || [],
    bulan: stats?.cara_bayar_ranap_bulan_ini || [],
    tahun: stats?.cara_bayar_ranap_tahun_ini || [],
  };

  if (loading) {
    return <div style={{ padding: 60, textAlign: 'center', color: '#6b7280' }}>Memuat data dashboard...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Kunjungan Pasien */}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <StatCard
          label="Kunjungan Hari Ini"
          value={stats?.kunjungan_hari_ini || 0}
          pembanding={stats?.kunjungan_kemarin}
          teksPembanding="dari kemarin"
          color="#0891B2"
          tint="#e0f2fe"
          icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="7" r="4" /><path d="M1 20c0-3.9 3.6-6.5 8-6.5 1.3 0 2.5.2 3.6.6A6 6 0 0 0 11 18.5c0 .5.1 1 .2 1.5H2a1 1 0 0 1-1-1z" /><path d="M17 13a1 1 0 0 1 1 1v2.5h2.5a1 1 0 1 1 0 2H18V21a1 1 0 1 1-2 0v-2.5h-2.5a1 1 0 1 1 0-2H16V14a1 1 0 0 1 1-1z" /></svg>}
        />
        <StatCard
          label="Kunjungan Bulan Ini"
          value={stats?.kunjungan_bulan_ini || 0}
          pembanding={stats?.kunjungan_bulan_lalu}
          teksPembanding="dari bulan lalu"
          color="#d97706"
          tint="#fef3c7"
          icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>}
        />
        <StatCard
          label="Kunjungan Tahun Ini"
          value={stats?.kunjungan_tahun_ini || 0}
          pembanding={stats?.kunjungan_tahun_lalu}
          teksPembanding="dari tahun lalu"
          color="#059669"
          tint="#d1fae5"
          icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 17 9 11 13 15 21 7" /><polyline points="15 7 21 7 21 13" /></svg>}
        />
      </div>

      <CaraBayarCard title="Poliklinik/Rawat Jalan" byPeriode={caraBayarPoli} />
      <CaraBayarCard title="Rawat Inap" byPeriode={caraBayarRanap} />
    </div>
  );
};
