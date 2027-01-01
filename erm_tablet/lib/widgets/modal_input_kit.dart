import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import 'clinical_ui.dart';

/// Shared modal input kit for all clinical input sheets (Resep, USG, Tindakan,
/// Lab, Radiologi, Diagnosa, Potongan Biaya) using Quiet Clinical Emerald.

const kKitBorder = kLine;
const kKitField = kInputBorder;
Color get kKitGreen => kPrimary;
Color get kKitMint => kPrimarySoft;
const kKitRed = Color(0xFFB42318);

Future<T?> showModalInput<T>(
  BuildContext context, {
  required String label,
  required WidgetBuilder builder,
}) {
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: true,
    barrierLabel: label,
    barrierColor: const Color(0x66101828),
    transitionDuration: const Duration(milliseconds: 240),
    pageBuilder: (context, _, __) => Padding(
      padding: EdgeInsets.only(top: MediaQuery.of(context).padding.top + 8),
      child: Align(
        alignment: Alignment.topCenter,
        child: FractionallySizedBox(
          widthFactor: 0.66,
          heightFactor: 1,
          child: Container(
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(14)),
              boxShadow: [
                BoxShadow(
                  color: Color(0x28101828),
                  blurRadius: 28,
                  offset: Offset(0, 8),
                ),
              ],
            ),
            clipBehavior: Clip.antiAlias,
            child: Material(color: Colors.white, child: builder(context)),
          ),
        ),
      ),
    ),
    transitionBuilder: (context, anim, __, child) {
      final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
      return FadeTransition(
        opacity: curved,
        child: SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0, 0.025),
            end: Offset.zero,
          ).animate(curved),
          child: ScaleTransition(
            scale: Tween<double>(begin: 0.98, end: 1).animate(curved),
            child: child,
          ),
        ),
      );
    },
  );
}

/// Info pasien satu baris utk subjudul header.
String infoPasien(List<String> parts) =>
    parts.where((v) => v.trim().isNotEmpty).join('  ·  ');

class ModalInputHeader extends StatelessWidget {
  final String title;
  final String subtitle;
  final bool canSave;
  final bool saving;
  final VoidCallback onSave;
  final Widget? trailing;

  const ModalInputHeader({
    super.key,
    required this.title,
    this.subtitle = '',
    required this.canSave,
    required this.saving,
    required this.onSave,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    final aktif = canSave && !saving;
    return Container(
      height: 64,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: kLine)),
      ),
      child: Row(
        children: [
          IconButton(
            tooltip: 'Tutup',
            onPressed: () => Navigator.of(context).pop(),
            icon: const Icon(Icons.close_rounded, size: 22, color: kTextSub),
            style: IconButton.styleFrom(
              minimumSize: const Size(40, 40),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w600,
                    color: kText,
                    letterSpacing: -0.2,
                  ),
                ),
                if (subtitle.isNotEmpty) ...[
                  const SizedBox(height: 1),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12,
                      color: kTextMuted,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (trailing != null) ...[
            const SizedBox(width: 10),
            trailing!,
          ],
          const SizedBox(width: 10),
          FilledButton(
            onPressed: aktif ? onSave : null,
            style: FilledButton.styleFrom(
              backgroundColor: kPrimary,
              foregroundColor: Colors.white,
              disabledBackgroundColor: const Color(0xFFEAECF0),
              disabledForegroundColor: const Color(0xFF98A2B3),
              elevation: 0,
              minimumSize: const Size(116, 42),
              padding: const EdgeInsets.symmetric(horizontal: 20),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
              textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
            ),
            child: saving
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Text('Simpan'),
          ),
          const SizedBox(width: 4),
        ],
      ),
    );
  }
}

/// Section / field label inside modal forms.
class KitLabel extends StatelessWidget {
  final String text;
  final bool required;
  const KitLabel(this.text, {super.key, this.required = false});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 7),
        child: Text.rich(
          TextSpan(
            text: text.toUpperCase(),
            children: [
              if (required)
                const TextSpan(text: ' *', style: TextStyle(color: Color(0xFFD92D20))),
            ],
          ),
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            letterSpacing: 0.45,
            color: kTextSub,
          ),
        ),
      );
}

InputDecoration kitDeco({String? hint, Widget? prefixIcon, bool readOnly = false}) =>
    InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(fontSize: 13.5, color: kTextMuted),
      isDense: true,
      filled: true,
      fillColor: readOnly ? const Color(0xFFF2F4F7) : kSurfaceSubtle,
      constraints: const BoxConstraints(minHeight: 44),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      prefixIcon: prefixIcon,
      prefixIconConstraints: const BoxConstraints(minWidth: 38, minHeight: 38),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: const BorderSide(color: kInputBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: BorderSide(color: readOnly ? kLine : kInputBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: BorderSide(color: kPrimary, width: 1.5),
      ),
    );

/// Modern pill-track segmented control replacing harsh neon-outlined toggles.
class KitSegment extends StatelessWidget {
  final List<String> labels;
  final int index;
  final ValueChanged<int> onChanged;
  const KitSegment({
    super.key,
    required this.labels,
    required this.index,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: const Color(0xFFF2F4F7),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: kLine),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (var i = 0; i < labels.length; i++)
              GestureDetector(
                onTap: () => onChanged(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  curve: Curves.easeOutCubic,
                  constraints: const BoxConstraints(minWidth: 132, minHeight: 36),
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: index == i ? kPrimary : Colors.transparent,
                    borderRadius: BorderRadius.circular(7),
                    boxShadow: index == i
                        ? const [
                            BoxShadow(
                              color: Color(0x1F0D7A67),
                              blurRadius: 4,
                              offset: Offset(0, 1),
                            ),
                          ]
                        : null,
                  ),
                  child: Text(
                    labels[i],
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: index == i ? FontWeight.w600 : FontWeight.w500,
                      color: index == i ? Colors.white : kTextSub,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Satu baris hasil cari / pilihan: centang + nama (kata dicari tebal) +
/// kode abu di bawahnya, opsional teks kanan.
class KitOptionRow extends StatelessWidget {
  final String title;
  final String code;
  final String query;
  final bool selected;
  final VoidCallback onTap;
  final Widget? trailing;
  const KitOptionRow({
    super.key,
    required this.title,
    required this.code,
    this.query = '',
    required this.selected,
    required this.onTap,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 140),
        constraints: const BoxConstraints(minHeight: 50),
        color: selected ? kPrimarySoft : Colors.white,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        child: Row(children: [
          Icon(
            selected ? Icons.check_box_rounded : Icons.check_box_outline_blank_rounded,
            size: 22,
            color: selected ? kPrimary : kInputBorder,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text.rich(
                  sorotTeks(title, query),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                    height: 1.35,
                    color: kText,
                  ),
                ),
                if (code.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    code,
                    style: const TextStyle(
                      fontSize: 12,
                      color: kTextMuted,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (trailing != null) ...[const SizedBox(width: 12), trailing!],
        ]),
      ),
    );
  }
}

/// Kotak daftar hasil cari (maks. tinggi [maxHeight]), dgn status shimmer / kosong.
class KitResultBox extends StatelessWidget {
  final bool loading;
  final int count;
  final IndexedWidgetBuilder itemBuilder;
  final double maxHeight;
  final String emptyText;
  const KitResultBox({
    super.key,
    required this.loading,
    required this.count,
    required this.itemBuilder,
    this.maxHeight = 320,
    this.emptyText = 'Tidak ada hasil pencarian',
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(top: 6),
      constraints: BoxConstraints(maxHeight: maxHeight),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: kLine),
        borderRadius: BorderRadius.circular(10),
      ),
      clipBehavior: Clip.antiAlias,
      child: loading
          ? const Padding(
              padding: EdgeInsets.all(14),
              child: ClinicalInlineSkeleton(lines: 3),
            )
          : count == 0
              ? Padding(
                  padding: const EdgeInsets.all(20),
                  child: Text(
                    emptyText,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 13.5, color: kTextMuted),
                  ),
                )
              : ListView.separated(
                  padding: EdgeInsets.zero,
                  shrinkWrap: true,
                  itemCount: count,
                  separatorBuilder: (_, __) => const Divider(height: 1, color: kLine),
                  itemBuilder: itemBuilder,
                ),
    );
  }
}

/// Tabel item terpilih: header tenang + baris (ketuk ✕ utk menghapus).
class KitSelectedTable extends StatelessWidget {
  final List<String> headers;
  final List<double?> widths; // null = Expanded
  final List<List<Widget>> rows;
  final List<VoidCallback> onRemove;
  final String emptyText;
  const KitSelectedTable({
    super.key,
    required this.headers,
    required this.widths,
    required this.rows,
    required this.onRemove,
    required this.emptyText,
  });

  Widget _cell(double? w, Widget child) =>
      w == null ? Expanded(child: child) : SizedBox(width: w, child: child);

  @override
  Widget build(BuildContext context) {
    const hs = TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: kTextSub);
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: kLine),
        borderRadius: BorderRadius.circular(10),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(children: [
        Container(
          color: kSurfaceSubtle,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(children: [
            for (var i = 0; i < headers.length; i++) _cell(widths[i], Text(headers[i], style: hs)),
            const SizedBox(width: 40),
          ]),
        ),
        if (rows.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 22),
            child: Text(emptyText, style: const TextStyle(fontSize: 13.5, color: kTextMuted)),
          )
        else
          for (var r = 0; r < rows.length; r++)
            Container(
              constraints: const BoxConstraints(minHeight: 48),
              decoration: const BoxDecoration(border: Border(top: BorderSide(color: kLine))),
              padding: const EdgeInsets.only(left: 14, top: 6, bottom: 6, right: 4),
              child: Row(children: [
                for (var i = 0; i < rows[r].length; i++) _cell(widths[i], rows[r][i]),
                SizedBox(
                  width: 36,
                  child: IconButton(
                    tooltip: 'Hapus',
                    onPressed: onRemove[r],
                    icon: const Icon(Icons.close_rounded, size: 18, color: kKitRed),
                    style: IconButton.styleFrom(
                      minimumSize: const Size(34, 34),
                      padding: EdgeInsets.zero,
                    ),
                  ),
                ),
              ]),
            ),
      ]),
    );
  }
}

const kitCellStyle = TextStyle(fontSize: 14, fontWeight: FontWeight.w500, height: 1.35, color: kText);
TextStyle get kitCodeStyle => TextStyle(
      fontSize: 13,
      fontWeight: FontWeight.w600,
      color: kPrimary,
      fontFeatures: const [FontFeature.tabularFigures()],
    );

class KitErrorBox extends StatelessWidget {
  final String text;
  const KitErrorBox(this.text, {super.key});
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.fromLTRB(20, 0, 20, 12),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFFFEF2F2),
          border: Border.all(color: const Color(0xFFFECACA)),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          children: [
            const Icon(Icons.error_outline_rounded, size: 18, color: kKitRed),
            const SizedBox(width: 8),
            Expanded(
              child: Text(text, style: const TextStyle(fontSize: 13, color: kKitRed, fontWeight: FontWeight.w500)),
            ),
          ],
        ),
      );
}

/// Tombol aksi utama di atas tab.
class KitTabButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  const KitTabButton({super.key, required this.label, required this.onPressed});
  @override
  Widget build(BuildContext context) => FilledButton.icon(
        onPressed: onPressed,
        icon: const Icon(Icons.add_rounded, size: 18),
        label: Text(label),
        style: FilledButton.styleFrom(
          backgroundColor: kPrimary,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
        ),
      );
}

/// Tebalkan bagian [text] yg cocok dgn [query] (tanpa beda huruf besar/kecil).
TextSpan sorotTeks(String text, String query) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return TextSpan(text: text);
  final lower = text.toLowerCase();
  final spans = <TextSpan>[];
  var start = 0;
  while (true) {
    final idx = lower.indexOf(q, start);
    if (idx < 0) {
      spans.add(TextSpan(text: text.substring(start)));
      break;
    }
    if (idx > start) spans.add(TextSpan(text: text.substring(start, idx)));
    spans.add(TextSpan(text: text.substring(idx, idx + q.length), style: TextStyle(fontWeight: FontWeight.w700, color: kPrimary)));
    start = idx + q.length;
  }
  return TextSpan(children: spans);
}
