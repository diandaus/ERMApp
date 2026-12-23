import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/resep_ranap_item.dart';
import '../services/api_client.dart';
import '../services/resep_ranap_service.dart';
import '../services/soap_history_service.dart';
import '../services/soap_ralan_service.dart';
import '../services/soap_service.dart';
import '../theme/app_theme.dart' show kPrimary, kText, kTextMuted;
import 'modal_input_kit.dart';

const _kBorder = kKitBorder;
const _kInputBorder = kKitField;
const _kGreen = kKitGreen;

// Default kalau kolomnya dibiarkan kosong (bukan diblok wajib isi) —
// nilai & perilaku PERSIS ResepModal.tsx.
const _kAturanPakaiDefault = '3x1 sehari setelah makan';
const _kRacikanNamaDefault = 'Pulvis';
const _kRacikanAturanPakaiDefault = '3x1 sehari';
const _kMetodeRacik = ['Kapsul', 'Puyer', 'Sirup', 'Salep', 'Krim'];

// Kunci riwayat saran (autocomplete) — nama sama dgn localStorage di
// ResepModal.tsx; disimpan di perangkat lewat SoapHistoryService. Aturan
// Pakai non-racikan & racikan berbagi SATU riwayat, sama dgn web.
const _kHistAturanPakai = 'aturan_pakai_history';
const _kHistNamaRacikan = 'nama_racikan_history';
const _kHistKeterangan = 'keterangan_racikan_history';

/// Kolom teks + saran dari riwayat ketikan: begitu difokuskan muncul isian
/// terakhir, menyempit mengikuti ketikan; ketuk saran utk mengisi kolom.
class _HistoryField extends StatelessWidget {
  final TextEditingController controller;
  final FocusNode focusNode;
  final List<String> history;
  final InputDecoration decoration;
  final TextStyle style;
  final VoidCallback? onTap;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  const _HistoryField({required this.controller, required this.focusNode, required this.history, required this.decoration, required this.style, this.onTap, this.onChanged, this.onSubmitted});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) => RawAutocomplete<String>(
        textEditingController: controller,
        focusNode: focusNode,
        optionsBuilder: (value) => SoapHistoryService.suggest(history, value.text),
        onSelected: onChanged,
        fieldViewBuilder: (context, c, focus, _) => TextField(controller: c, focusNode: focus, onTap: onTap, onChanged: onChanged, onSubmitted: onSubmitted, decoration: decoration, style: style),
        optionsViewBuilder: (context, onSelected, options) => Align(
          alignment: Alignment.topLeft,
          child: Material(
            elevation: 4,
            borderRadius: BorderRadius.circular(4),
            clipBehavior: Clip.antiAlias,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxHeight: 200, maxWidth: constraints.maxWidth < 160 ? 160 : constraints.maxWidth),
              child: ListView.separated(
                padding: EdgeInsets.zero,
                shrinkWrap: true,
                itemCount: options.length,
                separatorBuilder: (_, __) => const Divider(height: 1, color: _kBorder),
                itemBuilder: (context, i) {
                  final option = options.elementAt(i);
                  return InkWell(
                    onTap: () => onSelected(option),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      child: Text(option, style: const TextStyle(fontSize: 12, color: Color(0xFF111827)), maxLines: 2, overflow: TextOverflow.ellipsis),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Jenis resep yg diinput panel ini (endpoint & payload beda):
/// ralan = /api/resep/submit; ranap = /api/resep-ranap (ResepModal.tsx
/// isRanap); pulang = /api/resep-pulang-req (ResepPulangModal.tsx).
enum ResepMode { ralan, ranap, pulang }

String _fmtNum(num n) => n % 1 == 0 ? n.toInt().toString() : n.toString();
num _round2(num n) => double.parse(n.toStringAsFixed(2));
String _rupiah(num n) => NumberFormat.decimalPattern('id_ID').format(n.round());

/// showResepInputPanel — modal Input Resep bergaya modal Input Tindakan
/// (showModalInput: tengah horizontal lebar 64%, tinggi penuh di bawah
/// status bar, sudut siku radius 0, header 60px dgn X + judul + Simpan).
/// Balikin true kalau resep tersimpan, supaya pemanggil memuat ulang riwayat.
Future<bool> showResepInputPanel(
  BuildContext context, {
  required String noRawat,
  required String noRkmMedis,
  required String nmPasien,
  required String umur,
  required String kdDokter,
  // Diisi = mode EDIT: form terisi isi resep ini, dan saat Simpan resep
  // lama dihapus dulu baru dibuat ulang (sama dgn web).
  ResepRanapResult? editResep,
  ResepMode mode = ResepMode.ralan,
}) async {
  final saved = await showModalInput<bool>(
    context,
    label: 'Input Resep',
    builder: (_) => _ResepInputPanel(noRawat: noRawat, noRkmMedis: noRkmMedis, nmPasien: nmPasien, umur: umur, kdDokter: kdDokter, editResep: editResep, mode: mode),
  );
  return saved == true;
}

/// Satu obat non-racikan di tabel "Daftar Obat yang Dipilih" — Jumlah &
/// Aturan Pakai diisi lewat modal saat obat dipilih, lalu masih bisa
/// diedit langsung di barisnya (sama dgn web).
class _ResepLine {
  final String kodeBrng;
  final String namaBrng;
  final String kodeSat;
  final num stok;
  final num harga;
  final TextEditingController jml;
  final TextEditingController aturanPakai;
  _ResepLine({required this.kodeBrng, required this.namaBrng, required this.kodeSat, required this.stok, required this.harga, required int jml, required String aturanPakai})
      : jml = TextEditingController(text: '$jml'),
        aturanPakai = TextEditingController(text: aturanPakai);

  // Sama dgn web (parseInt(...) || 1): kosong/tidak valid dianggap 1.
  int get jmlValue {
    final v = int.tryParse(jml.text.trim()) ?? 0;
    return v <= 0 ? 1 : v;
  }

  void dispose() {
    jml.dispose();
    aturanPakai.dispose();
  }
}

class _RacikanDetail {
  final String kodeBrng;
  final String namaBrng;
  final String kodeSat;
  final String kapasitas;
  final String kandungan;
  final num jml;
  // Stok TERKINI — null kalau tidak diketahui (hasil Copy riwayat, atau
  // template sebelum stoknya dicek ulang). Tidak ikut disimpan ke template.
  num? stok;
  _RacikanDetail({required this.kodeBrng, required this.namaBrng, required this.kodeSat, required this.kapasitas, required this.kandungan, required this.jml, this.stok});

  factory _RacikanDetail.fromJson(Map<String, dynamic> json) => _RacikanDetail(
        kodeBrng: json['kode_brng'] as String? ?? '',
        namaBrng: json['nama_brng'] as String? ?? '',
        kodeSat: json['kode_sat'] as String? ?? '',
        kapasitas: '${json['kapasitas'] ?? ''}',
        kandungan: json['kandungan'] as String? ?? '',
        jml: json['jml'] as num? ?? 0,
      );
}

/// Satu baris tabel master racikan + daftar obat penyusunnya.
class _Racikan {
  final nama = TextEditingController();
  final jmlDr = TextEditingController();
  final aturanPakai = TextEditingController();
  final keterangan = TextEditingController();
  // Dibutuhkan kolom ber-saran (RawAutocomplete) di tabel master racikan.
  final namaFocus = FocusNode();
  final aturanPakaiFocus = FocusNode();
  final keteranganFocus = FocusNode();
  String metode = 'Puyer';
  final List<_RacikanDetail> detail = [];

  int get jmlDrValue => int.tryParse(jmlDr.text.trim()) ?? 0;
  String get namaOrDefault => nama.text.trim().isEmpty ? _kRacikanNamaDefault : nama.text.trim();

  void dispose() {
    nama.dispose();
    jmlDr.dispose();
    aturanPakai.dispose();
    keterangan.dispose();
    namaFocus.dispose();
    aturanPakaiFocus.dispose();
    keteranganFocus.dispose();
  }
}

/// _ResepInputPanel — padanan ResepModal.tsx (web) utk Rawat Jalan, pola
/// & alurnya diikuti: header breadcrumb pasien, tab Non Racikan/Racikan,
/// Cari Obat + Total, pilih obat -> modal Jumlah/Aturan Pakai (racikan:
/// Kandungan/Jumlah), tabel Daftar Obat yang Dipilih, tabel master
/// racikan, SATU tombol Simpan utk keduanya. Endpoint SAMA PERSIS dgn web
/// (/api/obat/search, /api/resep/submit, /api/resep/history,
/// /api/resep/racikan-template). Riwayat Resep (Copy ke form) & Template
/// Resep Racikan (Pilih / Jadikan Template) dibuka sbg panel geser dari
/// KIRI, berdampingan dgn panel ini. BELUM dibangun: edit resep & saran
/// Aturan Pakai dari riwayat ketikan.
class _ResepInputPanel extends StatefulWidget {
  final String noRawat;
  final String noRkmMedis;
  final String nmPasien;
  final String umur;
  final String kdDokter;
  final ResepRanapResult? editResep;
  final ResepMode mode;
  const _ResepInputPanel({required this.noRawat, required this.noRkmMedis, required this.nmPasien, required this.umur, required this.kdDokter, this.editResep, this.mode = ResepMode.ralan});

  @override
  State<_ResepInputPanel> createState() => _ResepInputPanelState();
}

class _ResepInputPanelState extends State<_ResepInputPanel> {
  final _searchCtrl = TextEditingController();
  final _searchFocus = FocusNode();
  Timer? _debounce;
  bool _searching = false;
  String? _searchError;
  List<Map<String, dynamic>>? _results; // null = belum mencari

  int _tab = 0; // 0 = Non Racikan, 1 = Racikan
  final List<_ResepLine> _lines = [];
  // Selalu ada minimal satu racikan (kosong) spt web; obat hasil cari
  // masuk ke racikan yg sedang aktif (baris yg disorot).
  final List<_Racikan> _racikan = [_Racikan()];
  int _activeRacikan = 0;
  String _beratBadan = '';
  Map<String, List<String>> _history = {};
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _prefillEdit();
    _loadBeratBadan();
    SoapHistoryService.loadAll([_kHistAturanPakai, _kHistNamaRacikan, _kHistKeterangan]).then((h) {
      if (mounted) setState(() => _history = h);
    });
    // Fokus ke Cari Obat di tab Racikan: Nama Racikan kosong diisi
    // otomatis "Pulvis" (sama dgn web), tidak diblok minta diisi dulu.
    _searchFocus.addListener(() {
      if (_searchFocus.hasFocus && _tab == 1 && _racikan[_activeRacikan].nama.text.trim().isEmpty) {
        _racikan[_activeRacikan].nama.text = _kRacikanNamaDefault;
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    _searchFocus.dispose();
    for (final l in _lines) {
      l.dispose();
    }
    for (final r in _racikan) {
      r.dispose();
    }
    super.dispose();
  }

  /// Mode edit: isi form dari resep yg diedit (stok/harga tidak ikut —
  /// riwayat tidak membawanya, sama dgn web).
  void _prefillEdit() {
    final edit = widget.editResep;
    if (edit == null) return;
    _lines.addAll(edit.nonRacikan.map((it) => _ResepLine(kodeBrng: it.kodeBrng, namaBrng: it.namaBrng, kodeSat: it.kodeSat, stok: 0, harga: 0, jml: it.jml > 0 ? it.jml.round() : 1, aturanPakai: it.aturanPakai)));
    if (edit.racikan.isEmpty) return;
    for (final r in _racikan) {
      r.dispose();
    }
    _racikan
      ..clear()
      ..addAll(edit.racikan.map((r) {
        final rac = _Racikan()
          ..nama.text = r.namaRacik
          ..jmlDr.text = '${r.jmlDr > 0 ? r.jmlDr.round() : 1}'
          ..aturanPakai.text = r.aturanPakai
          ..keterangan.text = r.keterangan;
        if (r.metodeRacik.isNotEmpty) rac.metode = r.metodeRacik;
        rac.detail.addAll(r.detail.map((d) => _RacikanDetail(kodeBrng: d.kodeBrng, namaBrng: d.namaBrng, kodeSat: d.kodeSat, kapasitas: '', kandungan: d.kandungan, jml: d.jml)));
        return rac;
      }));
    // Resep yg cuma berisi racikan langsung dibuka di tab Racikan.
    if (edit.nonRacikan.isEmpty) _tab = 1;
  }

  /// Berat Badan utk header (bantu cek dosis) — dari SOAP/CPPT kunjungan
  /// ini, entri PALING BARU yg beratnya terisi (endpoint urut lama->baru).
  Future<void> _loadBeratBadan() async {
    try {
      // Ralan: urut lama->baru; Ranap: urut baru->lama (sama catatan web).
      final terbaru = widget.mode == ResepMode.ralan
          ? (await SoapRalanService.getRiwayat(widget.noRawat)).reversed.where((s) => s.berat.trim().isNotEmpty).firstOrNull
          : (await SoapService.getRiwayat(widget.noRawat)).where((s) => s.berat.trim().isNotEmpty).firstOrNull;
      if (terbaru != null && mounted) setState(() => _beratBadan = terbaru.berat.trim());
    } catch (_) {/* diam, header tampil tanpa berat badan */}
  }

  /// Cari obat sesuai jenis resep (Ralan: /api/obat/search; Ranap &
  /// Resep Pulang: /api/resep-ranap/obat, sama dgn web).
  Future<List<Map<String, dynamic>>> _cariObat(String q) {
    switch (widget.mode) {
      case ResepMode.ralan:
        return ResepRanapService.searchObatRalan(q, widget.noRawat);
      case ResepMode.ranap:
        return ResepRanapService.searchObatRanap(q, noRawat: widget.noRawat);
      case ResepMode.pulang:
        return ResepRanapService.searchObatRanap(q);
    }
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    final q = value.trim();
    if (q.isEmpty) {
      setState(() {
        _results = null;
        _searchError = null;
        _searching = false;
      });
      return;
    }
    setState(() => _searching = true);
    _debounce = Timer(const Duration(milliseconds: 400), () => _search(q));
  }

  Future<void> _search(String q) async {
    try {
      final list = await _cariObat(q);
      // Hasil pencarian lama (user sudah mengetik lagi) dibuang.
      if (!mounted || _searchCtrl.text.trim() != q) return;
      setState(() {
        _results = list;
        _searchError = null;
        _searching = false;
      });
    } catch (_) {
      if (!mounted || _searchCtrl.text.trim() != q) return;
      setState(() {
        _results = [];
        _searchError = 'Gagal mencari obat';
        _searching = false;
      });
    }
  }

  void _clearSearch() {
    _debounce?.cancel();
    _searchCtrl.clear();
    _results = null;
    _searchError = null;
    _searching = false;
  }

  // Messenger milik panel ini (lihat build) — context State berada DI
  // ATAS-nya, jadi tidak bisa dicari lewat ScaffoldMessenger.of(context).
  final _messengerKey = GlobalKey<ScaffoldMessengerState>();

  void _toast(String message) {
    _messengerKey.currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  /// Obat dipilih dari hasil cari -> modal kecil (Jumlah + Aturan Pakai
  /// utk non-racikan, Kandungan + Jumlah utk racikan) -> masuk daftar.
  Future<void> _pick(Map<String, dynamic> obat) async {
    final stok = obat['stok'] as num? ?? 0;
    if (stok <= 0) {
      _toast('Stok Obat saat ini tidak tersedia');
      return;
    }
    final kode = obat['kode_brng'] as String? ?? '';
    final nama = obat['nama_brng'] as String? ?? '';
    final kodeSat = obat['kode_sat'] as String? ?? '';
    FocusScope.of(context).unfocus();

    if (_tab == 0) {
      final result = await showDialog<({int jml, String aturanPakai})>(context: context, builder: (_) => _ObatNonRacikanDialog(namaBrng: nama, kodeSat: kodeSat, stok: stok));
      if (result == null || !mounted) return;
      setState(() {
        _lines.add(_ResepLine(kodeBrng: kode, namaBrng: nama, kodeSat: kodeSat, stok: stok, harga: obat['harga'] as num? ?? 0, jml: result.jml, aturanPakai: result.aturanPakai));
        _clearSearch();
        _error = null;
      });
      // Fokus balik ke Cari Obat spy bisa langsung ketik obat berikutnya.
      _searchFocus.requestFocus();
      return;
    }

    final rac = _racikan[_activeRacikan];
    final kapasitas = '${obat['kapasitas'] ?? ''}';
    final result = await showDialog<({String kandungan, num jml})>(
      context: context,
      builder: (_) => _ObatRacikanDialog(namaBrng: nama, kodeSat: kodeSat, stok: stok, kapasitas: kapasitas, jmlDr: rac.jmlDrValue),
    );
    if (result == null || !mounted) return;
    setState(() {
      rac.detail.add(_RacikanDetail(kodeBrng: kode, namaBrng: nama, kodeSat: kodeSat, kapasitas: kapasitas, kandungan: result.kandungan, jml: result.jml, stok: stok));
      _clearSearch();
      _error = null;
    });
  }

  void _tambahRacikan() {
    // Racikan baru di paling atas & langsung aktif (sama dgn web).
    setState(() {
      _racikan.insert(0, _Racikan());
      _activeRacikan = 0;
    });
  }

  void _hapusRacikan(int idx) {
    final rac = _racikan[idx];
    setState(() {
      _racikan.removeAt(idx);
      if (_activeRacikan >= idx && _activeRacikan > 0) _activeRacikan--;
    });
    rac.dispose();
  }

  void _removeLine(_ResepLine line) {
    setState(() => _lines.remove(line));
    line.dispose();
  }

  void _setActiveRacikan(int idx) {
    if (_activeRacikan != idx) setState(() => _activeRacikan = idx);
  }

  /// Riwayat Resep -> Copy: daftar non-racikan & racikan di form DIGANTI
  /// isi resep yg dipilih (padanan copyResepToForm di web).
  Future<void> _openRiwayat() async {
    final resep = await _showLeftPanel<Map<String, dynamic>>(context, _RiwayatResepPanel(noRkmMedis: widget.noRkmMedis, nmPasien: widget.nmPasien));
    if (resep == null || !mounted) return;
    final nonRacikan = (resep['non_racikan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    final racikan = (resep['racikan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    final oldLines = <_ResepLine>[];
    final oldRacikan = <_Racikan>[];
    setState(() {
      if (nonRacikan.isNotEmpty) {
        oldLines.addAll(_lines);
        _lines
          ..clear()
          ..addAll(nonRacikan.map((o) => _ResepLine(
                kodeBrng: o['kode_brng'] as String? ?? '',
                namaBrng: o['nama_brng'] as String? ?? '',
                kodeSat: o['kode_sat'] as String? ?? '',
                stok: o['stok'] as num? ?? 0,
                harga: o['h_jual'] as num? ?? 0,
                jml: (o['jml'] as num? ?? 1).round(),
                aturanPakai: o['aturan_pakai'] as String? ?? '',
              )));
      }
      if (racikan.isNotEmpty) {
        oldRacikan.addAll(_racikan);
        _racikan
          ..clear()
          ..addAll(racikan.map((r) {
            final jmlDr = r['jml_dr'] as num? ?? 0;
            final metode = r['metode_racik'] as String? ?? '';
            final rac = _Racikan()
              ..nama.text = r['nama_racik'] as String? ?? ''
              ..jmlDr.text = '${jmlDr > 0 ? jmlDr.round() : 1}'
              ..aturanPakai.text = r['aturan_pakai'] as String? ?? '';
            if (metode.isNotEmpty) rac.metode = metode;
            rac.detail.addAll((r['detail'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().map(_RacikanDetail.fromJson));
            return rac;
          }));
        _activeRacikan = 0;
      }
      // Racikan diprioritaskan kalau dua-duanya ada (sama dgn web).
      if (racikan.isNotEmpty) {
        _tab = 1;
      } else if (nonRacikan.isNotEmpty) {
        _tab = 0;
      }
      _clearSearch();
      _error = null;
    });
    for (final l in oldLines) {
      l.dispose();
    }
    for (final r in oldRacikan) {
      r.dispose();
    }
  }

  /// Template Resep -> Pilih: racikan AKTIF diisi susunan template, lalu
  /// stok terkini tiap obatnya dicek ulang (bisa sudah berubah sejak
  /// template disimpan) & diperingatkan kalau kurang.
  Future<void> _openTemplate() async {
    final tmpl = await _showLeftPanel<Map<String, dynamic>>(context, _TemplateResepPanel(kdDokter: widget.kdDokter));
    if (tmpl == null || !mounted) return;
    final rac = _racikan[_activeRacikan];
    final detail = (tmpl['detail'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().map(_RacikanDetail.fromJson).toList();
    final metode = tmpl['metode_racik'] as String? ?? '';
    final jmlDr = tmpl['jml_dr'] as num? ?? 0;
    final aturan = tmpl['aturan_pakai'] as String? ?? '';
    final keterangan = tmpl['keterangan'] as String? ?? '';
    setState(() {
      rac.nama.text = tmpl['nama_template'] as String? ?? '';
      if (metode.isNotEmpty) rac.metode = metode;
      if (jmlDr > 0) rac.jmlDr.text = '${jmlDr.round()}';
      if (aturan.isNotEmpty) rac.aturanPakai.text = aturan;
      if (keterangan.isNotEmpty) rac.keterangan.text = keterangan;
      rac.detail
        ..clear()
        ..addAll(detail);
      _error = null;
    });

    final stokList = await Future.wait(detail.map((d) async {
      try {
        final list = await _cariObat(d.kodeBrng);
        return list.where((o) => o['kode_brng'] == d.kodeBrng).map((o) => o['stok'] as num?).firstOrNull;
      } catch (_) {
        return null; // gagal cek stok — baris tetap tanpa info stok
      }
    }));
    if (!mounted) return;
    setState(() {
      for (var i = 0; i < detail.length; i++) {
        detail[i].stok = stokList[i];
      }
    });
    final kurang = detail.where((d) => d.stok != null && d.stok! < d.jml).toList();
    if (kurang.isEmpty) return;
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
        title: const Text('Stok Tidak Cukup', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: kText)),
        content: Text(kurang.map((d) => '${d.namaBrng}: butuh ${_fmtNum(d.jml)}, stok tersedia ${_fmtNum(d.stok!)}').join('\n'), style: const TextStyle(fontSize: 14, color: kText)),
        actions: [TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('OK', style: TextStyle(color: kPrimary, fontWeight: FontWeight.w600)))],
      ),
    );
  }

  /// Jadikan Template Resep — simpan susunan racikan aktif sbg template
  /// pribadi dokter peresep.
  Future<void> _simpanTemplate() async {
    final rac = _racikan[_activeRacikan];
    if (rac.detail.isEmpty) return;
    if (widget.kdDokter.isEmpty) {
      _toast('Dokter peresep belum ada — template bersifat pribadi per dokter');
      return;
    }
    final nama = await showDialog<String>(context: context, builder: (_) => _NamaTemplateDialog(initial: rac.nama.text.trim()));
    if (nama == null || !mounted) return;
    try {
      await ResepRanapService.saveRacikanTemplate({
        'nama_template': nama,
        'kd_dokter': widget.kdDokter,
        'metode_racik': rac.metode,
        'jml_dr': rac.jmlDrValue,
        'aturan_pakai': rac.aturanPakai.text.trim(),
        'keterangan': rac.keterangan.text.trim(),
        'detail': rac.detail.map((d) => {'kode_brng': d.kodeBrng, 'nama_brng': d.namaBrng, 'kode_sat': d.kodeSat, 'kapasitas': d.kapasitas, 'kandungan': d.kandungan, 'jml': d.jml}).toList(),
      });
      if (mounted) _toast('Template "$nama" siap dipakai lagi');
    } catch (e) {
      if (mounted) _toast(e is ApiException ? e.message : 'Gagal menyimpan template');
    }
  }

  Future<void> _submit() async {
    final racikanTerisi = _racikan.where((r) => r.detail.isNotEmpty).toList();
    if (_lines.isEmpty && racikanTerisi.isEmpty) {
      setState(() => _error = 'Belum ada obat yang dipilih (non-racikan atau racikan)');
      return;
    }
    // Jumlah Racik/Bungkus WAJIB diisi — tidak ada default yg masuk akal.
    final tanpaJumlah = racikanTerisi.where((r) => r.jmlDrValue <= 0).firstOrNull;
    if (tanpaJumlah != null) {
      setState(() {
        _tab = 1;
        _error = 'Jumlah Racik/Bungkus untuk racikan "${tanpaJumlah.namaOrDefault}" wajib diisi';
      });
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      // Mode edit: hapus resep lama dulu, baru buat yg baru (sama dgn web).
      final edit = widget.editResep;
      if (edit != null) {
        widget.mode == ResepMode.ranap ? await ResepRanapService.deleteRanap(edit.noResep) : await ResepRanapService.deleteRalan(edit.noResep);
      }
      // Riwayat saran racikan dicatat saat simpan (sama dgn web); Aturan
      // Pakai non-racikan sudah dicatat modal Jumlah/Aturan Pakai-nya.
      for (final r in racikanTerisi) {
        _history[_kHistNamaRacikan] = await SoapHistoryService.add(_kHistNamaRacikan, r.nama.text, _history[_kHistNamaRacikan] ?? const []);
        _history[_kHistKeterangan] = await SoapHistoryService.add(_kHistKeterangan, r.keterangan.text, _history[_kHistKeterangan] ?? const []);
        _history[_kHistAturanPakai] = await SoapHistoryService.add(_kHistAturanPakai, r.aturanPakai.text, _history[_kHistAturanPakai] ?? const []);
      }
      final nonRacikan = _lines.map((l) {
        final aturan = l.aturanPakai.text.trim();
        return {'kode_brng': l.kodeBrng, 'jml': l.jmlValue, 'aturan_pakai': aturan.isEmpty ? _kAturanPakaiDefault : aturan};
      }).toList();
      final racikan = racikanTerisi.map((r) {
        final aturan = r.aturanPakai.text.trim();
        return {
          'nama_racikan': r.namaOrDefault,
          'keterangan': r.keterangan.text.trim(),
          'metode_racik': r.metode,
          'jml_dr': r.jmlDrValue,
          'aturan_pakai': aturan.isEmpty ? _kRacikanAturanPakaiDefault : aturan,
          'detail': r.detail.map((d) => {'kode_brng': d.kodeBrng, 'kandungan': d.kandungan, 'jml': d.jml}).toList(),
        };
      }).toList();
      switch (widget.mode) {
        case ResepMode.ralan:
          await ResepRanapService.submitRalan(noRawat: widget.noRawat, kdDokter: widget.kdDokter, nonRacikan: nonRacikan, racikan: racikan);
        case ResepMode.ranap:
          // Tgl/Jam peresepan = sekarang (padanan "Otomatis" ResepModal.tsx).
          final n = DateTime.now();
          String p2(int v) => v.toString().padLeft(2, '0');
          await ResepRanapService.submitRanap(
            noRawat: widget.noRawat,
            kdDokter: widget.kdDokter,
            tgl: '${n.year}-${p2(n.month)}-${p2(n.day)}',
            jam: '${p2(n.hour)}:${p2(n.minute)}:${p2(n.second)}',
            nonRacikan: nonRacikan,
            racikan: racikan,
          );
        case ResepMode.pulang:
          // Payload Resep Pulang beda nama field (ResepPulangModal.tsx).
          await ResepRanapService.submitResepPulang(
            noRawat: widget.noRawat,
            kdDokter: widget.kdDokter,
            items: nonRacikan.map((o) => {'kode_brng': o['kode_brng'], 'jml': o['jml'], 'dosis': o['aturan_pakai']}).toList(),
            racikan: racikan
                .map((r) => {
                      'nama_racik': r['nama_racikan'],
                      'kd_racik': r['metode_racik'],
                      'jml_dr': r['jml_dr'],
                      'aturan_pakai': r['aturan_pakai'],
                      'keterangan': r['keterangan'],
                      'detail': r['detail'],
                    })
                .toList(),
          );
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Terjadi kesalahan saat menyimpan resep';
        _saving = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    // ScaffoldMessenger sendiri spy peringatan (mis. stok kosong) tampil
    // DI DALAM panel, bukan di layar belakang yg tertutup barrier.
    return ScaffoldMessenger(
      key: _messengerKey,
      child: Builder(
        builder: (context) => Scaffold(
          backgroundColor: Colors.white,
          body: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildHeader(),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(20),
                  children: [
                    _buildTabs(),
                    const SizedBox(height: 16),
                    if (_tab == 0) ..._buildNonRacikan() else ..._buildRacikanTab(),
                  ],
                ),
              ),
              if (_error != null) KitErrorBox(_error!),
            ],
          ),
        ),
      ),
    );
  }

  /// Ada minimal 1 obat (non racikan, atau di salah satu racikan).
  bool get _adaObat => _lines.isNotEmpty || _racikan.any((r) => r.detail.isNotEmpty);

  /// Header gaya modal Input Tindakan (tinggi 60, putih bersih, garis bawah):
  /// ✕ + judul + info pasien di kiri; tombol sekunder "Riwayat Resep" dan
  /// blok "Simpan" tosca menempel di pojok kanan atas.
  Widget _buildHeader() {
    final title = widget.editResep != null
        ? 'Edit Resep ${widget.editResep!.noResep}'
        : widget.mode == ResepMode.pulang
            ? 'Resep Pulang'
            : widget.mode == ResepMode.ranap
                ? 'Input Resep Ranap'
                : 'Input Resep';
    final subtitle = infoPasien([
      widget.nmPasien,
      widget.noRawat,
      if (widget.noRkmMedis.isNotEmpty) 'RM ${widget.noRkmMedis}',
      widget.umur,
      if (_beratBadan.isNotEmpty) 'BB $_beratBadan kg',
    ]);
    final aktif = !_saving && _adaObat;
    return Container(
      height: 60,
      decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: _kBorder))),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(width: 8),
          IconButton(
            tooltip: 'Tutup',
            onPressed: () => Navigator.of(context).pop(),
            icon: const Icon(Icons.close, size: 26, color: kText),
          ),
          const SizedBox(width: 4),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: kText)),
                if (subtitle.isNotEmpty)
                  Text(subtitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: kTextMuted)),
              ],
            ),
          ),
          InkWell(
            onTap: _saving ? null : _openRiwayat,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.history, size: 20, color: _saving ? const Color(0xFFA3A8A8) : kPrimary),
                  const SizedBox(width: 6),
                  Text('Riwayat Resep', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: _saving ? const Color(0xFFA3A8A8) : kPrimary)),
                ],
              ),
            ),
          ),
          Material(
            color: aktif ? kPrimary : const Color(0xFFDADDDD),
            child: InkWell(
              onTap: aktif ? _submit : null,
              child: Container(
                width: 170,
                alignment: Alignment.center,
                child: Text(
                  _saving ? 'Menyimpan...' : 'Simpan',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600, color: aktif ? Colors.white : const Color(0xFFA3A8A8)),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Switch segmen Non Racikan / Racikan bergaya KitSegment (sama dgn
  /// Penanganan di Input Tindakan), plus aksi Template & Tambah Racikan
  /// di kanan saat tab Racikan aktif.
  Widget _buildTabs() {
    return Wrap(
      spacing: 12,
      runSpacing: 10,
      crossAxisAlignment: WrapCrossAlignment.center,
      alignment: WrapAlignment.spaceBetween,
      children: [
        KitSegment(
          labels: [
            'Non Racikan (${_lines.length})',
            'Racikan (${_racikan.where((r) => r.detail.isNotEmpty).length})',
          ],
          index: _tab,
          onChanged: (index) => setState(() {
            _tab = index;
            _clearSearch();
          }),
        ),
        if (_tab == 1)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(
                onPressed: _saving ? null : _openTemplate,
                icon: const Icon(Icons.bookmark_border, size: 18, color: _kGreen),
                label: const Text('Template Resep', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: _kGreen)),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: _kGreen, width: 1.5),
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                ),
              ),
              OutlinedButton.icon(
                onPressed: _saving ? null : _tambahRacikan,
                icon: const Icon(Icons.add, size: 18, color: _kGreen),
                label: const Text('Tambah Racikan', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: _kGreen)),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: _kGreen, width: 1.5),
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                ),
              ),
            ],
          ),
      ],
    );
  }

  Widget _label(String text, {bool required = false}) => KitLabel(text, required: required);

  InputDecoration _inputDeco({String? hint}) => InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(fontSize: 13, color: Color(0xFF9CA3AF)),
        isDense: true,
        filled: true,
        fillColor: Colors.white,
        constraints: const BoxConstraints(minHeight: 40),
        contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(6), borderSide: const BorderSide(color: _kInputBorder)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(6), borderSide: const BorderSide(color: _kInputBorder)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(6), borderSide: const BorderSide(color: _kGreen, width: 1.5)),
      );

  Widget _searchField() {
    return TextField(
      controller: _searchCtrl,
      focusNode: _searchFocus,
      onChanged: _onSearchChanged,
      decoration: kitDeco(
        hint: 'Ketik nama obat untuk mencari otomatis...',
        prefixIcon: const Icon(Icons.search, size: 18, color: _kGreen),
      ).copyWith(
        suffixIcon: _searching ? const Padding(padding: EdgeInsets.all(12), child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))) : null,
        suffixIconConstraints: const BoxConstraints(minWidth: 38, minHeight: 38),
      ),
      style: const TextStyle(fontSize: 15, color: kText),
    );
  }

  // ── Tabel ringan (Row + lebar tetap/flex) bergaya Input Tindakan.
  Widget _th(String text, {double? width, int flex = 1, TextAlign align = TextAlign.left}) {
    final t = Text(text, textAlign: align, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kText), maxLines: 1, overflow: TextOverflow.ellipsis);
    return width != null ? SizedBox(width: width, child: t) : Expanded(flex: flex, child: t);
  }

  Widget _td(Widget child, {double? width, int flex = 1}) => width != null ? SizedBox(width: width, child: child) : Expanded(flex: flex, child: child);

  Widget _text(String text, {TextAlign align = TextAlign.left, Color color = kText, FontWeight weight = FontWeight.w400}) =>
      Text(text, textAlign: align, style: TextStyle(fontSize: 14, color: color, fontWeight: weight, height: 1.3));

  Widget _tableHeader(List<Widget> cells) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        decoration: const BoxDecoration(color: Color(0xFFF4F5F5), border: Border(bottom: BorderSide(color: _kBorder))),
        child: Row(children: cells),
      );

  Widget _tableBox(List<Widget> rows) => Container(
        decoration: BoxDecoration(border: Border.all(color: _kInputBorder), borderRadius: BorderRadius.circular(6)),
        clipBehavior: Clip.antiAlias,
        child: Column(children: rows),
      );

  Widget _trashButton(VoidCallback onPressed) => Center(
        child: IconButton(
          tooltip: 'Hapus',
          onPressed: onPressed,
          icon: const Icon(Icons.close, size: 20, color: kKitRed),
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
        ),
      );

  /// Hasil pencarian — daftar obat bergaya hasil cari Input Tindakan
  /// (baris minHeight 52, nama obat disorot tebal, stok & harga jelas).
  Widget _buildResults() {
    final results = _results;
    if (results == null) return const SizedBox.shrink();
    final q = _searchCtrl.text.trim();
    return Container(
      margin: const EdgeInsets.only(top: 4),
      constraints: const BoxConstraints(maxHeight: 320),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: _kInputBorder),
        borderRadius: BorderRadius.circular(6),
        boxShadow: const [BoxShadow(color: Color(0x1A000000), blurRadius: 12, offset: Offset(0, 6))],
      ),
      clipBehavior: Clip.antiAlias,
      child: results.isEmpty
          ? Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                _searchError ?? 'Tidak ada obat ditemukan dengan kata kunci "$q"',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 14, color: _searchError != null ? kKitRed : const Color(0xFF6B7280)),
              ),
            )
          : ListView.separated(
              padding: EdgeInsets.zero,
              shrinkWrap: true,
              itemCount: results.length,
              separatorBuilder: (_, __) => const Divider(height: 1, color: _kBorder),
              itemBuilder: (context, i) {
                final o = results[i];
                final stok = o['stok'] as num? ?? 0;
                final kps = '${o['kapasitas'] ?? ''}';
                final meta = [
                  o['kode_brng'],
                  o['kode_sat'],
                  if (kps.isNotEmpty) 'Kps $kps',
                  o['jenis_obat'],
                  o['nama_industri'],
                ].where((v) => v != null && '$v'.trim().isNotEmpty).join(' · ');
                return InkWell(
                  onTap: () => _pick(o),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 54),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text.rich(
                                sorotTeks(o['nama_brng'] as String? ?? '-', q),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500, height: 1.3, color: kText),
                              ),
                              if (meta.isNotEmpty) ...[
                                const SizedBox(height: 2),
                                Text(meta, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: Color(0xFF8A9190))),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('Rp ${_rupiah(o['harga'] as num? ?? 0)}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: kText)),
                            const SizedBox(height: 2),
                            Text(
                              'Stok ${_fmtNum(stok)}',
                              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: stok > 0 ? const Color(0xFF16A34A) : kKitRed),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }

  List<Widget> _buildNonRacikan() {
    final total = _lines.fold<num>(0, (sum, l) => sum + l.harga * l.jmlValue);
    return [
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_label('Cari Obat'), _searchField()])),
          const SizedBox(width: 12),
          SizedBox(
            width: 170,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _label('Total'),
                Container(
                  height: 44,
                  width: double.infinity,
                  alignment: Alignment.centerRight,
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(color: kKitMint, border: Border.all(color: _kGreen), borderRadius: BorderRadius.circular(6)),
                  child: Text('Rp ${_rupiah(total)}', textAlign: TextAlign.right, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF047857))),
                ),
              ],
            ),
          ),
        ],
      ),
      _buildResults(),
      const SizedBox(height: 16),
      _label('Daftar Obat yang Dipilih${_lines.isEmpty ? '' : ' (${_lines.length})'}'),
      _tableBox([
        _tableHeader([_th('No', width: 34, align: TextAlign.center), _th('Nama Obat', flex: 5), _th('Jumlah', width: 76), _th('Satuan', width: 64, align: TextAlign.center), _th('Aturan Pakai', flex: 4), _th('', width: 40, align: TextAlign.center)]),
        if (_lines.isEmpty)
          const Padding(
            padding: EdgeInsets.all(18),
            child: Text('Belum ada obat non-racikan dipilih', style: TextStyle(fontSize: 15, color: Color(0xFF9CA3AF))),
          )
        else
          for (var i = 0; i < _lines.length; i++)
            Container(
              constraints: const BoxConstraints(minHeight: 52),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(border: i > 0 ? const Border(top: BorderSide(color: _kBorder)) : null),
              child: Row(
                children: [
                  _td(_text('${i + 1}', align: TextAlign.center, color: const Color(0xFF6B7271)), width: 34),
                  _td(Padding(padding: const EdgeInsets.only(right: 8), child: _text(_lines[i].namaBrng, weight: FontWeight.w500)), flex: 5),
                  _td(
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      // onChanged -> setState spy Total ikut berubah.
                      child: TextField(controller: _lines[i].jml, keyboardType: TextInputType.number, onChanged: (_) => setState(() {}), decoration: _inputDeco(), style: const TextStyle(fontSize: 14)),
                    ),
                    width: 76,
                  ),
                  _td(_text(_lines[i].kodeSat, align: TextAlign.center, color: const Color(0xFF6B7271)), width: 64),
                  _td(Padding(padding: const EdgeInsets.only(left: 8), child: TextField(controller: _lines[i].aturanPakai, decoration: _inputDeco(hint: '3x1 sehari'), style: const TextStyle(fontSize: 14))), flex: 4),
                  _td(_trashButton(() => _removeLine(_lines[i])), width: 40),
                ],
              ),
            ),
      ]),
    ];
  }

  List<Widget> _buildRacikanTab() {
    final active = _racikan[_activeRacikan];
    final namaAktif = active.nama.text.trim().isEmpty ? 'Racikan ${_activeRacikan + 1}' : active.nama.text.trim();
    return [
      _label('Daftar Racikan'),
      // Tabel master racikan — ketuk baris/kolomnya utk memilih racikan
      // aktif (disorot mint #EBFAED sesuai tema).
      _tableBox([
        _tableHeader([
          _th('No', width: 28, align: TextAlign.center),
          _th('Nama Racikan', flex: 4),
          _th('Metode', width: 102),
          _th('Jml/Bks *', width: 82),
          _th('Aturan Pakai', flex: 4),
          _th('Keterangan', flex: 3),
          if (_racikan.length > 1) _th('', width: 40, align: TextAlign.center),
        ]),
        for (var i = 0; i < _racikan.length; i++) _buildRacikanRow(i),
      ]),
      const SizedBox(height: 16),
      _label('Cari Obat untuk $namaAktif'),
      _searchField(),
      _buildResults(),
      const SizedBox(height: 16),
      Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(child: _label('Daftar Obat — $namaAktif${active.detail.isEmpty ? '' : ' (${active.detail.length})'}')),
          if (active.detail.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: OutlinedButton.icon(
                onPressed: _simpanTemplate,
                icon: const Icon(Icons.bookmark_add_outlined, size: 16, color: _kGreen),
                label: const Text('Jadikan Template', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: _kGreen)),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: _kGreen),
                  minimumSize: const Size(0, 34),
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                ),
              ),
            ),
        ],
      ),
      _tableBox([
        _tableHeader([
          _th('No', width: 34, align: TextAlign.center),
          _th('Nama Obat', flex: 1),
          _th('Kandungan', width: 88, align: TextAlign.center),
          _th('Jumlah', width: 66, align: TextAlign.center),
          _th('Satuan', width: 60, align: TextAlign.center),
          _th('Stok', width: 66, align: TextAlign.center),
          _th('', width: 40, align: TextAlign.center),
        ]),
        if (active.detail.isEmpty)
          const Padding(
            padding: EdgeInsets.all(18),
            child: Text('Belum ada obat dalam racikan ini', style: TextStyle(fontSize: 15, color: Color(0xFF9CA3AF))),
          )
        else
          for (var i = 0; i < active.detail.length; i++) _buildDetailRow(active, i),
      ]),
    ];
  }

  Widget _buildRacikanRow(int idx) {
    final rac = _racikan[idx];
    final selected = idx == _activeRacikan;
    void activate() => _setActiveRacikan(idx);
    const style = TextStyle(fontSize: 13.5, color: kText);
    Widget pad(Widget child) => Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: child);
    return GestureDetector(
      onTap: activate,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? kKitMint : Colors.white,
          border: idx > 0 ? const Border(top: BorderSide(color: _kBorder)) : null,
        ),
        child: Row(
          children: [
            _td(_text('${idx + 1}', align: TextAlign.center, weight: selected ? FontWeight.w700 : FontWeight.w400, color: selected ? const Color(0xFF047857) : const Color(0xFF6B7271)), width: 28),
            // onChanged -> setState spy judul "Daftar Obat — <nama>" ikut.
            _td(pad(_HistoryField(controller: rac.nama, focusNode: rac.namaFocus, history: _history[_kHistNamaRacikan] ?? const [], onTap: activate, onChanged: (_) => setState(() {}), decoration: _inputDeco(hint: _kRacikanNamaDefault), style: style)), flex: 4),
            _td(
              pad(
                DropdownButtonFormField<String>(
                  value: rac.metode,
                  isExpanded: true,
                  isDense: true,
                  decoration: _inputDeco(),
                  style: style,
                  items: {..._kMetodeRacik, rac.metode}.map((m) => DropdownMenuItem(value: m, child: Text(m, overflow: TextOverflow.ellipsis))).toList(),
                  onTap: activate,
                  onChanged: (v) => setState(() => rac.metode = v ?? rac.metode),
                ),
              ),
              width: 102,
            ),
            _td(
              pad(TextField(controller: rac.jmlDr, onTap: activate, keyboardType: TextInputType.number, decoration: _inputDeco(hint: '-'), style: style.copyWith(fontWeight: selected ? FontWeight.w600 : FontWeight.w400))),
              width: 82,
            ),
            _td(pad(_HistoryField(controller: rac.aturanPakai, focusNode: rac.aturanPakaiFocus, history: _history[_kHistAturanPakai] ?? const [], onTap: activate, decoration: _inputDeco(hint: _kRacikanAturanPakaiDefault), style: style)), flex: 4),
            _td(pad(_HistoryField(controller: rac.keterangan, focusNode: rac.keteranganFocus, history: _history[_kHistKeterangan] ?? const [], onTap: activate, decoration: _inputDeco(hint: 'Keterangan'), style: style)), flex: 3),
            if (_racikan.length > 1) _td(_trashButton(() => _hapusRacikan(idx)), width: 40),
          ],
        ),
      ),
    );
  }

  Widget _buildDetailRow(_Racikan rac, int i) {
    final d = rac.detail[i];
    // Stok tidak cukup utk jumlah yg dibutuhkan -> baris merah muda + ⚠.
    final stok = d.stok;
    final stokKurang = stok != null && stok < d.jml;
    return Container(
      constraints: const BoxConstraints(minHeight: 52),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(color: stokKurang ? const Color(0xFFFEF2F2) : null, border: i > 0 ? const Border(top: BorderSide(color: _kBorder)) : null),
      child: Row(
        children: [
          _td(_text('${i + 1}', align: TextAlign.center, color: const Color(0xFF6B7271)), width: 34),
          _td(_text(d.namaBrng, weight: FontWeight.w500)),
          _td(_text(d.kandungan.isEmpty ? '-' : d.kandungan, align: TextAlign.center), width: 88),
          _td(_text(_fmtNum(d.jml), align: TextAlign.center, weight: FontWeight.w600), width: 66),
          _td(_text(d.kodeSat, align: TextAlign.center, color: const Color(0xFF6B7271)), width: 60),
          _td(_text('${stok == null ? '-' : _fmtNum(stok)}${stokKurang ? ' !' : ''}', align: TextAlign.center, color: stokKurang ? kKitRed : const Color(0xFF374151), weight: stokKurang ? FontWeight.w700 : FontWeight.w400), width: 66),
          _td(_trashButton(() => setState(() => rac.detail.removeAt(i))), width: 40),
        ],
      ),
    );
  }
}

InputDecoration _dialogDeco({String? hint}) => kitDeco(hint: hint);

Widget _dialogLabel(String text, {bool required = false}) => KitLabel(text, required: required);

Widget _dialogButton(String label, Color color, VoidCallback onPressed, {bool outlined = false}) => outlined
    ? OutlinedButton(
        onPressed: onPressed,
        style: OutlinedButton.styleFrom(
          foregroundColor: color,
          side: BorderSide(color: color),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 16),
        ),
        child: Text(label, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      )
    : ElevatedButton(
        onPressed: onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: color,
          foregroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 18),
        ),
        child: Text(label, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      );

/// Modal Input Obat Non Racikan — muncul begitu obat dipilih dari hasil
/// cari: Jumlah (wajib, 1..stok) + Aturan Pakai (kosong -> default
/// "3x1 sehari setelah makan") + Tambah/Batal. Padanan modal yg sama di
/// ResepModal.tsx.
class _ObatNonRacikanDialog extends StatefulWidget {
  final String namaBrng;
  final String kodeSat;
  final num stok;
  const _ObatNonRacikanDialog({required this.namaBrng, required this.kodeSat, required this.stok});

  @override
  State<_ObatNonRacikanDialog> createState() => _ObatNonRacikanDialogState();
}

class _ObatNonRacikanDialogState extends State<_ObatNonRacikanDialog> {
  final _jml = TextEditingController(text: '1');
  final _aturanPakai = TextEditingController();
  final _aturanPakaiFocus = FocusNode();
  List<String> _aturanPakaiHistory = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    // Angka default langsung terblok spy tinggal ketik jumlahnya.
    _jml.selection = TextSelection(baseOffset: 0, extentOffset: _jml.text.length);
    SoapHistoryService.loadAll([_kHistAturanPakai]).then((h) {
      if (mounted) setState(() => _aturanPakaiHistory = h[_kHistAturanPakai] ?? []);
    });
  }

  @override
  void dispose() {
    _jml.dispose();
    _aturanPakai.dispose();
    _aturanPakaiFocus.dispose();
    super.dispose();
  }

  /// Pesan validasi Jumlah — dicek LANGSUNG tiap ketikan, sama dgn web.
  String? _validate(String value) {
    final v = value.trim();
    if (v.isEmpty) return 'Jumlah wajib diisi';
    final jml = int.tryParse(v);
    if (jml == null || jml < 1) return 'Jumlah minimal 1';
    if (jml > widget.stok) return 'Stok obat yang tersedia hanya ${_fmtNum(widget.stok)}';
    return null;
  }

  void _confirm() {
    final error = _validate(_jml.text);
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    final aturan = _aturanPakai.text.trim().isEmpty ? _kAturanPakaiDefault : _aturanPakai.text.trim();
    // Catat ke riwayat saran begitu obat ditambahkan (sama dgn web) —
    // tanpa await, dialog langsung tertutup.
    SoapHistoryService.add(_kHistAturanPakai, aturan, _aturanPakaiHistory);
    Navigator.of(context).pop((jml: int.parse(_jml.text.trim()), aturanPakai: aturan));
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.namaBrng, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: kText)),
              const SizedBox(height: 2),
              Text('Stok: ${_fmtNum(widget.stok)} ${widget.kodeSat}', style: const TextStyle(fontSize: 13, color: kTextMuted)),
              const SizedBox(height: 16),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  SizedBox(
                    width: 110,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _dialogLabel('Jumlah', required: true),
                        TextField(
                          controller: _jml,
                          autofocus: true,
                          keyboardType: TextInputType.number,
                          onChanged: (v) => setState(() => _error = _validate(v)),
                          onSubmitted: (_) => _confirm(),
                          decoration: _dialogDeco(),
                          style: const TextStyle(fontSize: 15, color: kText),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _dialogLabel('Aturan Pakai'),
                        _HistoryField(controller: _aturanPakai, focusNode: _aturanPakaiFocus, history: _aturanPakaiHistory, onSubmitted: (_) => _confirm(), decoration: _dialogDeco(hint: _kAturanPakaiDefault), style: const TextStyle(fontSize: 15, color: kText)),
                      ],
                    ),
                  ),
                ],
              ),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(fontSize: 13, color: kKitRed))),
              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  _dialogButton('Batal', const Color(0xFF6B7280), () => Navigator.of(context).pop(), outlined: true),
                  const SizedBox(width: 8),
                  _dialogButton('Tambah', _kGreen, _confirm),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Modal Input Obat Racikan — padanan modal yg sama di ResepModal.tsx.
/// Dua arah: isi Kandungan -> Jumlah dihitung (kandungan x jml racik /
/// kapasitas, pecahan "2/3" didukung); isi Jumlah -> Kandungan dihitung
/// (jumlah x kapasitas / jml racik).
class _ObatRacikanDialog extends StatefulWidget {
  final String namaBrng;
  final String kodeSat;
  final num stok;
  final String kapasitas;
  final int jmlDr;
  const _ObatRacikanDialog({required this.namaBrng, required this.kodeSat, required this.stok, required this.kapasitas, required this.jmlDr});

  @override
  State<_ObatRacikanDialog> createState() => _ObatRacikanDialogState();
}

class _ObatRacikanDialogState extends State<_ObatRacikanDialog> {
  final _kandungan = TextEditingController();
  final _jml = TextEditingController();
  String? _error;

  double get _kapasitas => double.tryParse(widget.kapasitas) ?? 0;
  double? _parse(String v) => double.tryParse(v.trim().replaceAll(',', '.'));

  @override
  void dispose() {
    _kandungan.dispose();
    _jml.dispose();
    super.dispose();
  }

  void _onKandungan(String value) {
    final v = value.trim();
    if (v.isEmpty) {
      _jml.text = '';
      return;
    }
    double? k;
    if (v.contains('/')) {
      final parts = v.split('/');
      final pembilang = _parse(parts[0]);
      final penyebut = parts.length > 1 ? _parse(parts[1]) : null;
      if (pembilang != null && penyebut != null && penyebut != 0) k = pembilang / penyebut;
    } else {
      k = _parse(v);
    }
    if (k != null && _kapasitas > 0) {
      final jml = _round2(k * widget.jmlDr / _kapasitas);
      _jml.text = jml == 0 ? '' : _fmtNum(jml);
    }
  }

  void _onJml(String value) {
    if (value.trim().isEmpty) {
      _kandungan.text = '';
      return;
    }
    final j = _parse(value);
    if (j != null && _kapasitas > 0 && widget.jmlDr > 0) _kandungan.text = _fmtNum(_round2(j * _kapasitas / widget.jmlDr));
  }

  void _confirm() {
    final jml = _parse(_jml.text) ?? 0;
    if (jml <= 0) {
      setState(() => _error = 'Jumlah belum diisi — isi Kandungan (untuk hitung otomatis) atau isi Jumlah secara langsung.');
      return;
    }
    Navigator.of(context).pop((kandungan: _kandungan.text.trim(), jml: _round2(jml)));
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 520),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.namaBrng, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: kText)),
              const SizedBox(height: 2),
              Text(
                'Stok: ${_fmtNum(widget.stok)} ${widget.kodeSat}${widget.kapasitas.isEmpty ? '' : ' · Kapasitas: ${widget.kapasitas}'}',
                style: const TextStyle(fontSize: 13, color: kTextMuted),
              ),
              const SizedBox(height: 16),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _dialogLabel('Kandungan'),
                        TextField(controller: _kandungan, autofocus: true, onChanged: _onKandungan, onSubmitted: (_) => _confirm(), decoration: _dialogDeco(hint: '200 atau 2/3'), style: const TextStyle(fontSize: 15, color: kText)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _dialogLabel('Jumlah (${widget.kodeSat.isEmpty ? 'TAB, dst' : widget.kodeSat})'),
                        TextField(
                          controller: _jml,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          onChanged: _onJml,
                          onSubmitted: (_) => _confirm(),
                          decoration: _dialogDeco(hint: '4 / 5 dst'),
                          style: const TextStyle(fontSize: 15, color: kText),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const Text(
                'Isi salah satu saja — Kandungan untuk hitung Jumlah otomatis, atau Jumlah (mis. 4 tablet) untuk hitung balik Kandungan-nya.',
                style: TextStyle(fontSize: 12.5, color: kTextMuted),
              ),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(fontSize: 13, color: kKitRed))),
              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  _dialogButton('Batal', const Color(0xFF6B7280), () => Navigator.of(context).pop(), outlined: true),
                  const SizedBox(width: 8),
                  _dialogButton('Tambah', _kGreen, _confirm),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Modal tengah bergaya sama dgn modal Input Resep/Tindakan (showModalInput),
/// dipakai Riwayat Resep & Template Resep Racikan.
Future<T?> _showLeftPanel<T>(BuildContext context, Widget child) {
  return showModalInput<T>(context, label: 'Resep', builder: (_) => child);
}

Widget _leftPanelHeader(BuildContext context, String title, {String subtitle = ''}) => Container(
      height: 60,
      decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: _kBorder))),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(width: 8),
          IconButton(
            tooltip: 'Tutup',
            onPressed: () => Navigator.of(context).pop(),
            icon: const Icon(Icons.close, size: 26, color: kText),
          ),
          const SizedBox(width: 4),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: kText)),
                if (subtitle.isNotEmpty)
                  Text(subtitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: kTextMuted)),
              ],
            ),
          ),
          const SizedBox(width: 12),
        ],
      ),
    );

Widget _leftPanelEmpty(String title, String subtitle) => Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 36),
      decoration: BoxDecoration(color: Colors.white, border: Border.all(color: _kInputBorder), borderRadius: BorderRadius.circular(6)),
      child: Column(
        children: [
          Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: kText)),
          const SizedBox(height: 6),
          Text(subtitle, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13.5, color: kTextMuted)),
        ],
      ),
    );

const _kCellStyle = TextStyle(fontSize: 12, color: Color(0xFF374151));
const _kHeadStyle = TextStyle(fontSize: 11, color: Color(0xFF6B7280));

/// Tabel sederhana bergaris utk panel kiri. [widths]: angka > 0 = lebar
/// tetap, 0 = melebar mengisi sisa.
Widget _gridTable({required List<double> widths, required List<Widget> header, required List<List<Widget>> rows}) {
  return Table(
    border: TableBorder.all(color: _kBorder),
    columnWidths: {for (var i = 0; i < widths.length; i++) i: widths[i] > 0 ? FixedColumnWidth(widths[i]) : const FlexColumnWidth()},
    defaultVerticalAlignment: TableCellVerticalAlignment.middle,
    children: [
      TableRow(decoration: const BoxDecoration(color: Color(0xFFF4F5F5)), children: [for (final h in header) Padding(padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5), child: h)]),
      for (final r in rows) TableRow(children: [for (final c in r) Padding(padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5), child: c)]),
    ],
  );
}

Widget _panelActionButton(String label, IconData icon, VoidCallback onPressed) => InkWell(
      onTap: onPressed,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        color: _kGreen,
        child: Row(mainAxisSize: MainAxisSize.min, children: [Icon(icon, size: 13, color: Colors.white), const SizedBox(width: 5), Text(label, style: const TextStyle(fontSize: 11, color: Colors.white))]),
      ),
    );

/// Riwayat Resep pasien (SEMUA kunjungan) — tiap resep: info (No. Resep,
/// No. Rawat, Tanggal, Dokter) + tabel obat/racikan + tombol Copy yg
/// menutup panel & mengembalikan resep itu utk disalin ke form.
class _RiwayatResepPanel extends StatefulWidget {
  final String noRkmMedis;
  final String nmPasien;
  const _RiwayatResepPanel({required this.noRkmMedis, required this.nmPasien});

  @override
  State<_RiwayatResepPanel> createState() => _RiwayatResepPanelState();
}

class _RiwayatResepPanelState extends State<_RiwayatResepPanel> {
  bool _loading = true;
  List<Map<String, dynamic>> _list = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    var list = <Map<String, dynamic>>[];
    try {
      list = await ResepRanapService.getRiwayatRaw(widget.noRkmMedis);
    } catch (_) {/* diam, tampil sbg "Belum Ada Riwayat Resep" */}
    if (!mounted) return;
    setState(() {
      _list = list;
      _loading = false;
    });
  }

  String _tanggal(String tgl) {
    final d = DateTime.tryParse(tgl);
    return d == null ? tgl : DateFormat('dd/MM/yyyy').format(d);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _leftPanelHeader(context, 'Riwayat Resep', subtitle: '${widget.nmPasien} · No. RM ${widget.noRkmMedis}'),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.all(20),
                  children: _list.isEmpty ? [_leftPanelEmpty('Belum Ada Riwayat Resep', 'Belum ada riwayat resep untuk pasien ini.')] : [for (final r in _list) _buildResep(r)],
                ),
        ),
      ],
    );
  }

  Widget _buildResep(Map<String, dynamic> resep) {
    String s(Map<String, dynamic> m, String key) => '${m[key] ?? ''}';
    Text c(String text, {TextAlign align = TextAlign.left}) => Text(text, textAlign: align, style: _kCellStyle);
    Text h(String text) => Text(text, style: _kHeadStyle);
    final nonRacikan = (resep['non_racikan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    final racikan = (resep['racikan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        children: [
          _gridTable(
            widths: const [96, 122, 0, 0, 88],
            header: [h('No. Resep'), h('No. Rawat'), h('Tanggal'), h('Dokter'), Center(child: _panelActionButton('Copy', Icons.copy_outlined, () => Navigator.of(context).pop(resep)))],
            rows: [
              [c(s(resep, 'no_resep')), c(s(resep, 'no_rawat')), c('${_tanggal(s(resep, 'tgl_peresepan'))} ${s(resep, 'jam_peresepan')}'), c(s(resep, 'nm_dokter')), const SizedBox.shrink()],
            ],
          ),
          _gridTable(
            widths: const [30, 84, 0, 56, 56, 110],
            header: [h('No'), h('Kode'), h('Nama Obat / Racikan'), h('Jumlah'), h('Satuan'), h('Aturan Pakai')],
            rows: [
              for (var i = 0; i < nonRacikan.length; i++)
                [c('${i + 1}', align: TextAlign.center), c(s(nonRacikan[i], 'kode_brng')), c(s(nonRacikan[i], 'nama_brng')), c(s(nonRacikan[i], 'jml'), align: TextAlign.center), c(s(nonRacikan[i], 'kode_sat'), align: TextAlign.center), c(s(nonRacikan[i], 'aturan_pakai'))],
              for (final r in racikan) ...[
                [const SizedBox.shrink(), c('No.Racik ${s(r, 'no_racik')}'), c(s(r, 'nama_racik')), c(s(r, 'jml_dr'), align: TextAlign.center), c(s(r, 'metode_racik').isEmpty ? '-' : s(r, 'metode_racik'), align: TextAlign.center), c(s(r, 'aturan_pakai'))],
                for (final d in (r['detail'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>())
                  [const SizedBox.shrink(), c(s(d, 'kode_brng')), Padding(padding: const EdgeInsets.only(left: 16), child: c(s(d, 'nama_brng'))), c(s(d, 'jml'), align: TextAlign.center), c(s(d, 'kode_sat'), align: TextAlign.center), const SizedBox.shrink()],
              ],
            ],
          ),
        ],
      ),
    );
  }
}

/// Template Resep Racikan milik dokter peresep (pribadi per dokter) —
/// tiap template: nama/metode/jumlah/aturan pakai + tabel obatnya, tombol
/// Pilih menutup panel & mengembalikan template itu.
class _TemplateResepPanel extends StatefulWidget {
  final String kdDokter;
  const _TemplateResepPanel({required this.kdDokter});

  @override
  State<_TemplateResepPanel> createState() => _TemplateResepPanelState();
}

class _TemplateResepPanelState extends State<_TemplateResepPanel> {
  bool _loading = true;
  List<Map<String, dynamic>> _list = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    var list = <Map<String, dynamic>>[];
    if (widget.kdDokter.isNotEmpty) {
      try {
        list = await ResepRanapService.getRacikanTemplates(widget.kdDokter);
      } catch (_) {/* diam, tampil sbg "Belum Ada Template Resep" */}
    }
    if (!mounted) return;
    setState(() {
      _list = list;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _leftPanelHeader(context, 'Template Resep Racikan'),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.all(20),
                  children: _list.isEmpty
                      ? [
                          _leftPanelEmpty(
                            'Belum Ada Template Resep',
                            widget.kdDokter.isNotEmpty ? 'Isi racikan lalu klik "Jadikan Template Resep" utk menyimpannya di sini.' : 'Dokter peresep belum ada — template bersifat pribadi per dokter.',
                          ),
                        ]
                      : [for (final t in _list) _buildTemplate(t)],
                ),
        ),
      ],
    );
  }

  Widget _buildTemplate(Map<String, dynamic> tmpl) {
    String s(Map<String, dynamic> m, String key) => '${m[key] ?? ''}';
    String dash(String v) => v.isEmpty ? '-' : v;
    Text c(String text, {TextAlign align = TextAlign.left}) => Text(text, textAlign: align, style: _kCellStyle);
    Text h(String text) => Text(text, style: _kHeadStyle);
    final detail = (tmpl['detail'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        children: [
          _gridTable(
            widths: const [0, 92, 56, 0, 88],
            header: [h('Nama Template'), h('Metode Racik'), h('Jumlah'), h('Aturan Pakai'), Center(child: _panelActionButton('Pilih', Icons.check, () => Navigator.of(context).pop(tmpl)))],
            rows: [
              [c(s(tmpl, 'nama_template')), c(dash(s(tmpl, 'metode_racik'))), c(s(tmpl, 'jml_dr')), c(dash(s(tmpl, 'aturan_pakai'))), const SizedBox.shrink()],
            ],
          ),
          _gridTable(
            widths: const [30, 84, 0, 80, 80],
            header: [h('No'), h('Kode'), h('Nama Obat'), h('Kandungan'), h('Jumlah')],
            rows: [
              for (var i = 0; i < detail.length; i++)
                [c('${i + 1}', align: TextAlign.center), c(s(detail[i], 'kode_brng')), c(s(detail[i], 'nama_brng')), c(dash(s(detail[i], 'kandungan')), align: TextAlign.center), c('${s(detail[i], 'jml')} ${s(detail[i], 'kode_sat')}', align: TextAlign.center)],
            ],
          ),
        ],
      ),
    );
  }
}

/// Dialog nama template utk "Jadikan Template Resep" — nama wajib diisi.
class _NamaTemplateDialog extends StatefulWidget {
  final String initial;
  const _NamaTemplateDialog({required this.initial});

  @override
  State<_NamaTemplateDialog> createState() => _NamaTemplateDialogState();
}

class _NamaTemplateDialogState extends State<_NamaTemplateDialog> {
  late final _nama = TextEditingController(text: widget.initial);
  String? _error;

  @override
  void dispose() {
    _nama.dispose();
    super.dispose();
  }

  void _confirm() {
    final nama = _nama.text.trim();
    if (nama.isEmpty) {
      setState(() => _error = 'Nama template wajib diisi');
      return;
    }
    Navigator.of(context).pop(nama);
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Jadikan Template Resep', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: kText)),
              const SizedBox(height: 16),
              _dialogLabel('Nama Template', required: true),
              TextField(controller: _nama, autofocus: true, onSubmitted: (_) => _confirm(), decoration: _dialogDeco(hint: 'mis. Puyer Batuk Anak'), style: const TextStyle(fontSize: 15, color: kText)),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(fontSize: 13, color: kKitRed))),
              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  _dialogButton('Batal', const Color(0xFF6B7280), () => Navigator.of(context).pop(), outlined: true),
                  const SizedBox(width: 8),
                  _dialogButton('Simpan', _kGreen, _confirm),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
