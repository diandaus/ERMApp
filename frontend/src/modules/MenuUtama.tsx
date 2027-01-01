import React from 'react';

type MenuKey =
  | 'menu-utama'
  | 'pendaftaran'
  | 'igd'
  | 'rawat-jalan'
  | 'rawat-inap'
  | 'radiologi'
  | 'laboratorium-pk'
  | 'laboratorium-pa'
  | 'farmasi'
  | 'kasir'
  | 'casemix'
  | 'bridging'
  | 'kepegawaian'
  | 'anjungan-antrian'
  | 'rekam-medis'
  | 'berkas-digital'
  | 'jadwal-operasi'
  | 'tarif-pelayanan'
  | 'laporan'
  | 'admin'
  | 'satu-sehat'
  | 'mapping-satu-sehat';

type AppUser = {
  id: number;
  username: string;
  full_name: string;
  role: string;
  is_active?: boolean;
};

type MenuUtamaViewProps = {
  user: AppUser;
  setActiveMenu: (menu: MenuKey) => void;
  canAccessMenu: (menu: MenuKey, role: AppUser['role']) => boolean;
};

type Category = 'semua' | 'klinik' | 'penunjang' | 'manajemen' | 'integrasi';

type ModuleCard = {
  key: MenuKey;
  label: string;
  description: string;
  icon: React.ReactNode;
  category: Category;
};

const SvgIcon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const MenuUtamaView: React.FC<MenuUtamaViewProps> = ({ user, setActiveMenu, canAccessMenu }) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeCategory, setActiveCategory] = React.useState<Category>('semua');

  const moduleCards: ModuleCard[] = [
    {
      key: 'pendaftaran',
      label: 'Pendaftaran',
      description: 'Pendaftaran pasien rawat jalan dan rawat inap',
      icon: (
        <SvgIcon>
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" />
          <path d="M9 12h6" />
          <path d="M9 16h4" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'igd',
      label: 'IGD',
      description: 'Instalasi Gawat Darurat & triase pasien',
      icon: (
        <SvgIcon>
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'rawat-jalan',
      label: 'Poliklinik',
      description: 'Pemeriksaan poliklinik / rawat jalan, SOAP, resep & tindakan',
      icon: (
        <SvgIcon>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'rawat-inap',
      label: 'Rawat Inap',
      description: 'Manajemen bed, DPJP & catatan perawatan',
      icon: (
        <SvgIcon>
          <path d="M2 4v16" />
          <path d="M2 8h18a2 2 0 0 1 2 2v10" />
          <path d="M2 17h20" />
          <path d="M6 8v9" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'radiologi',
      label: 'Radiologi',
      description: 'Permintaan & hasil pemeriksaan radiologi',
      icon: (
        <SvgIcon>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M12 7v10" />
          <path d="M8 10h8" />
          <path d="M9 14h6" />
        </SvgIcon>
      ),
      category: 'penunjang',
    },
    {
      key: 'laboratorium-pk',
      label: 'Laboratorium PK',
      description: 'Pemeriksaan lab Patologi Klinik & hasil laboratorium',
      icon: (
        <SvgIcon>
          <path d="M9 3h6" />
          <path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
          <path d="M8.5 14h7" />
        </SvgIcon>
      ),
      category: 'penunjang',
    },
    {
      key: 'laboratorium-pa',
      label: 'Laboratorium PA',
      description: 'Pemeriksaan lab Patologi Anatomi & hasil laboratorium',
      icon: (
        <SvgIcon>
          <path d="M6 18h8" />
          <path d="M3 22h18" />
          <path d="M14 22a7 7 0 1 0 0-14h-1" />
          <path d="M9 14h2" />
          <path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z" />
          <path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />
        </SvgIcon>
      ),
      category: 'penunjang',
    },
    {
      key: 'farmasi',
      label: 'Farmasi',
      description: 'Pengelolaan stok obat & distribusi resep',
      icon: (
        <SvgIcon>
          <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
          <path d="m8.5 8.5 7 7" />
        </SvgIcon>
      ),
      category: 'penunjang',
    },
    {
      key: 'kasir',
      label: 'Kasir',
      description: 'Billing pasien & pembayaran',
      icon: (
        <SvgIcon>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
          <line x1="6" y1="15" x2="10" y2="15" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'casemix',
      label: 'Casemix',
      description: 'Grouping, analisis casemix & klaim INA-CBG',
      icon: (
        <SvgIcon>
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'bridging',
      label: 'Bridging',
      description: 'Integrasi & bridging sistem eksternal (BPJS, SATUSEHAT, dll)',
      icon: (
        <SvgIcon>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </SvgIcon>
      ),
      category: 'integrasi',
    },
    {
      key: 'kepegawaian',
      label: 'Kepegawaian',
      description: 'Data pegawai, dokter, perawat & SDM',
      icon: (
        <SvgIcon>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <circle cx="8" cy="11" r="2.5" />
          <path d="M5 17c.5-1.8 1.7-2.5 3-2.5s2.5.7 3 2.5" />
          <line x1="14" y1="10" x2="19" y2="10" />
          <line x1="14" y1="14" x2="18" y2="14" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'anjungan-antrian',
      label: 'Anjungan & Antrian',
      description: 'Sistem antrian & display anjungan pasien',
      icon: (
        <SvgIcon>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
          <path d="M7 10h4" />
          <path d="M14 8h3v4h-3z" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'rekam-medis',
      label: 'Rekam Medis',
      description: 'Pengelolaan rekam medis & dokumentasi',
      icon: (
        <SvgIcon>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" y1="18" x2="12" y2="12" />
          <line x1="9" y1="15" x2="15" y2="15" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'berkas-digital',
      label: 'Berkas Digital',
      description: 'Arsip dokumen & berkas digital pasien',
      icon: (
        <SvgIcon>
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          <path d="M9 14h6" />
          <path d="M9 17h4" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'jadwal-operasi',
      label: 'Jadwal Operasi',
      description: 'Penjadwalan & manajemen operasi ruang OK',
      icon: (
        <SvgIcon>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <path d="M8 14h.01" />
          <path d="M12 14h.01" />
          <path d="M16 14h.01" />
          <path d="M8 18h.01" />
          <path d="M12 18h.01" />
        </SvgIcon>
      ),
      category: 'klinik',
    },
    {
      key: 'tarif-pelayanan',
      label: 'Tarif Pelayanan',
      description: 'Kelola tarif Kamar, Ralan, Ranap, Lab & Radiologi',
      icon: (
        <SvgIcon>
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <line x1="7" y1="7" x2="7.01" y2="7" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'laporan',
      label: 'Laporan',
      description: 'Laporan kunjungan, BOR, LOS & pendapatan',
      icon: (
        <SvgIcon>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
          <line x1="2" y1="20" x2="22" y2="20" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'admin',
      label: 'Pengaturan',
      description: 'Manajemen user, hak akses & konfigurasi sistem',
      icon: (
        <SvgIcon>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </SvgIcon>
      ),
      category: 'manajemen',
    },
    {
      key: 'satu-sehat',
      label: 'Satu Sehat',
      description: 'Integrasi data kesehatan Kemenkes RI',
      icon: (
        <SvgIcon>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12h6" />
          <path d="M12 9v6" />
        </SvgIcon>
      ),
      category: 'integrasi',
    },
    {
      key: 'mapping-satu-sehat',
      label: 'Mapping Satu Sehat',
      description: 'Mapping LOINC, modality & kode obat nasional',
      icon: (
        <SvgIcon>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </SvgIcon>
      ),
      category: 'integrasi',
    },
  ];

  const categories: { key: Category; label: string }[] = [
    { key: 'semua',      label: 'Semua' },
    { key: 'klinik',     label: 'Klinik' },
    { key: 'penunjang',  label: 'Penunjang' },
    { key: 'manajemen',  label: 'Manajemen' },
    { key: 'integrasi',  label: 'Integrasi' },
  ];

  const filtered = moduleCards.filter((mod) => {
    const matchSearch =
      searchQuery === '' ||
      mod.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mod.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchCategory = activeCategory === 'semua' || mod.category === activeCategory;
    const hasAccess = canAccessMenu(mod.key, user.role);
    return matchSearch && matchCategory && hasAccess;
  });

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: 4,
        border: '1px solid #e5e7eb',
        padding: 16,
      }}
    >
      {/* Toolbar: Tab + Search */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 16,
          paddingBottom: 12,
          borderBottom: '1px solid #f1f5f9',
          flexWrap: 'wrap',
        }}
      >
        {/* Category segmented tabs */}
        <div
          style={{
            display: 'inline-flex',
            background: '#f3f4f6',
            borderRadius: 4,
            padding: 3,
            gap: 2,
          }}
        >
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              style={{
                height: 30,
                padding: '0 14px',
                borderRadius: 3,
                border: activeCategory === cat.key ? '1px solid #d1d5db' : '1px solid transparent',
                background: activeCategory === cat.key ? '#ffffff' : 'transparent',
                color: activeCategory === cat.key ? '#04B58E' : '#4b5563',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: activeCategory === cat.key ? 600 : 400,
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search + count */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>
            {filtered.length} modul
          </span>
          <div style={{ position: 'relative', width: 230 }}>
            <div
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Cari modul..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                height: 36,
                padding: '0 10px 0 32px',
                borderRadius: 4,
                border: '1px solid #d1d5db',
                fontSize: 12.5,
                outline: 'none',
                color: '#111827',
                boxSizing: 'border-box',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#04C99E';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#d1d5db';
              }}
            />
          </div>
        </div>
      </div>

      {/* Module Grid */}
      {filtered.length > 0 ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))',
            gap: 10,
          }}
        >
          {filtered.map((mod) => (
            <button
              key={mod.key}
              type="button"
              title={mod.description}
              onClick={() => setActiveMenu(mod.key)}
              style={{
                minHeight: 96,
                padding: '14px 10px 12px',
                borderRadius: 4,
                border: '1px solid #f1f5f9',
                background: '#ffffff',
                cursor: 'pointer',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-start',
                gap: 8,
                transition: 'background 0.15s ease, border-color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#F4FBF8';
                e.currentTarget.style.borderColor = '#04C99E';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#ffffff';
                e.currentTarget.style.borderColor = '#f1f5f9';
              }}
            >
              {/* Uniform monochrome SVG icon */}
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 4,
                  background: '#F4FBF8',
                  border: '1px solid #dcfce7',
                  color: '#04B58E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {mod.icon}
              </div>

              {/* Label */}
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: '#111827',
                  lineHeight: 1.3,
                  wordBreak: 'break-word',
                }}
              >
                {mod.label}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div
          style={{
            padding: '48px 0',
            textAlign: 'center',
            color: '#6b7280',
            fontSize: 13,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <div>
            Tidak ada modul yang sesuai
            {searchQuery && (
              <span style={{ color: '#111827', fontWeight: 600 }}> "{searchQuery}"</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
