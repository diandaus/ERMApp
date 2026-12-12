import React from 'react';
import Swal from 'sweetalert2';
import { buildRingkasanMasukKeluarPdf, RMK_OPSI, type RmkIsian } from '../utils/ringkasanMasukKeluarPdf';

// ModalRingkasanMasukKeluar — "Ringkasan Masuk dan Keluar" per kunjungan,
// mengikuti FORMULIR KERTAS RS (RM. 6 RSI Ibnu Sina Sigli). Dibuka dari menu
// No. Rawat (Pendaftaran > Laporan dan Surat). Seperti Khanza (laporan
// rptRM2D tanpa tabel simpan), isian TIDAK disimpan: terisi otomatis dari
// GET /api/ringkasan-masuk-keluar (ringkasan_masuk_keluar_handler.go), sisanya
// dilengkapi petugas, lalu Preview PDF.

type Props = { noRawat: string; onClose: () => void };
type Row = Record<string, string>;

const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: 2, fontSize: 12, outline: 'none', background: '#fff' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, color: '#374151', marginBottom: 4 };
const judulSeksi: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: '#0B5149', margin: '4px 0 2px', gridColumn: '1 / -1', borderBottom: '1px solid #d1fae5', paddingBottom: 4 };

const fmtTgl = (iso: string) => {
  const [y, m, d] = (iso || '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '';
};
const bersih = (v?: string) => (v && v.trim() !== '-' ? v.trim() : '');

// Umur (thn/bln/hr) pada tanggal masuk.
const umurPada = (lahir: string, pada: string) => {
  if (!lahir || !pada) return { thn: '', bln: '', hr: '' };
  const a = new Date(lahir), b = new Date(pada);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return { thn: '', bln: '', hr: '' };
  let thn = b.getFullYear() - a.getFullYear(), bln = b.getMonth() - a.getMonth(), hr = b.getDate() - a.getDate();
  if (hr < 0) { bln -= 1; hr += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
  if (bln < 0) { thn -= 1; bln += 12; }
  return { thn: String(thn), bln: String(bln), hr: String(hr) };
};

// Pemetaan data Khanza → pilihan kotak di formulir RM.6.
const statusKawinDari = (s: string) => ({ MENIKAH: 'Kawin', 'BELUM MENIKAH': 'Belum Kawin', JOMBLO: 'Belum Kawin', JANDA: 'Janda', DUDHA: 'Duda' } as Record<string, string>)[(s || '').toUpperCase()] || '';
const pekerjaanDari = (s: string): { pilih: string; lain: string } => {
  const t = (s || '').toUpperCase().trim();
  if (!t || t === '-') return { pilih: '', lain: '' };
  if (/PNS|PEGAWAI|KARYAWAN|TNI|POLRI|POLISI|ASN|GURU|DOSEN|BIDAN|PERAWAT|DOKTER|DIREKTUR|HONORER|BUMN/.test(t)) return { pilih: 'Pegawai', lain: '' };
  if (/WIRASWASTA|WIRAUSAHA|PEDAGANG|DAGANG|USAHA|MANDIRI|SWASTA/.test(t)) return { pilih: 'Wiraswasta', lain: '' };
  if (/PELAJAR|MAHASISWA|SISWA|SEKOLAH/.test(t)) return { pilih: 'Pelajar', lain: '' };
  if (/IRT|RUMAH TANGGA/.test(t)) return { pilih: 'IRT', lain: '' };
  return { pilih: 'Lain-Lain', lain: s.trim() };
};
const keadaanKeluarDari = (resume: string, stts: string, jamDirawat: number) => {
  const r = (resume || '').toLowerCase(), s = (stts || '').toLowerCase();
  if (r === 'meninggal' || /meninggal|\+/.test(s)) {
    if (jamDirawat <= 0) return '';
    return jamDirawat < 48 ? 'Meninggal Sebelum 48 Jam' : 'Meninggal Setelah 48 Jam';
  }
  if (r === 'sembuh' || s === 'sembuh' || s === 'sehat') return 'Sembuh';
  if (r === 'membaik' || s === 'membaik') return 'Perbaikan';
  if (r === 'keadaan khusus') return 'Lain-lain';
  return '';
};
const caraKeluarDari = (resume: string, stts: string) => {
  const t = `${resume} ${stts}`.toLowerCase();
  if (/meninggal|\+/.test(t)) return 'Meninggal';
  if (/pindah rs|rujuk/.test(t)) return 'Pindah ke RS Lain';
  if (/permintaan sendiri|aps|pulang paksa/.test(t)) return 'Pulang Paksa';
  if (/izin dokter|persetujuan dokter|sembuh|membaik|sehat/.test(t)) return 'Atas Persetujuan Dokter';
  return '';
};

// Kelas kamar Khanza → pilihan "Dirawat di ruang" (Kelas 3 / 2 / 1 / VIP).
// VIP, VVIP & Kelas Utama dimasukkan ke VIP.
const ruangDariKelas = (kelas: string) => {
  const k = (kelas || '').toUpperCase().trim();
  if (!k || k === '-') return '';
  if (/VIP|UTAMA/.test(k)) return 'VIP';
  if (/KELAS 3\b|KELAS III\b/.test(k)) return 'Kelas 3';
  if (/KELAS 2\b|KELAS II\b/.test(k)) return 'Kelas 2';
  if (/KELAS 1\b|KELAS I\b/.test(k)) return 'Kelas 1';
  return '';
};
// SEP BPJS lakalantas: 1 = KLL, 2 = KLL & KK → kasus polisi.
const kasusPolisiDari = (sep: Row) => {
  if (!sep || !sep.no_sep) return 'Tidak';
  return sep.lakalantas === '1' || sep.lakalantas === '2' ? 'Ya' : 'Tidak';
};

// Kotak pilihan (pilih satu; klik lagi utk batal).
const Pilihan: React.FC<{ label: string; opsi: readonly string[]; value: string; onChange: (v: string) => void }> = ({ label, opsi, value, onChange }) => (
  <div>
    <label style={lbl}>{label}</label>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {opsi.map((o) => {
        const aktif = value === o;
        return (
          <button key={o} type="button" onClick={() => onChange(aktif ? '' : o)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 9px', borderRadius: 2, fontSize: 11.5, cursor: 'pointer', border: `1px solid ${aktif ? '#04C99E' : '#d1d5db'}`, background: aktif ? '#EBFAED' : '#fff', color: aktif ? '#04B58E' : '#374151' }}>
            <span style={{ width: 11, height: 11, border: `1px solid ${aktif ? '#04C99E' : '#9ca3af'}`, background: aktif ? '#04C99E' : '#fff', color: '#fff', fontSize: 9, lineHeight: '11px', textAlign: 'center' }}>{aktif ? '✓' : ''}</span>
            {o}
          </button>
        );
      })}
    </div>
  </div>
);

export const ModalRingkasanMasukKeluar: React.FC<Props> = ({ noRawat, onClose }) => {
  const [isi, setIsi] = React.useState<RmkIsian>({});
  const [infoKamar, setInfoKamar] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [membuatPdf, setMembuatPdf] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/ringkasan-masuk-keluar?no_rawat=${encodeURIComponent(noRawat)}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Gagal memuat data'); return d; })
      .then((d) => {
        const p: Row = d.pasien || {}, res: Row = d.resume || {}, sep: Row = d.sep || {}, sakit: Row = d.surat_sakit || {};
        const kamar: Row[] = Array.isArray(d.kamar_list) ? d.kamar_list : [];
        const dpjp: string[] = (Array.isArray(d.dpjp) ? d.dpjp : []).map((x: Row) => x.nm_dokter).filter(Boolean);
        const diag: Row[] = Array.isArray(d.diagnosa) ? d.diagnosa : [];
        const ops: Row[] = Array.isArray(d.operasi_list) ? d.operasi_list : [];
        const awal = kamar[0], akhir = kamar[kamar.length - 1];
        const pindah = kamar.length > 1 ? kamar[1] : undefined;
        const keluar = akhir && akhir.tgl_keluar ? akhir : undefined;
        const tglMasuk = awal?.tgl_masuk || p.tgl_registrasi || '';
        const umur = umurPada(p.tgl_lahir, tglMasuk);
        const msMasuk = awal ? new Date(`${awal.tgl_masuk}T${awal.jam_masuk || '00:00:00'}`).getTime() : NaN;
        const msKeluar = keluar ? new Date(`${keluar.tgl_keluar}T${keluar.jam_keluar || '00:00:00'}`).getTime() : NaN;
        const jamDirawat = Number.isFinite(msMasuk) && Number.isFinite(msKeluar) ? (msKeluar - msMasuk) / 3600000 : 0;
        const lamaHari = jamDirawat > 0 ? `${Math.max(1, Math.round(jamDirawat / 24))} hari` : '';
        const kerja = pekerjaanDari(p.pekerjaan);
        const caraBayar = bersih(p.cara_bayar).toUpperCase();
        const opText = (o?: Row) => (o ? [o.nama, o.operator ? `(${o.operator})` : '', o.tgl ? `- ${fmtTgl(o.tgl)}` : ''].filter(Boolean).join(' ') : '');
        const dokterUtama = dpjp[0] || p.nm_dokter || '';
        setInfoKamar(kamar.map((k) => `${k.kd_kamar} ${k.nm_bangsal} (${k.kelas})`).join(' → '));
        setIsi({
          no_rkm_medis: p.no_rkm_medis, nm_pasien: p.nm_pasien, jk: p.jk === 'Laki-Laki' ? 'L' : p.jk === 'Perempuan' ? 'P' : '',
          tgl_lahir: fmtTgl(p.tgl_lahir), no_rawat: p.no_rawat,
          // urutan rawat inap dari riwayat registrasi berstatus Ranap (backend)
          dirawat_ke: Number(d.dirawat_ke) > 0 ? String(d.dirawat_ke) : '',
          status_kawin: statusKawinDari(p.status_nikah) === 'Kawin' || !umur.thn || Number(umur.thn) >= 17
            ? statusKawinDari(p.status_nikah) : 'Bawah Umur',
          alamat: [bersih(p.alamat_jalan), bersih(p.nm_kel)].filter(Boolean).join(', '),
          kecamatan: bersih(p.nm_kec), kabupaten: bersih(p.nm_kab), provinsi: bersih(p.nm_prop),
          pekerjaan: kerja.pilih, pekerjaan_lain: kerja.lain,
          agama: bersih(p.agama),
          keluarga_nama: [bersih(p.keluarga), bersih(p.hubungan_keluarga) ? `(${p.hubungan_keluarga})` : ''].filter(Boolean).join(' '),
          keluarga_alamat: bersih(p.alamat_keluarga),
          umur_thn: umur.thn, umur_bln: umur.bln, umur_hr: umur.hr,
          dikirim_oleh: bersih(p.rujukan_dari) || p.nm_dokter || '',
          telp: bersih(p.telp),
          // Asuransi: UMUM = Tidak; BPJS/asuransi/penjamin lain (atau ada SEP) = Ya.
          kasus_polisi: kasusPolisiDari(sep),
          asuransi: caraBayar ? (/UMUM/.test(caraBayar) ? 'Tidak' : 'Ya') : (sep.no_sep ? 'Ya' : ''),
          ayah_suami: /SUAMI|AYAH/i.test(p.hubungan_keluarga || '') ? bersih(p.keluarga) : '',
          tgl_masuk: fmtTgl(tglMasuk), jam_masuk: (awal?.jam_masuk || p.jam_reg || '').slice(0, 5),
          tgl_keluar: fmtTgl(keluar?.tgl_keluar || ''), jam_keluar: (keluar?.jam_keluar || '').slice(0, 5),
          lama: lamaHari,
          ruang: ruangDariKelas(akhir?.kelas || ''),
          dirawat_oleh: dokterUtama,
          sebab_dirawat: bersih(res.alasan) || bersih(res.diagnosa_awal) || bersih(d.kamar?.diagnosa_awal) || bersih(sep.nmdiagnosaawal),
          diagnosa_utama: diag[0] ? `${diag[0].nm_penyakit} (${diag[0].kd_penyakit})` : [bersih(res.diagnosa_utama), bersih(res.kd_diagnosa_utama) ? `(${res.kd_diagnosa_utama})` : ''].filter(Boolean).join(' '),
          // Komplikasi = diagnosa sekunder (ICD-10) kunjungan ini.
          komplikasi: diag.slice(1).map((x) => `${x.nm_penyakit} (${x.kd_penyakit})`).join('; '),
          operasi_1: opText(ops[0]), operasi_2: opText(ops[1]),
          pindah_bangsal: pindah ? `${pindah.kd_kamar} ${pindah.nm_bangsal} (${pindah.kelas})` : '', pindah_tgl: fmtTgl(pindah?.tgl_masuk || ''),
          keadaan_keluar: keadaanKeluarDari(res.keadaan || '', keluar?.stts_pulang || '', jamDirawat),
          autopsi: '',
          cara_keluar: caraKeluarDari(res.cara_keluar || '', keluar?.stts_pulang || ''),
          istirahat: bersih(sakit.lamasakit).replace(/\s*hari\s*$/i, ''),
          alergi: bersih(res.alergi) || bersih(d.alergi),
          transfusi: '',
          dokter: dokterUtama,
        });
      })
      .catch((e) => Swal.fire({ icon: 'error', title: 'Gagal', text: e instanceof Error ? e.message : 'Gagal memuat data', confirmButtonColor: '#04C99E' }))
      .finally(() => setLoading(false));
  }, [noRawat]);

  const v = (k: string) => isi[k] || '';
  const ubah = (k: string, val: string) => setIsi((s) => ({ ...s, [k]: val }));
  const teks = (k: string, label: string, opts: { span?: boolean; ph?: string; area?: boolean } = {}) => (
    <div style={opts.span ? { gridColumn: '1 / -1' } : undefined}>
      <label style={lbl}>{label}</label>
      {opts.area
        ? <textarea style={{ ...inp, minHeight: 52, resize: 'vertical', fontFamily: 'inherit' }} value={v(k)} onChange={(e) => ubah(k, e.target.value)} placeholder={opts.ph} />
        : <input style={inp} value={v(k)} onChange={(e) => ubah(k, e.target.value)} placeholder={opts.ph} />}
    </div>
  );

  const previewPdf = async () => {
    const win = window.open('', '_blank');
    setMembuatPdf(true);
    try {
      const bytes = await buildRingkasanMasukKeluarPdf(isi);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      if (win) win.location.href = url; else window.open(url, '_blank');
    } catch (err) {
      win?.close();
      Swal.fire({ icon: 'error', title: 'Gagal membuat PDF', text: err instanceof Error ? err.message : 'Terjadi kesalahan', confirmButtonColor: '#04C99E' });
    } finally {
      setMembuatPdf(false);
    }
  };

  const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px' };
  const grid3: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px 14px' };

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '64px 16px 16px' }}
      onClick={onClose}
    >
      <div
        style={{ background: '#fff', borderRadius: 0, width: 'min(1000px, 100%)', maxHeight: 'calc(100vh - 80px)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
            Ringkasan Masuk dan Keluar
            <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 500, color: '#04B58E', background: '#EBFAED', padding: '2px 8px', borderRadius: 2 }}>RM. 6</span>
          </span>
          <button type="button" onClick={onClose} title="Tutup" style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 20, lineHeight: 1, color: '#6b7280' }}>&times;</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 16, minHeight: 0 }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>Memuat...</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: '8px 12px', background: '#F4FBF8', border: '1px solid #d1fae5', fontSize: 12 }}>
                <span>No. RM: <b>{v('no_rkm_medis')}</b></span>
                <span>Nama: <b>{v('nm_pasien')}</b> ({v('jk')})</span>
                <span>Tgl. Lahir: <b>{v('tgl_lahir')}</b></span>
                <span>No. Rawat: <b>{v('no_rawat')}</b></span>
                <span style={{ color: '#6b7280' }}>Terisi otomatis dari data Khanza — lengkapi sisanya, lalu Preview PDF. Tidak disimpan.</span>
              </div>

              <div style={grid}>
                <div style={judulSeksi}>Identitas & Sosial</div>
                <div>
                  <label style={lbl}>Dirawat di RS yang ke</label>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {Array.from({ length: 9 }, (_, i) => String(i + 1)).map((n) => {
                      const aktif = v('dirawat_ke') === n;
                      return (
                        <button key={n} type="button" onClick={() => ubah('dirawat_ke', aktif ? '' : n)}
                          style={{ width: 28, height: 28, borderRadius: '50%', fontSize: 12, cursor: 'pointer', border: `1px solid ${aktif ? '#04C99E' : '#d1d5db'}`, background: aktif ? '#04C99E' : '#fff', color: aktif ? '#fff' : '#374151' }}>{n}</button>
                      );
                    })}
                    {Number(v('dirawat_ke')) > 9 && <span style={{ fontSize: 12, alignSelf: 'center', color: '#04B58E' }}>ke-{v('dirawat_ke')}</span>}
                  </div>
                </div>
                <Pilihan label="Status Perkawinan" opsi={RMK_OPSI.status_kawin} value={v('status_kawin')} onChange={(x) => ubah('status_kawin', x)} />
                <Pilihan label="Pekerjaan" opsi={RMK_OPSI.pekerjaan} value={v('pekerjaan')} onChange={(x) => ubah('pekerjaan', x)} />
                {teks('pekerjaan_lain', 'Pekerjaan lain-lain (keterangan)')}
                {teks('agama', 'Agama')}
                <div>
                  <label style={lbl}>Umur waktu masuk</label>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12 }}>
                    <input style={{ ...inp, width: 60 }} value={v('umur_thn')} onChange={(e) => ubah('umur_thn', e.target.value)} /> Thn
                    <input style={{ ...inp, width: 60 }} value={v('umur_bln')} onChange={(e) => ubah('umur_bln', e.target.value)} /> Bln
                    <input style={{ ...inp, width: 60 }} value={v('umur_hr')} onChange={(e) => ubah('umur_hr', e.target.value)} /> Hr
                  </div>
                </div>
              </div>

              <div style={grid}>
                <div style={judulSeksi}>Alamat & Keluarga</div>
                {teks('alamat', 'Alamat (jalan / desa)', { span: true })}
                <div style={{ ...grid3, gridColumn: '1 / -1' }}>
                  {teks('kecamatan', 'Kecamatan')}
                  {teks('kabupaten', 'Kab/Kota')}
                  {teks('provinsi', 'Provinsi')}
                </div>
                {teks('keluarga_nama', 'Nama keluarga terdekat')}
                {teks('keluarga_alamat', 'Alamat keluarga terdekat')}
                {teks('telp', 'No. HP')}
                {teks('ayah_suami', 'Nama Ayah / Suami')}
              </div>

              <div style={grid}>
                <div style={judulSeksi}>Masuk & Perawatan</div>
                {teks('dikirim_oleh', 'Dikirim oleh (dr.)')}
                <div style={{ display: 'flex', gap: 20 }}>
                  <Pilihan label="Kasus Polisi" opsi={RMK_OPSI.ya_tidak} value={v('kasus_polisi')} onChange={(x) => ubah('kasus_polisi', x)} />
                  <Pilihan label="Asuransi Kesehatan" opsi={RMK_OPSI.ya_tidak} value={v('asuransi')} onChange={(x) => ubah('asuransi', x)} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                  {teks('tgl_masuk', 'Tanggal Masuk', { ph: 'dd/mm/yyyy' })}
                  {teks('jam_masuk', 'Pukul', { ph: 'hh:mm' })}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                  {teks('tgl_keluar', 'Tanggal Keluar', { ph: 'dd/mm/yyyy' })}
                  {teks('jam_keluar', 'Pukul', { ph: 'hh:mm' })}
                </div>
                {teks('lama', 'Lama Dirawat')}
                {teks('dirawat_oleh', 'Dirawat oleh (dr.)')}
                <div style={{ gridColumn: '1 / -1' }}>
                  <Pilihan label="Dirawat di ruang" opsi={RMK_OPSI.ruang} value={v('ruang')} onChange={(x) => ubah('ruang', x)} />
                  {infoKamar && <div style={{ fontSize: 11, color: '#6b7280', marginTop: 4 }}>Kamar di Khanza: {infoKamar}</div>}
                </div>
                {teks('sebab_dirawat', 'Sebab dirawat', { span: true })}
              </div>

              <div style={grid}>
                <div style={judulSeksi}>Diagnosa & Operasi</div>
                {teks('diagnosa_utama', 'Diagnosa Utama', { span: true, area: true })}
                {teks('komplikasi', 'Komplikasi', { span: true, area: true })}
                {teks('operasi_1', 'Operasi I', { area: true })}
                {teks('operasi_2', 'Operasi II', { area: true })}
                {teks('pindah_bangsal', 'Catatan: Pindah kebangsal')}
                {teks('pindah_tgl', 'Tanggal pindah', { ph: 'dd/mm/yyyy' })}
              </div>

              <div style={grid}>
                <div style={judulSeksi}>Keadaan & Cara Keluar</div>
                <Pilihan label="Keadaan keluar" opsi={RMK_OPSI.keadaan_keluar} value={v('keadaan_keluar')} onChange={(x) => ubah('keadaan_keluar', x)} />
                <Pilihan label="Cara keluar" opsi={RMK_OPSI.cara_keluar} value={v('cara_keluar')} onChange={(x) => ubah('cara_keluar', x)} />
                <Pilihan label="Jika meninggal" opsi={RMK_OPSI.autopsi} value={v('autopsi')} onChange={(x) => ubah('autopsi', x)} />
                {teks('istirahat', 'Istirahat sesudah keluar RS (hari)')}
                {teks('alergi', 'Penderita alergi akan')}
                {teks('transfusi', 'Transfusi darah (cc)')}
                {teks('dokter', 'Dokter (tanda tangan)')}
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', gap: 8, flexShrink: 0 }}>
          <button type="button" onClick={onClose} style={{ padding: '8px 14px', borderRadius: 0, border: '1px solid #d1d5db', background: '#fff', color: '#374151', cursor: 'pointer', fontSize: 12 }}>Tutup</button>
          <button type="button" onClick={() => void previewPdf()} disabled={loading || membuatPdf}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 0, border: '1px solid #EA580C', background: '#EA580C', color: '#fff', cursor: loading || membuatPdf ? 'default' : 'pointer', fontSize: 12, opacity: loading || membuatPdf ? 0.6 : 1 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
            {membuatPdf ? 'Membuat PDF...' : 'Preview PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};
