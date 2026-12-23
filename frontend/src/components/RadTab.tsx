import React from 'react';
import Swal from 'sweetalert2';
import { khanzaRadiologiUrl } from '../utils/khanzaUrl';
import { ModalInputRad } from './ModalInputRad';
import { ModalInputUSG, type EditUsgData } from './ModalInputUSG';

type RadTabProps = {
  patient: any;
  // kategoriUsg — dipakai tab "Pemeriksaan USG" terpisah di Pemeriksaan.tsx
  // (RadTab yg sama di-reuse, cuma dibatasi ke jenis pemeriksaan USG saja
  // lewat query param ?kategori=usg, lihat rad_handler.go/radiologi_handler.go).
  // ModalInputRad ikut dibatasi supaya daftar pilihan pemeriksaannya juga
  // cuma USG.
  kategoriUsg?: boolean;
};

export const RadTab: React.FC<RadTabProps> = ({ patient, kategoriUsg = false }) => {
  const [showInputModal, setShowInputModal] = React.useState(false);

  const [riwayatRad, setRiwayatRad] = React.useState<any[]>([]);
  const [loadingRiwayat, setLoadingRiwayat] = React.useState(false);

  type RadiologiData = { pemeriksaan: any[]; hasil: any[]; gambar: any[] };
  const [radiolojiData, setRadiolojiData] = React.useState<RadiologiData>({ pemeriksaan: [], hasil: [], gambar: [] });
  const [loadingRadiologi, setLoadingRadiologi] = React.useState(false);
  const [gambarModal, setGambarModal] = React.useState<string | null>(null);
  const [sendingMwl, setSendingMwl] = React.useState(false);
  // hasilUsgNoOrder — noorder yg sedang dibuka di ModalInputUSG lewat
  // tombol "Input Hasil Pemeriksaan USG" (kategoriUsg). null = modal tertutup.
  const [hasilUsgNoOrder, setHasilUsgNoOrder] = React.useState<string | null>(null);
  const [editUsgData, setEditUsgData] = React.useState<EditUsgData | null>(null);
  const [usgRefreshKey, setUsgRefreshKey] = React.useState(0);
  const [preparingHasilUsg, setPreparingHasilUsg] = React.useState(false);

  React.useEffect(() => {
    fetchRiwayatRadiologi();
    fetchRadiolojiData();
  }, [patient.no_rawat, kategoriUsg]);

  const fetchRadiolojiData = async () => {
    setLoadingRadiologi(true);
    try {
      const qs = kategoriUsg ? '?kategori=usg' : '';
      const res = await fetch(`/api/radiologi-data/${encodeURIComponent(patient.no_rawat)}${qs}`);
      if (res.ok) {
        const data = await res.json();
        setRadiolojiData({
          pemeriksaan: Array.isArray(data.pemeriksaan) ? data.pemeriksaan : [],
          hasil: Array.isArray(data.hasil) ? data.hasil : [],
          gambar: Array.isArray(data.gambar) ? data.gambar : [],
        });
      }
    } catch { /* silent */ }
    finally { setLoadingRadiologi(false); }
  };

  const fetchRiwayatRadiologi = async () => {
    setLoadingRiwayat(true);
    try {
      const qs = kategoriUsg ? '?kategori=usg' : '';
      const res = await fetch(`/api/radiologi/riwayat/${encodeURIComponent(patient.no_rawat)}${qs}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRiwayatRad(Array.isArray(data) ? data : []);
    } catch {
      setRiwayatRad([]);
    } finally {
      setLoadingRiwayat(false);
    }
  };

  const handleDeleteRadiologi = async (noorder: string) => {
    const result = await Swal.fire({
      title: 'Hapus Permintaan Radiologi?',
      text: `Apakah Anda yakin ingin menghapus permintaan ${noorder}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
    });
    if (!result.isConfirmed) return;
    try {
      const res = await fetch(`/api/radiologi/permintaan/${encodeURIComponent(noorder)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus permintaan radiologi');
      await Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Permintaan radiologi berhasil dihapus', timer: 2000, showConfirmButton: false });
      fetchRiwayatRadiologi();
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Gagal!', text: err.message || 'Gagal menghapus permintaan radiologi' });
    }
  };

  const formatDateTime = (tgl: string, jam: string) => {
    if (!tgl || tgl === '0000-00-00') return '-';
    let date = '';
    if (tgl.includes('T')) {
      const d = new Date(tgl);
      date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    } else if (tgl.includes('-') && tgl.length >= 10) {
      const [y, m, d] = tgl.split('-');
      date = `${d.substring(0, 2)}/${m}/${y}`;
    } else {
      date = tgl;
    }
    return jam && jam !== '00:00:00' ? `${date} ${jam}` : date;
  };

  const hasRadiologiData = radiolojiData.pemeriksaan.length > 0 || radiolojiData.hasil.length > 0 || radiolojiData.gambar.length > 0;

  // Sudah keluar hasil? — sama pola dengan LabTab.tsx: card "Riwayat
  // Permintaan" cuma menampilkan yang belum ada hasilnya (masih pending);
  // begitu tgl_hasil terisi, card-nya hilang dari sini (hasilnya tetap
  // kelihatan di tabel "Bacaan/Hasil Radiologi" di bawah).
  const riwayatPending = React.useMemo(
    () => riwayatRad.filter((item) => !item.tgl_hasil),
    [riwayatRad]
  );

  // ensurePendingUsgOrder — dipakai BERSAMA oleh "Kirim Modality Worklist"
  // & "Input Hasil Pemeriksaan USG": kalau pasien ini SUDAH punya
  // permintaan USG pending, pakai yg pertama (terbaru, riwayatPending
  // sudah urut DESC dari backend); kalau BELUM ada sama sekali, buat
  // OTOMATIS (jenis pemeriksaan kode RJ.OBG — dikonfirmasi user, master
  // data jns_perawatan_radiologi RS ini) — dicari via search=RJ.OBG
  // (BUKAN search nama "USG" yg dibatasi LIMIT 50 baris & berisiko tidak
  // ketemu di antara 168+ varian USG lain) lalu dicocokkan PERSIS ke
  // kd_jenis_prw, supaya kalau instalasi lain kode-nya beda, gagal jelas
  // alih2 salah pilih. dokter_perujuk diisi patient.kd_dokter (dokter
  // poliklinik yg periksa) — alur USG Kandungan TIDAK ada rujukan formal
  // spt Radiologi biasa, mesin ada langsung di poliklinik.
  const ensurePendingUsgOrder = async (): Promise<string> => {
    if (riwayatPending.length > 0) return riwayatPending[0].noorder;

    const KD_JENIS_USG = 'RJ.OBG';
    const cariRes = await fetch(`/api/radiologi/jenis-perawatan?search=${encodeURIComponent(KD_JENIS_USG)}`);
    const cariData = await cariRes.json();
    const usg = Array.isArray(cariData)
      ? cariData.find((x: any) => (x.kd_jenis_prw || '').trim().toUpperCase() === KD_JENIS_USG)
      : null;
    if (!usg) {
      throw new Error(`Jenis pemeriksaan USG (kode ${KD_JENIS_USG}) tidak ditemukan di Master Data Radiologi.`);
    }

    const infoRes = await fetch(`/api/radiologi/info-rawat/${encodeURIComponent(patient.no_rawat)}`);
    const infoRawat = infoRes.ok ? await infoRes.json() : { status: 'ralan' };

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const createRes = await fetch('/api/radiologi/permintaan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        no_rawat: patient.no_rawat,
        dokter_perujuk: patient.kd_dokter || '',
        status: infoRawat.status || 'ralan',
        diagnosis_klinis: 'USG',
        informasi_tambahan: '',
        pemeriksaan_list: [usg.kd_jenis_prw],
        tgl_permintaan: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        jam_permintaan: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
      }),
    });
    const createData = await createRes.json();
    if (!createRes.ok) throw new Error(createData.error || 'Gagal membuat permintaan USG');
    fetchRiwayatRadiologi();
    return createData.noorder as string;
  };

  // handleKirimModalityWorklist — tombol khusus tab "Pemeriksaan USG"
  // (kategoriUsg). Reuse endpoint yg sama dgn ModalityWorklist.tsx (POST
  // /api/satu-sehat/mwl/send/*noorder) — dicek dulu status MWL tiap order
  // via GET /api/satu-sehat/mwl/status/*noorder, yg SUDAH 'terkirim'
  // dilewati (percuma dikirim ulang), sama prinsip dgn selectedForKirim
  // di ModalityWorklist.tsx.
  const handleKirimModalityWorklist = async () => {
    setSendingMwl(true);
    try {
      const noorder = await ensurePendingUsgOrder();
      const pendingOrders = [{ noorder }];

      const statusChecks = await Promise.all(
        pendingOrders.map(async (item) => {
          try {
            const res = await fetch(`/api/satu-sehat/mwl/status/${encodeURIComponent(item.noorder)}`);
            const data = await res.json();
            return { item, status: data.status || '' };
          } catch {
            return { item, status: '' };
          }
        })
      );
      // Yg sudah 'terkirim' TETAP boleh dikirim ulang (entri lama di
      // Orthanc dihapus & dibuat ulang oleh backend) — mis. entri lama
      // tidak muncul di mesin USG.
      const toSend = statusChecks;
      const sudahTerkirim = statusChecks.every((s) => s.status === 'terkirim');
      const confirm = await Swal.fire({
        title: sudahTerkirim
          ? 'Permintaan USG ini sudah pernah dikirim. Kirim ulang ke Modality Worklist?'
          : `Kirim ${toSend.length} permintaan USG ke Modality Worklist?`,
        text: sudahTerkirim
          ? 'Entri worklist lama akan diganti dengan yang baru.'
          : 'AccessionNumber & identitas pasien otomatis terisi — tidak perlu diketik ulang manual di mesin USG.',
        icon: 'question', showCancelButton: true, confirmButtonText: 'Ya, Kirim', cancelButtonText: 'Batal', confirmButtonColor: '#1AB1E5',
      });
      if (!confirm.isConfirmed) return;

      let ok = 0;
      const failed: string[] = [];
      for (const { item } of toSend) {
        try {
          const res = await fetch(`/api/satu-sehat/mwl/send/${encodeURIComponent(item.noorder)}`, { method: 'POST' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal');
          ok++;
        } catch (err) {
          failed.push(`${item.noorder}: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`);
        }
      }
      if (failed.length === 0) {
        await Swal.fire({ icon: 'success', title: 'Berhasil', text: `${ok} permintaan USG berhasil dikirim ke Modality Worklist` });
      } else {
        await Swal.fire({ icon: ok > 0 ? 'warning' : 'error', title: 'Selesai dengan catatan', html: `${ok} berhasil, ${failed.length} gagal:<br/><small>${failed.join('<br/>')}</small>` });
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Terjadi kesalahan' });
    } finally {
      setSendingMwl(false);
    }
  };

  // handleInputHasilUsg — tombol "Input Hasil Pemeriksaan USG" (kategoriUsg).
  // Pastikan dulu ada permintaan USG pending (ensurePendingUsgOrder, sama
  // helper dgn Kirim Modality Worklist), lalu buka ModalInputUSG — modal
  // KHUSUS (bukan reuse ModalHasilRadiologi.tsx yg dipakai Radiologi.tsx
  // biasa, lihat komentar di ModalInputUSG.tsx kenapa dipisah: modal itu
  // ada bagian "Foto dari Orthanc" yg fallback nampilin SEMUA studi lama
  // pasien by No.RM kalau AccessionNumber belum ketemu — membingungkan utk
  // order USG yg baru dibuat & belum dikirim ke Orthanc). Dokter P.J. &
  // Dokter Perujuk terkunci ke dokter poliklinik pasien ini
  // (patient.kd_dokter/nm_dokter) di dalam ModalInputUSG sendiri.
  const handleInputHasilUsg = async () => {
    setPreparingHasilUsg(true);
    try {
      const noorder = await ensurePendingUsgOrder();
      setHasilUsgNoOrder(noorder);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Terjadi kesalahan' });
    } finally {
      setPreparingHasilUsg(false);
    }
  };

  // Card Riwayat USG (sidebar) diturunkan setinggi baris tombol (+ margin
  // 16) supaya sejajar dgn card permintaan pertama — diukur langsung,
  // ikut menyesuaikan kalau tombol membungkus ke baris kedua.
  const tombolRowRef = React.useRef<HTMLDivElement>(null);
  const [tombolRowTinggi, setTombolRowTinggi] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = tombolRowRef.current;
    if (!el || !kategoriUsg) return;
    const ukur = () => setTombolRowTinggi(el.offsetHeight + 16);
    ukur();
    const ro = new ResizeObserver(ukur);
    ro.observe(el);
    return () => ro.disconnect();
  }, [kategoriUsg]);

  return (
    <div style={kategoriUsg ? { display: 'flex', gap: 16, alignItems: 'flex-start' } : undefined}>
    <div style={kategoriUsg ? { width: '70%', minWidth: 0 } : undefined}>

      {/* Tombol Buat Permintaan — rata kiri, ukuran/gaya PERSIS "Input
          Resep" di ResepTab.tsx (padding 8px 16px, radius 0, fontSize 13)
          — per permintaan user, ganti dari versi lama (rata kanan, radius
          4, lebih besar). "Kirim Modality Worklist" cuma muncul di tab
          USG (kategoriUsg) — kirim SEMUA permintaan USG pending pasien
          ini sekaligus ke Orthanc, lihat handleKirimModalityWorklist. */}
      <div ref={tombolRowRef} style={{ marginBottom: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          onClick={() => {
            // USG Kandungan: mesin USG ada langsung di poliklinik & dokter
            // poliklinik yg periksa sendiri (bukan rujuk ke radiologi
            // terpisah), jadi alurnya BEDA dari Radiologi biasa — bukan
            // "Buat Permintaan" (ModalInputRad, alur rujukan) tapi langsung
            // "Input Hasil Pemeriksaan" (handleInputHasilUsg, buka
            // ModalInputUSG — modal khusus, lihat komentarnya).
            if (kategoriUsg) {
              handleInputHasilUsg();
              return;
            }
            setShowInputModal(true);
          }}
          disabled={kategoriUsg && preparingHasilUsg}
          style={{ padding: '8px 16px', borderRadius: 0, border: 'none', background: (kategoriUsg && preparingHasilUsg) ? '#9ca3af' : '#1AB1E5', color: '#fff', cursor: (kategoriUsg && preparingHasilUsg) ? 'not-allowed' : 'pointer', fontSize: 13, fontWeight: 400, display: 'flex', alignItems: 'center', gap: 6 }}
          onMouseEnter={(e) => { if (!(kategoriUsg && preparingHasilUsg)) e.currentTarget.style.background = '#0891B2'; }}
          onMouseLeave={(e) => { if (!(kategoriUsg && preparingHasilUsg)) e.currentTarget.style.background = '#1AB1E5'; }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          {kategoriUsg ? (preparingHasilUsg ? 'Menyiapkan...' : 'Input Hasil Pemeriksaan USG') : 'Buat Permintaan Radiologi'}
        </button>
        {kategoriUsg && (
          <button
            onClick={handleKirimModalityWorklist}
            disabled={sendingMwl}
            style={{ padding: '8px 16px', borderRadius: 0, border: '1px solid #1AB1E5', background: '#fff', color: sendingMwl ? '#9ca3af' : '#1AB1E5', cursor: sendingMwl ? 'not-allowed' : 'pointer', fontSize: 13, fontWeight: 400, display: 'flex', alignItems: 'center', gap: 6 }}
            onMouseEnter={(e) => { if (!sendingMwl) e.currentTarget.style.background = '#e0f2fe'; }}
            onMouseLeave={(e) => { if (!sendingMwl) e.currentTarget.style.background = '#fff'; }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 4L3 11L10 14M20 4L13 21L10 14M20 4L10 14"></path>
            </svg>
            {sendingMwl ? 'Mengirim...' : 'Kirim Modality Worklist'}
          </button>
        )}
      </div>

      {/* Loading state */}
      {(loadingRiwayat || loadingRadiologi) && (
        <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
          <div style={{ display: 'inline-block', width: 30, height: 30, border: '3px solid #f3f4f6', borderTop: '3px solid #1AB1E5', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
          <p style={{ marginTop: 12 }}>Memuat data {kategoriUsg ? 'USG' : 'radiologi'}...</p>
        </div>
      )}

      {/* Belum ada permintaan Pending ATAUPUN data radiologi tersimpan sama
          sekali — sebelumnya kalau kondisi ini kejadian tab-nya kosong
          melompong tanpa keterangan apa2, sekarang dikasih empty-state. */}
      {!loadingRiwayat && !loadingRadiologi && riwayatPending.length === 0 && !hasRadiologiData && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '64px 24px', color: '#6b7280', border: '1px dashed #d1d5db', borderRadius: 12, background: '#fff' }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5"><path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /></svg>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>{kategoriUsg ? 'Belum Ada Data USG' : 'Belum Ada Data Radiologi'}</div>
          <div style={{ fontSize: 12, textAlign: 'center', maxWidth: 320 }}>{kategoriUsg ? 'Belum ada permintaan atau hasil USG untuk pasien ini.' : 'Belum ada permintaan atau hasil radiologi untuk pasien ini.'}</div>
        </div>
      )}

      {/* Riwayat Permintaan Radiologi — cuma yang belum ada hasilnya
          (masih "Pending"); begitu hasil sudah keluar, card-nya hilang
          dari sini (tetap bisa dilihat lewat tabel "Bacaan/Hasil
          Radiologi" di bawah). */}
      {!loadingRiwayat && riwayatPending.length > 0 && (
        <div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {riwayatPending.map((item, idx) => (
              <div key={idx} style={{ border: '1px solid #e5e7eb', borderRadius: 0, padding: 16, background: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 400, color: '#1AB1E5', marginBottom: 4 }}>No. Permintaan: {item.noorder}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>{formatDateTime(item.tgl_permintaan, item.jam_permintaan)}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>{item.nm_dokter || '-'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      onClick={() => handleDeleteRadiologi(item.noorder)}
                      style={{ padding: '6px 10px', background: '#ef4444', color: 'white', border: 'none', borderRadius: 0, fontSize: 12, fontWeight: 400, cursor: 'pointer' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#dc2626'}
                      onMouseLeave={(e) => e.currentTarget.style.background = '#ef4444'}
                      title="Batalkan Permintaan"
                    >
                      Batalkan
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 12, marginBottom: 8 }}>Diagnosis: {item.diagnosa_klinis}</div>
                {item.informasi_tambahan && (
                  <div style={{ fontSize: 12, marginBottom: 8, color: '#6b7280' }}>Info Tambahan: {item.informasi_tambahan}</div>
                )}
                {item.detail_pemeriksaan?.length > 0 && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #e5e7eb' }}>
                    <div style={{ fontSize: 12, fontWeight: 400, marginBottom: 8, color: '#374151' }}>Detail Pemeriksaan:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {item.detail_pemeriksaan.map((d: any, i: number) => (
                        <div key={i} style={{ padding: '4px 10px', background: '#e0f2fe', border: '1px solid #1AB1E5', borderRadius: 0, fontSize: 12, color: '#0891B2' }}>
                          {d.nm_perawatan || d.kd_jenis_prw}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!loadingRadiologi && hasRadiologiData && (
        <div style={{ marginTop: 24 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <tbody>
                {/* SEKSI 1 — Pemeriksaan Radiologi */}
                <tr>
                  <td colSpan={7} style={{ fontSize: 13, fontWeight: 400, color: '#1e40af', background: '#dbeafe', padding: '8px 14px', borderBottom: '1px solid #bfdbfe' }}>
                    Pemeriksaan Radiologi
                  </td>
                </tr>
                {radiolojiData.pemeriksaan.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '14px 16px', color: '#9ca3af', fontSize: 13, textAlign: 'center' }}>
                      Belum ada data pemeriksaan
                    </td>
                  </tr>
                ) : (
                  <>
                    <tr style={{ background: '#f3f4f6' }}>
                      {['No.', 'Tanggal/Jam', 'Kode', 'Nama Pemeriksaan', 'Dokter PJ', 'Petugas', 'Biaya'].map((h, i) => (
                        <th key={i} style={{ padding: '8px 10px', textAlign: i === 6 ? 'right' : 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                    {radiolojiData.pemeriksaan.map((p, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#f0f9ff')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ padding: '8px 10px', color: '#6b7280' }}>{idx + 1}</td>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{p.tgl_periksa}{p.jam ? ' ' + p.jam : ''}</td>
                        <td style={{ padding: '8px 10px', fontFamily: 'monospace', color: '#1AB1E5' }}>{p.kd_jenis_prw}</td>
                        <td style={{ padding: '8px 10px' }}>
                          <div style={{ fontWeight: 400, color: '#111827' }}>{p.nm_perawatan}</div>
                          {p.proyeksi && <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>{p.proyeksi}</div>}
                        </td>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{p.nm_dokter || '-'}</td>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{p.nama_petugas || '-'}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 400 }}>
                          {p.biaya > 0 ? 'Rp ' + Number(p.biaya).toLocaleString('id-ID') : '-'}
                        </td>
                      </tr>
                    ))}
                  </>
                )}

                {/* SEKSI 2 — Bacaan/Hasil Radiologi */}
                <tr>
                  <td colSpan={7} style={{ fontSize: 13, fontWeight: 400, color: '#065f46', background: '#d1fae5', padding: '8px 14px', borderBottom: '1px solid #a7f3d0' }}>
                    {kategoriUsg ? 'Bacaan / Hasil Pemeriksaan USG' : 'Bacaan / Hasil Radiologi'}
                  </td>
                </tr>
                {radiolojiData.hasil.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '14px 16px', color: '#9ca3af', fontSize: 13, textAlign: 'center' }}>
                      Belum ada hasil bacaan
                    </td>
                  </tr>
                ) : (
                  <>
                    <tr style={{ background: '#f3f4f6' }}>
                      <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>No.</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>Tanggal/Jam</th>
                      <th colSpan={kategoriUsg ? 4 : 5} style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>Hasil</th>
                      {kategoriUsg && (
                        <th style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>Aksi</th>
                      )}
                    </tr>
                    {radiolojiData.hasil.map((h, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#f0fdf4')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ padding: '8px 10px', color: '#6b7280', verticalAlign: 'top' }}>{idx + 1}</td>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap', verticalAlign: 'top' }}>{h.tgl_periksa}{h.jam ? ' ' + h.jam : ''}</td>
                        <td colSpan={kategoriUsg ? 4 : 5} style={{ padding: '8px 10px', lineHeight: 1.6 }}>
                          {h.hasil ? h.hasil.split('\n').map((line: string, li: number) => (
                            <React.Fragment key={li}>{line}{li < h.hasil.split('\n').length - 1 && <br />}</React.Fragment>
                          )) : '-'}
                        </td>
                        {kategoriUsg && (
                          <td style={{ padding: '8px 10px', textAlign: 'right', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setHasilUsgNoOrder(null);
                                setEditUsgData({
                                  noorder: h.noorder || '',
                                  tgl_periksa: h.tgl_periksa_iso || h.tgl_periksa,
                                  jam: h.jam || '',
                                  hasil: h.hasil || '',
                                  nip: h.nip || '',
                                  nama_petugas: h.nama_petugas || '',
                                });
                              }}
                              title="Edit hasil pemeriksaan USG"
                              style={{
                                height: 28, padding: '0 10px', borderRadius: 0,
                                border: '1px solid #f59e0b', background: '#fff', color: '#d97706',
                                cursor: 'pointer', fontSize: 12, fontWeight: 500,
                                display: 'inline-flex', alignItems: 'center', gap: 5,
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#fffbeb'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; }}
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                              Edit
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </>
                )}

                {/* SEKSI 3 — Gambar Radiologi */}
                <tr>
                  <td colSpan={7} style={{ fontSize: 13, fontWeight: 400, color: '#7c2d12', background: '#ffedd5', padding: '8px 14px', borderBottom: '1px solid #fed7aa' }}>
                    Gambar Radiologi
                  </td>
                </tr>
                {radiolojiData.gambar.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '14px 16px', color: '#9ca3af', fontSize: 13, textAlign: 'center' }}>
                      Belum ada gambar
                    </td>
                  </tr>
                ) : (
                  <>
                    <tr style={{ background: '#f3f4f6' }}>
                      <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>No.</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>Tanggal/Jam</th>
                      <th colSpan={5} style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 400, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>Gambar</th>
                    </tr>
                    {radiolojiData.gambar.map((g, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#fff7ed')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ padding: '8px 10px', color: '#6b7280', verticalAlign: 'top' }}>{idx + 1}</td>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap', verticalAlign: 'top' }}>{g.tgl_periksa}{g.jam ? ' ' + g.jam : ''}</td>
                        <td colSpan={5} style={{ padding: '8px 10px', textAlign: 'center', verticalAlign: 'top' }}>
                          {g.lokasi_gambar ? (
                            <a
                              href={khanzaRadiologiUrl(g.lokasi_gambar)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => { e.preventDefault(); setGambarModal(khanzaRadiologiUrl(g.lokasi_gambar)); }}
                            >
                              <img
                                src={khanzaRadiologiUrl(g.lokasi_gambar)}
                                alt="Gambar Radiologi"
                                style={{ width: '100%', maxWidth: 450, height: 'auto', cursor: 'zoom-in', border: '1px solid #e5e7eb', borderRadius: 4 }}
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            </a>
                          ) : '-'}
                        </td>
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Input Radiologi */}
      {showInputModal && (
        <ModalInputRad
          patient={patient}
          kategoriUsg={kategoriUsg}
          onClose={() => setShowInputModal(false)}
          onSaved={fetchRiwayatRadiologi}
        />
      )}

      {/* Modal Input / Edit Hasil Pemeriksaan USG */}
      {(hasilUsgNoOrder || editUsgData) && (
        <ModalInputUSG
          patient={patient}
          noorder={hasilUsgNoOrder || editUsgData?.noorder || ''}
          editData={editUsgData}
          onClose={() => { setHasilUsgNoOrder(null); setEditUsgData(null); }}
          onSaved={() => {
            fetchRiwayatRadiologi();
            fetchRadiolojiData();
            setUsgRefreshKey((k) => k + 1);
          }}
        />
      )}

      {/* Modal Gambar Radiologi */}
      {gambarModal && (
        <div
          onClick={() => setGambarModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, cursor: 'zoom-out' }}
        >
          <img
            src={gambarModal}
            alt="Gambar Radiologi"
            style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', borderRadius: 8, boxShadow: '0 25px 50px rgba(0,0,0,0.5)' }}
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setGambarModal(null)}
            style={{ position: 'fixed', top: 20, right: 20, background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', fontSize: 24, width: 40, height: 40, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}
          >✕</button>
        </div>
      )}

      <style>{`@keyframes spin { 0%{transform:rotate(0deg)} 100%{transform:rotate(360deg)} }`}</style>
    </div>

    {/* Sidebar 30% (khusus tab USG) — card "Riwayat USG Sebelumnya",
        gaya sama dgn card Riwayat Kunjungan Terakhir di tab SOAP. Klik
        gambar → membesar (modal Gambar Radiologi yg sama). */}
    {kategoriUsg && (
      <div style={{ width: '30%', flexShrink: 0, marginTop: tombolRowTinggi }}>
        <div style={{ position: 'sticky', top: 0 }}>
          <RiwayatUsgCard noRawat={patient.no_rawat} refreshKey={usgRefreshKey} onLihatGambar={setGambarModal} />
        </div>
      </div>
    )}
    </div>
  );
};

type RiwayatUsgItem = { no_rawat: string; tgl_periksa: string; jam: string; hasil: string; nm_dokter: string; gambar: string[] };

const RiwayatUsgCard: React.FC<{ noRawat: string; refreshKey?: number; onLihatGambar: (url: string) => void }> = ({ noRawat, refreshKey = 0, onLihatGambar }) => {
  const [list, setList] = React.useState<RiwayatUsgItem[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!noRawat) return;
    let aktif = true;
    setLoading(true);
    fetch(`/api/radiologi/usg-riwayat?no_rawat=${encodeURIComponent(noRawat)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (aktif) setList(Array.isArray(d) ? d : []); })
      .catch(() => { if (aktif) setList([]); })
      .finally(() => { if (aktif) setLoading(false); });
    return () => { aktif = false; };
  }, [noRawat, refreshKey]);

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 0, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 48px)', overflow: 'auto' }}>
      <div style={{ padding: '10px 16px', borderBottom: '1px solid #e5e7eb', position: 'sticky', top: 0, background: '#fff', zIndex: 1 }}>
        <span style={{ fontSize: 12, fontWeight: 400, color: '#111827' }}>Riwayat USG Sebelumnya</span>
      </div>
      {loading ? (
        <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>Memuat...</div>
      ) : list.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '32px 20px', color: '#6b7280' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5"><path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /></svg>
          <div style={{ fontSize: 12, textAlign: 'center' }}>Belum ada hasil USG sebelumnya</div>
        </div>
      ) : (
        list.map((it, idx) => (
          <div key={`${it.no_rawat}-${it.tgl_periksa}-${it.jam}`} style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, borderTop: idx > 0 ? '1px solid #e5e7eb' : 'none' }}>
            <div style={{ fontSize: 11, color: '#6b7280' }}>
              {it.tgl_periksa} {it.jam}{it.nm_dokter ? ` · ${it.nm_dokter}` : ''}
            </div>
            <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{it.hasil || '-'}</div>
            {it.gambar.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {it.gambar.map((lok) => {
                  const url = khanzaRadiologiUrl(lok);
                  return (
                    <img
                      key={lok}
                      src={url}
                      alt="Gambar USG"
                      title="Klik untuk memperbesar"
                      onClick={() => onLihatGambar(url)}
                      style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', background: '#111827', border: '1px solid #e5e7eb', cursor: 'zoom-in', display: 'block' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
};
