import React from 'react';
import Swal from 'sweetalert2';
import { ModalCariPegawai } from './ModalCariPegawai';
import { TextareaSaran, useSaranSoap, muatUlangSaranSoap } from './TextareaSaran';

type AppUser = {
  username: string;
  full_name: string;
  role: string;
};

// SoapPrefill — dikirim dari PemeriksaanIGD.tsx saat user klik Edit/Copy
// pada baris SOAP tersimpan (lihat SoapCpptDisplay/soapCpptIgdDisplay.tsx).
// mode:'edit' → PUT (update record yg sama, Tanggal/Jam dikunci krn jadi
// bagian primary key). mode:'copy' → tetap POST (entri baru), cuma isi
// form yg di-prefill. `signal` (Date.now()) unik per-klik supaya klik
// Edit/Copy berulang pada item yg SAMA tetap memicu efek prefill.
type SoapPrefill = {
  mode: 'edit' | 'copy';
  signal: number;
  // true = Copy dari card "Kunjungan Terakhir": Tanggal/Jam & Petugas form
  // TIDAK ditimpa (tetap waktu & petugas sekarang, bukan kunjungan lama).
  pertahankanWaktu?: boolean;
  item: {
    tgl_perawatan: string; // "DD/MM/YYYY" (lihat getPemeriksaanRalan di backend)
    jam_rawat: string; // "HH:MM:SS"
    suhu_tubuh: string; tensi: string; nadi: string; respirasi: string; tinggi: string; berat: string;
    spo2: string; gcs: string; kesadaran: string;
    keluhan: string; pemeriksaan: string; alergi: string; lingkar_perut: string;
    rtl: string; penilaian: string; instruksi: string; evaluasi: string;
    nip: string; nama: string;
  };
};

interface SoapCpptFormIGDProps {
  patient: any;
  user?: AppUser;
  prefill?: SoapPrefill | null;
  // lanjutResep=true saat user klik "Lanjutkan Input Resep" di dialog sukses.
  onSaved?: (lanjutResep?: boolean) => void;
  // Tombol "Riwayat Pasien" — dibuka oleh PemeriksaanIGD (RiwayatModal).
  onRiwayat?: () => void;
}

// actionBtn — PERSIS soapActionBtn di Pemeriksaan.tsx (baris tombol
// Simpan/Clear/... tab SOAP Poli): radius 0, fontSize 12.
const actionBtn = (bg: string, disabled?: boolean): React.CSSProperties => ({
  padding: '8px 16px', borderRadius: 0, border: 'none',
  background: disabled ? '#9ca3af' : bg, color: '#fff',
  cursor: disabled ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 400,
  display: 'flex', alignItems: 'center', gap: 6,
});

// Nilai triase "-"/kosong dianggap tidak diisi (Khanza menyimpan "-").
const isiTriase = (v?: string) => {
  const t = (v || '').trim();
  return t && t !== '-' ? t : '';
};

// Enum PERSIS kolom pemeriksaan_ralan.kesadaran (DESCRIBE, dicek langsung
// ke DB) — tabel yg sama dipakai SOAP Poli (Pemeriksaan.tsx), IGD reuse
// endpoint yg sama (lihat komentar SoapCpptDisplay di PemeriksaanIGD.tsx).
const KESADARAN_OPTIONS = ['Compos Mentis', 'Apatis', 'Somnolence', 'Sopor', 'Coma', 'Alert', 'Confusion', 'Voice', 'Pain', 'Unresponsive', 'Delirium', 'Meninggal'];

const localDateStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const localTimeStr = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// Konversi tgl_perawatan "DD/MM/YYYY" (format tampilan, dari
// getPemeriksaanRalan backend) ke "YYYY-MM-DD" (format <input type="date">).
const ddmmyyyyToIso = (s: string): string => {
  const [d, m, y] = (s || '').split('/');
  return d && m && y ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : localDateStr();
};
// "HH:MM:SS" → "HH:MM" (format <input type="time">).
const hhmmssToHhmm = (s: string): string => ((s || '').slice(0, 5)) || localTimeStr();

const labelStyle: React.CSSProperties = { display: 'block', fontSize: 12, marginBottom: 4, color: '#374151', fontWeight: 400 };
const inputStyle: React.CSSProperties = { width: '100%', height: 30, padding: '5px 10px', borderRadius: 4, border: '1px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box', background: '#fff' };
const selectStyle: React.CSSProperties = { ...inputStyle, paddingRight: 32, appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer' };
const textareaStyle: React.CSSProperties = { ...inputStyle, height: 'auto', resize: 'vertical', minHeight: 64, fontFamily: 'inherit' };

const handleFieldFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
  e.currentTarget.style.borderColor = '#1AB1E5';
  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(26,177,229,0.15)';
};
const handleFieldBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
  e.currentTarget.style.borderColor = '#d1d5db';
  e.currentTarget.style.boxShadow = 'none';
};

const StepperIcon: React.FC = () => (
  <div style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, borderRadius: 4, background: '#1AB1E5', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 8.5 12 3.5 7 8.5"></polyline>
      <polyline points="7 15.5 12 20.5 17 15.5"></polyline>
    </svg>
  </div>
);

// SoapCpptFormIGD.tsx — form input SOAP/CPPT LANGSUNG tertanam di tab
// "SOAP/CPPT" (PemeriksaanIGD.tsx), BUKAN modal/panel slide-in (beda dari
// Triase/Awal Medis) — per keputusan user. Reuse endpoint generik POST
// /api/pemeriksaan/soap (tabel pemeriksaan_ralan) yg SAMA dipakai tab SOAP
// Pemeriksaan.tsx (Poli) — kunjungan IGD sudah diperlakukan flavor Ralan
// di seluruh backend, jadi TIDAK ADA endpoint/tabel baru. Validasi wajib
// (keluhan/pemeriksaan/penilaian/nip) PERSIS binding:"required" di handler
// POST /api/pemeriksaan/soap (backend/main.go).
export const SoapCpptFormIGD: React.FC<SoapCpptFormIGDProps> = ({ patient, user, prefill, onSaved, onRiwayat }) => {
  const [tglPerawatan, setTglPerawatan] = React.useState(() => localDateStr());
  const [jamRawat, setJamRawat] = React.useState(() => localTimeStr());
  // true saat form diisi dari klik "Edit" (bukan "Copy") — Simpan jadi PUT,
  // Tanggal/Jam dikunci (readOnly) krn itu bagian primary key record.
  const [isEditMode, setIsEditMode] = React.useState(false);

  const [petugasNip, setPetugasNip] = React.useState('');
  const [petugasNama, setPetugasNama] = React.useState('');
  const [showCariPetugas, setShowCariPetugas] = React.useState(false);

  const [keluhan, setKeluhan] = React.useState('');
  const [pemeriksaan, setPemeriksaan] = React.useState('');

  const [suhuTubuh, setSuhuTubuh] = React.useState('');
  const [tensi, setTensi] = React.useState('');
  const [nadi, setNadi] = React.useState('');
  const [respirasi, setRespirasi] = React.useState('');
  const [tinggi, setTinggi] = React.useState('');
  const [berat, setBerat] = React.useState('');
  const [spo2, setSpo2] = React.useState('');
  const [gcs, setGcs] = React.useState('');
  const [kesadaran, setKesadaran] = React.useState(KESADARAN_OPTIONS[0]);
  const [alergi, setAlergi] = React.useState('');
  const [lingkarPerut, setLingkarPerut] = React.useState('');

  const [penilaian, setPenilaian] = React.useState('');
  const [rtl, setRtl] = React.useState('');
  const [instruksi, setInstruksi] = React.useState('');
  const [evaluasi, setEvaluasi] = React.useState('');

  const [saving, setSaving] = React.useState(false);
  const [loadingTriase, setLoadingTriase] = React.useState(false);
  // Saran ketik dari riwayat SOAP petugas terpilih (lihat TextareaSaran).
  const saran = useSaranSoap(petugasNip);

  // Petugas default = user yang login, persis pola Dokter/Petugas IGD di
  // ModalInputTriase.tsx — tetap bisa dikoreksi manual lewat ModalCariPegawai.
  // Role "admin" DIKECUALIKAN (sama dgn modal Triase/Awal Medis/Awal
  // Keperawatan): admin yg login → kolom Petugas kosong, wajib dipilih.
  const isiPetugasDefault = React.useCallback(() => {
    if (user?.username && user.role !== 'admin') {
      setPetugasNip(user.username);
      setPetugasNama(user.full_name || '');
    } else {
      setPetugasNip('');
      setPetugasNama('');
    }
  }, [user]);
  React.useEffect(() => { isiPetugasDefault(); }, [isiPetugasDefault]);

  const resetForm = () => {
    setTglPerawatan(localDateStr());
    setJamRawat(localTimeStr());
    setKeluhan(''); setPemeriksaan('');
    setSuhuTubuh(''); setTensi(''); setNadi(''); setRespirasi(''); setTinggi(''); setBerat('');
    setSpo2(''); setGcs(''); setKesadaran(KESADARAN_OPTIONS[0]); setAlergi(''); setLingkarPerut('');
    setPenilaian(''); setRtl(''); setInstruksi(''); setEvaluasi('');
    setIsEditMode(false);
    // Kembalikan Petugas ke akun login (setelah Edit baris lain petugasnya
    // ikut item yg diedit — jangan terbawa ke entri berikutnya).
    isiPetugasDefault();
  };

  // Copy dari Triase — isi form dari data triase IGD kunjungan ini (primer
  // atau sekunder) supaya dokter tidak mengetik ulang: Subjektif = keluhan
  // utama/anamnesa singkat; TTV (TD, suhu, nadi, RR, SpO2); Objektif =
  // ringkasan zona/kasus/nyeri + hasil pengkajian skala. Hanya field yg
  // ada isinya di triase yg menimpa form; Tanggal/Jam/Petugas tidak
  // diubah. Triase tidak menyimpan diagnosa, jadi Asesmen tetap diisi dokter.
  const copyDariTriase = async () => {
    if (!patient?.no_rawat) return;
    setLoadingTriase(true);
    try {
      const res = await fetch(`/api/triase-igd/${patient.no_rawat}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat data triase');
      const t = data.triase_primer || data.triase_sekunder;
      if (!t) {
        Swal.fire({ icon: 'info', title: 'Belum ada triase', text: 'Data triase untuk kunjungan ini belum diinput.', confirmButtonColor: '#1AB1E5' });
        return;
      }
      const jenis = data.triase_primer ? 'Primer' : 'Sekunder';

      const keluhanTriase = isiTriase(t.keluhan_utama || t.anamnesa_singkat);
      if (keluhanTriase) setKeluhan(keluhanTriase);
      if (isiTriase(t.tekanan_darah)) setTensi(isiTriase(t.tekanan_darah));
      if (isiTriase(t.suhu)) setSuhuTubuh(isiTriase(t.suhu));
      if (isiTriase(t.nadi)) setNadi(isiTriase(t.nadi));
      if (isiTriase(t.pernapasan)) setRespirasi(isiTriase(t.pernapasan));
      if (isiTriase(t.saturasi_o2)) setSpo2(isiTriase(t.saturasi_o2));

      // Objektif: ringkasan triase + pengkajian per skala (skala1..skala5).
      const baris: string[] = [];
      const zona = isiTriase(t.plan);
      baris.push(`Triase ${jenis}${zona ? ` - ${zona}` : ''}`);
      if (isiTriase(t.macam_kasus)) baris.push(`Kasus: ${isiTriase(t.macam_kasus)}`);
      if (isiTriase(t.nyeri)) baris.push(`Nyeri: ${isiTriase(t.nyeri)}`);
      for (const k of ['skala1', 'skala2', 'skala3', 'skala4', 'skala5']) {
        for (const grp of (t[k] || []) as Array<{ nama_pemeriksaan: string; details: Array<Record<string, string>> }>) {
          const hasil = (grp.details || [])
            .map((d) => Object.entries(d).find(([key]) => key.startsWith('pengkajian'))?.[1] || '')
            .filter(Boolean);
          if (hasil.length) baris.push(`${grp.nama_pemeriksaan}: ${hasil.join(', ')}`);
        }
      }
      if (isiTriase(t.catatan)) baris.push(`Catatan: ${isiTriase(t.catatan)}`);
      setPemeriksaan(baris.join('\n'));

      Swal.fire({ icon: 'success', title: 'Berhasil!', text: `Data Triase ${jenis} berhasil di-copy ke form`, timer: 2000, showConfirmButton: false });
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Gagal memuat data triase', confirmButtonColor: '#1AB1E5' });
    } finally {
      setLoadingTriase(false);
    }
  };

  // Konsumsi prefill dari SoapCpptDisplay (klik Edit/Copy) — signal
  // dibandingkan (bukan object ref) supaya klik berulang pd item yg SAMA
  // tetap memicu prefill ulang (mis. setelah user sempat mengubah field).
  const prevPrefillSignalRef = React.useRef<number | undefined>(undefined);
  React.useEffect(() => {
    if (!prefill || prefill.signal === prevPrefillSignalRef.current) return;
    prevPrefillSignalRef.current = prefill.signal;
    const item = prefill.item;
    if (!prefill.pertahankanWaktu) {
      setTglPerawatan(ddmmyyyyToIso(item.tgl_perawatan));
      setJamRawat(hhmmssToHhmm(item.jam_rawat));
      setPetugasNip(item.nip || '');
      setPetugasNama(item.nama || '');
    }
    setSuhuTubuh(item.suhu_tubuh || '');
    setTensi(item.tensi || '');
    setNadi(item.nadi || '');
    setRespirasi(item.respirasi || '');
    setTinggi(item.tinggi || '');
    setBerat(item.berat || '');
    setSpo2(item.spo2 || '');
    setGcs(item.gcs || '');
    setKesadaran(item.kesadaran || KESADARAN_OPTIONS[0]);
    setAlergi(item.alergi || '');
    setLingkarPerut(item.lingkar_perut || '');
    setKeluhan(item.keluhan || '');
    setPemeriksaan(item.pemeriksaan || '');
    setPenilaian(item.penilaian || '');
    setRtl(item.rtl || '');
    setInstruksi(item.instruksi || '');
    setEvaluasi(item.evaluasi || '');
    setIsEditMode(prefill.mode === 'edit');
  }, [prefill]);

  // Validasi PERSIS binding:"required" di handler POST /api/pemeriksaan/soap.
  const validationError = (): string | null => {
    if (!petugasNip) return 'Dokter/Petugas wajib dipilih';
    if (!keluhan.trim()) return 'Subjektif (Keluhan) wajib diisi';
    if (!pemeriksaan.trim()) return 'Objektif (Pemeriksaan) wajib diisi';
    if (!penilaian.trim()) return 'Asesmen (Penilaian) wajib diisi';
    return null;
  };

  const handleSimpan = async () => {
    const err = validationError();
    if (err) {
      Swal.fire({ icon: 'warning', title: 'Peringatan', text: err, confirmButtonColor: '#1AB1E5' });
      return;
    }

    const payload = {
      no_rawat: patient?.no_rawat,
      tgl_perawatan: tglPerawatan,
      jam_rawat: `${jamRawat}:00`,
      suhu_tubuh: suhuTubuh,
      tensi,
      nadi,
      respirasi,
      tinggi,
      berat,
      spo2,
      gcs,
      kesadaran,
      keluhan,
      pemeriksaan,
      alergi,
      lingkar_perut: lingkarPerut,
      rtl,
      penilaian,
      instruksi,
      evaluasi,
      nip: petugasNip,
    };

    setSaving(true);
    try {
      const res = await fetch('/api/pemeriksaan/soap', {
        method: isEditMode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (isEditMode ? 'Gagal mengupdate SOAP/CPPT' : 'Gagal menyimpan SOAP/CPPT'));

      // Sama spt tab SOAP Pemeriksaan.tsx (Rawat Jalan): tawarkan lanjut ke
      // Input Resep alih-alih toast biasa, supaya alurnya konsisten.
      const result = await Swal.fire({
        icon: 'success',
        title: 'Berhasil!',
        text: isEditMode ? 'SOAP/CPPT berhasil diupdate' : 'SOAP/CPPT berhasil disimpan',
        showCancelButton: true,
        showConfirmButton: true,
        confirmButtonText: 'Lanjutkan Input Resep',
        cancelButtonText: 'Tidak, tutup',
        confirmButtonColor: '#1AB1E5',
        cancelButtonColor: '#6b7280',
        reverseButtons: false,
        didOpen: (popup) => {
          const actions = popup.querySelector('.swal2-actions') as HTMLElement | null;
          if (actions) {
            actions.style.flexDirection = 'column';
            actions.style.width = '100%';
            actions.style.gap = '8px';
          }
          popup.querySelectorAll<HTMLElement>('.swal2-actions button').forEach((btn) => {
            btn.style.width = '80%';
            btn.style.margin = '0';
            btn.style.borderRadius = '0';
          });
        },
      });
      resetForm();
      muatUlangSaranSoap(petugasNip);
      onSaved?.(result.isConfirmed);
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Terjadi kesalahan saat menyimpan', confirmButtonColor: '#1AB1E5' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 0, padding: 20, display: 'flex', flexDirection: 'column', gap: 20 }}>
      {isEditMode && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '8px 12px', background: '#e0f2fe', border: '1px solid #1AB1E5', color: '#0369a1', fontSize: 12.5, fontWeight: 500 }}>
          <span>Mode Edit — mengubah data SOAP/CPPT tanggal {tglPerawatan} {jamRawat}. Tanggal/Jam dikunci karena jadi kunci data.</span>
          <button
            type="button"
            onClick={resetForm}
            style={{ padding: '4px 10px', borderRadius: 0, border: '1px solid #0369a1', background: '#fff', color: '#0369a1', cursor: 'pointer', fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}
          >
            Batal Edit
          </button>
        </div>
      )}
      <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1.4 }}>
          <label style={{ ...labelStyle, marginBottom: 0, whiteSpace: 'nowrap' }}>Dokter/Petugas :</label>
          <div style={{ display: 'flex', gap: 2, position: 'relative', flex: 1 }}>
            <input type="text" value={petugasNama} readOnly placeholder="Cari dokter/petugas..." style={{ ...inputStyle, flex: 1, background: '#f9fafb' }} />
            <button
              type="button" onClick={() => setShowCariPetugas(true)} title="Cari petugas"
              style={{ padding: '2px 8px', border: '1px solid #d1d5db', borderRadius: 4, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={{ ...labelStyle, marginBottom: 0, whiteSpace: 'nowrap' }}>Tanggal :</label>
          <input type="date" value={tglPerawatan} onChange={(e) => setTglPerawatan(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} readOnly={isEditMode} style={{ ...inputStyle, width: 160, background: isEditMode ? '#f3f4f6' : '#fff', cursor: isEditMode ? 'not-allowed' : 'text' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={{ ...labelStyle, marginBottom: 0, whiteSpace: 'nowrap' }}>Jam :</label>
          <input type="time" value={jamRawat} onChange={(e) => setJamRawat(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} readOnly={isEditMode} style={{ ...inputStyle, width: 110, background: isEditMode ? '#f3f4f6' : '#fff', cursor: isEditMode ? 'not-allowed' : 'text' }} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24 }}>
        {/* Kiri — Keluhan (S), Pemeriksaan+Vital Sign (O) */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={labelStyle}>Keluhan</label>
            <TextareaSaran saran={saran.keluhan} value={keluhan} onChange={setKeluhan} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
          </div>

          <div>
            <label style={labelStyle}>Pemeriksaan</label>
            <TextareaSaran saran={saran.pemeriksaan} value={pemeriksaan} onChange={setPemeriksaan} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            <div>
              <label style={labelStyle}>Tensi</label>
              <TextareaSaran multiline={false} saran={saran.tensi} value={tensi} onChange={setTensi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} placeholder="120/80" maxLength={8} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Nadi</label>
              <TextareaSaran multiline={false} saran={saran.nadi} value={nadi} onChange={setNadi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={3} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Suhu</label>
              <TextareaSaran multiline={false} saran={saran.suhu_tubuh} value={suhuTubuh} onChange={setSuhuTubuh} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Respirasi</label>
              <TextareaSaran multiline={false} saran={saran.respirasi} value={respirasi} onChange={setRespirasi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={3} style={inputStyle} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
            <div>
              <label style={labelStyle}>SpO2</label>
              <TextareaSaran multiline={false} saran={saran.spo2} value={spo2} onChange={setSpo2} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={3} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>L.P. (cm)</label>
              <TextareaSaran multiline={false} saran={saran.lingkar_perut} value={lingkarPerut} onChange={setLingkarPerut} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>GCS</label>
              <TextareaSaran multiline={false} saran={saran.gcs} value={gcs} onChange={setGcs} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={10} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>BB (Kg)</label>
              <TextareaSaran multiline={false} saran={saran.berat} value={berat} onChange={setBerat} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>TB (cm)</label>
              <TextareaSaran multiline={false} saran={saran.tinggi} value={tinggi} onChange={setTinggi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={5} style={inputStyle} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            <div>
              <label style={labelStyle}>Kesadaran</label>
              <div style={{ position: 'relative' }}>
                <select value={kesadaran} onChange={(e) => setKesadaran(e.target.value)} onFocus={handleFieldFocus} onBlur={handleFieldBlur} style={selectStyle}>
                  {KESADARAN_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <StepperIcon />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Alergi</label>
              <TextareaSaran multiline={false} saran={saran.alergi} value={alergi} onChange={setAlergi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={80} style={inputStyle} />
            </div>
          </div>
        </div>

        {/* Kanan — Asesmen (A), Planning (P), Instruksi (I), Evaluasi (E) */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={labelStyle}>Asesmen</label>
            <TextareaSaran saran={saran.penilaian} value={penilaian} onChange={setPenilaian} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
          </div>

          <div>
            <label style={labelStyle}>Planning</label>
            <TextareaSaran saran={saran.rtl} value={rtl} onChange={setRtl} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
          </div>

          <div>
            <label style={labelStyle}>Instruksi/Implementasi</label>
            <TextareaSaran saran={saran.instruksi} value={instruksi} onChange={setInstruksi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={textareaStyle} />
          </div>

          <div>
            <label style={labelStyle}>Evaluasi</label>
            <TextareaSaran saran={saran.evaluasi} value={evaluasi} onChange={setEvaluasi} onFocus={handleFieldFocus} onBlur={handleFieldBlur} maxLength={2000} style={{ ...textareaStyle, minHeight: 50 }} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" onClick={handleSimpan} disabled={saving} style={actionBtn('#1AB1E5', saving)}>
          {saving ? 'Menyimpan...' : isEditMode ? 'Update SOAP/CPPT' : 'Simpan SOAP/CPPT'}
        </button>
        <button type="button" onClick={resetForm} style={actionBtn('#6b7280')}>Clear</button>
        <button type="button" onClick={copyDariTriase} disabled={loadingTriase || isEditMode} title={isEditMode ? 'Tidak tersedia saat mode edit' : 'Isi form dari data Triase IGD'} style={actionBtn('#6b7280', loadingTriase || isEditMode)}>
          {loadingTriase ? 'Memuat Triase...' : 'Copy dari Triase'}
        </button>
        {onRiwayat && (
          <button type="button" onClick={onRiwayat} style={actionBtn('#6b7280')}>Riwayat Pasien</button>
        )}
      </div>

      <ModalCariPegawai
        isOpen={showCariPetugas}
        onClose={() => setShowCariPetugas(false)}
        onSelect={(nik, nama) => {
          setPetugasNip(nik);
          setPetugasNama(nama);
        }}
      />
    </div>
  );
};
