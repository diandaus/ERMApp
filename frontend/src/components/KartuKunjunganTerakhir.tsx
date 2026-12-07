import React from 'react';

// KartuKunjunganTerakhir — card sidebar 30% "Riwayat Kunjungan Terakhir"
// (SOAPIE terakhir dari kunjungan SEBELUM hari ini). Tampilan & logika
// PERSIS card di Pemeriksaan.tsx (fetchLastSoapie + JSX sidebar 30%),
// diekstrak jadi komponen supaya bisa dipakai Pemeriksaan IGD juga.
// Tombol Copy memanggil onCopy(item) — pemanggil yg mengisi form-nya.

const toDateStr = (tgl: string) => {
  if (!tgl) return '';
  if (tgl.includes('T')) return tgl.split('T')[0];
  if (tgl.match(/^\d{4}-\d{2}-\d{2}$/)) return tgl;
  if (tgl.includes('/')) {
    const [d, m, y] = tgl.split('/');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '';
};

const normJam = (time: string) =>
  time && time.length > 0 ? (time.length === 8 ? time : time.length === 5 ? `${time}:00` : '00:00:00') : '00:00:00';

// Sama dgn formatDateTime di Pemeriksaan.tsx → "DD/MM/YYYY HH:MM:SS".
const formatDateTime = (date: string, time: string) => {
  let formattedDate = '';
  let formattedTime = '';
  if (date && date.includes('T')) {
    const [year, month, day] = date.split('T')[0].split('-');
    formattedDate = `${day}/${month}/${year}`;
    if (!time || time.length === 0) {
      const timePart = date.split('T')[1];
      if (timePart) {
        const timeOnly = timePart.split('+')[0].split('-')[0].split('Z')[0];
        formattedTime = timeOnly.length === 8 ? timeOnly : `${timeOnly}:00`.substring(0, 8);
      } else {
        formattedTime = '00:00:00';
      }
    } else {
      formattedTime = normJam(time);
    }
  } else if (date && date.includes('-') && date.length === 10) {
    const [year, month, day] = date.split('-');
    formattedDate = `${day}/${month}/${year}`;
    formattedTime = normJam(time);
  } else {
    formattedDate = date || '';
    formattedTime = normJam(time);
  }
  return `${formattedDate} ${formattedTime}`;
};

export const KartuKunjunganTerakhir: React.FC<{
  noRkmMedis: string;
  onCopy: (item: any) => void;
}> = ({ noRkmMedis, onCopy }) => {
  const [lastSoapie, setLastSoapie] = React.useState<any>(null);
  const [loadingLastSoapie, setLoadingLastSoapie] = React.useState(false);

  React.useEffect(() => {
    let batal = false;
    const load = async () => {
      setLoadingLastSoapie(true);
      try {
        const response = await fetch(`/api/pemeriksaan/riwayat-soapie/${encodeURIComponent(noRkmMedis)}?filter=last5`);
        if (!response.ok) throw new Error('Failed to fetch SOAPIE history');
        const data = await response.json();
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        let latestSoapie: any = null;
        if (Array.isArray(data)) {
          for (const reg of data) {
            if (!Array.isArray(reg.soapie) || reg.soapie.length === 0) continue;
            const sebelum = reg.soapie.filter((s: any) => toDateStr(s.tgl_perawatan) !== todayStr);
            if (sebelum.length === 0) continue;
            const lastFromReg = sebelum[sebelum.length - 1];
            if (!latestSoapie || new Date(lastFromReg.tgl_perawatan) > new Date(latestSoapie.tgl_perawatan)) {
              latestSoapie = lastFromReg;
            }
          }
        }
        if (!batal) setLastSoapie(latestSoapie);
      } catch (err) {
        console.error('Error fetching last SOAPIE:', err);
        if (!batal) setLastSoapie(null);
      } finally {
        if (!batal) setLoadingLastSoapie(false);
      }
    };
    if (noRkmMedis) load();
    return () => { batal = true; };
  }, [noRkmMedis]);

  return (
    <div style={{ position: 'sticky', top: 0 }}>
      {loadingLastSoapie ? (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 0, padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>
          Memuat...
        </div>
      ) : lastSoapie ? (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 0, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 48px)', overflow: 'auto' }}>
          <div style={{ padding: '10px 16px', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, position: 'sticky', top: 0, background: '#fff' }}>
            <span style={{ fontSize: 12, fontWeight: 400, color: '#111827' }}>Riwayat Kunjungan Terakhir</span>
            <button
              type="button"
              onClick={() => onCopy(lastSoapie)}
              title="Copy ke Form"
              style={{ padding: '4px 8px', borderRadius: 0, border: 'none', background: '#1AB1E5', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 400 }}
            >
              Copy
            </button>
          </div>
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 11, color: '#6b7280' }}>{formatDateTime(lastSoapie.tgl_perawatan || '', lastSoapie.jam_rawat || '')}</div>
            <div>
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Keluhan</div>
              <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5 }}>{lastSoapie.keluhan || '-'}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Pemeriksaan</div>
              <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5 }}>{lastSoapie.pemeriksaan || '-'}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Asesmen</div>
              <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5 }}>{lastSoapie.penilaian || '-'}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Planning</div>
              <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5 }}>{lastSoapie.rtl || '-'}</div>
            </div>
            {lastSoapie.instruksi && (
              <div>
                <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Instruksi/Implementasi</div>
                <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5 }}>{lastSoapie.instruksi}</div>
              </div>
            )}
            {lastSoapie.evaluasi && (
              <div>
                <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Evaluasi</div>
                <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5 }}>{lastSoapie.evaluasi}</div>
              </div>
            )}
            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 10, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, fontSize: 11 }}>
              <div><span style={{ color: '#9ca3af' }}>TD:</span> <span style={{ color: '#374151' }}>{lastSoapie.tensi || '-'}</span></div>
              <div><span style={{ color: '#9ca3af' }}>Suhu:</span> <span style={{ color: '#374151' }}>{lastSoapie.suhu_tubuh || '-'}°C</span></div>
              <div><span style={{ color: '#9ca3af' }}>Nadi:</span> <span style={{ color: '#374151' }}>{lastSoapie.nadi || '-'}/mnt</span></div>
              <div><span style={{ color: '#9ca3af' }}>RR:</span> <span style={{ color: '#374151' }}>{lastSoapie.respirasi || '-'}/mnt</span></div>
              <div><span style={{ color: '#9ca3af' }}>TB:</span> <span style={{ color: '#374151' }}>{lastSoapie.tinggi || '-'} cm</span></div>
              <div><span style={{ color: '#9ca3af' }}>BB:</span> <span style={{ color: '#374151' }}>{lastSoapie.berat || '-'} kg</span></div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '40px 20px', color: '#6b7280', border: '1px dashed #d1d5db', borderRadius: 0, background: '#fff' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5"><path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /></svg>
          <div style={{ fontSize: 12, textAlign: 'center' }}>Belum ada riwayat SOAPIE</div>
        </div>
      )}
    </div>
  );
};
