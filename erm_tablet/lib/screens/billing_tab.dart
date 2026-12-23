import 'package:flutter/material.dart';

import '../services/api_client.dart';
import '../services/billing_service.dart';
import '../theme/app_theme.dart';
import '../widgets/modal_input_kit.dart';

const _kLine = Color(0xFFE6E8E8);
const _kHead = Color(0xFF5F6665);
const _kGreen = Color(0xFF04C99E);
const _kRed = Color(0xFFDC2626);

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
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF282A2A)))),
            if (action != null) action,
          ]),
          const SizedBox(height: 12),
          child,
        ]),
      );

  static const _w = [null, 120.0, 70.0, 110.0, 130.0]; // nama, biaya, jml, tambahan, total

  Widget _row(List<Widget> cells, {Color? bg, bool topBorder = true}) => Container(
        decoration: BoxDecoration(color: bg, border: Border(top: topBorder ? const BorderSide(color: _kLine) : BorderSide.none)),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        child: Row(children: [
          for (var i = 0; i < cells.length; i++) _w[i] == null ? Expanded(child: cells[i]) : SizedBox(width: _w[i], child: cells[i]),
        ]),
      );

  Text _t(String s, {bool bold = false, bool right = false, Color color = kText, double size = 15}) =>
      Text(s, textAlign: right ? TextAlign.right : TextAlign.left, style: TextStyle(fontSize: size, fontWeight: bold ? FontWeight.w600 : FontWeight.w400, color: color));

  Widget _rincianRow(Map<String, dynamic> r) {
    final no = '${r['no'] ?? ''}'.trim();
    final nama = '${r['nm_perawatan'] ?? ''}'.trim();
    final biaya = _n(r, 'biaya');
    final tot = _n(r, 'totalbiaya');
    if (no.isNotEmpty) {
      // Kepala kelompok (Registrasi, Tindakan, Obat & BHP, Potongan Biaya, ...).
      final ket = nama.replaceFirst(RegExp(r'^:\s*'), '');
      return _row([
        _t(ket.isEmpty ? no : '$no  $ket', bold: true),
        const SizedBox(),
        const SizedBox(),
        const SizedBox(),
        _t(blankAngka(tot), bold: true, right: true),
      ], bg: const Color(0xFFF4F5F5));
    }
    if (biaya == 0 && tot == 0) {
      // Subtotal: teks "Total X : 1,234" (hitung langsung) atau angka saja
      // (nota tersimpan Khanza); selain itu teks bebas (mis. daftar dokter).
      final m = RegExp(r'^Total\s+(.*?)\s*:\s*(-?[\d.,]+)$').firstMatch(nama);
      if (m != null) {
        return _row([_t('Subtotal ${m[1]}', color: kTextMuted), const SizedBox(), const SizedBox(), const SizedBox(), _t(m[2]!, bold: true, right: true)]);
      }
      if (RegExp(r'^-?[\d.,]+$').hasMatch(nama)) {
        return _row([_t('Subtotal', color: kTextMuted), const SizedBox(), const SizedBox(), const SizedBox(), _t(nama, bold: true, right: true)]);
      }
      return _row([_t(nama), const SizedBox(), const SizedBox(), const SizedBox(), const SizedBox()]);
    }
    final minus = tot < 0;
    return _row([
      _t(nama, color: minus ? _kRed : kText),
      _t(blankAngka(biaya), right: true, color: minus ? _kRed : kText),
      _t(blankAngka(_n(r, 'jumlah')), right: true),
      _t(blankAngka(_n(r, 'tambahan')), right: true),
      _t(blankAngka(tot), right: true, color: minus ? _kRed : kText),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(child: Text(_error!, style: const TextStyle(fontSize: 14, color: _kRed)));
    }

    final rincian = _rows.skip(6).toList();
    final total = _rows.fold<num>(0, (s, r) => s + _n(r, 'totalbiaya'));

    final tombol = OutlinedButton.icon(
      onPressed: _notaTersimpan ? null : _bukaPotongan,
      icon: Icon(Icons.discount_outlined, size: 18, color: _notaTersimpan ? const Color(0xFFA3A8A8) : _kGreen),
      label: Text('Potongan Biaya${_potongan.isEmpty ? '' : ' (${_potongan.length})'}',
          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: _notaTersimpan ? const Color(0xFFA3A8A8) : _kGreen)),
      style: OutlinedButton.styleFrom(
        side: BorderSide(color: _notaTersimpan ? const Color(0xFFDADDDD) : _kGreen, width: 1.5),
        minimumSize: const Size(0, 42),
        padding: const EdgeInsets.symmetric(horizontal: 16),
      ),
    );

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(padding: const EdgeInsets.all(16), children: [
        _card(
          'Rincian Biaya',
          action: tombol,
          rincian.isEmpty
              ? const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Text('Belum ada data billing', textAlign: TextAlign.center, style: TextStyle(fontSize: 14, color: Color(0xFF9CA3AF))),
                )
              : Column(children: [
                  if (_notaTersimpan)
                    Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(color: const Color(0xFFFFF7E6), border: Border.all(color: const Color(0xFFFCD34D)), borderRadius: BorderRadius.circular(6)),
                      child: const Text('Nota billing sudah disimpan kasir — potongan biaya hanya bisa diubah lewat kasir.',
                          style: TextStyle(fontSize: 14, color: Color(0xFF92400E))),
                    ),
                  _row([
                    _t('Perawatan / Item', bold: true, color: _kHead),
                    _t('Biaya', bold: true, right: true, color: _kHead),
                    _t('Jml', bold: true, right: true, color: _kHead),
                    _t('Tambahan', bold: true, right: true, color: _kHead),
                    _t('Total', bold: true, right: true, color: _kHead),
                  ], topBorder: false),
                  for (final r in rincian) _rincianRow(r),
                  Container(
                    decoration: const BoxDecoration(color: Color(0xFFEBFAED), border: Border(top: BorderSide(color: Color(0xFF333333), width: 2))),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                    child: Row(children: [
                      Expanded(child: _t('TOTAL BIAYA', bold: true, size: 16)),
                      _t(formatAngka(total), bold: true, right: true, size: 16),
                    ]),
                  ),
                ]),
        ),
      ]),
    );
  }
}

/// Format angka ala Khanza (Valid.SetAngka): pemisah ribuan koma, tanpa
/// desimal — sama dgn web & subtotal yg dikirim backend.
String formatAngka(num v) {
  final s = v.round().abs().toString();
  final b = StringBuffer(v < 0 ? '-' : '');
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write(',');
    b.write(s[i]);
  }
  return b.toString();
}

String blankAngka(num v) => v == 0 ? '' : formatAngka(v);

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
        _besar.text = ((it['totalbiaya'] as num?) ?? 0).round().toString();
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
                    border: Border.all(color: kKitField),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: ListView.separated(
                    padding: EdgeInsets.zero,
                    shrinkWrap: true,
                    itemCount: widget.items.length,
                    separatorBuilder: (_, __) => const Divider(height: 1, color: kKitBorder),
                    itemBuilder: (_, i) {
                      final it = widget.items[i];
                      final nama = '${it['nm_perawatan'] ?? ''}'.trim();
                      final total = (it['totalbiaya'] as num?) ?? 0;
                      return KitOptionRow(
                        title: nama,
                        code: '',
                        selected: _selectedItemIndex == i,
                        onTap: () => _gratiskan(i, it),
                        trailing: Text('Rp ${formatAngka(total)}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kText)),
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
                style: const TextStyle(fontSize: 15, color: kText),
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
                  prefixStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: kText),
                ),
                style: const TextStyle(fontSize: 15, color: kText),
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
                        '-Rp ${formatAngka((p['besar'] as num?) ?? 0)}',
                        textAlign: TextAlign.right,
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: kKitRed),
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
