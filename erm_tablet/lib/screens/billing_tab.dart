import 'package:flutter/material.dart';

import '../services/api_client.dart';
import '../services/billing_service.dart';
import '../theme/app_theme.dart';
import '../widgets/clinical_ui.dart';
import '../widgets/modal_input_kit.dart';

const _kRed = Color(0xFFB42318);

/// BillingTab — rincian billing kunjungan, padanan PreviewBilling.tsx
/// (web) / billing Khanza: GET /api/billing-preview. Baris 0-5 (identitas
/// nota) sengaja tidak ditampilkan (sudah ada di panel Data Pasien);
/// sisanya kelompok biaya + item, ditutup TOTAL BIAYA.
///
/// Tombol "Potongan Biaya" — dokter bisa memberi diskon (mis. konsultasi
/// gratis) lewat tabel Khanza pengurangan_biaya; tarif & jasa medis asli
/// tidak diubah, potongan tampil sbg kelompok "Potongan Biaya" (negatif).
/// Nonaktif kalau nota sudah disimpan kasir. Gaya SAMA dgn tab Tindakan.
class BillingTab extends StatefulWidget {
  final String noRawat;
  const BillingTab({super.key, required this.noRawat});

  @override
  State<BillingTab> createState() => _BillingTabState();
}

class _BillingTabState extends State<BillingTab> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _rows = [];
  bool _notaTersimpan = false;
  List<Map<String, dynamic>> _potongan = [];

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
      final res = await Future.wait([BillingService.getPreview(widget.noRawat), BillingService.getPotongan(widget.noRawat)]);
      final pot = res[1] as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _rows = res[0] as List<Map<String, dynamic>>;
        _notaTersimpan = pot['nota_tersimpan'] == true;
        _potongan = (pot['potongan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
      });
    } catch (_) {
      if (mounted) setState(() => _error = 'Gagal memuat data billing');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  num _n(Map<String, dynamic> r, String k) => (r[k] as num?) ?? 0;

  /// Item berbiaya (bukan kepala kelompok/subtotal/potongan) — pilihan cepat
  /// "gratiskan" di dialog potongan.
  List<Map<String, dynamic>> get _itemBerbiaya => [
        for (final r in _rows.skip(6))
          if ('${r['no'] ?? ''}'.trim().isEmpty && _n(r, 'totalbiaya') > 0) r,
      ];

  Future<void> _bukaPotongan() async {
    var berubah = false;
    await showModalInput<void>(
      context,
      label: 'Potongan Biaya',
      builder: (_) => _PotonganPanel(
        noRawat: widget.noRawat,
        potongan: _potongan,
        items: _itemBerbiaya,
        onChanged: () => berubah = true,
      ),
    );
    if (berubah && mounted) await _load();
  }

  Widget _card(String title, Widget child, {Widget? action}) => Container(
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: kLine),
          boxShadow: const [BoxShadow(color: Color(0x0A101828), blurRadius: 8, offset: Offset(0, 2))],
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, letterSpacing: -0.2, color: kText))),
            if (action != null) action,
          ]),
          const SizedBox(height: 16),
          child,
        ]),
      );

  static const _w = [null, 136.0, 64.0, 120.0, 148.0]; // nama, biaya, jml, tambahan, total

  Widget _row(List<Widget> cells, {Color? bg, bool topBorder = true}) => Container(
        decoration: BoxDecoration(color: bg, border: Border(top: topBorder ? const BorderSide(color: kLine) : BorderSide.none)),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        child: Row(children: [
          for (var i = 0; i < cells.length; i++) _w[i] == null ? Expanded(child: cells[i]) : SizedBox(width: _w[i], child: cells[i]),
        ]),
      );

  Text _t(String s, {bool bold = false, bool right = false, Color color = kText, double size = 13.5, bool tabular = false}) => Text(
        s,
        textAlign: right ? TextAlign.right : TextAlign.left,
        style: TextStyle(
          fontSize: size,
          fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
          color: color,
          fontFeatures: (tabular || right) ? const [FontFeature.tabularFigures()] : null,
        ),
      );

  String _formatSubtotalStr(String raw) {
    final cleaned = raw.replaceAll(',', '').trim();
    final parsed = num.tryParse(cleaned);
    return parsed == null ? raw : formatRupiah(parsed);
  }

  Widget _rincianRow(Map<String, dynamic> r) {
    final no = '${r['no'] ?? ''}'.trim();
    final nama = '${r['nm_perawatan'] ?? ''}'.trim();
    final biaya = _n(r, 'biaya');
    final tot = _n(r, 'totalbiaya');
    if (no.isNotEmpty) {
      // Kepala kelompok (Registrasi, Tindakan, Obat & BHP, Potongan Biaya, ...).
      final ket = nama.replaceFirst(RegExp(r'^:\s*'), '');
      return _row([
        _t(ket.isEmpty ? no : '$no  $ket', bold: true, size: 13),
        const SizedBox(),
        const SizedBox(),
        const SizedBox(),
        _t(blankRupiah(tot), bold: true, right: true, size: 13),
      ], bg: kSurfaceSubtle);
    }
    if (biaya == 0 && tot == 0) {
      final m = RegExp(r'^Total\s+(.*?)\s*:\s*(-?[\d.,]+)$').firstMatch(nama);
      if (m != null) {
        return _row([_t('Subtotal ${m[1]}', color: kTextSub, bold: true, size: 13), const SizedBox(), const SizedBox(), const SizedBox(), _t(_formatSubtotalStr(m[2]!), bold: true, right: true, size: 13)]);
      }
      if (RegExp(r'^-?[\d.,]+$').hasMatch(nama)) {
        return _row([_t('Subtotal', color: kTextSub, bold: true, size: 13), const SizedBox(), const SizedBox(), const SizedBox(), _t(_formatSubtotalStr(nama), bold: true, right: true, size: 13)]);
      }
      return _row([_t(nama, color: kTextSub), const SizedBox(), const SizedBox(), const SizedBox(), const SizedBox()]);
    }
    final minus = tot < 0;
    return _row([
      _t(nama, color: minus ? _kRed : kText),
      _t(blankRupiah(biaya), right: true, color: minus ? _kRed : kTextSub),
      _t(blankAngka(_n(r, 'jumlah')), right: true, color: kTextSub),
      _t(blankRupiah(_n(r, 'tambahan')), right: true, color: kTextSub),
      _t(blankRupiah(tot), right: true, bold: true, color: minus ? _kRed : kText),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const ClinicalListSkeleton(cards: 1, rowsPerCard: 5);
    if (_error != null) {
      return Center(child: Text(_error!, style: const TextStyle(fontSize: 13.5, color: _kRed)));
    }

    final rincian = _rows.skip(6).toList();
    final total = _rows.fold<num>(0, (s, r) => s + _n(r, 'totalbiaya'));

    final tombol = OutlinedButton.icon(
      onPressed: _notaTersimpan ? null : _bukaPotongan,
      icon: Icon(Icons.discount_outlined, size: 17, color: _notaTersimpan ? kTextMuted : kPrimary),
      label: Text('Potongan Biaya${_potongan.isEmpty ? '' : ' (${_potongan.length})'}',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: _notaTersimpan ? kTextMuted : kPrimary)),
      style: OutlinedButton.styleFrom(
        backgroundColor: _notaTersimpan ? kSurfaceSubtle : kPrimarySoft,
        side: BorderSide(color: _notaTersimpan ? kLine : kPrimary.withValues(alpha: 0.3)),
        minimumSize: const Size(0, 40),
        padding: const EdgeInsets.symmetric(horizontal: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    );

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(padding: const EdgeInsets.all(20), children: [
        _card(
          'Rincian Biaya',
          action: tombol,
          rincian.isEmpty
              ? const ClinicalEmptyCard(
                  icon: Icons.receipt_long_outlined,
                  title: 'Belum Ada Data Billing',
                  subtitle: 'Rincian biaya tindakan dan obat untuk kunjungan ini akan tampil otomatis.',
                  compact: true,
                )
              : Column(children: [
                  if (_notaTersimpan)
                    Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(color: const Color(0xFFFFFAEB), border: Border.all(color: const Color(0xFFFEDF89)), borderRadius: BorderRadius.circular(8)),
                      child: const Text('Nota billing sudah disimpan kasir — potongan biaya hanya bisa diubah lewat kasir.',
                          style: TextStyle(fontSize: 12.5, color: Color(0xFFB54708))),
                    ),
                  _row([
                    _t('Perawatan / Item', bold: true, color: kTextMuted, size: 12),
                    _t('Biaya', bold: true, right: true, color: kTextMuted, size: 12),
                    _t('Jml', bold: true, right: true, color: kTextMuted, size: 12),
                    _t('Tambahan', bold: true, right: true, color: kTextMuted, size: 12),
                    _t('Total', bold: true, right: true, color: kTextMuted, size: 12),
                  ], bg: kSurfaceSubtle, topBorder: false),
                  for (final r in rincian) _rincianRow(r),
                  Container(
                    decoration: BoxDecoration(
                      color: kPrimarySoft,
                      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(8)),
                      border: Border(top: BorderSide(color: kPrimary, width: 1.5)),
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                    child: Row(children: [
                      Expanded(child: _t('TOTAL BIAYA', bold: true, size: 14, color: kPrimaryDark)),
                      _t(formatRupiah(total), bold: true, right: true, size: 15.5, color: kPrimaryDark),
                    ]),
                  ),
                ]),
        ),
      ]),
    );
  }
}

/// Format angka pemisah ribuan titik ala Indonesia (mis. 56.385).
String formatAngka(num v) {
  final s = v.round().abs().toString();
  final b = StringBuffer(v < 0 ? '-' : '');
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write('.');
    b.write(s[i]);
  }
  return b.toString();
}

String formatRupiah(num v) {
  final abs = formatAngka(v.abs());
  return v < 0 ? '-Rp $abs' : 'Rp $abs';
}

String blankAngka(num v) => v == 0 ? '' : formatAngka(v);
String blankRupiah(num v) => v == 0 ? '' : formatRupiah(v);

/// Modal Potongan Biaya bergaya modal Input Tindakan (showModalInput:
/// tengah horizontal lebar 64%, tinggi penuh di bawah status bar, siku
/// radius 0, header 60px dgn X + judul + blok Simpan tosca di kanan atas).
class _PotonganPanel extends StatefulWidget {
  final String noRawat;
  final List<Map<String, dynamic>> potongan;
  final List<Map<String, dynamic>> items;
  final VoidCallback onChanged;
  const _PotonganPanel({required this.noRawat, required this.potongan, required this.items, required this.onChanged});

  @override
  State<_PotonganPanel> createState() => _PotonganPanelState();
}

class _PotonganPanelState extends State<_PotonganPanel> {
  final _nama = TextEditingController();
  final _besar = TextEditingController();
  late List<Map<String, dynamic>> _potongan = List.of(widget.potongan);
  int? _selectedItemIndex;
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _nama.dispose();
    _besar.dispose();
    super.dispose();
  }

  double get _besarValue => double.tryParse(_besar.text.replaceAll(RegExp(r'[^\d]'), '')) ?? 0;
  bool get _bisaSimpan => !_saving && _nama.text.trim().isNotEmpty && _besarValue > 0;

  Future<void> _reload() async {
    try {
      final r = await BillingService.getPotongan(widget.noRawat);
      if (!mounted) return;
      setState(() => _potongan = (r['potongan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList());
    } catch (_) {/* biarkan daftar lama */}
  }

  Future<void> _simpan() async {
    final nama = _nama.text.trim();
    final besar = _besarValue;
    if (nama.isEmpty || besar <= 0) {
      setState(() => _error = 'Isi keterangan dan besar potongan (lebih dari 0)');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await BillingService.savePotongan(noRawat: widget.noRawat, nama: nama, besar: besar);
      widget.onChanged();
      _nama.clear();
      _besar.clear();
      _selectedItemIndex = null;
      await _reload();
    } catch (e) {
      if (mounted) setState(() => _error = e is ApiException ? e.message : 'Gagal menyimpan potongan');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _hapus(String nama) async {
    setState(() => _error = null);
    try {
      await BillingService.deletePotongan(noRawat: widget.noRawat, nama: nama);
      widget.onChanged();
      await _reload();
    } catch (e) {
      if (mounted) setState(() => _error = e is ApiException ? e.message : 'Gagal menghapus potongan');
    }
  }

  void _gratiskan(int index, Map<String, dynamic> it) {
    final nm = '${it['nm_perawatan'] ?? ''}'.trim();
    final ket = 'Gratis $nm';
    setState(() {
      if (_selectedItemIndex == index) {
        _selectedItemIndex = null;
        _nama.clear();
        _besar.clear();
      } else {
        _selectedItemIndex = index;
        _nama.text = ket.length > 60 ? ket.substring(0, 60) : ket;
        _besar.text = formatAngka(((it['totalbiaya'] as num?) ?? 0).round());
      }
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ModalInputHeader(
          title: 'Potongan Biaya',
          subtitle: widget.noRawat,
          canSave: _bisaSimpan,
          saving: _saving,
          onSave: _simpan,
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              if (widget.items.isNotEmpty) ...[
                const KitLabel('Gratiskan Item'),
                Container(
                  constraints: const BoxConstraints(maxHeight: 240),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    border: Border.all(color: kLine),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: ListView.separated(
                    padding: EdgeInsets.zero,
                    shrinkWrap: true,
                    itemCount: widget.items.length,
                    separatorBuilder: (_, __) => const Divider(height: 1, color: kLine),
                    itemBuilder: (_, i) {
                      final it = widget.items[i];
                      final nama = '${it['nm_perawatan'] ?? ''}'.trim();
                      final total = (it['totalbiaya'] as num?) ?? 0;
                      return KitOptionRow(
                        title: nama,
                        code: '',
                        selected: _selectedItemIndex == i,
                        onTap: () => _gratiskan(i, it),
                        trailing: Text(
                          formatRupiah(total),
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                            color: kText,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 16),
              ],
              const KitLabel('Keterangan Potongan', required: true),
              TextField(
                controller: _nama,
                maxLength: 60,
                onChanged: (_) => setState(() {
                  _selectedItemIndex = null;
                  _error = null;
                }),
                decoration: kitDeco(hint: 'Keterangan, mis. Diskon konsultasi').copyWith(counterText: ''),
                style: const TextStyle(fontSize: 14, color: kText),
              ),
              const SizedBox(height: 14),
              const KitLabel('Besar Potongan', required: true),
              TextField(
                controller: _besar,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {
                  _selectedItemIndex = null;
                  _error = null;
                }),
                decoration: kitDeco(hint: '0').copyWith(
                  prefixText: 'Rp ',
                  prefixStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kTextSub),
                ),
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: kText,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 18),
              KitLabel('Potongan Saat Ini${_potongan.isEmpty ? '' : ' (${_potongan.length})'}'),
              KitSelectedTable(
                headers: const ['Keterangan', 'Potongan'],
                widths: const [null, 150],
                rows: [
                  for (final p in _potongan)
                    [
                      Text('${p['nama'] ?? ''}', style: kitCellStyle, maxLines: 2, overflow: TextOverflow.ellipsis),
                      Text(
                        '-${formatRupiah((p['besar'] as num?) ?? 0)}',
                        textAlign: TextAlign.right,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: kKitRed,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                ],
                onRemove: [
                  for (final p in _potongan) () => _hapus('${p['nama'] ?? ''}'),
                ],
                emptyText: 'Belum ada potongan biaya',
              ),
            ],
          ),
        ),
        if (_error != null) KitErrorBox(_error!),
      ],
    );
  }
}
