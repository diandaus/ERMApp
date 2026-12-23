import React from 'react';
import Swal from 'sweetalert2';
import { localDateStr } from '../utils/date';
import { getCurrentUserNip, getCurrentPetugas } from '../utils/currentUser';
import { ModalCariPetugas } from './ModalCariPetugas';
import { buildPersetujuanUmumPdf, HAK_PASIEN, KEWAJIBAN_PASIEN } from '../utils/persetujuanUmumPdf';

// ModalPersetujuanUmum — Persetujuan Umum / General Consent (RM.4) per
// kunjungan. Dibuka dari menu No. Rawat (Pendaftaran > Persetujuan >
// Persetujuan Umum). Simpan → POST /api/persetujuan-umum (backend
// persetujuan_umum_handler.go): data inti ke tabel Khanza
// surat_persetujuan_umum, isian tambahan + tanda tangan ke erm_persetujuan_umum.
// Cetak mengikuti template resmi RS (RM.4 RSI Ibnu Sina Sigli).

const BERTINDAK_ATAS = ['Diri Sendiri', 'Suami', 'Istri', 'Anak', 'Ayah', 'Ibu', 'Saudara', 'Keponakan', 'Cucu', 'Kakek', 'Nenek', 'Kakak', 'Adik'];
const PENGOBATAN_KEPADA = ['Diri Sendiri', 'Suami', 'Istri', 'Anak', 'Ayah', 'Ibu', 'Saudara', 'Keponakan', 'Adik', 'Kakak', 'Orang Tua', '-'];

type Prefill = {
  no_rkm_medis: string; nm_pasien: string; jk: string; no_ktp: string; no_tlp: string; alamat: string;
  umur: string; tgl_lahir: string; tgl_registrasi: string; agama: string; p_jawab: string; hubunganpj: string; almt_pj: string;
  umur_tahun?: number; namakeluarga?: string; keluarga?: string; alamat_keluarga?: string;
};

type Props = { noRawat: string; onClose: () => void };

const tdLabel: React.CSSProperties = { display: 'block', fontSize: 11, color: '#374151', marginBottom: 4 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: 2, fontSize: 12, outline: 'none', background: '#fff' };
const judulSeksi: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: '#0B5149', margin: '4px 0 8px' };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));
const fmtTgl = (iso: string) => { const [y, m, d] = (iso || '').split('-'); return y && m && d ? `${d}/${m}/${y}` : ''; };
const kapital = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// ── Kotak tanda tangan (kanvas, mouse/sentuh/pena) ─────────────────────────
const KotakTtd: React.FC<{ onChange: (dataUrl: string) => void; bersihkanSignal: number }> = ({ onChange, bersihkanSignal }) => {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const gambar = React.useRef(false);
  const ada = React.useRef(false);
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ada.current = false;
    onChange('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bersihkanSignal]);
  const titik = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };
  return (
    <canvas
      ref={ref}
      width={520}
      height={180}
      style={{ width: '100%', height: 150, border: '1px dashed #9ca3af', background: '#fff', touchAction: 'none', cursor: 'crosshair', display: 'block' }}
      onPointerDown={(e) => {
        const ctx = e.currentTarget.getContext('2d'); if (!ctx) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        gambar.current = true;
        const p = titik(e);
        ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111827';
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
      }}
      onPointerMove={(e) => {
        if (!gambar.current) return;
        const ctx = e.currentTarget.getContext('2d'); if (!ctx) return;
        const p = titik(e);
        ctx.lineTo(p.x, p.y); ctx.stroke();
        ada.current = true;
      }}
      onPointerUp={(e) => {
        if (!gambar.current) return;
        gambar.current = false;
        if (ada.current) onChange(e.currentTarget.toDataURL('image/png'));
      }}
    />
  );
};

// IkonKamera — ikon kamera (badan: SVG dari user, + lingkaran lensa);
// warna mengikuti teks tombol.
const IkonKamera: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
    <path d="M3 16.8V9.2C3 8.0799 3 7.51984 3.21799 7.09202C3.40973 6.71569 3.71569 6.40973 4.09202 6.21799C4.51984 6 5.0799 6 6.2 6H7.25464C7.37758 6 7.43905 6 7.49576 5.9935C7.79166 5.95961 8.05705 5.79559 8.21969 5.54609C8.25086 5.49827 8.27836 5.44328 8.33333 5.33333C8.44329 5.11342 8.49827 5.00346 8.56062 4.90782C8.8859 4.40882 9.41668 4.08078 10.0085 4.01299C10.1219 4 10.2448 4 10.4907 4H13.5093C13.7552 4 13.8781 4 13.9915 4.01299C14.5833 4.08078 15.1141 4.40882 15.4394 4.90782C15.5017 5.00345 15.5567 5.11345 15.6667 5.33333C15.7216 5.44329 15.7491 5.49827 15.7803 5.54609C15.943 5.79559 16.2083 5.95961 16.5042 5.9935C16.561 6 16.6224 6 16.7454 6H17.8C18.9201 6 19.4802 6 19.908 6.21799C20.2843 6.40973 20.5903 6.71569 20.782 7.09202C21 7.51984 21 8.0799 21 9.2V16.8C21 17.9201 21 18.4802 20.782 18.908C20.5903 19.2843 20.2843 19.5903 19.908 19.782C19.4802 20 18.9201 20 17.8 20H6.2C5.0799 20 4.51984 20 4.09202 19.782C3.71569 19.5903 3.40973 19.2843 3.21799 18.908C3 18.4802 3 17.9201 3 16.8Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    {/* lensa — tidak ada di SVG yg ditempel (hanya badan kamera) */}
    <circle cx="12" cy="13" r="3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// kecilkanGambar — ubah sumber gambar (video/img) ke JPEG maks 1280px sisi
// terpanjang, kualitas 0.82, supaya ukuran unggah kecil.
const kecilkanGambar = (src: HTMLVideoElement | HTMLImageElement, w: number, h: number): string => {
  const skala = Math.min(1, 1280 / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * skala); cv.height = Math.round(h * skala);
  cv.getContext('2d')?.drawImage(src, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.82);
};

// ── Foto pernyataan (pengganti tanda tangan) ──────────────────────────────
// "Buka Kamera" = kamera perangkat langsung di halaman (getUserMedia, butuh
// HTTPS/localhost).
const AmbilFoto: React.FC<{ onAmbil: (dataUrl: string) => void }> = ({ onAmbil }) => {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [kameraAktif, setKameraAktif] = React.useState(false);

  const matikan = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setKameraAktif(false);
  };
  React.useEffect(() => () => matikan(), []);

  const bukaKamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      Swal.fire({ icon: 'info', title: 'Kamera tidak tersedia', text: 'Browser ini tidak mendukung kamera langsung.', confirmButtonColor: '#04C99E' });
      return;
    }
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      streamRef.current = st;
      setKameraAktif(true);
      setTimeout(() => { if (videoRef.current) { videoRef.current.srcObject = st; void videoRef.current.play(); } }, 0);
    } catch {
      Swal.fire({ icon: 'warning', title: 'Kamera tidak bisa dibuka', text: 'Izin kamera ditolak atau kamera sedang dipakai aplikasi lain. Izinkan akses kamera di browser lalu coba lagi.', confirmButtonColor: '#04C99E' });
    }
  };
  const jepret = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    onAmbil(kecilkanGambar(v, v.videoWidth, v.videoHeight));
    matikan();
  };

  return (
    <div>
      {kameraAktif ? (
        <div style={{ border: '1px solid #e5e7eb', background: '#111827', padding: 6 }}>
          <video ref={videoRef} playsInline muted style={{ width: '100%', maxHeight: 260, display: 'block', background: '#000' }} />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 6 }}>
            <button type="button" onClick={jepret} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px', border: 'none', background: '#04C99E', color: '#fff', borderRadius: 2, fontSize: 12, cursor: 'pointer' }}><IkonKamera /> Ambil Foto</button>
            <button type="button" onClick={matikan} style={{ padding: '6px 16px', border: '1px solid #d1d5db', background: '#fff', borderRadius: 2, fontSize: 12, cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={() => void bukaKamera()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', border: '1px solid #04C99E', background: '#fff', color: '#04B58E', borderRadius: 2, fontSize: 12, cursor: 'pointer' }}><IkonKamera /> Buka Kamera</button>
        </div>
      )}
    </div>
  );
};

// ---- Isi otomatis ----
const ada = (v?: string) => !!v && v.trim() !== '' && v.trim() !== '-';
const DIRI = (h: string) => /DIRI\s*SENDIRI/i.test(h);
// Penanggung jawab kunjungan (reg_periksa), kalau kosong pakai keluarga di data pasien.
const penanggung = (p: Prefill) => {
  if (ada(p.p_jawab) && !DIRI(p.hubunganpj) && p.p_jawab.trim().toUpperCase() !== p.nm_pasien.trim().toUpperCase())
    return {
      nama: p.p_jawab.trim(), hub: kapital(p.hubunganpj || ''),
      // almt_pj registrasi biasanya hanya jalan; pakai versi lengkap dari data pasien bila awalnya sama.
      alamat: !ada(p.almt_pj) || (p.alamat_keluarga || '').toUpperCase().startsWith(p.almt_pj.trim().toUpperCase())
        ? (p.alamat_keluarga || '') : p.almt_pj.trim(),
    };
  if (ada(p.namakeluarga) && !DIRI(p.keluarga || '') && p.namakeluarga!.trim().toUpperCase() !== p.nm_pasien.trim().toUpperCase())
    return { nama: p.namakeluarga!.trim(), hub: kapital(p.keluarga || ''), alamat: p.alamat_keluarga || '' };
  return null;
};
// Pasien yang menyatakan sendiri bila dewasa (>= 17 th); anak / bayi diwakili penanggung jawab.
const pasienDewasa = (p: Prefill) => {
  if (typeof p.umur_tahun === 'number' && p.tgl_lahir) return p.umur_tahun >= 17;
  const m = /^(\d+)\s*(Th)?/i.exec(p.umur || '');
  return !m || (!!m[2] && Number(m[1]) >= 17);
};
// Hubungan pembuat pernyataan → pasien dari sudut pandang pembuat ("pengobatan kepada").
const PENGOBATAN_DARI_HUB: Record<string, string> = {
  Ayah: 'Anak', Ibu: 'Anak', Kakek: '-', Nenek: '-', Suami: 'Istri', Istri: 'Suami', Anak: 'Orang Tua',
  Kakak: 'Adik', Adik: 'Kakak', Saudara: 'Saudara', Keponakan: '-', Cucu: '-',
};
const JK_DARI_HUB: Record<string, string> = { Ayah: 'L', Suami: 'L', Kakek: 'L', Ibu: 'P', Istri: 'P', Nenek: 'P' };

export const ModalPersetujuanUmum: React.FC<Props> = ({ noRawat, onClose }) => {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [prefill, setPrefill] = React.useState<Prefill | null>(null);
  const [noSurat, setNoSurat] = React.useState('');
  const [ttdLamaUrl, setTtdLamaUrl] = React.useState('');

  const [tanggal, setTanggal] = React.useState(localDateStr());
  const [pengobatanKepada, setPengobatanKepada] = React.useState('Diri Sendiri');
  const [bertindakAtas, setBertindakAtas] = React.useState('Diri Sendiri');
  const [namaPj, setNamaPj] = React.useState('');
  const [umurPj, setUmurPj] = React.useState('');
  const [noKtpPj, setNoKtpPj] = React.useState('');
  const [jkPj, setJkPj] = React.useState('');
  const [noTelp, setNoTelp] = React.useState('');
  const [alamatPj, setAlamatPj] = React.useState('');
  const [nilai, setNilai] = React.useState('');
  const [info, setInfo] = React.useState(['', '', '']);
  const [privasiNama, setPrivasiNama] = React.useState('');
  const [privasiAlamat, setPrivasiAlamat] = React.useState('');
  const [nip, setNip] = React.useState(getCurrentUserNip());
  const [namaPetugas, setNamaPetugas] = React.useState(getCurrentUserNip() ? getCurrentPetugas() : '');
  const [showCariPetugas, setShowCariPetugas] = React.useState(false);
  const [ttdBaru, setTtdBaru] = React.useState('');
  // Foto pernyataan: baru diambil (data URL) / tersimpan (URL) / minta hapus.
  const [fotoBaru, setFotoBaru] = React.useState('');
  const [fotoLamaUrl, setFotoLamaUrl] = React.useState('');
  const [hapusFoto, setHapusFoto] = React.useState(false);
  const [bersihkanTtd, setBersihkanTtd] = React.useState(0);
  const [membuatPdf, setMembuatPdf] = React.useState(false);

  const isiDariPasien = (p: Prefill) => {
    setBertindakAtas('Diri Sendiri'); setPengobatanKepada('Diri Sendiri');
    setNamaPj(p.nm_pasien); setUmurPj(p.umur); setNoKtpPj(ada(p.no_ktp) ? p.no_ktp : '');
    setJkPj(p.jk); setNoTelp(ada(p.no_tlp) ? p.no_tlp : ''); setAlamatPj(ada(p.alamat) ? p.alamat : '');
  };
  const isiDariPj = (p: Prefill) => {
    const pj = penanggung(p);
    if (!pj) { isiDariPasien(p); return; }
    const hub = BERTINDAK_ATAS.includes(pj.hub) ? pj.hub : 'Saudara';
    setBertindakAtas(hub);
    setPengobatanKepada(PENGOBATAN_DARI_HUB[hub] || '-');
    setNamaPj(pj.nama); setUmurPj(''); setNoKtpPj(''); setJkPj(JK_DARI_HUB[hub] || '');
    // No. telp keluarga di Khanza biasanya sama dgn no. telp pasien.
    setNoTelp(ada(p.no_tlp) ? p.no_tlp : '');
    setAlamatPj(ada(pj.alamat) ? pj.alamat : (ada(p.alamat) ? p.alamat : ''));
  };

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const muat = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/persetujuan-umum?no_rawat=${encodeURIComponent(noRawat)}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Gagal memuat data');
      setPrefill(d.prefill);
      if (d.surat) {
        const s = d.surat;
        setNoSurat(s.no_surat); setTanggal(s.tanggal || localDateStr());
        setPengobatanKepada(s.pengobatan_kepada); setBertindakAtas(s.bertindak_atas);
        setNamaPj(s.nama_pj); setUmurPj(s.umur_pj === '-' ? '' : s.umur_pj); setNoKtpPj(s.no_ktppj === '-' ? '' : s.no_ktppj);
        setJkPj(s.jkpj); setNoTelp(s.no_telp === '-' ? '' : s.no_telp); setAlamatPj(s.alamat_pj || '');
        setNilai(s.nilai_kepercayaan === '-' ? '' : s.nilai_kepercayaan);
        setInfo(Array.isArray(s.info_kepada) ? [0, 1, 2].map((i) => s.info_kepada[i] || '') : ['', '', '']);
        setPrivasiNama(s.privasi_nama || ''); setPrivasiAlamat(s.privasi_alamat || '');
        setNip(s.nip); setNamaPetugas(s.nama_petugas || s.nip);
        setTtdLamaUrl(s.ttd_url || '');
        setFotoLamaUrl(s.foto_url || ''); setHapusFoto(false);
      } else {
        // Belum ada surat: isi semua otomatis (kecuali Privasi).
        const p: Prefill = d.prefill;
        const pj = penanggung(p);
        if (pasienDewasa(p) || !pj) isiDariPasien(p); else isiDariPj(p);
        if (ada(p.tgl_registrasi)) setTanggal(p.tgl_registrasi);
        setNilai(ada(p.agama) ? p.agama : '');
        // Pelepasan informasi: keluarga/penanggung jawab yang tercatat.
        const daftar: string[] = [];
        const tambah = (nama?: string, hub?: string) => {
          if (!ada(nama) || DIRI(hub || '')) return;
          const t = `${nama!.trim()}${ada(hub) ? ` (${kapital(hub!)})` : ''}`;
          if (nama!.trim().toUpperCase() === p.nm_pasien.trim().toUpperCase()) return;
          if (!daftar.some((x) => x.toUpperCase().startsWith(nama!.trim().toUpperCase()))) daftar.push(t);
        };
        tambah(p.p_jawab, p.hubunganpj);
        tambah(p.namakeluarga, p.keluarga);
        setInfo([0, 1, 2].map((i) => daftar[i] || ''));
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Gagal memuat data', confirmButtonColor: '#04C99E' });
    } finally {
      setLoading(false);
    }
  }, [noRawat]);
  React.useEffect(() => { void muat(); }, [muat]);

  const simpan = async () => {
    if (!namaPj.trim()) { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Nama pembuat pernyataan wajib diisi', confirmButtonColor: '#04C99E' }); return; }
    if (jkPj !== 'L' && jkPj !== 'P') { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Jenis kelamin pembuat pernyataan wajib dipilih', confirmButtonColor: '#04C99E' }); return; }
    if (!nip) { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Petugas wajib dipilih', confirmButtonColor: '#04C99E' }); return; }
    const adaFoto = !!fotoBaru || (!!fotoLamaUrl && !hapusFoto);
    if (!ttdBaru && !ttdLamaUrl && !adaFoto) {
      const ok = await Swal.fire({ icon: 'question', title: 'Belum ada tanda tangan / foto', text: 'Simpan tanpa tanda tangan atau foto pasien/keluarga? Bisa ditambahkan nanti.', showCancelButton: true, confirmButtonText: 'Simpan', cancelButtonText: 'Kembali', confirmButtonColor: '#04C99E' });
      if (!ok.isConfirmed) return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/persetujuan-umum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_rawat: noRawat, tanggal, pengobatan_kepada: pengobatanKepada, nilai_kepercayaan: nilai,
          nama_pj: namaPj, umur_pj: umurPj, no_ktppj: noKtpPj, jkpj: jkPj, bertindak_atas: bertindakAtas,
          no_telp: noTelp, nip, alamat_pj: alamatPj, info_kepada: info, privasi_nama: privasiNama,
          privasi_alamat: privasiAlamat, ttd: ttdBaru,
          foto: fotoBaru, hapus_foto: hapusFoto && !fotoBaru,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Gagal menyimpan');
      await Swal.fire({ icon: 'success', title: 'Tersimpan', html: `No. Surat: <b>${esc(d.no_surat)}</b>`, timer: 1600, showConfirmButton: false });
      setTtdBaru(''); setFotoBaru(''); setHapusFoto(false);
      await muat();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Gagal menyimpan', confirmButtonColor: '#04C99E' });
    } finally {
      setSaving(false);
    }
  };

  // ── Preview PDF — file PDF (pdf-lib, utils/persetujuanUmumPdf.ts) dari isi
  // form saat ini (termasuk TTD/foto yg baru diambil & belum disimpan),
  // dibuka di tab baru tanpa menyimpan apa pun.
  const previewPdf = async () => {
    if (!prefill) return;
    const win = window.open('', '_blank');
    setMembuatPdf(true);
    try {
      const bytes = await buildPersetujuanUmumPdf({
        noSurat, noRawat, tanggal,
        pasien: { no_rkm_medis: prefill.no_rkm_medis, nm_pasien: prefill.nm_pasien, jk: prefill.jk, tgl_lahir: prefill.tgl_lahir },
        namaPj, alamatPj, bertindakAtas, infoKepada: info, nilai, privasiNama, privasiAlamat, namaPetugas, nipPetugas: nip,
        ttdSrc: ttdBaru || ttdLamaUrl,
        fotoSrc: fotoBaru || (fotoLamaUrl && !hapusFoto ? fotoLamaUrl : ''),
      });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      if (win) win.location.href = url; else window.open(url, '_blank');
    } catch (err) {
      win?.close();
      Swal.fire({ icon: 'error', title: 'Gagal membuat PDF', text: err instanceof Error ? err.message : 'Terjadi kesalahan', confirmButtonColor: '#04C99E' });
    } finally {
      setMembuatPdf(false);
    }
  };

  // ── Cetak (template RM.4 RSI Ibnu Sina Sigli) ───────────────────────────
  const cetak = async () => {
    if (!prefill) return;
    const w = window.open('', '_blank', 'width=900,height=1000');
    if (!w) return;
    let st = { nama_instansi: '', alamat: '', logo_url: '', kota_rs: '', kontak: '' };
    try { const r = await fetch('/api/admin/settings'); if (r.ok) st = await r.json(); } catch { /* tanpa kop lengkap */ }
    const logo = st.logo_url ? (st.logo_url.startsWith('/') ? `${window.location.origin}${st.logo_url}` : st.logo_url) : '';
    const ttd = ttdBaru || (ttdLamaUrl ? `${window.location.origin}${ttdLamaUrl}` : '');
    const foto = fotoBaru || (fotoLamaUrl && !hapusFoto ? `${window.location.origin}${fotoLamaUrl}` : '');
    const rs = st.nama_instansi || 'Rumah Sakit Islam Ibnu Sina Sigli';
    const kota = st.kota_rs || 'Sigli';
    const garis = (v: string) => (v ? esc(v) : '<span style="display:inline-block;min-width:260px;border-bottom:1px solid #000">&nbsp;</span>');
    const daftar = (items: string[]) => items.map((t, i) => `<li><span class="h">${String.fromCharCode(97 + i)}.</span>${t}</li>`).join('');
    const hak = HAK_PASIEN;
    const kewajiban = KEWAJIBAN_PASIEN;
    const p = prefill;
    const rsTeks = 'Rumah Sakit Islam Ibnu Sina Sigli';
    w.document.write(`<html><head><title>General Consent ${esc(noSurat || noRawat)}</title><style>
      @page { size: A4; margin: 12mm 14mm; }
      body { font-family: 'Times New Roman', Times, serif; font-size: 10.5pt; color: #000; line-height: 1.32; }
      .kop { display: flex; border: 1px solid #000; }
      .kop .kiri { flex: 1.1; display: flex; gap: 8px; align-items: center; padding: 6px 8px; border-right: 1px solid #000; }
      .kop .kanan { flex: 1; padding: 6px 8px; font-size: 9.5pt; }
      .kop .kanan td { padding: 2px 4px; vertical-align: top; }
      .judul { border: 1px solid #000; border-top: none; text-align: center; font-weight: bold; padding: 4px; letter-spacing: .5px; }
      .rm { text-align: right; font-size: 9pt; margin-bottom: 4px; }
      h4 { margin: 8px 0 3px; font-size: 10.5pt; }
      ol, ul { list-style: none; margin: 0; padding-left: 16px; }
      li { position: relative; padding-left: 16px; margin: 1px 0; text-align: justify; }
      li .h { position: absolute; left: 0; }
      .identitas td { padding: 1px 4px; vertical-align: top; }
      table.ttd { width: 62%; border-collapse: collapse; margin-top: 8px; }
      table.ttd td { border: 1px solid #000; padding: 4px 6px; vertical-align: top; width: 50%; }
      .ttdimg { height: 64px; display: flex; align-items: center; justify-content: center; }
      .ttdimg img { max-height: 62px; max-width: 100%; }
      .pecah { page-break-before: always; }
    </style></head><body>
      <div class="rm">RM. 4</div>
      <div class="kop">
        <div class="kiri">${logo ? `<img src="${logo}" width="54" height="54" />` : ''}<div><div style="font-weight:bold;font-size:12pt">${esc(rs).toUpperCase()}</div><div style="font-size:8.5pt">${esc(st.alamat)}${st.kontak ? `<br/>${esc(st.kontak)}` : ''}</div></div></div>
        <div class="kanan"><table>
          <tr><td>No. Rekam Medis</td><td>: <b>${esc(p.no_rkm_medis)}</b></td></tr>
          <tr><td>Nama Lengkap</td><td>: ${esc(p.nm_pasien)} &nbsp; (${esc(p.jk)})</td></tr>
          <tr><td>Tanggal Lahir</td><td>: ${esc(fmtTgl(p.tgl_lahir))}</td></tr>
        </table></div>
      </div>
      <div class="judul">PERSETUJUAN UMUM / GENERAL CONSENT</div>
      <h4>A. PASIEN ATAU KELUARGA HARUS MEMBACA, MEMAHAMI DAN MENGISI INFORMASI BERIKUT</h4>
      <div>Yang bertanda tangan di bawah ini :</div>
      <table class="identitas" style="margin-left:14px">
        <tr><td style="width:120px">Nama</td><td>: ${esc(namaPj)}</td></tr>
        <tr><td>Alamat</td><td>: ${esc(alamatPj)}</td></tr>
        <tr><td>Hubungan Keluarga</td><td>: ${esc(bertindakAtas)}</td></tr>
      </table>
      <div style="margin-top:4px">Selaku pasien atau keluarga dengan ini menyatakan persetujuan sebagai berikut :</div>

      <h4>1. PERSETUJUAN UNTUK PERAWATAN DAN PENGOBATAN</h4>
      <ol>${daftar([
        `Saya menyetujui untuk perawatan di ${rsTeks} sebagai pasien rawat jalan / rawat inap tergantung pada kebutuhan medis, pengobatan dapat meliputi pemeriksaan x-ray / radiology, laboratorium, dan prosedur tindakan medis, seperti pemasangan infus dan penyuntikan obat.`,
        `Persetujuan yang saya berikan tidak termasuk persetujuan untuk prosedur tindakan operasi atau tindakan yang mempunyai resiko tinggi. Jika saya memutuskan untuk menghentikan perawatan medis untuk diri saya sendiri dan saya memahami, menyadari bahwa ${rsTeks} atau dokter tidak bertanggung jawab atas hasil yang merugikan saya.`,
      ])}</ol>

      <h4>2. PERSETUJUAN PELEPASAN INFORMASI</h4>
      <ol>${daftar([
        `Saya memahami bahwa pihak ${rsTeks} akan menjamin kerahasiaannya informasi yang ada di dalam diri saya, termasuk diagnosis, hasil laboratorium dan hasil tes diagnostic yang akan digunakan untuk perawatan medis.`,
        `Saya memberi wewenang kepada ${rsTeks} untuk memberikan informasi tentang diagnosis, hasil pelayanan dan pengobatan bila diperlukan untuk proses klaim asuransi, perusahaan atau lembaga pemerintah tapi tidak terbatas termasuk jasa raharja dan BPJS.`,
        `Saya memberi wewenang kepada ${rsTeks} untuk memberikan informasi tentang diagnosis, hasil pelayanan dan pengobatan saya atau anggota keluarga saya kepada :<br/>1. ${garis(info[0])}<br/>2. ${garis(info[1])}<br/>3. ${garis(info[2])}`,
      ])}</ol>

      <h4>3. HAK DAN TANGGUNG JAWAB PASIEN</h4>
      <ol>${daftar(hak)}</ol>

      <h4 class="pecah">4. KEWAJIBAN PASIEN</h4>
      <ol>${daftar(kewajiban)}</ol>

      <h4>5. BARANG BERHARGA MILIK PASIEN</h4>
      <ol>${daftar([
        'Saya telah memahami bahwa rumah sakit tidak bertanggung jawab atas semua kehilangan barang-barang milik saya dan saya pribadi bertanggung jawab atas barang-barang berharga yang saya miliki termasuk namun tidak terbatas pada uang, perhiasan, buku cek, kartu kredit, handphone, atau barang lainnya. Dan apabila saya membutuhkan maka saya dapat menitipkan barang-barang tersebut kepada rumah sakit.',
        'Saya juga mengerti bahwa saya harus memberitahu/menitipkan pada RS jika saya memiliki gigi palsu, kacamata, lensa kontak, prosthesis atau barang lainnya yang saya butuhkan untuk diamankan.',
      ])}</ol>

      <h4>6. NILAI-NILAI DAN KEYAKINAN PASIEN</h4>
      <ol>${daftar([`Saya menganut nilai-nilai dan keyakinan: ${garis(nilai)}`])}</ol>

      <h4>7. INFORMASI RAWAT INAP</h4>
      <ol>${daftar([
        `Saya akan mematuhi aturan yang sudah ditetapkan ${rsTeks}.`,
        `Saya telah menerima informasi tentang peraturan yang berlaku oleh ${rsTeks}, beserta keluarga dan bersedia untuk mematuhi semua aturan rumah sakit.`,
      ])}</ol>

      <h4>8. PRIVASI</h4>
      <div style="padding-left:16px;text-align:justify">Saya mengijinkan atau tidak mengijinkan ${rsTeks} memberi izin bagi keluarga dan handai taulan serta orang-orang yang akan membesuk saya.<br/>
        "Saya tidak mengijinkan atas :
        <table class="identitas" style="margin-left:24px"><tr><td style="width:70px">Nama</td><td>: ${garis(privasiNama)}</td></tr><tr><td>Alamat</td><td>: ${garis(privasiAlamat)}</td></tr></table>
      </div>

      <h4>9. INFORMASI BIAYA</h4>
      <div style="padding-left:16px">Saya memahami tentang informasi biaya pengobatan atau tindakan lainnya yang dijelaskan oleh petugas ${rsTeks}.</div>

      <div style="text-align:center;font-weight:bold;margin-top:10px">TANDA TANGAN</div>
      <div>Dengan tanda tangan saya di bawah, saya menyatakan bahwa telah membaca dan memahami semua prosedur di atas pada persetujuan umum/General Consent.</div>
      <table class="ttd">
        <tr><td>Petugas RSI Ibnu Sina Sigli</td><td>${esc(kota)}, ${esc(fmtTgl(tanggal))}<br/>Pasien / Keluarga</td></tr>
        <tr><td><div class="ttdimg"></div></td><td><div class="ttdimg">${ttd ? `<img src="${ttd}" />` : foto ? '<span style="font-size:9pt;font-style:italic">(dengan foto pernyataan — terlampir)</span>' : ''}</div></td></tr>
        <tr><td style="text-align:center">${esc(namaPetugas)}</td><td style="text-align:center">${esc(namaPj)}</td></tr>
        <tr><td></td><td style="text-align:center">(Keluarga / Pasien &gt; 18 tahun)</td></tr>
      </table>
      ${foto ? `<div style="margin-top:10px"><div style="font-weight:bold;font-size:10pt">Foto Pernyataan Pasien / Keluarga</div><img src="${foto}" style="max-width:9cm;max-height:7cm;border:1px solid #999;margin-top:4px" /></div>` : ''}
      <div style="font-size:8pt;color:#555;margin-top:6px">No. Surat: ${esc(noSurat)} · No. Rawat: ${esc(noRawat)}</div>
    </body></html>`);
    w.document.close();
    w.focus();
    w.onload = () => w.print();
  };

  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '64px 16px 16px' }}
        onClick={onClose}
      >
        <div
          style={{ background: '#fff', borderRadius: 0, width: 'min(1000px, 100%)', maxHeight: 'calc(100vh - 80px)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
              Persetujuan Umum / General Consent
              {noSurat && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 500, color: '#04B58E', background: '#EBFAED', padding: '2px 8px', borderRadius: 2 }}>{noSurat}</span>}
            </span>
            <button type="button" onClick={onClose} title="Tutup" style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 20, lineHeight: 1, color: '#6b7280' }}>&times;</button>
          </div>

          {/* Body */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, minHeight: 0 }}>
            {loading || !prefill ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>Memuat...</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Identitas pasien */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: '8px 12px', background: '#F4FBF8', border: '1px solid #d1fae5', fontSize: 12 }}>
                  <span>No. RM: <b>{prefill.no_rkm_medis}</b></span>
                  <span>Nama: <b>{prefill.nm_pasien}</b> ({prefill.jk})</span>
                  <span>Tgl. Lahir: <b>{fmtTgl(prefill.tgl_lahir)}</b></span>
                  <span>No. Rawat: <b>{noRawat}</b></span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                  {/* KIRI */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={judulSeksi}>A. Pembuat Pernyataan</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" onClick={() => isiDariPasien(prefill)} style={{ padding: '5px 10px', border: '1px solid #04C99E', background: '#fff', color: '#04B58E', borderRadius: 2, fontSize: 11, cursor: 'pointer' }}>Isi dari data Pasien</button>
                      <button type="button" onClick={() => isiDariPj(prefill)} style={{ padding: '5px 10px', border: '1px solid #04C99E', background: '#fff', color: '#04B58E', borderRadius: 2, fontSize: 11, cursor: 'pointer' }}>Isi dari Penanggung Jawab</button>
                    </div>
                    <div><label style={tdLabel}>Nama *</label><input style={inp} value={namaPj} onChange={(e) => setNamaPj(e.target.value)} maxLength={50} /></div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      <div><label style={tdLabel}>Umur</label><input style={inp} value={umurPj} onChange={(e) => setUmurPj(e.target.value)} maxLength={7} placeholder="mis. 35 Th" /></div>
                      <div><label style={tdLabel}>J.K. *</label>
                        <select style={inp} value={jkPj} onChange={(e) => setJkPj(e.target.value)}><option value="">-</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select>
                      </div>
                      <div><label style={tdLabel}>No. Telp</label><input style={inp} value={noTelp} onChange={(e) => setNoTelp(e.target.value)} maxLength={30} /></div>
                    </div>
                    <div><label style={tdLabel}>No. KTP</label><input style={inp} value={noKtpPj} onChange={(e) => setNoKtpPj(e.target.value)} maxLength={20} /></div>
                    <div><label style={tdLabel}>Alamat</label><input style={inp} value={alamatPj} onChange={(e) => setAlamatPj(e.target.value)} maxLength={200} /></div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div><label style={tdLabel}>Hubungan Keluarga (bertindak atas) *</label>
                        <select style={inp} value={bertindakAtas} onChange={(e) => setBertindakAtas(e.target.value)}>{BERTINDAK_ATAS.map((v) => <option key={v} value={v}>{v}</option>)}</select>
                      </div>
                      <div><label style={tdLabel}>Pengobatan kepada *</label>
                        <select style={inp} value={pengobatanKepada} onChange={(e) => setPengobatanKepada(e.target.value)}>{PENGOBATAN_KEPADA.map((v) => <option key={v} value={v}>{v}</option>)}</select>
                      </div>
                    </div>

                    <div style={judulSeksi}>2c. Pelepasan informasi kepada</div>
                    {[0, 1, 2].map((i) => (
                      <input key={i} style={inp} value={info[i]} placeholder={`${i + 1}. Nama / hubungan`} maxLength={100}
                        onChange={(e) => setInfo((p) => p.map((v, j) => (j === i ? e.target.value : v)))} />
                    ))}

                    <div style={judulSeksi}>6. Nilai-nilai & keyakinan pasien</div>
                    <input style={inp} value={nilai} onChange={(e) => setNilai(e.target.value)} maxLength={50} placeholder="mis. ISLAM" />

                    <div style={judulSeksi}>8. Privasi — tidak mengijinkan dikunjungi oleh</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <input style={inp} value={privasiNama} onChange={(e) => setPrivasiNama(e.target.value)} placeholder="Nama (kosong = tidak ada)" maxLength={100} />
                      <input style={inp} value={privasiAlamat} onChange={(e) => setPrivasiAlamat(e.target.value)} placeholder="Alamat" maxLength={200} />
                    </div>
                  </div>

                  {/* KANAN */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={judulSeksi}>Pengesahan</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 8 }}>
                      <div><label style={tdLabel}>Tanggal</label><input type="date" style={inp} value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></div>
                      <div><label style={tdLabel}>Petugas RS *</label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input style={{ ...inp, background: '#f9fafb' }} value={namaPetugas || ''} readOnly placeholder="Pilih petugas" />
                          <button type="button" onClick={() => setShowCariPetugas(true)} style={{ padding: '0 10px', border: '1px solid #04C99E', background: '#04C99E', color: '#fff', borderRadius: 2, fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap' }}>Pilih</button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label style={tdLabel}>Tanda tangan Pasien / Keluarga {ttdLamaUrl && !ttdBaru ? '(tersimpan — gambar ulang untuk mengganti)' : ''}</label>
                      {ttdLamaUrl && !ttdBaru && (
                        <div style={{ border: '1px solid #e5e7eb', padding: 6, marginBottom: 6, textAlign: 'center' }}>
                          <img src={ttdLamaUrl} alt="Tanda tangan tersimpan" style={{ maxHeight: 80, maxWidth: '100%' }} />
                        </div>
                      )}
                      <KotakTtd onChange={setTtdBaru} bersihkanSignal={bersihkanTtd} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                        <span style={{ fontSize: 11, color: '#6b7280' }}>Tanda tangan dgn jari / pena / mouse di kotak di atas.</span>
                        <button type="button" onClick={() => setBersihkanTtd((n) => n + 1)} style={{ padding: '3px 10px', border: '1px solid #d1d5db', background: '#fff', borderRadius: 2, fontSize: 11, cursor: 'pointer' }}>Hapus coretan</button>
                      </div>
                    </div>

                    <div>
                      <label style={tdLabel}>Foto pernyataan — bila pasien/keluarga <b>tidak bisa tanda tangan</b> (mis. foto memegang formulir / cap jempol)</label>
                      {(fotoBaru || (fotoLamaUrl && !hapusFoto)) && (
                        <div style={{ border: '1px solid #e5e7eb', padding: 6, marginBottom: 6, textAlign: 'center' }}>
                          <img src={fotoBaru || fotoLamaUrl} alt="Foto pernyataan" style={{ maxHeight: 180, maxWidth: '100%' }} />
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                            <span style={{ fontSize: 11, color: '#6b7280' }}>{fotoBaru ? 'Foto baru — tersimpan saat Simpan/Perbarui' : 'Foto tersimpan'}</span>
                            <button type="button" onClick={() => { if (fotoBaru) setFotoBaru(''); else setHapusFoto(true); }}
                              style={{ padding: '3px 10px', border: '1px solid #ef4444', background: '#fff', color: '#ef4444', borderRadius: 2, fontSize: 11, cursor: 'pointer' }}>Hapus foto</button>
                          </div>
                        </div>
                      )}
                      {hapusFoto && !fotoBaru && <div style={{ fontSize: 11, color: '#b91c1c', marginBottom: 6 }}>Foto lama akan dihapus saat Perbarui.</div>}
                      <AmbilFoto onAmbil={(d) => { setFotoBaru(d); setHapusFoto(false); }} />
                    </div>

                    <div style={{ fontSize: 11, color: '#4b5563', background: '#f9fafb', border: '1px solid #e5e7eb', padding: '8px 10px', lineHeight: 1.6 }}>
                      Isi lengkap pernyataan (1. Perawatan & Pengobatan, 2. Pelepasan Informasi, 3. Hak, 4. Kewajiban,
                      5. Barang Berharga, 7. Informasi Rawat Inap, 9. Informasi Biaya) tercetak sesuai template resmi RS (RM.4).
                      Pastikan pasien/keluarga sudah membaca & memahami sebelum menandatangani.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', gap: 8, flexShrink: 0 }}>
            <button type="button" onClick={onClose} style={{ padding: '8px 14px', borderRadius: 0, border: '1px solid #d1d5db', background: '#fff', color: '#374151', cursor: 'pointer', fontSize: 12 }}>Tutup</button>
            <button type="button" onClick={() => void previewPdf()} disabled={loading || membuatPdf}
              title="Lihat file PDF dari isi form saat ini (tanpa menyimpan)"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 0, border: '1px solid #EA580C', background: '#fff', color: '#EA580C', cursor: loading || membuatPdf ? 'default' : 'pointer', fontSize: 12, opacity: loading || membuatPdf ? 0.6 : 1 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
              {membuatPdf ? 'Membuat PDF...' : 'Preview PDF'}
            </button>
            <button type="button" onClick={() => void cetak()} disabled={loading || !noSurat}
              title={noSurat ? 'Cetak General Consent' : 'Simpan dulu sebelum mencetak'}
              style={{ padding: '8px 14px', borderRadius: 0, border: '1px solid #2563eb', background: '#fff', color: '#2563eb', cursor: loading || !noSurat ? 'default' : 'pointer', fontSize: 12, opacity: loading || !noSurat ? 0.5 : 1 }}>
              Cetak
            </button>
            <button type="button" onClick={() => void simpan()} disabled={saving || loading}
              style={{ padding: '8px 14px', borderRadius: 0, border: '1px solid #04C99E', background: '#04C99E', color: '#fff', cursor: saving ? 'default' : 'pointer', fontSize: 12, opacity: saving ? 0.7 : 1 }}>
              {saving ? 'Menyimpan...' : noSurat ? 'Perbarui' : 'Simpan'}
            </button>
          </div>
        </div>
      </div>

      <ModalCariPetugas
        isOpen={showCariPetugas}
        onClose={() => setShowCariPetugas(false)}
        onSelect={(n, nama) => { setNip(n); setNamaPetugas(nama); setShowCariPetugas(false); }}
      />
    </>
  );
};
