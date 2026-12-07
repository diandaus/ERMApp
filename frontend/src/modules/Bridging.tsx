import React from 'react';
import { SatuSehatView } from './SatuSehat';
import { BridgingBpjsView } from './BridgingBpjs';
import { PeruriView } from './Peruri';
import { OrthancBridgingView } from './OrthancBridging';

type BridgingTab = 'bpjs' | 'satu-sehat' | 'orthanc' | 'peruri';

// Logo resmi tiap layanan — file statis di frontend/public/logos/bridging/.
const TABS: { key: BridgingTab; label: string; logo: string }[] = [
  { key: 'bpjs', label: 'BPJS Kesehatan', logo: '/logos/bridging/bpjs.png' },
  { key: 'satu-sehat', label: 'Satu Sehat', logo: '/logos/bridging/satu-sehat.png' },
  { key: 'orthanc', label: 'Orthanc', logo: '/logos/bridging/orthanc.png' },
  { key: 'peruri', label: 'Peruri', logo: '/logos/bridging/peruri.png' },
];

export const BridgingView: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<BridgingTab | null>(null);

  // BPJS & Satu Sehat punya layout sendiri (sidebar + full layar), lepas dari
  // shell aplikasi sepenuhnya — persis pola PemeriksaanRanapView yang dibuka
  // dari RawatInap.tsx.
  if (activeTab === 'bpjs') {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
        <BridgingBpjsView onBack={() => setActiveTab(null)} />
      </div>
    );
  }
  if (activeTab === 'satu-sehat') {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
        <SatuSehatView onBack={() => setActiveTab(null)} />
      </div>
    );
  }
  if (activeTab === 'peruri') {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
        <PeruriView onBack={() => setActiveTab(null)} />
      </div>
    );
  }
  if (activeTab === 'orthanc') {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#f3f4f6', overflow: 'hidden' }}>
        <OrthancBridgingView onBack={() => setActiveTab(null)} />
      </div>
    );
  }

  // Grid menu langsung di kartu besar konten aplikasi (App.tsx) — tanpa
  // kartu abu-abu/putih bertingkat spt dulu; judul "Bridging" sudah ada
  // di breadcrumb navbar. Tambah menu: cukup tambah entri di array TABS.
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
        gap: 16,
      }}
    >
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => setActiveTab(tab.key)}
          className="bridging-tile"
          style={{
            padding: 14,
            borderRadius: 14,
            border: '1px solid #e5e7eb',
            background: '#ffffff',
            cursor: 'pointer',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ width: '100%', height: 84, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img
              src={tab.logo}
              alt={tab.label}
              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
            />
          </div>
          <div style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>{tab.label}</div>
        </button>
      ))}
      <style>{`
        .bridging-tile { transition: border-color .15s ease, box-shadow .15s ease, transform .15s ease; }
        .bridging-tile:hover { border-color: #1AB1E5; box-shadow: 0 4px 14px rgba(26, 177, 229, 0.15); transform: translateY(-1px); }
      `}</style>
    </div>
  );
};
