import React from 'react';
import Swal from 'sweetalert2';
import { localDateStr } from '../utils/date';
import { TextareaSaran } from './TextareaSaran';

type Pasien = {
  no_rkm_medis: string;
  nm_pasien: string;
  jk: string;
  alamat: string;
  tgl_lahir: string;
  no_ktp?: string;
  tmp_lahir?: string;
  nm_ibu?: string;
  gol_darah?: string;
  pekerjaan?: string;
  stts_nikah?: string;
  agama?: string;
  tgl_daftar?: string;
  no_tlp?: string;
  umur?: string;
  pnd?: string;
  keluarga?: string;
  namakeluarga?: string;
  png_jawab?: string;
  no_peserta?: string;
  pekerjaanpj?: string;
  alamatpj?: string;
  nip?: string;
  email?: string;
  cacat_fisik?: string;
  status?: string;
};

interface ModalCariPasienProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (pasien: Pasien) => void;
}

// Isian awal wilayah Alamat Pasien & Alamat P.J. utk pasien BARU — lokasi RS (Kab. Pidie,
// Aceh), supaya petugas tidak mengetik ulang; tetap bisa diubah. Saat
// mengedit pasien lama TIDAK dipakai (alamat lama tidak ditimpa).
const DEFAULT_KABUPATEN = 'PIDIE';
const DEFAULT_PROPINSI = 'ACEH';

// esc — escape nilai (dari web servis luar / input) sebelum masuk HTML popup.
const esc = (v: unknown) => String(v ?? '-').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

// ── Wilayah berjenjang ────────────────────────────────────────────────────
type RefWilayah = { kode: string; nama: string };
const ambilRef = (induk: string): Promise<RefWilayah[]> =>
  fetch(`/api/wilayah/ref?induk=${encodeURIComponent(induk)}`)
    .then((r) => (r.ok ? r.json() : { list: [] }))
    .then((d) => (Array.isArray(d.list) ? d.list : []))
    .catch(() => []);
const cariKode = (list: RefWilayah[], nama: string) =>
  list.find((x) => x.nama === nama.trim().toUpperCase())?.kode || '';

// useWilayahBerjenjang — pilihan wilayah BERJENJANG dari referensi resmi Kemendagri (tabel
// erm_wilayah, backend wilayah_kemendagri_handler.go): Propinsi →
// Kabupaten/Kota → Kecamatan → Kelurahan/Desa, dicocokkan berdasarkan NAMA
// yg terisi. Bila nama tak ditemukan di data resmi, Kecamatan/Kelurahan
// memakai cadangan dari riwayat pasien RS (wilayah_saran_handler.go).
// Semua kolom tetap bisa diketik bebas.
function useWilayahBerjenjang(aktif: boolean, propinsi: string, kabupaten: string, kecamatan: string, kelurahan = '') {
  const [refProp, setRefProp] = React.useState<RefWilayah[]>([]);
  const [refKab, setRefKab] = React.useState<RefWilayah[]>([]);
  const [refKec, setRefKec] = React.useState<RefWilayah[]>([]);
  const [refKel, setRefKel] = React.useState<RefWilayah[]>([]);
  const kodeProp = cariKode(refProp, propinsi);
  const kodeKab = cariKode(refKab, kabupaten);
  const kodeKec = cariKode(refKec, kecamatan);

  React.useEffect(() => {
    if (!aktif || refProp.length) return;
    ambilRef('').then(setRefProp);
  }, [aktif, refProp.length]);
  React.useEffect(() => {
    if (!kodeProp) { setRefKab([]); return; }
    let batal = false;
    ambilRef(kodeProp).then((l) => { if (!batal) setRefKab(l); });
    return () => { batal = true; };
  }, [kodeProp]);
  React.useEffect(() => {
    if (!kodeKab) { setRefKec([]); return; }
    let batal = false;
    ambilRef(kodeKab).then((l) => { if (!batal) setRefKec(l); });
    return () => { batal = true; };
  }, [kodeKab]);
  React.useEffect(() => {
    if (!kodeKec) { setRefKel([]); return; }
    let batal = false;
    ambilRef(kodeKec).then((l) => { if (!batal) setRefKel(l); });
    return () => { batal = true; };
  }, [kodeKec]);

  // Cadangan riwayat pasien — hanya dipakai bila wilayah induk tidak
  // ditemukan di data resmi (mis. nama kabupaten lama/berbeda ejaan).
  const [riwayatKec, setRiwayatKec] = React.useState<string[]>([]);
  const [riwayatKel, setRiwayatKel] = React.useState<string[]>([]);
  React.useEffect(() => {
    const kab = kabupaten.trim();
    if (!kab || kodeKab) { setRiwayatKec([]); return; }
    let batal = false;
    const t = setTimeout(() => {
      fetch(`/api/wilayah/kecamatan?kabupaten=${encodeURIComponent(kab)}&propinsi=${encodeURIComponent(propinsi.trim())}`)
        .then((r) => (r.ok ? r.json() : { list: [] }))
        .then((d) => { if (!batal) setRiwayatKec(Array.isArray(d.list) ? d.list : []); })
        .catch(() => { if (!batal) setRiwayatKec([]); });
    }, 300);
    return () => { batal = true; clearTimeout(t); };
  }, [kabupaten, propinsi, kodeKab]);
  React.useEffect(() => {
    const kec = kecamatan.trim();
    if (!kec || kodeKec) { setRiwayatKel([]); return; }
    let batal = false;
    const t = setTimeout(() => {
      fetch(`/api/wilayah/kelurahan?kecamatan=${encodeURIComponent(kec)}&kabupaten=${encodeURIComponent(kabupaten.trim())}`)
        .then((r) => (r.ok ? r.json() : { list: [] }))
        .then((d) => { if (!batal) setRiwayatKel(Array.isArray(d.list) ? d.list : []); })
        .catch(() => { if (!batal) setRiwayatKel([]); });
    }, 300);
    return () => { batal = true; clearTimeout(t); };
  }, [kecamatan, kabupaten, kodeKec]);

  const saranPropinsi = refProp.map((x) => x.nama);
  const saranKabupaten = refKab.map((x) => x.nama);
  const saranKecamatan = kodeKab ? refKec.map((x) => x.nama) : riwayatKec;
  const saranKelurahan = kodeKec ? refKel.map((x) => x.nama) : riwayatKel;
  // Kode Kemendagri wilayah terpilih (kosong bila nama tak ada di data resmi).
  const kode = { prop: kodeProp, kab: kodeKab, kec: kodeKec, desa: cariKode(refKel, kelurahan) };
  return { saranPropinsi, saranKabupaten, saranKecamatan, saranKelurahan, kode };
}

// StepperIcon — pengganti panah dropdown native pada <select> (tosca),
// sama dgn StepperIcon di ModalRegistrasi.tsx.
const StepperIcon: React.FC = () => (
  <div style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, borderRadius: 2, background: '#04C99E', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 8.5 12 3.5 7 8.5"></polyline>
      <polyline points="7 15.5 12 20.5 17 15.5"></polyline>
    </svg>
  </div>
);

export const ModalCariPasien: React.FC<ModalCariPasienProps> = ({ isOpen, onClose, onSelect }) => {
  // Tab state
  const [activeTab, setActiveTab] = React.useState<'input' | 'data'>('input');

  // Search pasien states (for Data Pasien tab)
  const [pasienList, setPasienList] = React.useState<Pasien[]>([]);
  const [searchPasien, setSearchPasien] = React.useState<string>('');
  const [loadingPasien, setLoadingPasien] = React.useState<boolean>(false);
  const [selectedPasien, setSelectedPasien] = React.useState<Pasien | null>(null);
  const [openDropdownNoRM, setOpenDropdownNoRM] = React.useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = React.useState<{ top: number; left: number; alignBottom: boolean } | null>(null);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  // Input Pasien form states
  const [noRkmMedis, setNoRkmMedis] = React.useState<string>('');
  const [autoNoRM, setAutoNoRM] = React.useState<boolean>(true);
  // No. RM berikutnya ditampilkan LANGSUNG (spt Khanza desktop), bukan
  // "Auto generate" — GET /api/pasien/no-rm-berikutnya (set_no_rkm_medis+1).
  // rmRefresh dinaikkan tombol "Baru" supaya nomor diambil ulang.
  const [rmRefresh, setRmRefresh] = React.useState(0);
  React.useEffect(() => {
    if (!isOpen || !autoNoRM) return;
    let batal = false;
    fetch('/api/pasien/no-rm-berikutnya')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!batal && d?.no_rkm_medis) setNoRkmMedis(d.no_rkm_medis); })
      .catch(() => { /* tetap kosong → placeholder "Auto generate" */ });
    return () => { batal = true; };
  }, [isOpen, autoNoRM, rmRefresh]);
  const [nmPasien, setNmPasien] = React.useState<string>('');
  const [jk, setJk] = React.useState<string>('');
  const [golDarah, setGolDarah] = React.useState<string>('-');
  const [tmpLahir, setTmpLahir] = React.useState<string>('');
  const [tglLahir, setTglLahir] = React.useState<string>('');
  const [pendidikan, setPendidikan] = React.useState<string>('-');
  const [namaIbu, setNamaIbu] = React.useState<string>('');
  const [pngJawab, setPngJawab] = React.useState<string>('DIRI SENDIRI');
  const [namaPJ, setNamaPJ] = React.useState<string>('');
  const [pekerjaanPJ, setPekerjaanPJ] = React.useState<string>('');
  const [sukuBangsa, setSukuBangsa] = React.useState<string>('');
  const [bahasaDipakai, setBahasaDipakai] = React.useState<string>('');
  const [cacatFisik, setCacatFisik] = React.useState<string>('');

  const [agama, setAgama] = React.useState<string>('ISLAM');
  const [sttsNikah, setSttsNikah] = React.useState<string>('MENIKAH');
  const [askes, setAskes] = React.useState<string>('-');
  const [asuransi, setAsuransi] = React.useState<string>('-');
  const [noPeserta, setNoPeserta] = React.useState<string>('');
  const [email, setEmail] = React.useState<string>('');
  const [noTelp, setNoTelp] = React.useState<string>('');
  const [pertamaDaftar, setPertamaDaftar] = React.useState<string>(localDateStr());
  const [pekerjaan, setPekerjaan] = React.useState<string>('');
  const [noKTP, setNoKTP] = React.useState<string>('');
  const [alamatPasien, setAlamatPasien] = React.useState<string>('');
  const [kelurahan, setKelurahan] = React.useState<string>('');
  const [kecamatan, setKecamatan] = React.useState<string>('');
  const [kabupaten, setKabupaten] = React.useState<string>(DEFAULT_KABUPATEN);
  const [propinsi, setPropinsi] = React.useState<string>(DEFAULT_PROPINSI);
  const [alamatPJ, setAlamatPJ] = React.useState<string>('');
  const [kelurahanPJ, setKelurahanPJ] = React.useState<string>('');
  const [kecamatanPJ, setKecamatanPJ] = React.useState<string>('');
  const [kabupatenPJ, setKabupatenPJ] = React.useState<string>(DEFAULT_KABUPATEN);
  const [propinsiPJ, setPropinsiPJ] = React.useState<string>(DEFAULT_PROPINSI);
  const [instansiPasien, setInstansiPasien] = React.useState<string>('');
  const [nipNRP, setNipNRP] = React.useState<string>('');
  const [savingPasien, setSavingPasien] = React.useState(false);
  // No. RM pasien yg sedang DIEDIT (null = input pasien baru). Simpan →
  // PUT /api/pendaftaran/pasien/:no_rkm_medis (data lama diperbarui).
  const [modeEdit, setModeEdit] = React.useState<string | null>(null);
  // ☑ Alamat P.J. sama dgn alamat pasien — disalin & ikut berubah.
  const [samaAlamat, setSamaAlamat] = React.useState(false);
  React.useEffect(() => {
    if (!samaAlamat) return;
    setAlamatPJ(alamatPasien); setKelurahanPJ(kelurahan); setKecamatanPJ(kecamatan);
    setKabupatenPJ(kabupaten); setPropinsiPJ(propinsi);
  }, [samaAlamat, alamatPasien, kelurahan, kecamatan, kabupaten, propinsi]);
  // kosongkanIsian — kembalikan SEMUA isian form ke nilai awal (wilayah
  // default ACEH/PIDIE), TANPA mengubah No. RM & mode (baru/edit). Dipakai
  // tombol "Bersihkan" (tetap di mode yg sama) dan "Baru".
  const kosongkanIsian = () => {
    setSamaAlamat(false);
    setNmPasien('');
    setJk('');
    setGolDarah('-');
    setTmpLahir('');
    setTglLahir('');
    setPendidikan('-');
    setNamaIbu('');
    setPngJawab('DIRI SENDIRI');
    setNamaPJ('');
    setPekerjaanPJ('');
    setSukuBangsa('');
    setBahasaDipakai('');
    setCacatFisik('');
    setAgama('ISLAM');
    setSttsNikah('MENIKAH');
    setAskes('-');
    setAsuransi('-');
    setNoPeserta('');
    setEmail('');
    setNoTelp('');
    setPertamaDaftar(localDateStr());
    setPekerjaan('');
    setNoKTP('');
    setAlamatPasien('');
    setKelurahan('');
    setKecamatan('');
    setKabupaten(DEFAULT_KABUPATEN);
    setPropinsi(DEFAULT_PROPINSI);
    setAlamatPJ('');
    setKelurahanPJ('');
    setKecamatanPJ('');
    setKabupatenPJ(DEFAULT_KABUPATEN);
    setPropinsiPJ(DEFAULT_PROPINSI);
    setInstansiPasien('');
    setNipNRP('');
  };

  // Png. Jawab DIRI SENDIRI → Nama & Pekerjaan P.J. = data pasien sendiri.
  React.useEffect(() => {
    if (pngJawab !== 'DIRI SENDIRI') return;
    setNamaPJ(nmPasien.toUpperCase());
    setPekerjaanPJ(pekerjaan);
  }, [pngJawab, nmPasien, pekerjaan]);

  // Pilihan wilayah berjenjang (Kemendagri) — Alamat Pasien & Alamat P.J.
  const wilayahPasien = useWilayahBerjenjang(isOpen, propinsi, kabupaten, kecamatan, kelurahan);
  const wilayahPJ = useWilayahBerjenjang(isOpen, propinsiPJ, kabupatenPJ, kecamatanPJ);
  const [cekLoading, setCekLoading] = React.useState<string | null>(null);

  // ── Cek data pasien via web servis (tombol kolom kanan form) ──────────
  // Hasil mengisi/menimpa kolom form yg datanya tersedia di respons.
  const swalInfo = (icon: 'success' | 'warning' | 'error' | 'info', title: string, html: string) =>
    Swal.fire({ icon, title, html, confirmButtonColor: '#04C99E' });

  const cekBpjs = async (mode: 'nik' | 'nokartu') => {
    const id = (mode === 'nik' ? noKTP : noPeserta).trim();
    if (!id) {
      swalInfo('warning', 'Peringatan', mode === 'nik' ? 'Isi kolom <b>No.KTP/SIM</b> (NIK) terlebih dahulu' : 'Isi kolom <b>No.Peserta</b> (No. Kartu BPJS) terlebih dahulu');
      return;
    }
    setCekLoading(mode === 'nik' ? 'bpjs-nik' : 'bpjs-kartu');
    try {
      // BPJS mensyaratkan tgl SEP; utk cek kepesertaan dipakai hari ini
      // (sama dgn Bridging > Peserta, BpjsPeserta.tsx).
      const res = await fetch(`/api/bridging/peserta/${mode}/${encodeURIComponent(id)}?tgl_sep=${localDateStr()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Pencarian peserta BPJS gagal');
      const ps = data?.peserta?.peserta ?? data?.peserta ?? {};
      if (!ps?.nama) throw new Error('Data peserta tidak ditemukan');
      setNmPasien(String(ps.nama).toUpperCase());
      if (ps.sex === 'L' || ps.sex === 'P') setJk(ps.sex);
      if (ps.tglLahir) setTglLahir(String(ps.tglLahir).slice(0, 10));
      if (ps.nik) setNoKTP(ps.nik);
      if (ps.noKartu) setNoPeserta(ps.noKartu);
      if (ps.mr?.noTelepon) setNoTelp(ps.mr.noTelepon);

      // Cara bayar → BPJS (kode dari master penjab RS, mis. "BPJ").
      try {
        const pj: { kd_pj: string; nm_pj: string }[] = await (await fetch('/api/pendaftaran/penjab')).json();
        const bpjs = Array.isArray(pj) ? pj.find((x) => /BPJS/i.test(x.nm_pj)) : undefined;
        if (bpjs) { setAskes(bpjs.kd_pj); setAsuransi(bpjs.nm_pj); }
      } catch { /* cara bayar tetap apa adanya */ }

      // Cek pasien GANDA — No. Kartu/NIK yg sama sudah punya No. RM di RS?
      const ganda: { no_rkm_medis: string; nm_pasien: string }[] = [];
      for (const kunci of [ps.noKartu, ps.nik].filter(Boolean) as string[]) {
        try {
          const list = await (await fetch(`/api/pendaftaran/pasien/list?search=${encodeURIComponent(kunci)}&limit=20`)).json();
          (Array.isArray(list) ? list : []).forEach((x: { no_rkm_medis: string; nm_pasien: string; no_peserta?: string; no_ktp?: string }) => {
            const cocok = (ps.noKartu && x.no_peserta === ps.noKartu) || (ps.nik && x.no_ktp === ps.nik);
            if (cocok && !ganda.some((g) => g.no_rkm_medis === x.no_rkm_medis)) ganda.push(x);
          });
        } catch { /* lewati */ }
      }
      const htmlGanda = ganda.length
        ? `<div style="margin-top:10px;padding:8px 10px;background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-size:12.5px;text-align:left">
             ⚠ Pasien dgn No. Kartu/NIK ini <b>sudah terdaftar</b>: ${ganda.map((g) => `<b>${esc(g.no_rkm_medis)}</b> – ${esc(g.nm_pasien)}`).join(', ')}.<br/>
             Gunakan No. RM tsb (tab Data Pasien) — jangan buat pasien baru.
           </div>`
        : '';

      swalInfo(ganda.length ? 'warning' : 'success', ganda.length ? 'Peserta BPJS sudah terdaftar di RS' : 'Data peserta BPJS ditemukan',
        `<div style="text-align:left;font-size:13px;line-height:1.7">
          <b>${esc(ps.nama)}</b><br/>
          No. Kartu: ${esc(ps.noKartu || '-')} · NIK: ${esc(ps.nik || '-')}<br/>
          Status: ${esc(ps.statusPeserta?.keterangan || '-')}<br/>
          Jenis: ${esc(ps.jenisPeserta?.keterangan || '-')} · Kelas: ${esc(ps.hakKelas?.keterangan || '-')}
          ${ps.mr?.noMR ? `<br/>No. RM di BPJS: ${esc(ps.mr.noMR)}` : ''}
          <div style="margin-top:6px;color:#6b7280;font-size:12px">Alamat tidak tersedia dari web servis BPJS — isi manual.</div>
        </div>${htmlGanda}`);
    } catch (err) {
      swalInfo('error', 'Gagal', err instanceof Error ? err.message : 'Pencarian peserta BPJS gagal');
    } finally {
      setCekLoading(null);
    }
  };

  const cekSatuSehat = async () => {
    const nik = noKTP.trim();
    if (!nik) { swalInfo('warning', 'Peringatan', 'Isi kolom <b>No.KTP/SIM</b> (NIK) terlebih dahulu'); return; }
    setCekLoading('satusehat');
    try {
      const res = await fetch(`/api/satu-sehat/patient?nik=${encodeURIComponent(nik)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Pencarian Satu Sehat gagal');
      const pt = data?.entry?.[0]?.resource;
      if (!pt) throw new Error('Pasien dgn NIK tsb tidak ditemukan di Satu Sehat');
      const nama = pt.name?.[0]?.text || [pt.name?.[0]?.given?.join(' '), pt.name?.[0]?.family].filter(Boolean).join(' ');
      if (nama) setNmPasien(String(nama).toUpperCase());
      if (pt.gender === 'male') setJk('L');
      if (pt.gender === 'female') setJk('P');
      if (pt.birthDate) setTglLahir(String(pt.birthDate).slice(0, 10));
      swalInfo('success', 'Data Satu Sehat ditemukan',
        `<div style="text-align:left;font-size:13px;line-height:1.7">
          <b>${esc(nama || '-')}</b><br/>
          ID Satu Sehat (IHS): ${esc(pt.id || '-')}<br/>
          Tgl. Lahir: ${esc(pt.birthDate || '-')} · J.K.: ${pt.gender === 'male' ? 'L' : pt.gender === 'female' ? 'P' : '-'}
        </div>`);
    } catch (err) {
      swalInfo('error', 'Gagal', err instanceof Error ? err.message : 'Pencarian Satu Sehat gagal');
    } finally {
      setCekLoading(null);
    }
  };

  const cekDukcapil = (jakarta: boolean) =>
    swalInfo('info', 'Belum tersedia', `Integrasi web servis DUKCAPIL${jakarta ? ' Jakarta' : ''} belum dikonfigurasi di ERMApp.`);

  // Simpan PASIEN BARU — POST /api/pendaftaran/pasien (backend
  // pasien_simpan_handler.go, pola Khanza DlgPasien). Setelah tersimpan,
  // pasien langsung dipilih (onSelect) spt klik ganda di tab Data Pasien,
  // supaya bisa langsung dipakai di form Pendaftaran.
  const handleSimpanPasien = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nmPasien.trim()) { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Nama Pasien wajib diisi', confirmButtonColor: '#04C99E' }); return; }
    if (!jk) { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'J.K. (jenis kelamin) wajib dipilih', confirmButtonColor: '#04C99E' }); return; }
    if (!tglLahir) { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Tanggal Lahir wajib diisi', confirmButtonColor: '#04C99E' }); return; }
    if (!modeEdit && !autoNoRM && !noRkmMedis.trim()) { Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'No. Rekam Medis wajib diisi (atau centang Auto)', confirmButtonColor: '#04C99E' }); return; }
    const nik = noKTP.trim();
    if (nik && nik !== '-' && !/^\d{16}$/.test(nik)) {
      Swal.fire({ icon: 'warning', title: 'Peringatan', text: `NIK harus 16 digit angka (sekarang ${nik.length} karakter)`, confirmButtonColor: '#04C99E' });
      return;
    }

    // Cek pasien GANDA (NIK / No. Peserta sama, No. RM lain) sebelum simpan.
    const kunci = [nik, noPeserta.trim()].filter((k) => k && k !== '-');
    const ganda: { no_rkm_medis: string; nm_pasien: string }[] = [];
    for (const k of kunci) {
      try {
        const list = await (await fetch(`/api/pendaftaran/pasien/list?search=${encodeURIComponent(k)}&limit=20`)).json();
        (Array.isArray(list) ? list : []).forEach((x: { no_rkm_medis: string; nm_pasien: string; no_ktp?: string; no_peserta?: string }) => {
          const cocok = (nik && x.no_ktp === nik) || (noPeserta.trim() && x.no_peserta === noPeserta.trim());
          if (cocok && x.no_rkm_medis !== modeEdit && !ganda.some((g) => g.no_rkm_medis === x.no_rkm_medis)) ganda.push(x);
        });
      } catch { /* lewati */ }
    }
    if (ganda.length) {
      const lanjut = await Swal.fire({
        icon: 'warning',
        title: 'Kemungkinan pasien ganda',
        html: `NIK / No. Peserta yang sama sudah dipakai:<br/>${ganda.map((g) => `<b>${esc(g.no_rkm_medis)}</b> – ${esc(g.nm_pasien)}`).join('<br/>')}<br/><br/>Tetap simpan?`,
        showCancelButton: true,
        confirmButtonText: 'Tetap simpan',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#04C99E',
        cancelButtonColor: '#6b7280',
      });
      if (!lanjut.isConfirmed) return;
    }

    setSavingPasien(true);
    try {
      const res = await fetch(modeEdit ? `/api/pendaftaran/pasien/${encodeURIComponent(modeEdit)}` : '/api/pendaftaran/pasien', {
        method: modeEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_rkm_medis: noRkmMedis, auto: autoNoRM,
          nm_pasien: nmPasien, no_ktp: noKTP, jk, tmp_lahir: tmpLahir, tgl_lahir: tglLahir,
          nm_ibu: namaIbu, alamat: alamatPasien, gol_darah: golDarah, pekerjaan,
          stts_nikah: sttsNikah, agama, tgl_daftar: pertamaDaftar, no_tlp: noTelp,
          pnd: pendidikan, keluarga: pngJawab, namakeluarga: namaPJ,
          kd_pj: askes, nama_pj: asuransi, no_peserta: noPeserta,
          kelurahan, kecamatan, kabupaten, propinsi,
          pekerjaanpj: pekerjaanPJ, alamatpj: alamatPJ, kelurahanpj: kelurahanPJ,
          kecamatanpj: kecamatanPJ, kabupatenpj: kabupatenPJ, propinsipj: propinsiPJ,
          perusahaan_pasien: instansiPasien, suku_bangsa: sukuBangsa,
          bahasa_pasien: bahasaDipakai, cacat_fisik: cacatFisik, email, nip: nipNRP,
          kode_wilayah: wilayahPasien.kode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pasien');

      await Swal.fire({ icon: 'success', title: modeEdit ? 'Data pasien diperbarui' : 'Pasien tersimpan', html: `No. Rekam Medis: <b>${esc(data.no_rkm_medis)}</b>`, confirmButtonColor: '#04C99E' });
      setModeEdit(null);
      onSelect({
        no_rkm_medis: data.no_rkm_medis,
        nm_pasien: nmPasien.toUpperCase(),
        jk,
        alamat: alamatPasien || '-',
        tgl_lahir: tglLahir,
        no_ktp: noKTP,
        umur: data.umur,
        keluarga: pngJawab,
        namakeluarga: namaPJ,
        alamatpj: alamatPJ,
        no_peserta: noPeserta,
        status: 'Baru',
      });
      onClose();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Gagal menyimpan pasien', confirmButtonColor: '#04C99E' });
    } finally {
      setSavingPasien(false);
    }
  };

  // Fetch pasien from API (for Data Pasien tab)
  const fetchPasien = React.useCallback(async () => {
    setLoadingPasien(true);
    try {
      const url = `/api/pendaftaran/pasien/list?search=${encodeURIComponent(searchPasien)}&limit=100`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Gagal mengambil data pasien');
      }
      const data: Pasien[] = await res.json();
      setPasienList(data);
    } catch (e) {
      console.error('Error fetching pasien:', e);
      setPasienList([]);
    } finally {
      setLoadingPasien(false);
    }
  }, [searchPasien]);

  // Load data when tab opens and debounce search
  React.useEffect(() => {
    if (!isOpen || activeTab !== 'data') return;

    const timer = setTimeout(() => {
      fetchPasien();
    }, searchPasien ? 500 : 0); // No delay on initial load

    return () => clearTimeout(timer);
  }, [searchPasien, isOpen, activeTab, fetchPasien]);

  // Reset when modal closes
  React.useEffect(() => {
    if (!isOpen) {
      setActiveTab('input');
      setSearchPasien('');
      setPasienList([]);
      setSelectedPasien(null);
      setOpenDropdownNoRM(null);
    }
  }, [isOpen]);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdownNoRM(null);
        setDropdownPos(null);
      }
    };

    if (openDropdownNoRM) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [openDropdownNoRM]);

  // Format date to DD-MM-YYYY
  const formatDate = (dateStr: string | undefined) => {
    if (!dateStr || dateStr === '0000-00-00') return '-';
    try {
      const date = new Date(dateStr);
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}-${month}-${year}`;
    } catch (e) {
      return '-';
    }
  };

  // Calculate age from birth date
  const calculateAge = (tglLahir: string) => {
    if (!tglLahir || tglLahir === '0000-00-00') return '-';
    const birth = new Date(tglLahir);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return `${age} th`;
  };

  // Calculate age details (year, month, day)
  const calculateAgeDetails = () => {
    if (!tglLahir) return { years: 0, months: 0, days: 0 };
    const birth = new Date(tglLahir);
    const today = new Date();

    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    let days = today.getDate() - birth.getDate();

    if (days < 0) {
      months--;
      const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      days += lastMonth.getDate();
    }

    if (months < 0) {
      years--;
      months += 12;
    }

    return { years, months, days };
  };

  const age = calculateAgeDetails();

  if (!isOpen) return null;

  // Tampil HALAMAN PENUH (bukan modal mengambang) — bar atas tosca setinggi
  // navbar aplikasi (56px) berisi judul + tombol Kembali, isi mengisi
  // seluruh layar. Klik di luar tidak menutup (bukan modal lagi).
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#F9FAFB',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 10000
      }}
    >
      <div
        style={{
          background: '#F9FAFB',
          borderRadius: 0,
          padding: '72px 16px 16px 16px',
          position: 'relative',
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bar atas — gaya navbar aplikasi */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 56,
          padding: '0 24px',
          background: '#04C99E',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 2px 8px rgba(4, 181, 142, 0.2)'
        }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>Data Pasien</span>
          <button
            type="button"
            onClick={onClose}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 6,
              border: '1px solid rgba(255,255,255,0.7)',
              background: '#04B58E',
              color: '#ffffff',
              cursor: 'pointer',
              fontSize: 13
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
            Kembali
          </button>
        </div>

        {/* White Card Content */}
        <div style={{
          background: '#ffffff',
          borderRadius: 12,
          border: '1px solid #e5e7eb',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          overflow: 'hidden'
        }}>
          {/* Tabs */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            marginBottom: 12
          }}>
            <div style={{
              display: 'flex',
              background: '#F3F4F6',
              borderRadius: 12,
              padding: 4,
              gap: 4
            }}>
            <button
              type="button"
              onClick={() => {
                setActiveTab('input');
                setSelectedPasien(null);
              }}
              style={{
                padding: '6px 24px',
                borderRadius: 8,
                border: activeTab === 'input' ? '1px solid #d1d5db' : 'none',
                background: activeTab === 'input' ? '#ffffff' : 'transparent',
                color: activeTab === 'input' ? '#111827' : '#6b7280',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: activeTab === 'input' ? 500 : 400,
                transition: 'all 0.2s ease',
                boxShadow: activeTab === 'input' ? '0 1px 3px rgba(0, 0, 0, 0.1)' : 'none'
              }}
            >
              Input Pasien
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('data');
                setSelectedPasien(null);
              }}
              style={{
                padding: '6px 24px',
                borderRadius: 8,
                border: activeTab === 'data' ? '1px solid #d1d5db' : 'none',
                background: activeTab === 'data' ? '#ffffff' : 'transparent',
                color: activeTab === 'data' ? '#111827' : '#6b7280',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: activeTab === 'data' ? 500 : 400,
                transition: 'all 0.2s ease',
                boxShadow: activeTab === 'data' ? '0 1px 3px rgba(0, 0, 0, 0.1)' : 'none'
              }}
            >
              Data Pasien
            </button>
            </div>
          </div>

          {activeTab === 'input' ? (
            // INPUT PASIEN TAB
            <div className="form-input-pasien" style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
              {/* Kolom aktif (fokus) bertema tosca — menimpa aturan fokus
                  global App.css (cyan) KHUSUS form ini; selektor lebih
                  spesifik + !important supaya menang. Centang ikut tosca. */}
              <style>{`
                .form-input-pasien input:focus,
                .form-input-pasien select:focus,
                .form-input-pasien textarea:focus {
                  outline: none;
                  border-color: #04C99E !important;
                  box-shadow: 0 0 0 3px rgba(4, 201, 158, 0.18) !important;
                }
                .form-input-pasien input[type="checkbox"] { accent-color: #04C99E; }
              `}</style>
              {modeEdit && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '8px 12px', marginBottom: 12, background: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', fontSize: 12 }}>
                  <span>Mode Edit — memperbarui data pasien <b>{modeEdit}</b>. No. Rekam Medis tidak dapat diubah.</span>
                  <span style={{ color: '#6b7280' }}>Tekan <b>Baru</b> untuk input pasien baru.</span>
                </div>
              )}
              <form onSubmit={handleSimpanPasien}>
                {/* Kolom kiri & kanan form + kolom ke-3 (kanan) tombol cek web
                    servis, selebar teks tombol terpanjang (sebaris). */}
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) max-content', gap: '20px' }}>
                  {/* KOLOM KIRI */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {/* No. Rekam Medis */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>No.Rekam Medis :</label>
                      <input
                        type="text"
                        value={noRkmMedis}
                        onChange={(e) => setNoRkmMedis(e.target.value)}
                        disabled={autoNoRM || !!modeEdit}
                        placeholder="Auto generate"
                        style={{
                          flex: 1,
                          maxWidth: '200px',
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none',
                          background: autoNoRM ? '#f9fafb' : '#fff',
                          color: '#111827'
                        }}
                      />
                      <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={autoNoRM}
                          disabled={!!modeEdit}
                          onChange={(e) => setAutoNoRM(e.target.checked)}
                          style={{ width: 18, height: 18, cursor: 'pointer' }}
                        />
                        Auto
                      </label>
                    </div>

                    {/* Nama Pasien */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Nama Pasien :</label>
                      <input
                        type="text"
                        value={nmPasien}
                        onChange={(e) => setNmPasien(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* J.K. & Gol. Darah */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>J.K. :</label>
                      <div style={{ position: 'relative', width: '150px' }}>
                        <select
                          value={jk}
                          onChange={(e) => setJk(e.target.value)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none',
                            width: '100%',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            paddingRight: 30,
                            background: '#fff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="">-</option>
                          <option value="L">LAKI-LAKI</option>
                          <option value="P">PEREMPUAN</option>
                        </select>
                        <StepperIcon />
                      </div>
                      <label style={{ fontSize: 12, marginLeft: '16px' }}>Gol. Darah :</label>
                      <div style={{ position: 'relative', width: '100px' }}>
                        <select
                          value={golDarah}
                          onChange={(e) => setGolDarah(e.target.value)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none',
                            width: '100%',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            paddingRight: 30,
                            background: '#fff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="-">-</option>
                          <option value="A">A</option>
                          <option value="B">B</option>
                          <option value="AB">AB</option>
                          <option value="O">O</option>
                        </select>
                        <StepperIcon />
                      </div>
                    </div>

                    {/* Tmp/Tgl. Lahir */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Tmp/Tgl. Lahir :</label>
                      <input
                        type="text"
                        value={tmpLahir}
                        onChange={(e) => setTmpLahir(e.target.value)}
                        placeholder="Tempat Lahir"
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                      <input
                        type="date"
                        value={tglLahir}
                        onChange={(e) => setTglLahir(e.target.value)}
                        style={{
                          width: '150px',
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Umur & Pendidikan */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Umur :</label>
                      <input
                        type="text"
                        value={age.years}
                        readOnly
                        style={{
                          width: '42px',
                          boxSizing: 'border-box',
                          textAlign: 'center',
                          padding: '6px 4px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none',
                          background: '#f9fafb'
                        }}
                      />
                      <span style={{ fontSize: 11 }}>Th</span>
                      <input
                        type="text"
                        value={age.months}
                        readOnly
                        style={{
                          width: '42px',
                          boxSizing: 'border-box',
                          textAlign: 'center',
                          padding: '6px 4px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none',
                          background: '#f9fafb'
                        }}
                      />
                      <span style={{ fontSize: 11 }}>Bl</span>
                      <input
                        type="text"
                        value={age.days}
                        readOnly
                        style={{
                          width: '42px',
                          boxSizing: 'border-box',
                          textAlign: 'center',
                          padding: '6px 4px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none',
                          background: '#f9fafb'
                        }}
                      />
                      <span style={{ fontSize: 11 }}>Hr</span>
                      <label style={{ fontSize: 12, marginLeft: '8px', whiteSpace: 'nowrap' }}>Pendidikan :</label>
                      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                        <select
                          value={pendidikan}
                          onChange={(e) => setPendidikan(e.target.value)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none',
                            width: '100%',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            paddingRight: 30,
                            background: '#fff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="-">-</option>
                          <option value="TS">TS</option>
                          <option value="TK">TK</option>
                          <option value="SD">SD</option>
                          <option value="SMP">SMP</option>
                          <option value="SMA">SMA</option>
                          <option value="SLTA/SEDERAJAT">SLTA/SEDERAJAT</option>
                          <option value="D1">D1</option>
                          <option value="D2">D2</option>
                          <option value="D3">D3</option>
                          <option value="D4">D4</option>
                          <option value="S1">S1</option>
                          <option value="S2">S2</option>
                          <option value="S3">S3</option>
                        </select>
                        <StepperIcon />
                      </div>
                    </div>

                    {/* Nama Ibu */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Nama Ibu :</label>
                      <input
                        type="text"
                        value={namaIbu}
                        onChange={(e) => setNamaIbu(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Png. Jawab */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Png. Jawab :</label>
                      <div style={{ position: 'relative', flex: 1 }}>
                        <select
                          value={pngJawab}
                          onChange={(e) => setPngJawab(e.target.value)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none',
                            width: '100%',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            paddingRight: 30,
                            background: '#fff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="DIRI SENDIRI">DIRI SENDIRI</option>
                          <option value="AYAH">AYAH</option>
                          <option value="IBU">IBU</option>
                          <option value="SUAMI">SUAMI</option>
                          <option value="ISTRI">ISTRI</option>
                          <option value="ANAK">ANAK</option>
                          <option value="SAUDARA">SAUDARA</option>
                          <option value="LAIN-LAIN">LAIN-LAIN</option>
                        </select>
                        <StepperIcon />
                      </div>
                    </div>

                    {/* Nama P.J. */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Nama P.J. :</label>
                      <input
                        type="text"
                        value={namaPJ}
                        onChange={(e) => setNamaPJ(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Pekerjaan P.J. */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Pekerjaan P.J. :</label>
                      <input
                        type="text"
                        value={pekerjaanPJ}
                        onChange={(e) => setPekerjaanPJ(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Suku/Bangsa */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Suku/Bangsa :</label>
                      <input
                        type="text"
                        value={sukuBangsa}
                        onChange={(e) => setSukuBangsa(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Bahasa Dipakai */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Bahasa Dipakai :</label>
                      <input
                        type="text"
                        value={bahasaDipakai}
                        onChange={(e) => setBahasaDipakai(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Cacat Fisik */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '140px', textAlign: 'right' }}>Cacat Fisik :</label>
                      <input
                        type="text"
                        value={cacatFisik}
                        onChange={(e) => setCacatFisik(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>
                  </div>

                  {/* KOLOM KANAN */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {/* Agama & Stts. Nikah */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right' }}>Agama :</label>
                      <div style={{ position: 'relative', width: '150px' }}>
                        <select
                          value={agama}
                          onChange={(e) => setAgama(e.target.value)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none',
                            width: '100%',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            paddingRight: 30,
                            background: '#fff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="ISLAM">ISLAM</option>
                          <option value="KRISTEN">KRISTEN</option>
                          <option value="KATOLIK">KATOLIK</option>
                          <option value="HINDU">HINDU</option>
                          <option value="BUDHA">BUDHA</option>
                          <option value="KONGHUCU">KONGHUCU</option>
                        </select>
                        <StepperIcon />
                      </div>
                      <label style={{ fontSize: 12, marginLeft: '16px' }}>Stts. Nikah :</label>
                      <div style={{ position: 'relative', flex: 1 }}>
                        <select
                          value={sttsNikah}
                          onChange={(e) => setSttsNikah(e.target.value)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none',
                            width: '100%',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            paddingRight: 30,
                            background: '#fff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="BELUM MENIKAH">BELUM MENIKAH</option>
                          <option value="MENIKAH">MENIKAH</option>
                          <option value="JANDA">JANDA</option>
                          <option value="DUDHA">DUDHA</option>
                          <option value="JOMBLO">JOMBLO</option>
                        </select>
                        <StepperIcon />
                      </div>
                    </div>

                    {/* Askes/Asuransi */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right' }}>Askes/Asuransi :</label>
                      <input
                        type="text"
                        value={askes}
                        onChange={(e) => setAskes(e.target.value)}
                        style={{
                          width: '120px',
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                      <input
                        type="text"
                        value={asuransi}
                        onChange={(e) => setAsuransi(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* No.Peserta & Email */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right' }}>No.Peserta :</label>
                      <input
                        type="text"
                        value={noPeserta}
                        onChange={(e) => setNoPeserta(e.target.value)}
                        style={{
                          width: '150px',
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                      <label style={{ fontSize: 12, marginLeft: '8px' }}>Email :</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* No.Telp & Pertama Daftar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right' }}>No.Telp :</label>
                      <input
                        type="text"
                        value={noTelp}
                        onChange={(e) => setNoTelp(e.target.value)}
                        style={{
                          width: '150px',
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                      <label style={{ fontSize: 12, marginLeft: '8px' }}>Pertama Daftar :</label>
                      <input
                        type="date"
                        value={pertamaDaftar}
                        onChange={(e) => setPertamaDaftar(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Pekerjaan & No.KTP/SIM */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right' }}>Pekerjaan :</label>
                      <input
                        type="text"
                        value={pekerjaan}
                        onChange={(e) => setPekerjaan(e.target.value)}
                        style={{
                          width: '150px',
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                      <label style={{ fontSize: 12, marginLeft: '8px' }}>No.KTP/SIM :</label>
                      <input
                        type="text"
                        value={noKTP}
                        onChange={(e) => setNoKTP(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>

                    {/* Alamat Pasien */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right', paddingTop: '8px' }}>Alamat Pasien :</label>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <input
                          type="text"
                          value={alamatPasien}
                          onChange={(e) => setAlamatPasien(e.target.value)}
                          placeholder="Alamat lengkap"
                          style={{
                            width: '96%',
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none'
                          }}
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPasien.saranKelurahan}
                            maksSaran={300}
                            value={kelurahan}
                            onChange={setKelurahan}
                            placeholder="Kelurahan"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPasien.saranKecamatan}
                            maksSaran={300}
                            value={kecamatan}
                            onChange={setKecamatan}
                            placeholder="Kecamatan"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPasien.saranKabupaten}
                            maksSaran={300}
                            value={kabupaten}
                            onChange={setKabupaten}
                            placeholder="Kabupaten"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPasien.saranPropinsi}
                            maksSaran={300}
                            value={propinsi}
                            onChange={setPropinsi}
                            placeholder="Propinsi"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Alamat P.J. */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ minWidth: '100px', textAlign: 'right', paddingTop: '8px' }}>
                        <div style={{ fontSize: 12 }}>Alamat P.J. :</div>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#4b5563', cursor: 'pointer', marginTop: 4, whiteSpace: 'nowrap' }} title="Salin alamat pasien ke alamat P.J.">
                          <input type="checkbox" checked={samaAlamat} onChange={(e) => setSamaAlamat(e.target.checked)} />
                          Sama dgn pasien
                        </label>
                      </div>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <input
                          type="text"
                          value={alamatPJ}
                          onChange={(e) => setAlamatPJ(e.target.value)}
                          placeholder="Alamat lengkap"
                          style={{
                            width: '96%',
                            padding: '6px 10px',
                            borderRadius: 2,
                            border: '1px solid #d1d5db',
                            fontSize: 12,
                            outline: 'none'
                          }}
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPJ.saranKelurahan}
                            maksSaran={300}
                            value={kelurahanPJ}
                            onChange={setKelurahanPJ}
                            placeholder="Kelurahan"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPJ.saranKecamatan}
                            maksSaran={300}
                            value={kecamatanPJ}
                            onChange={setKecamatanPJ}
                            placeholder="Kecamatan"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPJ.saranKabupaten}
                            maksSaran={300}
                            value={kabupatenPJ}
                            onChange={setKabupatenPJ}
                            placeholder="Kabupaten"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                          <TextareaSaran
                            multiline={false}
                            saran={wilayahPJ.saranPropinsi}
                            maksSaran={300}
                            value={propinsiPJ}
                            onChange={setPropinsiPJ}
                            placeholder="Propinsi"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '6px 10px',
                              borderRadius: 2,
                              border: '1px solid #d1d5db',
                              fontSize: 12,
                              outline: 'none'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Instansi Pasien & NIP/NRP */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 12, minWidth: '100px', textAlign: 'right' }}>Instansi Pasien :</label>
                      <input
                        type="text"
                        value={instansiPasien}
                        onChange={(e) => setInstansiPasien(e.target.value)}
                        style={{
                          width: '120px',
                          minWidth: 0,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                      <label style={{ fontSize: 12, marginLeft: '8px', whiteSpace: 'nowrap' }}>NIP/NRP :</label>
                      <input
                        type="text"
                        value={nipNRP}
                        onChange={(e) => setNipNRP(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 2,
                          border: '1px solid #d1d5db',
                          fontSize: 12,
                          outline: 'none'
                        }}
                      />
                    </div>
                  </div>

                  {/* KOLOM TOMBOL (kanan) — cek data pasien via web servis. */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {([
                      { key: 'bpjs-nik', label: 'Cek Via NIK Web Servis BPJS VClaim', onClick: () => cekBpjs('nik') },
                      { key: 'bpjs-kartu', label: 'Cek Via No Kartu Web Servis BPJS VClaim', onClick: () => cekBpjs('nokartu') },
                      { key: 'dukcapil-jkt', label: 'Cek Via NIK Web Servis DUKCAPIL Jakarta', onClick: () => cekDukcapil(true) },
                      { key: 'dukcapil', label: 'Cek Via NIK Web Servis DUKCAPIL', onClick: () => cekDukcapil(false) },
                      { key: 'satusehat', label: 'Cek Via NIK/ID Pasien Web Servis Satu Sehat', onClick: cekSatuSehat },
                    ] as const).map((b) => (
                      <button
                        key={b.key}
                        type="button"
                        onClick={b.onClick}
                        disabled={cekLoading !== null}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                          padding: '8px 10px', borderRadius: 2, border: 'none',
                          background: '#04C99E', color: '#ffffff', fontSize: 12, textAlign: 'left',
                          cursor: cekLoading !== null ? 'default' : 'pointer',
                          opacity: cekLoading !== null && cekLoading !== b.key ? 0.6 : 1,
                        }}
                      >
                        {/* ikon label/tag spt referensi */}
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                          <line x1="7" y1="7" x2="7.01" y2="7" />
                        </svg>
                        <span style={{ whiteSpace: 'nowrap' }}>{cekLoading === b.key ? 'Memeriksa...' : b.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit Button — rata tengah */}
                <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      // Form BARU: keluar mode edit, No. RM baru, isian kosong.
                      setModeEdit(null);
                      setNoRkmMedis('');
                      setAutoNoRM(true);
                      setRmRefresh((n) => n + 1);
                      kosongkanIsian();
                    }}
                    style={{
                      padding: '8px 24px',
                      borderRadius: 2,
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 500
                    }}
                  >
                    Baru
                  </button>
                  <button
                    type="button"
                    onClick={kosongkanIsian}
                    title="Kosongkan semua isian (No. RM & mode tetap)"
                    style={{
                      padding: '8px 24px',
                      borderRadius: 2,
                      border: 'none',
                      background: '#6b7280',
                      color: '#ffffff',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 500
                    }}
                  >
                    Bersihkan
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      padding: '8px 24px',
                      borderRadius: 2,
                      border: 'none',
                      background: '#dc2626',
                      color: '#ffffff',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 500
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingPasien}
                    style={{
                      padding: '8px 24px',
                      borderRadius: 2,
                      border: 'none',
                      background: '#04C99E',
                      color: '#ffffff',
                      cursor: savingPasien ? 'default' : 'pointer',
                      opacity: savingPasien ? 0.7 : 1,
                      fontSize: 12,
                      fontWeight: 500
                    }}
                  >
                    {savingPasien ? 'Menyimpan...' : modeEdit ? 'Perbarui' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            // DATA PASIEN TAB (Search existing patients)
            <>
              {/* Search Box and Action Buttons */}
              <div style={{ padding: '0 0 12px 0', display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
                <input
                  type="text"
                  placeholder="Cari pasien (No. RM, Nama, KTP, dll)..."
                  value={searchPasien}
                  onChange={(e) => setSearchPasien(e.target.value)}
                  autoFocus
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: '1px solid #d1d5db',
                    fontSize: 12,
                    width: 250,
                    outline: 'none'
                  }}
                />
                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    title="Edit"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!selectedPasien) {
                        alert('Silakan pilih pasien terlebih dahulu');
                        return;
                      }

                      // Ambil data LENGKAP (nama wilayah, suku, bahasa, cara bayar,
                      // dst.) — daftar pasien tidak membawanya; kalau form diisi
                      // sebagian lalu diperbarui, kolom2 itu akan tertimpa "-".
                      const noEdit = selectedPasien.no_rkm_medis;
                      fetch(`/api/pendaftaran/pasien-lengkap/${encodeURIComponent(noEdit)}`)
                        .then(async (r) => {
                          const d = await r.json().catch(() => ({}));
                          if (!r.ok) throw new Error(d.error || 'Gagal memuat data pasien');
                          return d;
                        })
                        .then((d) => {
                          setModeEdit(noEdit);
                          setSamaAlamat(false);
                          setNoRkmMedis(d.no_rkm_medis); setAutoNoRM(false);
                          setNmPasien(d.nm_pasien || ''); setJk(d.jk || '');
                          setGolDarah(d.gol_darah || '-'); setTmpLahir(d.tmp_lahir || '');
                          setTglLahir(d.tgl_lahir && d.tgl_lahir !== '0000-00-00' ? d.tgl_lahir : '');
                          setPendidikan(d.pnd || '-'); setNamaIbu(d.nm_ibu || '');
                          setPngJawab(d.keluarga || 'DIRI SENDIRI'); setNamaPJ(d.namakeluarga || '');
                          setPekerjaanPJ(d.pekerjaanpj || '');
                          setSukuBangsa(d.suku_bangsa || ''); setBahasaDipakai(d.bahasa_pasien || ''); setCacatFisik(d.cacat_fisik || '');
                          setAgama(d.agama || 'ISLAM'); setSttsNikah(d.stts_nikah || 'MENIKAH');
                          setAskes(d.kd_pj || '-'); setAsuransi(d.png_jawab || '-');
                          setNoPeserta(d.no_peserta || ''); setEmail(d.email || ''); setNoTelp(d.no_tlp || '');
                          if (d.tgl_daftar && d.tgl_daftar !== '0000-00-00') setPertamaDaftar(d.tgl_daftar);
                          setPekerjaan(d.pekerjaan || ''); setNoKTP(d.no_ktp || '');
                          setAlamatPasien(d.alamat || ''); setKelurahan(d.kelurahan || ''); setKecamatan(d.kecamatan || '');
                          setKabupaten(d.kabupaten || ''); setPropinsi(d.propinsi || '');
                          setAlamatPJ(d.alamatpj || ''); setKelurahanPJ(d.kelurahanpj || ''); setKecamatanPJ(d.kecamatanpj || '');
                          setKabupatenPJ(d.kabupatenpj || ''); setPropinsiPJ(d.propinsipj || '');
                          setInstansiPasien(d.nama_perusahaan || ''); setNipNRP(d.nip || '');
                          setActiveTab('input');
                        })
                        .catch((err) => {
                          Swal.fire({ icon: 'error', title: 'Gagal', text: err instanceof Error ? err.message : 'Gagal memuat data pasien', confirmButtonColor: '#04C99E' });
                        });

                    }}
                    onMouseDown={(e) => {
                      e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
                    }}
                    onMouseUp={(e) => {
                      e.currentTarget.style.background = '#ffffff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#ffffff';
                    }}
                    style={{
                      padding: '8px',
                      borderRadius: 8,
                      border: '0px solid #d1d5db',
                      background: '#ffffff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background 0.15s ease'
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20px" height="20px" viewBox="0 0 24 24" fill="none">
                      <path d="M21.2799 6.40005L11.7399 15.94C10.7899 16.89 7.96987 17.33 7.33987 16.7C6.70987 16.07 7.13987 13.25 8.08987 12.3L17.6399 2.75002C17.8754 2.49308 18.1605 2.28654 18.4781 2.14284C18.7956 1.99914 19.139 1.92124 19.4875 1.9139C19.8359 1.90657 20.1823 1.96991 20.5056 2.10012C20.8289 2.23033 21.1225 2.42473 21.3686 2.67153C21.6147 2.91833 21.8083 3.21243 21.9376 3.53609C22.0669 3.85976 22.1294 4.20626 22.1211 4.55471C22.1128 4.90316 22.0339 5.24635 21.8894 5.5635C21.7448 5.88065 21.5375 6.16524 21.2799 6.40005V6.40005Z" stroke="#000000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M11 4H6C4.93913 4 3.92178 4.42142 3.17163 5.17157C2.42149 5.92172 2 6.93913 2 8V18C2 19.0609 2.42149 20.0783 3.17163 20.8284C3.92178 21.5786 4.93913 22 6 22H17C19.21 22 20 20.2 20 18V13" stroke="#000000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Hapus"
                    onClick={async (e) => {
                      e.stopPropagation();
                      if (!selectedPasien) {
                        Swal.fire({
                          icon: 'warning',
                          title: 'Peringatan',
                          text: 'Silakan pilih pasien terlebih dahulu',
                          confirmButtonColor: '#04C99E'
                        });
                        return;
                      }

                      const result = await Swal.fire({
                        icon: 'warning',
                        title: 'Konfirmasi Hapus',
                        html: `Apakah Anda yakin ingin menghapus data pasien:<br><strong>${selectedPasien.nm_pasien}</strong><br>(${selectedPasien.no_rkm_medis})?`,
                        showCancelButton: true,
                        confirmButtonColor: '#dc2626',
                        cancelButtonColor: '#6b7280',
                        confirmButtonText: 'Ya, Hapus',
                        cancelButtonText: 'Batal'
                      });

                      if (result.isConfirmed) {
                        // TODO: Implement delete API call
                        Swal.fire({
                          icon: 'success',
                          title: 'Berhasil',
                          text: 'Data pasien berhasil dihapus',
                          confirmButtonColor: '#04C99E'
                        });
                        // Refresh data after delete
                        fetchPasien();
                        setSelectedPasien(null);
                      }
                    }}
                    onMouseDown={(e) => {
                      e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
                    }}
                    onMouseUp={(e) => {
                      e.currentTarget.style.background = '#ffffff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#ffffff';
                    }}
                    style={{
                      padding: '8px',
                      borderRadius: 8,
                      border: '0px solid #dc2626',
                      background: '#ffffff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background 0.15s ease'
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="#dc2626" width="20px" height="20px" viewBox="0 0 24 24">
                      <path d="M1,20a1,1,0,0,0,1,1h8a1,1,0,0,0,0-2H3.071A7.011,7.011,0,0,1,10,13a5.044,5.044,0,1,0-3.377-1.337A9.01,9.01,0,0,0,1,20ZM10,5A3,3,0,1,1,7,8,3,3,0,0,1,10,5Zm12.707,9.707L20.414,17l2.293,2.293a1,1,0,1,1-1.414,1.414L19,18.414l-2.293,2.293a1,1,0,0,1-1.414-1.414L17.586,17l-2.293-2.293a1,1,0,0,1,1.414-1.414L19,15.586l2.293-2.293a1,1,0,0,1,1.414,1.414Z"/>
                    </svg>
                  </button>
                </div>
              </div>

              {/* Table Pasien */}
              <div style={{ flex: 1, overflow: 'auto' }}>
                {loadingPasien ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
                    Memuat data pasien...
                  </div>
                ) : pasienList.length === 0 ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
                    {searchPasien ? 'Pasien tidak ditemukan' : 'Tidak ada data pasien'}
                  </div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#f3f4f6', zIndex: 1 }}>
                      <tr>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '80px' }}>No.R.M</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '150px' }}>Nama Pasien</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '120px' }}>No.KTP/SIM</th>
                        <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', minWidth: '60px' }}>J.K.</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Tmp.Lahir</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '90px' }}>Tgl.Lahir</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '120px' }}>Nama Ibu</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '200px' }}>Alamat</th>
                        <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', minWidth: '50px' }}>G.D.</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Pekerjaan</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Stts.Nikah</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '80px' }}>Agama</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '90px' }}>Tgl.Daftar</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>No.Telp/HP</th>
                        <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Umur</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '80px' }}>Pendidikan</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Keluarga</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '120px' }}>Nama Keluarga</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '120px' }}>Asuransi/Askes</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>No.Peserta</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Pekerjaan P.J.</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '150px' }}>Alamat P.J.</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>NIP/NRP</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '150px' }}>Email</th>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', minWidth: '100px' }}>Cacat Fisik</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pasienList.map((pasien, index) => {
                        const isSelected = selectedPasien?.no_rkm_medis === pasien.no_rkm_medis;
                        return (
                        <tr
                          key={pasien.no_rkm_medis}
                          onClick={() => {
                            setSelectedPasien(pasien);
                          }}
                          onDoubleClick={() => {
                            onSelect(pasien);
                            onClose();
                          }}
                          style={{
                            background: isSelected ? '#EBFAED' : (index % 2 === 0 ? '#ffffff' : '#f9fafb'),
                            cursor: 'pointer',
                            transition: 'background 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.background = '#F4FBF8';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.background = index % 2 === 0 ? '#ffffff' : '#f9fafb';
                            }
                          }}
                        >
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>
                            <div style={{ position: 'relative', display: 'inline-block' }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (openDropdownNoRM === pasien.no_rkm_medis) {
                                    setOpenDropdownNoRM(null);
                                    setDropdownPos(null);
                                  } else {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const spaceBelow = window.innerHeight - rect.bottom;

                                    if (spaceBelow < 250) {
                                      setDropdownPos({
                                        top: rect.bottom,
                                        left: rect.right + 8,
                                        alignBottom: true
                                      });
                                    } else {
                                      setDropdownPos({
                                        top: rect.top,
                                        left: rect.right + 8,
                                        alignBottom: false
                                      });
                                    }
                                    setOpenDropdownNoRM(pasien.no_rkm_medis);
                                  }
                                }}
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: 2,
                                  border: '1px solid #04C99E',
                                  background: '#04C99E',
                                  color: '#ffffff',
                                  cursor: 'pointer',
                                  fontSize: 11,
                                  fontWeight: 500,
                                  transition: 'all 0.2s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.background = '#04B58E';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.background = '#04C99E';
                                }}
                              >
                                {pasien.no_rkm_medis}
                                {openDropdownNoRM === pasien.no_rkm_medis ? (
                                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="9 18 15 12 9 6"></polyline>
                                  </svg>
                                ) : (
                                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="6 9 12 15 18 9"></polyline>
                                  </svg>
                                )}
                              </button>
                              {openDropdownNoRM === pasien.no_rkm_medis && dropdownPos && (
                                <div
                                  ref={dropdownRef}
                                  style={{
                                    position: 'fixed',
                                    top: dropdownPos.top,
                                    left: dropdownPos.left,
                                    transform: dropdownPos.alignBottom ? 'translateY(-100%)' : 'none',
                                    background: '#ffffff',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                    zIndex: 9999,
                                    minWidth: 220
                                  }}
                                >
                                  {[
                                    'Riwayat Perawatan',
                                    'Catatan untuk Pasien',
                                    'Gabungkan Data RM'
                                  ].map((label, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        alert(`${label}: ${pasien.no_rkm_medis}`);
                                        setOpenDropdownNoRM(null);
                                        setDropdownPos(null);
                                      }}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        width: '100%',
                                        padding: '10px 12px',
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#374151',
                                        fontSize: 12,
                                        textAlign: 'left',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.background = '#EBFAED';
                                        e.currentTarget.style.color = '#04C99E';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'transparent';
                                        e.currentTarget.style.color = '#374151';
                                      }}
                                    >
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#04C99E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                        <polyline points="14 2 14 8 20 8"></polyline>
                                        <line x1="16" y1="13" x2="8" y2="13"></line>
                                        <line x1="16" y1="17" x2="8" y2="17"></line>
                                        <polyline points="10 9 9 9 8 9"></polyline>
                                      </svg>
                                      <span>{label}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.nm_pasien}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.no_ktp || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', textAlign: 'center' }}>{pasien.jk}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.tmp_lahir || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{formatDate(pasien.tgl_lahir)}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.nm_ibu || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.alamat}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', textAlign: 'center' }}>{pasien.gol_darah || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.pekerjaan || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.stts_nikah || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.agama || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{formatDate(pasien.tgl_daftar)}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.no_tlp || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb', textAlign: 'center' }}>{pasien.umur || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.pnd || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.keluarga || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.namakeluarga || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.png_jawab || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.no_peserta || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.pekerjaanpj || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.alamatpj || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.nip || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.email || '-'}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #e5e7eb' }}>{pasien.cacat_fisik || '-'}</td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
