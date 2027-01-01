import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/soap_item.dart';
import '../services/soap_ralan_service.dart';
import '../theme/app_theme.dart';
import 'clinical_ui.dart';
import 'modal_input_kit.dart';

/// Panel "Riwayat SOAPIE" — padanan RiwayatSoapieModal.tsx (web), dibuka
/// dari tombol Lihat SOAPIE di form SOAP/CPPT Poliklinik. Panel geser dari
/// kanan bergaya Quiet Clinical Emerald: header putih tenang, filter
/// kunjungan, kartu riwayat per kunjungan, dan aksi Salin tonal.
Future<SoapItem?> showRiwayatSoapiePanel(
  BuildContext context, {
  required String noRkmMedis,
  required String nmPasien,
}) {
  return showGeneralDialog<SoapItem>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Riwayat SOAPIE',
    barrierColor: const Color(0x66101828),
    transitionDuration: const Duration(milliseconds: 240),
    pageBuilder: (context, _, __) => Align(
      alignment: Alignment.centerRight,
      child: FractionallySizedBox(
        widthFactor: 0.6,
        heightFactor: 1,
        child: Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.horizontal(left: Radius.circular(14)),
            boxShadow: [
              BoxShadow(
                color: Color(0x28101828),
                blurRadius: 28,
                offset: Offset(-6, 0),
              ),
            ],
          ),
          clipBehavior: Clip.antiAlias,
          child: _RiwayatSoapiePanel(
            noRkmMedis: noRkmMedis,
            nmPasien: nmPasien,
          ),
        ),
      ),
    ),
    transitionBuilder: (context, anim, __, child) {
      final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
      return SlideTransition(
        position: Tween<Offset>(begin: const Offset(1, 0), end: Offset.zero)
            .animate(curved),
        child: FadeTransition(
          opacity: Tween<double>(begin: 0.85, end: 1).animate(curved),
          child: child,
        ),
      );
    },
  );
}

const _kFilter = {
  'last5': '5 Kunjungan Terakhir',
  'all': 'Semua Kunjungan',
  'dateRange': 'Berdasarkan Tanggal',
  'specific': 'No. Rawat Tertentu',
};

class _RiwayatSoapiePanel extends StatefulWidget {
  final String noRkmMedis;
  final String nmPasien;
  const _RiwayatSoapiePanel({required this.noRkmMedis, required this.nmPasien});

  @override
  State<_RiwayatSoapiePanel> createState() => _RiwayatSoapiePanelState();
}

class _RiwayatSoapiePanelState extends State<_RiwayatSoapiePanel> {
  String _filter = 'last5';
  DateTime _dari = DateTime.now();
  DateTime _sampai = DateTime.now();
  final _noRawatCtrl = TextEditingController();
  bool _loading = false;
  String? _error;
  List<SoapieKunjungan> _data = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _noRawatCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (_filter == 'specific' && _noRawatCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Silakan masukkan No. Rawat terlebih dahulu');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final fmt = DateFormat('yyyy-MM-dd');
      final data = await SoapRalanService.getRiwayatSoapie(
        widget.noRkmMedis,
        filter: _filter,
        dateFrom: fmt.format(_dari),
        dateTo: fmt.format(_sampai),
        noRawat: _noRawatCtrl.text.trim(),
      );
      if (!mounted) return;
      setState(() {
        _data = data;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _data = const [];
        _error = 'Gagal mengambil riwayat SOAPIE';
        _loading = false;
      });
    }
  }

  Future<void> _pilihTanggal(bool dari) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: dari ? _dari : _sampai,
      firstDate: DateTime(2000),
      lastDate: DateTime.now().add(const Duration(days: 1)),
    );
    if (picked == null) return;
    setState(() => dari ? _dari = picked : _sampai = picked);
  }

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.of(context).padding.top;
    return Material(
      color: Colors.white,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Header putih tenang — selaras dgn navbar & seluruh modal input.
          Container(
            height: top + 64,
            padding: EdgeInsets.fromLTRB(20, top, 12, 0),
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(bottom: BorderSide(color: kLine)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'Riwayat SOAPIE',
                        style: TextStyle(
                          fontSize: 16.5,
                          fontWeight: FontWeight.w600,
                          color: kText,
                          letterSpacing: -0.2,
                        ),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        '${widget.nmPasien}  ·  No. RM ${widget.noRkmMedis}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          color: kTextMuted,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Tutup',
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close_rounded, color: kTextSub, size: 22),
                  style: IconButton.styleFrom(
                    minimumSize: const Size(40, 40),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              ],
            ),
          ),
          _buildFilter(),
          Expanded(
            child: Container(
              color: kBg,
              child: _buildList(),
            ),
          ),
        ],
      ),
    );
  }

  /// Baris filter tenang — dropdown pill + input tambahan sesuai filter.
  Widget _buildFilter() {
    final perluCari = _filter == 'dateRange' || _filter == 'specific';
    final fmt = DateFormat('d MMM yyyy', 'id_ID');
    final kunjunganAda = _data.where((k) => k.soapie.isNotEmpty).length;

    Widget tanggal(String label, DateTime v, VoidCallback onTap) => InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(8),
          child: Container(
            height: 38,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: kSurfaceSubtle,
              border: Border.all(color: kInputBorder),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Text('$label ', style: const TextStyle(fontSize: 12.5, color: kTextMuted)),
              Text(
                fmt.format(v),
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: kText,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(width: 6),
              const Icon(Icons.calendar_today_outlined, size: 14, color: kTextMuted),
            ]),
          ),
        );

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: kLine)),
      ),
      child: Row(
        children: [
          PopupMenuButton<String>(
            tooltip: 'Filter kunjungan',
            position: PopupMenuPosition.under,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: const BorderSide(color: kLine),
            ),
            elevation: 4,
            color: Colors.white,
            onSelected: (v) {
              setState(() => _filter = v);
              if (v == 'last5' || v == 'all') _load();
            },
            itemBuilder: (_) => _kFilter.entries
                .map((e) => PopupMenuItem<String>(
                      value: e.key,
                      child: Row(children: [
                        SizedBox(
                          width: 22,
                          child: e.key == _filter
                              ? Icon(Icons.check_rounded, size: 18, color: kPrimary)
                              : null,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          e.value,
                          style: TextStyle(
                            fontSize: 13.5,
                            fontWeight: e.key == _filter ? FontWeight.w600 : FontWeight.w400,
                            color: e.key == _filter ? kPrimary : kText,
                          ),
                        ),
                      ]),
                    ))
                .toList(),
            child: Container(
              height: 38,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                color: kSurfaceSubtle,
                border: Border.all(color: kInputBorder),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(Icons.tune_rounded, size: 16, color: kPrimary),
                const SizedBox(width: 8),
                Text(
                  _kFilter[_filter]!,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: kText,
                  ),
                ),
                const SizedBox(width: 4),
                const Icon(Icons.keyboard_arrow_down_rounded, size: 20, color: kTextSub),
              ]),
            ),
          ),
          if (_filter == 'dateRange') ...[
            const SizedBox(width: 8),
            tanggal('Dari', _dari, () => _pilihTanggal(true)),
            const SizedBox(width: 8),
            tanggal('Sampai', _sampai, () => _pilihTanggal(false)),
          ],
          if (_filter == 'specific') ...[
            const SizedBox(width: 10),
            Expanded(
              child: SizedBox(
                height: 38,
                child: TextField(
                  controller: _noRawatCtrl,
                  onSubmitted: (_) => _load(),
                  style: const TextStyle(fontSize: 13.5, color: kText),
                  decoration: kitDeco(hint: 'No. Rawat, mis. 2026/04/13/000003').copyWith(
                    constraints: const BoxConstraints(maxHeight: 38),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  ),
                ),
              ),
            ),
          ] else
            const Spacer(),
          if (perluCari) ...[
            const SizedBox(width: 10),
            FilledButton.icon(
              onPressed: _loading ? null : _load,
              icon: const Icon(Icons.search_rounded, size: 16),
              label: const Text('Cari'),
              style: FilledButton.styleFrom(
                backgroundColor: kPrimary,
                foregroundColor: Colors.white,
                elevation: 0,
                minimumSize: const Size(0, 38),
                padding: const EdgeInsets.symmetric(horizontal: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
              ),
            ),
          ] else if (!_loading && _error == null && kunjunganAda > 0)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: kSurfaceSubtle,
                border: Border.all(color: kLine),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                '$kunjunganAda kunjungan',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                  color: kTextSub,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildList() {
    if (_loading) return const ClinicalListSkeleton(cards: 3, rowsPerCard: 3);
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(_error!, style: const TextStyle(fontSize: 13.5, color: kKitRed)),
        ),
      );
    }
    final ada = _data.where((k) => k.soapie.isNotEmpty).toList();
    if (ada.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(20),
        children: const [
          ClinicalEmptyCard(
            icon: Icons.history_edu_outlined,
            title: 'Belum Ada Riwayat SOAPIE',
            subtitle: 'Tidak ditemukan catatan SOAPIE pasien pada rentang filter ini.',
          ),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [for (final k in ada) _kunjunganCard(k)],
    );
  }

  Widget _kunjunganCard(SoapieKunjungan k) {
    final isRanap = k.statusLanjut == 'Ranap';
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: clinicalCardDecoration(),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            decoration: const BoxDecoration(
              color: kSurfaceSubtle,
              border: Border(bottom: BorderSide(color: kLine)),
            ),
            child: Row(children: [
              Text(
                k.noRawat,
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                  color: kText,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(width: 8),
              const Text('·', style: TextStyle(color: kTextMuted)),
              const SizedBox(width: 8),
              Text(
                soapTanggal(k.tglRegistrasi),
                style: const TextStyle(
                  fontSize: 13,
                  color: kTextMuted,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const Spacer(),
              if (k.statusLanjut.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    color: isRanap ? const Color(0xFFF2F4F7) : kPrimarySoft,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    isRanap ? 'Rawat Inap' : 'Rawat Jalan',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: isRanap ? kTextSub : kPrimary,
                    ),
                  ),
                ),
            ]),
          ),
          for (var i = 0; i < k.soapie.length; i++) ...[
            if (i > 0) const Divider(height: 1, color: kLine),
            _soapieItem(k.soapie[i]),
          ],
        ],
      ),
    );
  }

  Widget _soapieItem(SoapItem s) {
    Widget baris(String label, String isi, {bool alert = false}) {
      if (isi.trim().isEmpty) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              constraints: const BoxConstraints(minWidth: 24),
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: alert ? const Color(0xFFFEF3F2) : kSurfaceSubtle,
                border: Border.all(
                  color: alert ? const Color(0xFFFECDCA) : kLine,
                ),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: alert ? kKitRed : kPrimaryDark,
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(top: 1),
                child: Text(
                  isi.trim(),
                  style: const TextStyle(
                    fontSize: 13.5,
                    height: 1.45,
                    color: kText,
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }

    final ttv = [
      if (s.tensi.isNotEmpty) 'TD ${s.tensi}',
      if (s.nadi.isNotEmpty) 'Nadi ${s.nadi}',
      if (s.suhuTubuh.isNotEmpty) 'Suhu ${s.suhuTubuh}°C',
      if (s.respirasi.isNotEmpty) 'RR ${s.respirasi}',
      if (s.spo2.isNotEmpty) 'SpO2 ${s.spo2}%',
      if (s.gcs.isNotEmpty) 'GCS ${s.gcs}',
      if (s.tinggi.isNotEmpty) 'TB ${s.tinggi} cm',
      if (s.berat.isNotEmpty) 'BB ${s.berat} kg',
    ].join('  ·  ');

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    s.nama.isEmpty ? s.nip : s.nama,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: kText,
                    ),
                  ),
                  const SizedBox(height: 1),
                  Text(
                    '${soapTanggal(s.tglPerawatan)}  ·  ${s.jamRawat}',
                    style: const TextStyle(
                      fontSize: 12,
                      color: kTextMuted,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            NeutralOutlinedButton(
              label: 'Salin',
              icon: Icons.copy_rounded,
              tonalPrimary: true,
              minHeight: 34,
              onPressed: () => Navigator.of(context).pop(s),
            ),
          ]),
          if (ttv.isNotEmpty)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(top: 10),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: kSurfaceSubtle,
                border: Border.all(color: kLine),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                ttv,
                style: const TextStyle(
                  fontSize: 12,
                  color: kTextSub,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
            ),
          baris('S', s.keluhan),
          baris('O', s.pemeriksaan),
          baris('A', s.penilaian),
          baris('P', s.rtl),
          baris('I', s.instruksi),
          baris('E', s.evaluasi),
          baris('Alergi', s.alergi, alert: true),
        ],
      ),
    );
  }
}

/// Tanggal dari API bisa ISO ("2026-04-13T00:00:00+07:00") atau sudah
/// dd/MM/yyyy — tampilkan dd/MM/yyyy.
String soapTanggal(String raw) {
  if (raw.length >= 10 && raw[4] == '-') {
    return '${raw.substring(8, 10)}/${raw.substring(5, 7)}/${raw.substring(0, 4)}';
  }
  return raw.isEmpty ? '-' : raw;
}
