import 'package:flutter/material.dart';
import '../models/lab_item.dart';
import '../models/ranap_patient.dart';
import '../services/lab_service.dart';
import '../theme/app_theme.dart';
import '../widgets/clinical_ui.dart';
import '../widgets/lab_input_panel.dart';
import '../widgets/modal_input_kit.dart';

/// LabTab — Laboratorium Rawat Inap (read-only dulu, sama pola dgn
/// ResepTab), padanan LabTab.tsx (web): Riwayat Permintaan (PK/PA yg
/// masih Pending, blm ada hasil) + Hasil Periksa Laboratorium (PK+PA yg
/// sudah keluar, digabung & diurutkan tgl terbaru). Endpoint SAMA PERSIS
/// (/api/lab/riwayat-pk, /api/lab/riwayat-pa, /api/lab/hasil-detail),
/// tidak ada endpoint baru. Tombol "Buat Permintaan Lab" (modal
/// lab_input_panel.dart, padanan ModalInputLab.tsx) tampil kalau
/// [kdDokter] diisi (layar pemeriksaan Rawat Jalan).
class LabTab extends StatefulWidget {
  final RanapPatient patient;
  // true = kartu/tabel putih radius 4 (layar pemeriksaan Rawat Jalan),
  // sama dgn ResepTab(ralan).
  final bool flat;
  // Dokter perujuk & cara bayar kunjungan — diisi = tombol Buat Permintaan.
  final String kdDokter;
  final String kdPj;
  // true = kunjungan Rawat Inap (permintaan_lab.status 'ranap').
  final bool ranap;
  const LabTab({super.key, required this.patient, this.flat = false, this.kdDokter = '', this.kdPj = '', this.ranap = false});

  @override
  State<LabTab> createState() => _LabTabState();
}

class _LabTabState extends State<LabTab> {
  bool _loading = true;
  String? _error;
  List<LabPermintaanItem> _pending = [];
  List<LabHasilItem> _hasil = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final noRawat = widget.patient.noRawat;
      final results = await Future.wait([
        LabService.getRiwayatPK(noRawat),
        LabService.getRiwayatPA(noRawat),
        LabService.getHasilDetail(noRawat, 'PK'),
        LabService.getHasilDetail(noRawat, 'PA'),
      ]);
      final riwayatPK = results[0] as List<LabPermintaanItem>;
      final riwayatPA = results[1] as List<LabPermintaanItem>;
      final hasilPK = results[2] as List<LabHasilItem>;
      final hasilPA = results[3] as List<LabHasilItem>;

      final pending = [...riwayatPK, ...riwayatPA].where((it) => !it.sudahAdaHasil).toList();
      final hasil = [...hasilPK, ...hasilPA]..sort((a, b) => '${b.tglPeriksa} ${b.jam}'.compareTo('${a.tglPeriksa} ${a.jam}'));

      if (!mounted) return;
      setState(() {
        _pending = pending;
        _hasil = hasil;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Gagal mengambil data laboratorium';
        _loading = false;
      });
    }
  }

  Future<void> _buatPermintaan() async {
    final p = widget.patient;
    final noorder = await showLabInputPanel(context, noRawat: p.noRawat, noRkmMedis: p.noRkmMedis, nmPasien: p.nmPasien, umur: p.umur, kdDokter: widget.kdDokter, kdPj: widget.kdPj, statusLanjut: widget.ranap ? 'ranap' : 'ralan');
    if (noorder == null || !mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text('Permintaan lab berhasil disimpan — No. $noorder'), backgroundColor: const Color(0xFF16A34A)));
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.kdDokter.isEmpty) return _buildContent();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
          child: KitTabButton(label: 'Buat Permintaan Lab', onPressed: _buatPermintaan),
        ),
        Expanded(child: _buildContent()),
      ],
    );
  }

  Widget _buildContent() {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const ClinicalListSkeleton(cards: 2, rowsPerCard: 3)
          : _error != null
              ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(_error!, style: const TextStyle(fontSize: 13, color: Color(0xFFB42318)))))
              : (_pending.isEmpty && _hasil.isEmpty)
                  ? ListView(
                      padding: const EdgeInsets.all(20),
                      children: const [
                        ClinicalEmptyCard(
                          icon: Icons.science_outlined,
                          title: 'Belum Ada Data Laboratorium',
                          subtitle: 'Belum ada permintaan atau hasil laboratorium untuk pasien ini.',
                        ),
                      ],
                    )
                  : ListView(
                      padding: const EdgeInsets.all(20),
                      children: [
                        if (_pending.isNotEmpty) ...[
                          const Padding(
                            padding: EdgeInsets.only(bottom: 10),
                            child: Text('Riwayat Permintaan', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: kText)),
                          ),
                          ..._pending.map((it) => _PermintaanCard(item: it, flat: widget.flat)),
                          const SizedBox(height: 12),
                        ],
                        if (_hasil.isNotEmpty) ...[
                          const Padding(
                            padding: EdgeInsets.only(bottom: 10),
                            child: Text('Hasil Periksa Laboratorium', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: kText)),
                          ),
                          ..._hasil.map((it) => _HasilCard(item: it, flat: widget.flat)),
                        ],
                      ],
                    ),
    );
  }
}

class _PermintaanCard extends StatelessWidget {
  final LabPermintaanItem item;
  final bool flat;
  const _PermintaanCard({required this.item, this.flat = false});

  @override
  Widget build(BuildContext context) {
    final pk = item.kategori == 'pk';
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: clinicalCardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 10,
            runSpacing: 6,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                decoration: BoxDecoration(
                  color: pk ? kPrimarySoft : const Color(0xFFF2F4F7),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  pk ? 'LAB PK' : 'LAB PA',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: pk ? kPrimary : kTextSub),
                ),
              ),
              Text(
                item.noorder,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kText, fontFeatures: [FontFeature.tabularFigures()]),
              ),
              Text(
                '${_fmtTgl(item.tglPermintaan)} ${item.jamPermintaan}',
                style: const TextStyle(fontSize: 13, color: kTextMuted, fontFeatures: [FontFeature.tabularFigures()]),
              ),
              if (item.nmDokter.isNotEmpty)
                Text('·  ${item.nmDokter}', style: const TextStyle(fontSize: 13, color: kTextSub)),
            ],
          ),
          const SizedBox(height: 10),
          Text('Diagnosis: ${item.diagnosaKlinis.isEmpty ? '-' : item.diagnosaKlinis}', style: const TextStyle(fontSize: 13.5, color: kText)),
          if (item.informasiTambahan.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('Info Tambahan: ${item.informasiTambahan}', style: const TextStyle(fontSize: 13, color: kTextSub)),
          ],
          if (item.detailPemeriksaan.isNotEmpty) ...[
            const Padding(padding: EdgeInsets.only(top: 12, bottom: 10), child: Divider(height: 1, color: kLine)),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: item.detailPemeriksaan
                  .map((d) => Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: kSurfaceSubtle,
                          border: Border.all(color: kLine),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(d.nmPerawatan.isEmpty ? d.kdJenisPrw : d.nmPerawatan, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: kText)),
                      ))
                  .toList(),
            ),
          ],
        ],
      ),
    );
  }

  String _fmtTgl(String tgl) {
    if (tgl.isEmpty || tgl == '0000-00-00') return '-';
    final datePart = tgl.contains('T') ? tgl.split('T')[0] : tgl;
    final parts = datePart.split('-');
    if (parts.length != 3) return tgl;
    return '${parts[2].substring(0, 2)}/${parts[1]}/${parts[0]}';
  }
}

class _HasilCard extends StatelessWidget {
  final LabHasilItem item;
  final bool flat;
  const _HasilCard({required this.item, this.flat = false});

  @override
  Widget build(BuildContext context) {
    final pk = item.kategori == 'pk';
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: clinicalCardDecoration(),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: const BoxDecoration(color: Colors.white, border: Border(bottom: BorderSide(color: kLine))),
            child: Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 10,
              runSpacing: 6,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    color: pk ? kPrimarySoft : const Color(0xFFF2F4F7),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    pk ? 'LAB PK' : 'LAB PA',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: pk ? kPrimary : kTextSub),
                  ),
                ),
                Text(item.nmPerawatan, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kText)),
                Text('${_fmtTgl(item.tglPeriksa)} ${item.jam}', style: const TextStyle(fontSize: 13, color: kTextMuted, fontFeatures: [FontFeature.tabularFigures()])),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: item.detail.isEmpty
                ? const Text('Belum ada hasil detail', style: TextStyle(fontSize: 13, color: kTextMuted, fontStyle: FontStyle.italic))
                : Table(
                    border: const TableBorder(top: BorderSide(color: kLine), horizontalInside: BorderSide(color: kLine)),
                    columnWidths: const {0: FlexColumnWidth(3), 1: FlexColumnWidth(2), 2: FlexColumnWidth(2), 3: FlexColumnWidth(2)},
                    children: [
                      TableRow(
                        decoration: const BoxDecoration(color: kSurfaceSubtle),
                        children: ['Pemeriksaan', 'Hasil', 'Nilai Rujukan', 'Keterangan'].map((h) => _cell(h, color: kTextSub, bold: true)).toList(),
                      ),
                      for (final d in item.detail)
                        TableRow(children: [
                          _cell(d.pemeriksaan.isEmpty ? '-' : d.pemeriksaan, color: kText),
                          _cell('${d.nilai.isEmpty ? '-' : d.nilai} ${d.satuan}'.trim(), color: kText, tabular: true, semibold: true),
                          _cell('${d.nilaiRujukan.isEmpty ? '-' : d.nilaiRujukan} ${d.satuan}'.trim(), color: kTextSub, tabular: true),
                          _cell(d.keterangan.isEmpty ? '-' : d.keterangan, color: kTextSub),
                        ]),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _cell(String text, {required Color color, bool bold = false, bool semibold = false, bool tabular = false}) => Padding(
        padding: EdgeInsets.symmetric(horizontal: 10, vertical: bold ? 9 : 11),
        child: Text(
          text,
          style: TextStyle(
            fontSize: bold ? 12.5 : 13.5,
            color: color,
            fontWeight: bold || semibold ? FontWeight.w600 : FontWeight.w400,
            fontFeatures: tabular ? const [FontFeature.tabularFigures()] : null,
          ),
        ),
      );

  String _fmtTgl(String tgl) {
    if (tgl.isEmpty || tgl == '0000-00-00') return '-';
    final datePart = tgl.contains('T') ? tgl.split('T')[0] : tgl;
    final parts = datePart.split('-');
    if (parts.length != 3) return tgl;
    return '${parts[2].substring(0, 2)}/${parts[1]}/${parts[0]}';
  }
}
