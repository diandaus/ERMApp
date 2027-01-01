import 'package:flutter/material.dart';
import '../models/ranap_patient.dart';
import '../models/resep_ranap_item.dart';
import '../services/api_client.dart';
import '../services/resep_ranap_service.dart';
import '../theme/app_theme.dart';
import '../widgets/clinical_ui.dart';
import '../widgets/resep_input_panel.dart';

const kBorder = Color(0xFFE6E8E8);
const kCardBorder = Color(0xFFCFD1D1); // border kartu/tabel tegas, sama dgn Jadwal Obat

/// ResepTab — Riwayat Resep Rawat Inap, padanan (read-only dulu) dari
/// ResepTab.tsx (web, dipakai lewat prop isRanap). Endpoint SAMA PERSIS
/// (/api/resep-ranap/list), tidak ada endpoint baru. Input Resep (cari obat
/// dari stok, racikan builder — ResepModal.tsx >2000 baris di web) BELUM
/// dibangun di v1 tablet ini, sesuai keputusan user (mulai dari riwayat
/// dulu) — nyusul di fase berikutnya.
/// Permintaan "buka modal Input Resep" dari luar tab — dipakai alur
/// "Lanjut Input Resep" setelah simpan SOAP (padanan openInputSignal di
/// ResepTab.tsx). Permintaan DISIMPAN sampai diambil, krn tab Resep bisa
/// saja belum dibangun saat permintaan dibuat (TabBarView membangun tab
/// begitu tampil).
class ResepOpenRequest extends ChangeNotifier {
  bool _pending = false;

  void request() {
    _pending = true;
    notifyListeners();
  }

  /// true sekali saja per permintaan.
  bool take() {
    final pending = _pending;
    _pending = false;
    return pending;
  }
}

class ResepTab extends StatefulWidget {
  final RanapPatient patient;
  // true = Rawat Jalan (dipakai PemeriksaanRalanScreen): riwayat diambil
  // dari /api/resep/history lalu disaring ke kunjungan ini.
  final bool ralan;
  // Dokter kunjungan — dipakai sbg peresep saat Input Resep (cuma ralan).
  final String kdDokter;
  final ResepOpenRequest? openRequest;
  const ResepTab({super.key, required this.patient, this.ralan = false, this.kdDokter = '', this.openRequest});

  @override
  State<ResepTab> createState() => _ResepTabState();
}

class _ResepTabState extends State<ResepTab> {
  bool _loading = true;
  String? _error;
  List<ResepRanapResult> _list = [];
  // Riwayat Resep Pulang (khusus Rawat Inap) — /api/resep-pulang-req/list.
  List<Map<String, dynamic>> _pulang = [];

  /// Input/Edit/Batalkan resep: Rawat Jalan, atau Rawat Inap yg DPJP-nya
  /// diketahui (dokter peresep = DPJP, sama dgn ResepModal.tsx isRanap).
  bool get _bisaInput => widget.ralan || widget.kdDokter.isNotEmpty;

  @override
  void initState() {
    super.initState();
    _load();
    widget.openRequest?.addListener(_onOpenRequest);
    // Permintaan yg dibuat SEBELUM tab ini dibangun.
    WidgetsBinding.instance.addPostFrameCallback((_) => _onOpenRequest());
  }

  @override
  void dispose() {
    widget.openRequest?.removeListener(_onOpenRequest);
    super.dispose();
  }

  void _onOpenRequest() {
    if (mounted && (widget.openRequest?.take() ?? false)) _openInput();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = widget.ralan ? await ResepRanapService.getRalanList(noRkmMedis: widget.patient.noRkmMedis, noRawat: widget.patient.noRawat) : await ResepRanapService.getList(widget.patient.noRawat);
      var pulang = <Map<String, dynamic>>[];
      if (!widget.ralan) {
        try {
          pulang = await ResepRanapService.getResepPulang(widget.patient.noRawat);
        } catch (_) {/* riwayat resep pulang opsional */}
      }
      if (!mounted) return;
      setState(() {
        _list = list;
        _pulang = pulang;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Gagal mengambil riwayat resep';
        _loading = false;
      });
    }
  }

  void _toast(String message, {bool error = false}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message), backgroundColor: error ? const Color(0xFFDC2626) : const Color(0xFF16A34A)));
  }

  /// [edit] diisi = mode edit resep yg belum terlayani.
  Future<void> _openInput({ResepRanapResult? edit}) async {
    final p = widget.patient;
    final saved = await showResepInputPanel(context,
        noRawat: p.noRawat,
        noRkmMedis: p.noRkmMedis,
        nmPasien: p.nmPasien,
        umur: p.umur,
        kdDokter: widget.kdDokter,
        editResep: edit,
        mode: widget.ralan ? ResepMode.ralan : ResepMode.ranap);
    if (!mounted) return;
    if (saved) _toast('Resep berhasil disimpan');
    // Dimuat ulang walau tidak tersimpan: simpan mode edit bisa gagal
    // SETELAH resep lama terhapus, jadi daftar harus tetap mencerminkan
    // keadaan sebenarnya.
    if (saved || edit != null) await _load();
  }

  /// Batalkan (hapus) resep yg belum terlayani — padanan handleDeleteResep
  /// di ResepTab.tsx.
  Future<void> _batalkan(ResepRanapResult resep) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hapus Resep?'),
        content: Text('Apakah Anda yakin ingin menghapus resep ${resep.noResep}?'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Batal')),
          TextButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Ya, Hapus', style: TextStyle(color: Color(0xFFDC2626)))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      widget.ralan ? await ResepRanapService.deleteRalan(resep.noResep) : await ResepRanapService.deleteRanap(resep.noResep);
      if (!mounted) return;
      _toast('Resep berhasil dihapus');
      await _load();
    } catch (e) {
      if (!mounted) return;
      _toast(e is ApiException ? e.message : 'Gagal menghapus resep', error: true);
    }
  }

  /// + Resep Pulang (khusus Rawat Inap) — ResepPulangModal.tsx.
  Future<void> _openResepPulang() async {
    final p = widget.patient;
    final saved = await showResepInputPanel(context,
        noRawat: p.noRawat, noRkmMedis: p.noRkmMedis, nmPasien: p.nmPasien, umur: p.umur, kdDokter: widget.kdDokter, mode: ResepMode.pulang);
    if (!mounted) return;
    if (saved) {
      _toast('Resep pulang berhasil disimpan');
      await _load();
    }
  }

  Future<void> _hapusResepPulang(String noPermintaan) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hapus Resep Pulang?'),
        content: Text('Hapus $noPermintaan?'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Batal')),
          TextButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Ya, Hapus', style: TextStyle(color: Color(0xFFDC2626)))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await ResepRanapService.deleteResepPulang(noPermintaan);
      if (!mounted) return;
      _toast('Resep pulang berhasil dihapus');
      await _load();
    } catch (e) {
      if (mounted) _toast(e is ApiException ? e.message : 'Gagal menghapus resep pulang', error: true);
    }
  }

  Widget _tombol(String label, Color color, VoidCallback onPressed) => FilledButton.icon(
        onPressed: onPressed,
        icon: const Icon(Icons.add_rounded, size: 18, color: Colors.white),
        label: Text(label, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
        style: FilledButton.styleFrom(
          backgroundColor: color,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 18),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        ),
      );

  @override
  Widget build(BuildContext context) {
    if (!_bisaInput) return _buildRiwayat();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
          child: Wrap(spacing: 10, runSpacing: 8, children: [
            _tombol('Input Resep', kPrimary, _openInput),
            // Khusus Rawat Inap, sejajar "+ Input Resep" (sama dgn web).
            if (!widget.ralan)
              OutlinedButton.icon(
                onPressed: _openResepPulang,
                icon: Icon(Icons.add_rounded, size: 18, color: kPrimary),
                label: const Text('Resep Pulang'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: kText,
                  backgroundColor: Colors.white,
                  side: const BorderSide(color: kInputBorder),
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
          ]),
        ),
        Expanded(child: _buildRiwayat()),
      ],
    );
  }

  Widget _buildRiwayat() {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const ClinicalListSkeleton(cards: 2, rowsPerCard: 3)
          : _error != null
              ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(_error!, style: const TextStyle(fontSize: 13, color: Color(0xFFB42318)))))
              : _list.isEmpty && _pulang.isEmpty
                  ? ListView(
                      padding: const EdgeInsets.all(20),
                      children: const [
                        ClinicalEmptyCard(
                          icon: Icons.medication_outlined,
                          title: 'Belum Ada Permintaan Resep',
                          subtitle: 'Belum ada permintaan resep obat untuk kunjungan pasien ini.',
                        ),
                      ],
                    )
                  : ListView(
                      padding: const EdgeInsets.all(20),
                      children: [
                        for (final r in _list)
                          _ResepCard(
                            resep: r,
                            flat: widget.ralan,
                            onEdit: _bisaInput ? () => _openInput(edit: r) : null,
                            onBatalkan: _bisaInput ? () => _batalkan(r) : null,
                          ),
                        if (_pulang.isNotEmpty) ...[
                          const Padding(
                            padding: EdgeInsets.only(top: 12, bottom: 10),
                            child: Text('Riwayat Resep Pulang', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF282A2A))),
                          ),
                          for (final rp in _pulang) _ResepPulangCard(data: rp, onHapus: _bisaInput ? () => _hapusResepPulang('${rp['no_permintaan']}') : null),
                        ],
                      ],
                    ),
    );
  }
}

class _ResepCard extends StatelessWidget {
  final ResepRanapResult resep;
  // true (Rawat Jalan, latar layar abu) = kartu & tabel putih polos dgn
  // radius 4, seragam dgn kartu di tab SOAP/CPPT. false = gaya Rawat Inap.
  final bool flat;
  // Tombol Edit/Batalkan — cuma tampil kalau diisi DAN status resep masih
  // "Belum Terlayani".
  final VoidCallback? onEdit;
  final VoidCallback? onBatalkan;
  const _ResepCard({required this.resep, this.flat = false, this.onEdit, this.onBatalkan});

  @override
  Widget build(BuildContext context) {
    final status = resep.status.trim().toLowerCase();
    final belum = status == 'belum';
    final retur = status == 'retur';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: kLine),
        boxShadow: const [BoxShadow(color: Color(0x0A101828), blurRadius: 8, offset: Offset(0, 2))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: kLine))),
            child: Row(
              children: [
                Expanded(
                  child: Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 10,
                    runSpacing: 6,
                    children: [
                      Text(
                        resep.noResep.isEmpty ? '-' : resep.noResep,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: kText,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      Text(
                        '${_fmtTgl(resep.tglPeresepan)} ${resep.jamPeresepan}',
                        style: const TextStyle(
                          fontSize: 13,
                          color: kTextSub,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      if (resep.nmDokter.isNotEmpty)
                        Text(resep.nmDokter, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: kTextSub)),
                      if (retur)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF3F2),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: const Color(0xFFFECDCA)),
                          ),
                          child: const Text('Retur', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFFB42318))),
                        ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: belum ? const Color(0xFFFFFAEB) : kPrimarySoft,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: belum ? const Color(0xFFFEDF89) : kPrimary.withValues(alpha: 0.25)),
                        ),
                        child: Text(
                          belum ? 'Belum Terlayani' : 'Sudah Terlayani',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: belum ? const Color(0xFFB54708) : kPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                if (belum && onEdit != null) _secondaryBtn('Edit', Icons.edit_outlined, onEdit!),
                if (belum && onBatalkan != null) _dangerBtn('Batalkan', onBatalkan!),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (resep.nonRacikan.isNotEmpty) _buildNonRacikan(resep.nonRacikan),
                for (int i = 0; i < resep.racikan.length; i++)
                  Padding(
                    padding: EdgeInsets.only(top: i > 0 || resep.nonRacikan.isNotEmpty ? 12 : 0),
                    child: _buildRacikan(resep.racikan[i], i),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNonRacikan(List<ResepNonRacikanItem> items) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('NON RACIKAN', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: kPrimary, letterSpacing: 0.6)),
        const SizedBox(height: 8),
        _resepTable(
          headers: const ['Nama Obat', 'Jml', 'Aturan Pakai'],
          rows: items
              .map((it) => [
                    it.namaBrng.isEmpty ? '-' : it.namaBrng,
                    it.jml == 0 ? '-' : '${it.jml}',
                    it.aturanPakai.isEmpty ? '-' : it.aturanPakai,
                  ])
              .toList(),
          pillCol2: true,
        ),
      ],
    );
  }

  Widget _buildRacikan(ResepRacikanItem rc, int index) {
    final nama = rc.namaRacik.isNotEmpty ? rc.namaRacik : 'R${index + 1}';
    final headerParts = <String>[
      'Racikan — $nama',
      if (rc.metodeRacik.isNotEmpty) rc.metodeRacik,
      if (rc.aturanPakai.isNotEmpty) rc.aturanPakai,
      if (rc.jmlDr > 0) '${rc.jmlDr} bungkus',
    ];
    return Container(
      padding: const EdgeInsets.only(top: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(headerParts.join('  ·  '), style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: kPrimary, letterSpacing: 0.2)),
          const SizedBox(height: 8),
          _resepTable(
            headers: const ['Nama Obat', 'Kps', 'Jml'],
            rows: rc.detail
                .map((d) => [
                      d.namaBrng.isEmpty ? '-' : d.namaBrng,
                      d.kapasitas == 0 ? '-' : '${d.kapasitas}',
                      d.jml == 0 ? '-' : '${d.jml}',
                    ])
                .toList(),
          ),
        ],
      ),
    );
  }

  Widget _secondaryBtn(String label, IconData icon, VoidCallback onPressed) => Padding(
        padding: const EdgeInsets.only(left: 8),
        child: OutlinedButton.icon(
          onPressed: onPressed,
          icon: Icon(icon, size: 15, color: kTextSub),
          label: Text(label),
          style: OutlinedButton.styleFrom(
            foregroundColor: kText,
            backgroundColor: Colors.white,
            side: const BorderSide(color: kInputBorder),
            minimumSize: const Size(0, 36),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            textStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
          ),
        ),
      );

  Widget _dangerBtn(String label, VoidCallback onPressed) => Padding(
        padding: const EdgeInsets.only(left: 8),
        child: OutlinedButton(
          onPressed: onPressed,
          style: OutlinedButton.styleFrom(
            foregroundColor: const Color(0xFFB42318),
            backgroundColor: const Color(0xFFFEF3F2),
            side: const BorderSide(color: Color(0xFFFECDCA)),
            minimumSize: const Size(0, 36),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            textStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
          ),
          child: Text(label),
        ),
      );

  Widget _resepTable({required List<String> headers, required List<List<String>> rows, bool pillCol2 = false}) {
    return Table(
      border: const TableBorder(top: BorderSide(color: kLine), horizontalInside: BorderSide(color: kLine)),
      columnWidths: const {0: FlexColumnWidth(3), 1: FlexColumnWidth(1), 2: FlexColumnWidth(2)},
      children: [
        TableRow(
          decoration: const BoxDecoration(color: kSurfaceSubtle),
          children: headers.map((h) => _tableCell(h, color: kTextMuted, bold: true, size: 12)).toList(),
        ),
        for (final row in rows)
          TableRow(
            children: [
              _tableCell(row[0], color: kText),
              _tableCell(row[1], color: kTextSub, tabular: true),
              pillCol2
                  ? Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF2F4F7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            row[2],
                            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF344054)),
                          ),
                        ),
                      ),
                    )
                  : _tableCell(row[2], color: kTextSub, tabular: true),
            ],
          ),
      ],
    );
  }

  Widget _tableCell(String text, {required Color color, bool bold = false, double size = 13.5, bool tabular = false}) => Padding(
        padding: EdgeInsets.symmetric(horizontal: 12, vertical: bold ? 10 : 12),
        child: Text(
          text,
          style: TextStyle(
            fontSize: size,
            color: color,
            fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
            fontFeatures: tabular ? const [FontFeature.tabularFigures()] : null,
          ),
        ),
      );

  String _fmtTgl(String tgl) {
    if (tgl.isEmpty) return '-';
    final parts = tgl.split('-');
    if (parts.length != 3) return tgl;
    return '${parts[2]}/${parts[1]}/${parts[0]}';
  }
}

/// Kartu Riwayat Resep Pulang — gaya disamakan dgn kartu resep di atasnya
/// (padanan blok "Riwayat Resep Pulang" PemeriksaanRanap.tsx).
class _ResepPulangCard extends StatelessWidget {
  final Map<String, dynamic> data;
  final VoidCallback? onHapus;
  const _ResepPulangCard({required this.data, this.onHapus});

  String _tgl(String v) {
    final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(v);
    return m == null ? v : '${m[3]}/${m[2]}/${m[1]}';
  }

  String _num(dynamic v) {
    final n = (v as num?) ?? 0;
    return n % 1 == 0 ? n.toInt().toString() : n.toString();
  }

  @override
  Widget build(BuildContext context) {
    final sudah = '${data['status'] ?? ''}' == 'Sudah';
    final items = (data['items'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    final racikan = (data['racikan'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().toList();
    const st = TextStyle(fontSize: 15, color: Color(0xFF282A2A));
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: kBorder))),
          child: Row(children: [
            Expanded(
              child: Wrap(spacing: 10, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                Text('${data['no_permintaan'] ?? '-'}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Color(0xFF282A2A))),
                Text('${_tgl('${data['tgl_permintaan'] ?? ''}')} ${'${data['jam'] ?? ''}'.padRight(5).substring(0, 5).trim()}',
                    style: const TextStyle(fontSize: 15, color: Color(0xFF4B5150))),
                if ('${data['nm_dokter'] ?? ''}'.isNotEmpty) Text('${data['nm_dokter']}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: kTextSub)),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: sudah ? kPrimarySoft : const Color(0xFFFFFAEB),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: sudah ? kPrimary.withValues(alpha: 0.25) : const Color(0xFFFEDF89)),
                  ),
                  child: Text(sudah ? 'Sudah' : 'Belum', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: sudah ? kPrimary : const Color(0xFFB54708))),
                ),
              ]),
            ),
            if (onHapus != null && !sudah)
              OutlinedButton(
                onPressed: onHapus,
                style: OutlinedButton.styleFrom(
                  foregroundColor: const Color(0xFFB42318),
                  backgroundColor: const Color(0xFFFEF3F2),
                  side: const BorderSide(color: Color(0xFFFECDCA)),
                  minimumSize: const Size(0, 36),
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                  textStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                ),
                child: const Text('Batalkan'),
              ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            for (final it in items)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Text('${it['nama_brng'] ?? it['kode_brng']}  ·  ${_num(it['jml'])} ${it['kode_sat'] ?? ''}  ·  ${it['dosis'] ?? ''}', style: st),
              ),
            for (final r in racikan)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Text(
                    'R/ ${r['nama_racik'] ?? ''} (${r['nm_racik'] ?? r['kd_racik'] ?? ''}) · ${r['jml_dr'] ?? ''} · ${r['aturan_pakai'] ?? ''}'
                    '\n   ${(r['detail'] as List<dynamic>? ?? []).whereType<Map<String, dynamic>>().map((d) => '${d['nama_brng'] ?? d['kode_brng']} ${_num(d['jml'])}').join(', ')}',
                    style: st),
              ),
          ]),
        ),
      ]),
    );
  }
}
