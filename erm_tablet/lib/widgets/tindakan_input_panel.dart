import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../services/rad_service.dart';
import '../services/tindakan_service.dart';
import '../theme/app_theme.dart';
import 'clinical_ui.dart';
import 'modal_input_kit.dart';

/// showTindakanInputPanel — modal Input Tindakan Rawat Jalan di TENGAH
/// layar (header: tombol X + judul, tombol SIMPAN bar penuh). Balikin true
/// kalau ada tindakan yg tersimpan.
Future<bool> showTindakanInputPanel(
  BuildContext context, {
  required String noRawat,
  required String noRkmMedis,
  required String nmPasien,
  required String umur,
  required String kdDokter,
  required String kdPj,
  required String userNip,
  // true = Rawat Inap (tarif per bangsal/kelas, simpan ke rawat_inap_*).
  bool isRanap = false,
}) async {
  final saved = await showModalInput<bool>(
    context,
    label: 'Input Tindakan',
    builder: (_) => _TindakanInputPanel(noRawat: noRawat, noRkmMedis: noRkmMedis, nmPasien: nmPasien, umur: umur, kdDokter: kdDokter, kdPj: kdPj, userNip: userNip, isRanap: isRanap),
  );
  return saved == true;
}

String _rupiah(num n) => NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0).format(n);

/// _TindakanInputPanel — padanan ModalInputTindakan.tsx (web, tanpa
/// isRanap). Tiga jenis Penanganan menentukan tabel tujuan & tarifnya:
/// Dokter (rawat_jl_dr, tarif dokter), Petugas (rawat_jl_pr, tarif
/// petugas), Dokter & Petugas (rawat_jl_drpr, jumlah keduanya). Dokter =
/// dokter kunjungan; Petugas default = akun yg login. Endpoint SAMA PERSIS
/// dgn web (/api/tindakan/jenis-perawatan, /api/tindakan/simpan*).
class _TindakanInputPanel extends StatefulWidget {
  final String noRawat;
  final String noRkmMedis;
  final String nmPasien;
  final String umur;
  final String kdDokter;
  final String kdPj;
  final String userNip;
  final bool isRanap;
  const _TindakanInputPanel({required this.noRawat, required this.noRkmMedis, required this.nmPasien, required this.umur, required this.kdDokter, required this.kdPj, required this.userNip, this.isRanap = false});

  @override
  State<_TindakanInputPanel> createState() => _TindakanInputPanelState();
}

class _TindakanInputPanelState extends State<_TindakanInputPanel> {
  static const _penangananLabels = ['Penanganan Dokter', 'Penanganan Petugas', 'Dokter & Petugas'];
  int _penanganan = 0; // 0 dokter, 1 petugas, 2 keduanya

  final _searchCtrl = TextEditingController();
  Timer? _debounce;
  bool _searching = false;
  List<Map<String, dynamic>> _results = [];
  final List<Map<String, dynamic>> _selected = [];

  String _petugasNip = '';
  String _petugasNama = '';
  bool _pilihPetugas = false; // kolom cari petugas sedang dibuka
  final _petugasCtrl = TextEditingController();
  Timer? _petugasDebounce;
  List<Map<String, dynamic>> _petugasList = [];

  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _defaultPetugas();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _petugasDebounce?.cancel();
    _searchCtrl.dispose();
    _petugasCtrl.dispose();
    super.dispose();
  }

  /// Petugas default = akun yg login (dicocokkan PERSIS by NIP); tetap
  /// bisa diganti lewat "Ganti".
  Future<void> _defaultPetugas() async {
    if (widget.userNip.isEmpty) return;
    try {
      final list = await RadService.searchPetugas(widget.userNip);
      final match = list.where((p) => p['nip'] == widget.userNip).firstOrNull;
      if (match == null || !mounted || _petugasNip.isNotEmpty) return;
      setState(() {
        _petugasNip = widget.userNip;
        _petugasNama = match['nama'] as String? ?? '';
      });
    } catch (_) {/* diam, petugas dipilih manual */}
  }

  void _onPetugasChanged(String value) {
    _petugasDebounce?.cancel();
    _petugasDebounce = Timer(const Duration(milliseconds: 250), () async {
      try {
        final list = await RadService.searchPetugas(value.trim());
        if (mounted && _petugasCtrl.text == value) setState(() => _petugasList = list);
      } catch (_) {/* diam */}
    });
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    final q = value.trim();
    if (q.isEmpty) {
      setState(() {
        _results = [];
        _searching = false;
      });
      return;
    }
    setState(() => _searching = true);
    _debounce = Timer(const Duration(milliseconds: 300), () async {
      var list = <Map<String, dynamic>>[];
      try {
        list = await TindakanService.searchJenis(q, kdPj: widget.kdPj, ranapNoRawat: widget.isRanap ? widget.noRawat : null);
      } catch (_) {/* diam, tampil "Tidak ada hasil pencarian" */}
      if (!mounted || _searchCtrl.text.trim() != q) return;
      setState(() {
        _results = list;
        _searching = false;
      });
    });
  }

  bool _isSelected(Map<String, dynamic> item) => _selected.any((s) => s['kd_jenis_prw'] == item['kd_jenis_prw']);

  void _toggle(Map<String, dynamic> item) {
    setState(() {
      if (_isSelected(item)) {
        _selected.removeWhere((s) => s['kd_jenis_prw'] == item['kd_jenis_prw']);
      } else {
        _selected.add(item);
      }
      _error = null;
    });
  }

  num _n(Map<String, dynamic> item, String key) => item[key] as num? ?? 0;

  /// Tarif yg ditampilkan & disimpan mengikuti Penanganan aktif.
  num _tarif(Map<String, dynamic> item) {
    final dr = _n(item, 'total_byrdr');
    final pr = _n(item, 'tarif_tindakanpr');
    return _penanganan == 0 ? dr : (_penanganan == 1 ? pr : dr + pr);
  }

  Future<void> _submit() async {
    if (_selected.isEmpty) {
      setState(() => _error = 'Pilih minimal satu jenis tindakan terlebih dahulu!');
      return;
    }
    if (_penanganan != 0 && _petugasNip.isEmpty) {
      setState(() => _error = 'Pilih petugas terlebih dahulu!');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final now = DateTime.now();
    final tgl = DateFormat('yyyy-MM-dd').format(now);
    final jam = DateFormat('HH:mm:ss').format(now);
    final endpoint = const ['simpan', 'simpan-petugas', 'simpan-drpr'][_penanganan];
    var ok = 0;
    var gagal = 0;
    for (final item in _selected) {
      final tarifDr = _n(item, 'total_byrdr');
      final tarifPr = _n(item, 'tarif_tindakanpr');
      try {
        await TindakanService.simpan(endpoint, {
          'no_rawat': widget.noRawat,
          'kd_jenis_prw': item['kd_jenis_prw'],
          if (_penanganan != 1) 'kd_dokter': widget.kdDokter,
          if (_penanganan != 0) 'nip': _petugasNip,
          'tgl_perawatan': tgl,
          'jam_rawat': jam,
          'material': _n(item, 'material'),
          'bhp': _n(item, 'bhp'),
          if (_penanganan != 1) 'tarif_tindakandr': tarifDr,
          if (_penanganan != 0) 'tarif_tindakanpr': tarifPr,
          'kso': _n(item, 'kso'),
          'menejemen': _n(item, 'menejemen'),
          'biaya_rawat': _tarif(item),
        }, ranap: widget.isRanap);
        ok++;
      } catch (_) {
        gagal++;
      }
    }
    if (!mounted) return;
    if (ok == 0) {
      setState(() {
        _error = 'Gagal menyimpan semua tindakan';
        _saving = false;
      });
      return;
    }
    if (gagal > 0) {
      // Sebagian gagal: tetap tutup & muat ulang (yg berhasil sudah
      // tersimpan), tapi beri tahu jumlahnya dulu.
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          content: Text('$ok tindakan berhasil disimpan, $gagal gagal'),
          actions: [TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('OK'))],
        ),
      );
      if (!mounted) return;
    }
    Navigator.of(context).pop(true);
  }

  Widget _label(String text) => KitLabel(text, required: true);

  @override
  Widget build(BuildContext context) {
    final bisaSimpan = !_saving && _selected.isNotEmpty;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ModalInputHeader(
          title: 'Input Tindakan',
          subtitle: infoPasien([widget.noRawat, widget.noRkmMedis, widget.nmPasien, widget.umur]),
          canSave: bisaSimpan,
          saving: _saving,
          onSave: _submit,
        ),
        Expanded(child: ListView(padding: const EdgeInsets.all(20), children: _buildBody())),
        if (_error != null) KitErrorBox(_error!),
      ],
    );
  }

  List<Widget> _buildBody() {
    final query = _searchCtrl.text.trim();
    return [
      KitSegment(
        labels: _penangananLabels,
        index: _penanganan,
        onChanged: (i) => setState(() {
          _penanganan = i;
          _error = null;
        }),
      ),
      const SizedBox(height: 18),
      if (_penanganan != 0) ...[_label('Petugas'), _buildPetugas(), const SizedBox(height: 16)],
      _label('Cari Tindakan${_selected.isEmpty ? '' : ' (${_selected.length} dipilih)'}'),
      TextField(
        controller: _searchCtrl,
        onChanged: _onSearchChanged,
        decoration: kitDeco(
          hint: 'Cari nama/kode tindakan...',
          prefixIcon: const Icon(Icons.search_rounded, size: 18, color: kTextMuted),
        ),
        style: const TextStyle(fontSize: 14, color: kText),
      ),
      if (query.isNotEmpty) _buildResults(),
      const SizedBox(height: 16),
      Container(
        decoration: BoxDecoration(color: Colors.white, border: Border.all(color: kLine), borderRadius: BorderRadius.circular(10)),
        clipBehavior: Clip.antiAlias,
        child: Column(
          children: [
            Container(
              color: kSurfaceSubtle,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: const Row(
                children: [
                  SizedBox(width: 36, child: Text('P', textAlign: TextAlign.center, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: kTextSub))),
                  SizedBox(width: 112, child: Text('Kode', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: kTextSub))),
                  Expanded(child: Text('Nama Tindakan', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: kTextSub))),
                  SizedBox(width: 130, child: Text('Tarif', textAlign: TextAlign.right, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: kTextSub))),
                ],
              ),
            ),
            if (_selected.isEmpty)
              const Padding(padding: EdgeInsets.symmetric(horizontal: 16, vertical: 22), child: Text('Belum ada tindakan dipilih', style: TextStyle(fontSize: 13.5, color: kTextMuted)))
            else
              for (final item in _selected)
                InkWell(
                  onTap: () => _toggle(item),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 48),
                    decoration: const BoxDecoration(border: Border(top: BorderSide(color: kLine))),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    child: Row(
                      children: [
                        SizedBox(width: 36, child: Icon(Icons.check_box_rounded, size: 22, color: kPrimary)),
                        SizedBox(width: 112, child: Text('${item['kd_jenis_prw'] ?? ''}', style: kitCodeStyle)),
                        Expanded(child: Text('${item['nm_perawatan'] ?? ''}', style: kitCellStyle, maxLines: 2, overflow: TextOverflow.ellipsis)),
                        SizedBox(
                          width: 130,
                          child: Text(
                            _rupiah(_tarif(item)),
                            textAlign: TextAlign.right,
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kText, fontFeatures: [FontFeature.tabularFigures()]),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
    ];
  }

  Widget _buildPetugas() {
    if (_petugasNip.isNotEmpty && !_pilihPetugas) {
      return Container(
        padding: const EdgeInsets.fromLTRB(14, 6, 8, 6),
        decoration: BoxDecoration(
          color: kPrimarySoft,
          border: Border.all(color: kPrimary.withValues(alpha: 0.3)),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          children: [
            Icon(Icons.badge_outlined, size: 18, color: kPrimary),
            const SizedBox(width: 10),
            Expanded(child: Text('$_petugasNip · $_petugasNama', style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w500, color: kText))),
            TextButton(
              onPressed: () => setState(() {
                _pilihPetugas = true;
                _petugasCtrl.clear();
                _onPetugasChanged('');
              }),
              style: TextButton.styleFrom(minimumSize: Size.zero, padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6), tapTargetSize: MaterialTapTargetSize.shrinkWrap),
              child: Text('Ganti', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: kPrimary)),
            ),
          ],
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          controller: _petugasCtrl,
          onChanged: _onPetugasChanged,
          onTap: () {
            if (_petugasList.isEmpty) _onPetugasChanged(_petugasCtrl.text);
          },
          decoration: kitDeco(hint: 'Cari nama petugas...'),
          style: const TextStyle(fontSize: 14, color: kText),
        ),
        if (_petugasList.isNotEmpty)
          Container(
            margin: const EdgeInsets.only(top: 6),
            constraints: const BoxConstraints(maxHeight: 200),
            decoration: BoxDecoration(color: Colors.white, border: Border.all(color: kLine), borderRadius: BorderRadius.circular(10)),
            clipBehavior: Clip.antiAlias,
            child: ListView.separated(
              padding: EdgeInsets.zero,
              shrinkWrap: true,
              itemCount: _petugasList.length,
              separatorBuilder: (_, __) => const Divider(height: 1, color: kLine),
              itemBuilder: (context, i) {
                final p = _petugasList[i];
                return InkWell(
                  onTap: () => setState(() {
                    _petugasNip = p['nip'] as String? ?? '';
                    _petugasNama = p['nama'] as String? ?? '';
                    _pilihPetugas = false;
                    _error = null;
                  }),
                  child: Padding(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10), child: Text('${p['nama'] ?? ''} (${p['nip'] ?? ''})', style: const TextStyle(fontSize: 13.5, color: kText))),
                );
              },
            ),
          ),
      ],
    );
  }

  Widget _buildResults() {
    return Container(
      margin: const EdgeInsets.only(top: 6),
      constraints: const BoxConstraints(maxHeight: 400),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: kLine),
        borderRadius: BorderRadius.circular(10),
        boxShadow: const [BoxShadow(color: Color(0x14101828), blurRadius: 12, offset: Offset(0, 4))],
      ),
      clipBehavior: Clip.antiAlias,
      child: _searching
          ? const Padding(padding: EdgeInsets.all(14), child: ClinicalInlineSkeleton(lines: 3))
          : _results.isEmpty
              ? const Padding(padding: EdgeInsets.all(20), child: Text('Tidak ada hasil pencarian', textAlign: TextAlign.center, style: TextStyle(fontSize: 13.5, color: kTextMuted)))
              : ListView.separated(
                  padding: EdgeInsets.zero,
                  shrinkWrap: true,
                  itemCount: _results.length,
                  separatorBuilder: (_, __) => const Divider(height: 1, color: kLine),
                  itemBuilder: (context, i) {
                    final item = _results[i];
                    return KitOptionRow(
                      title: '${item['nm_perawatan'] ?? ''}',
                      code: '${item['kd_jenis_prw'] ?? ''}',
                      query: _searchCtrl.text.trim(),
                      selected: _isSelected(item),
                      onTap: () => _toggle(item),
                      trailing: Text(
                        _rupiah(_tarif(item)),
                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: kText, fontFeatures: [FontFeature.tabularFigures()]),
                      ),
                    );
                  },
                ),
    );
  }
}
