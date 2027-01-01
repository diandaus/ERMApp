import React from 'react';
import type { LaporanAnestesiPayload, LaporanAnestesiPatientInfo } from './laporanAnestesiPdf';

// ============================================================================
// laporanAnestesiDisplay.tsx — Tampilan on-screen Laporan Anestesi tersimpan
// di tab "Laporan Anestesi" (DetailOperasiPasien.tsx). Menggunakan tabel klinis
// bergaris penuh dan bar seksi #F5F6FA sesuai standar ERMApp (anti-ai-ui).
// ============================================================================

const tbl: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 12,
  background: '#ffffff',
  tableLayout: 'fixed',
};

const tdBase: React.CSSProperties = {
  border: '1px solid #d1d5db',
  padding: '6px 10px',
  verticalAlign: 'top',
  color: '#111827',
  wordBreak: 'break-word',
};

const tdLabel: React.CSSProperties = {
  ...tdBase,
  background: '#f9fafb',
  color: '#4b5563',
  fontWeight: 500,
};

const thGrid: React.CSSProperties = {
  ...tdBase,
  background: '#f3f4f6',
  color: '#374151',
  fontWeight: 600,
  textAlign: 'left',
};

const SectionBar: React.FC<{ title: string }> = ({ title }) => (
  <div
    style={{
      padding: '6px 12px',
      background: '#F5F6FA',
      border: '1px solid #d1d5db',
      borderBottom: 'none',
      fontSize: 11.5,
      fontWeight: 700,
      color: '#2E50B2',
      letterSpacing: 0.2,
    }}
  >
    {title}
  </div>
);

const fmtTgl = (iso?: string) => {
  if (!iso || iso === '0000-00-00') return '-';
  const d = iso.split('T')[0];
  const [y, m, day] = d.split('-');
  return y && m && day ? `${day}-${m}-${y}` : iso;
};

export const LaporanAnestesiDisplay: React.FC<{
  data: LaporanAnestesiPayload;
  patient: LaporanAnestesiPatientInfo;
}> = ({ data, patient }) => {
  const jk = patient.jk === 'L' ? 'Laki-laki' : patient.jk === 'P' ? 'Perempuan' : patient.jk || '-';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Identitas Ringkas */}
      <div>
        <SectionBar title="IDENTITAS PASIEN & DPJP" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '16%' }} />
            <col style={{ width: '34%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '34%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>No. RM</td>
              <td style={tdBase}>{patient.no_rkm_medis || '-'}</td>
              <td style={tdLabel}>Tgl. Lahir / Umur</td>
              <td style={tdBase}>{fmtTgl(patient.tgl_lahir)}{patient.umur ? ` / ${patient.umur}` : ''}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Nama / JK</td>
              <td style={{ ...tdBase, fontWeight: 600 }}>{patient.nama_pasien || '-'} / {jk}</td>
              <td style={tdLabel}>DPJP</td>
              <td style={tdBase}>{data.dpjp || data.dokter_bedah || '-'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* PETUGAS */}
      <div>
        <SectionBar title="PETUGAS" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '18%' }} />
            <col style={{ width: '32%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '32%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>Dokter Bedah</td>
              <td style={tdBase}>{data.dokter_bedah || '-'}</td>
              <td style={tdLabel}>Asisten Bedah 1</td>
              <td style={tdBase}>{data.asisten_bedah_1 || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Dokter Anestesi</td>
              <td style={{ ...tdBase, fontWeight: 600 }}>{data.dokter_anestesi || '-'}</td>
              <td style={tdLabel}>Asisten Bedah 2</td>
              <td style={tdBase}>{data.asisten_bedah_2 || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Dokter Anestesi Tambahan</td>
              <td style={tdBase}>{data.dokter_anestesi_tambahan || '-'}</td>
              <td style={tdLabel}>Asisten Anestesi</td>
              <td style={tdBase}>{data.asisten_anestesi || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Petugas Instrumen</td>
              <td style={tdBase}>{data.petugas_instrumen || '-'}</td>
              <td style={tdLabel}>Asisten Anestesi Tambahan</td>
              <td style={tdBase}>{data.asisten_anestesi_tambahan || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Petugas Sirkuler</td>
              <td style={tdBase} colSpan={3}>{data.petugas_sirkuler || '-'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* DIAGNOSIS SEBELUM OPERASI */}
      <div>
        <SectionBar title="DIAGNOSIS SEBELUM OPERASI" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '6%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '54%' }} />
            <col style={{ width: '22%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...thGrid, textAlign: 'center' }}>No</th>
              <th style={thGrid}>Tipe Diagnosis</th>
              <th style={thGrid}>Diagnosis</th>
              <th style={thGrid}>Urutan</th>
            </tr>
          </thead>
          <tbody>
            {!data.diagnosis_pra_op?.length ? (
              <tr><td colSpan={4} style={{ ...tdBase, textAlign: 'center', color: '#6b7280' }}>Belum ada diagnosis</td></tr>
            ) : data.diagnosis_pra_op.map((d, i) => (
              <tr key={i}>
                <td style={{ ...tdBase, textAlign: 'center' }}>{i + 1}</td>
                <td style={tdBase}>{d.tipe || '-'}</td>
                <td style={tdBase}>{d.diagnosis || '-'}</td>
                <td style={tdBase}>{d.urutan || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* PEMERIKSAAN FISIK */}
      <div>
        <SectionBar title="PEMERIKSAAN FISIK" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '14%' }} /><col style={{ width: '19%' }} />
            <col style={{ width: '14%' }} /><col style={{ width: '19%' }} />
            <col style={{ width: '10%' }} /><col style={{ width: '24%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>Berat Badan</td>
              <td style={tdBase}>{data.berat_badan ? `${data.berat_badan} Kg` : '-'}</td>
              <td style={tdLabel}>Tinggi Badan</td>
              <td style={tdBase}>{data.tinggi_badan ? `${data.tinggi_badan} Cm` : '-'}</td>
              <td style={tdLabel}>IMT</td>
              <td style={tdBase}>{data.imt || '-'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* TANDA TANDA VITAL */}
      <div>
        <SectionBar title="TANDA TANDA VITAL" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '20%' }} />
            <col style={{ width: '30%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '30%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>Keadaan Pasien</td>
              <td style={tdBase} colSpan={3}>{data.keadaan_pasien || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>TD Sistolik</td>
              <td style={tdBase}>{data.td_sistolik ? `${data.td_sistolik} mmHg` : '-'}</td>
              <td style={tdLabel}>TD Diastolik</td>
              <td style={tdBase}>{data.td_diastolik ? `${data.td_diastolik} mmHg` : '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Pernapasan</td>
              <td style={tdBase}>{data.pernapasan ? `${data.pernapasan} x/mt` : '-'}</td>
              <td style={tdLabel}>Nadi</td>
              <td style={tdBase}>{data.nadi ? `${data.nadi} x/mt` : '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Suhu</td>
              <td style={tdBase}>{data.suhu ? `${data.suhu} °C` : '-'}</td>
              <td style={tdLabel}>SpO2</td>
              <td style={tdBase}>{data.spo2 ? `${data.spo2} %` : '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Pupil</td>
              <td style={tdBase}>{data.pupil || '-'}</td>
              <td style={tdLabel}>Reaksi Cahaya</td>
              <td style={tdBase}>{data.reaksi_cahaya || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Skala Nyeri (PQRST)</td>
              <td style={tdBase} colSpan={3}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '4px 16px' }}>
                  <div><strong>P:</strong> {data.nyeri_p || '-'}</div>
                  <div><strong>Q:</strong> {data.nyeri_q || '-'}</div>
                  <div><strong>R:</strong> {data.nyeri_r || '-'}</div>
                  <div><strong>S:</strong> {data.nyeri_s || '-'}</div>
                  <div><strong>T:</strong> {data.nyeri_t || '-'}</div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* INDUKSI & OBAT INDUKSI */}
      <div>
        <SectionBar title="INDUKSI" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '18%' }} /><col style={{ width: '32%' }} />
            <col style={{ width: '18%' }} /><col style={{ width: '32%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>Jenis Anestesi</td>
              <td style={tdBase}>{data.jenis_anestesi || '-'}</td>
              <td style={tdLabel}>Jam Mulai Anestesi</td>
              <td style={tdBase}>{data.jam_mulai_anestesi || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Airway</td>
              <td style={tdBase}>{data.airway || '-'}</td>
              <td style={tdLabel}>Keterangan Airway</td>
              <td style={tdBase}>{data.airway_ket || '-'}</td>
            </tr>
          </tbody>
        </table>
        <table style={{ ...tbl, borderTop: 'none' }}>
          <colgroup>
            <col style={{ width: '6%' }} /><col style={{ width: '50%' }} />
            <col style={{ width: '12%' }} /><col style={{ width: '14%' }} /><col style={{ width: '18%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>No</th>
              <th style={{ ...thGrid, borderTop: 'none' }}>Obat Induksi</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Jumlah</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Satuan</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Jam Pemberian</th>
            </tr>
          </thead>
          <tbody>
            {!data.obat_induksi?.length ? (
              <tr><td colSpan={5} style={{ ...tdBase, textAlign: 'center', color: '#6b7280' }}>Tidak ada obat induksi</td></tr>
            ) : data.obat_induksi.map((o, i) => (
              <tr key={i}>
                <td style={{ ...tdBase, textAlign: 'center' }}>{i + 1}</td>
                <td style={tdBase}>{o.obat || '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.jumlah || '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.satuan || '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.jam_pemberian || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* AKSES VENA & POSISI PASIEN */}
      <div>
        <SectionBar title="AKSES VENA & POSISI PASIEN" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '6%' }} /><col style={{ width: '32%' }} />
            <col style={{ width: '18%' }} /><col style={{ width: '24%' }} /><col style={{ width: '20%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...thGrid, textAlign: 'center' }}>No</th>
              <th style={thGrid}>Akses Vena</th>
              <th style={{ ...thGrid, textAlign: 'center' }}>Ukuran IVCAT</th>
              <th style={thGrid}>Letak</th>
              <th style={thGrid}>Posisi</th>
            </tr>
          </thead>
          <tbody>
            {!data.akses_vena?.length ? (
              <tr><td colSpan={5} style={{ ...tdBase, textAlign: 'center', color: '#6b7280' }}>Belum ada data akses vena</td></tr>
            ) : data.akses_vena.map((v, i) => (
              <tr key={i}>
                <td style={{ ...tdBase, textAlign: 'center' }}>{i + 1}</td>
                <td style={tdBase}>{v.akses_vena || '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{v.ukuran_ivcat || '-'}</td>
                <td style={tdBase}>{v.letak || '-'}</td>
                <td style={tdBase}>{v.posisi || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table style={{ ...tbl, borderTop: 'none' }}>
          <colgroup>
            <col style={{ width: '22%' }} /><col style={{ width: '28%' }} />
            <col style={{ width: '18%' }} /><col style={{ width: '32%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={{ ...tdLabel, borderTop: 'none' }}>Posisi Manset TD</td>
              <td style={{ ...tdBase, borderTop: 'none' }}>{data.posisi_manset || '-'}</td>
              <td style={{ ...tdLabel, borderTop: 'none' }}>Posisi Pasien</td>
              <td style={{ ...tdBase, borderTop: 'none' }}>{data.posisi_pasien || '-'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* OBSERVASI & PEMBERIAN OBAT */}
      <div>
        <SectionBar title="OBSERVASI & PEMBERIAN OBAT" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '18%' }} /><col style={{ width: '82%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>Monitor</td>
              <td style={tdBase}>{data.monitor || '-'}</td>
            </tr>
          </tbody>
        </table>
        <table style={{ ...tbl, borderTop: 'none' }}>
          <colgroup>
            <col style={{ width: '14%' }} /><col style={{ width: '14%' }} /><col style={{ width: '13%' }} />
            <col style={{ width: '17%' }} /><col style={{ width: '12%' }} /><col style={{ width: '12%' }} /><col style={{ width: '18%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Sistolik</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Diastolik</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Nadi</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Laju Pernafasan</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>SpO2</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Suhu</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Jam Pemeriksaan</th>
            </tr>
          </thead>
          <tbody>
            {!data.observasi_ttv?.length ? (
              <tr><td colSpan={7} style={{ ...tdBase, textAlign: 'center', color: '#6b7280' }}>Belum ada observasi TTV</td></tr>
            ) : data.observasi_ttv.map((o, i) => (
              <tr key={i}>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.sistolik ? `${o.sistolik} mmHg` : '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.diastolik ? `${o.diastolik} mmHg` : '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.nadi ? `${o.nadi} x/mt` : '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.laju_pernafasan ? `${o.laju_pernafasan} x/mt` : '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.spo2 ? `${o.spo2}%` : '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.suhu ? `${o.suhu} °C` : '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.jam_pemeriksaan || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table style={{ ...tbl, borderTop: 'none' }}>
          <colgroup>
            <col style={{ width: '6%' }} /><col style={{ width: '48%' }} />
            <col style={{ width: '24%' }} /><col style={{ width: '22%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>No</th>
              <th style={{ ...thGrid, borderTop: 'none' }}>Pemberian Cairan / Obat</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Waktu</th>
              <th style={{ ...thGrid, textAlign: 'center', borderTop: 'none' }}>Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {!data.pemberian_obat?.length ? (
              <tr><td colSpan={4} style={{ ...tdBase, textAlign: 'center', color: '#6b7280' }}>Tidak ada pemberian cairan/obat</td></tr>
            ) : data.pemberian_obat.map((o, i) => (
              <tr key={i}>
                <td style={{ ...tdBase, textAlign: 'center' }}>{i + 1}</td>
                <td style={tdBase}>{o.obat || '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.waktu || '-'}</td>
                <td style={{ ...tdBase, textAlign: 'center' }}>{o.jumlah || '-'}{o.satuan ? ` ${o.satuan}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CATATAN */}
      <div>
        <SectionBar title="CATATAN" />
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '18%' }} /><col style={{ width: '32%' }} />
            <col style={{ width: '18%' }} /><col style={{ width: '32%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td style={tdLabel}>Tanggal Anestesi</td>
              <td style={tdBase}>{fmtTgl(data.tanggal_anestesi)}</td>
              <td style={tdLabel}>Jumlah Pendarahan</td>
              <td style={tdBase}>{data.jumlah_pendarahan || '- cc'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Mulai Anestesi</td>
              <td style={tdBase}>{data.mulai_anestesi || '-'}</td>
              <td style={tdLabel}>Selesai Anestesi</td>
              <td style={tdBase}>{data.selesai_anestesi || '-'}</td>
            </tr>
            <tr>
              <td style={tdLabel}>Catatan</td>
              <td style={{ ...tdBase, whiteSpace: 'pre-wrap' }} colSpan={3}>{data.catatan || '-'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
