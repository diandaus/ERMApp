import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Shared visual primitives for the Quiet Clinical Emerald design system.
/// Keeps cards, empty states, action buttons, and shimmer loaders uniform
/// across all examination tabs without adding third-party dependencies.

const kClinicalCardShadow = [
  BoxShadow(color: Color(0x0A101828), blurRadius: 8, offset: Offset(0, 2)),
];

BoxDecoration clinicalCardDecoration({Color? borderColor, double radius = 12}) =>
    BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: borderColor ?? kLine),
      boxShadow: kClinicalCardShadow,
    );

/// Calm white section card with 12px radius, hairline border, and soft shadow.
class ClinicalSectionCard extends StatelessWidget {
  final String? title;
  final Widget? trailing;
  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;

  const ClinicalSectionCard({
    super.key,
    this.title,
    this.trailing,
    required this.child,
    this.padding = const EdgeInsets.all(20),
    this.margin = const EdgeInsets.only(bottom: 16),
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: margin,
      padding: padding,
      decoration: clinicalCardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null || trailing != null) ...[
            Row(
              children: [
                if (title != null)
                  Expanded(
                    child: Text(
                      title!,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: kText,
                        letterSpacing: -0.1,
                      ),
                    ),
                  ),
                if (trailing != null) trailing!,
              ],
            ),
            const SizedBox(height: 14),
          ],
          child,
        ],
      ),
    );
  }
}

/// Consistent empty state card across clinical tabs.
class ClinicalEmptyCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final bool compact;

  const ClinicalEmptyCard({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: 24,
        vertical: compact ? 28 : 48,
      ),
      decoration: compact
          ? BoxDecoration(
              color: kSurfaceSubtle,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: kLine),
            )
          : clinicalCardDecoration(),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: compact ? 44 : 52,
            height: compact ? 44 : 52,
            decoration: BoxDecoration(
              color: kPrimarySoft,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, size: compact ? 22 : 26, color: kPrimary),
          ),
          SizedBox(height: compact ? 12 : 16),
          Text(
            title,
            style: TextStyle(
              fontSize: compact ? 14 : 14.5,
              fontWeight: FontWeight.w600,
              color: kText,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            style: const TextStyle(fontSize: 13, color: kTextMuted),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

/// Calm soft-danger button replacing loud solid red blocks on row actions.
class SoftDangerButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final double minHeight;

  const SoftDangerButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.minHeight = 36,
  });

  @override
  Widget build(BuildContext context) {
    return TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        backgroundColor: const Color(0xFFFEF2F2),
        foregroundColor: const Color(0xFFB42318),
        side: const BorderSide(color: Color(0xFFFECACA)),
        minimumSize: Size(0, minHeight),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
      ),
      child: Text(label),
    );
  }
}

/// Neutral secondary outlined button for non-primary actions.
class NeutralOutlinedButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final VoidCallback? onPressed;
  final double minHeight;
  final bool tonalPrimary;

  const NeutralOutlinedButton({
    super.key,
    required this.label,
    this.icon,
    required this.onPressed,
    this.minHeight = 36,
    this.tonalPrimary = false,
  });

  @override
  Widget build(BuildContext context) {
    final style = OutlinedButton.styleFrom(
      backgroundColor: tonalPrimary ? kPrimarySoft : Colors.white,
      foregroundColor: tonalPrimary ? kPrimary : kText,
      side: BorderSide(
        color: tonalPrimary ? const Color(0xFFB5E3D8) : kInputBorder,
      ),
      minimumSize: Size(0, minHeight),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
    );
    if (icon != null) {
      return OutlinedButton.icon(
        onPressed: onPressed,
        icon: Icon(icon, size: 16),
        label: Text(label),
        style: style,
      );
    }
    return OutlinedButton(
      onPressed: onPressed,
      style: style,
      child: Text(label),
    );
  }
}

/// Smooth pure-Flutter shimmer wrapper (no external package required).
class ClinicalShimmer extends StatefulWidget {
  final Widget child;
  const ClinicalShimmer({super.key, required this.child});

  @override
  State<ClinicalShimmer> createState() => _ClinicalShimmerState();
}

class _ClinicalShimmerState extends State<ClinicalShimmer>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1350),
  )..repeat();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (context, child) {
        final slide = (_ctrl.value * 2.4) - 1.2;
        return ShaderMask(
          blendMode: BlendMode.srcATop,
          shaderCallback: (bounds) => LinearGradient(
            begin: Alignment(-1.0 + slide, 0),
            end: Alignment(0.6 + slide, 0),
            colors: const [
              Color(0xFFEAECF0),
              Color(0xFFF9FAFB),
              Color(0xFFEAECF0),
            ],
            stops: const [0.1, 0.5, 0.9],
          ).createShader(bounds),
          child: child,
        );
      },
      child: widget.child,
    );
  }
}

/// Rectangular rounded placeholder bar used inside [ClinicalShimmer].
class ShimmerBar extends StatelessWidget {
  final double? width;
  final double height;
  final double radius;

  const ShimmerBar({
    super.key,
    this.width,
    this.height = 14,
    this.radius = 6,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: const Color(0xFFEAECF0),
        borderRadius: BorderRadius.circular(radius),
      ),
    );
  }
}

/// Standard skeleton card list replacing raw CircularProgressIndicator spinners.
class ClinicalListSkeleton extends StatelessWidget {
  final int cards;
  final int rowsPerCard;
  final EdgeInsetsGeometry padding;

  const ClinicalListSkeleton({
    super.key,
    this.cards = 2,
    this.rowsPerCard = 3,
    this.padding = const EdgeInsets.all(20),
  });

  @override
  Widget build(BuildContext context) {
    return ClinicalShimmer(
      child: ListView.builder(
        physics: const NeverScrollableScrollPhysics(),
        padding: padding,
        itemCount: cards,
        itemBuilder: (_, index) => Container(
          margin: const EdgeInsets.only(bottom: 16),
          padding: const EdgeInsets.all(20),
          decoration: clinicalCardDecoration(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  ShimmerBar(width: index.isEven ? 180 : 140, height: 16),
                  const Spacer(),
                  const ShimmerBar(width: 84, height: 24, radius: 999),
                ],
              ),
              const SizedBox(height: 16),
              const Divider(height: 1, color: kLine),
              for (int r = 0; r < rowsPerCard; r++) ...[
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      flex: 5,
                      child: ShimmerBar(
                        width: double.infinity,
                        height: 13,
                        radius: 4,
                      ),
                    ),
                    const SizedBox(width: 24),
                    Expanded(
                      flex: 2,
                      child: ShimmerBar(
                        width: double.infinity,
                        height: 13,
                        radius: 4,
                      ),
                    ),
                    const SizedBox(width: 24),
                    const ShimmerBar(width: 72, height: 13, radius: 4),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Compact inline shimmer block for embedded panels (e.g., Catatan Dokter list,
/// Template list, Riwayat SOAP).
class ClinicalInlineSkeleton extends StatelessWidget {
  final int lines;
  const ClinicalInlineSkeleton({super.key, this.lines = 3});

  @override
  Widget build(BuildContext context) {
    return ClinicalShimmer(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (int i = 0; i < lines; i++) ...[
              if (i > 0) const SizedBox(height: 12),
              ShimmerBar(
                width: i == lines - 1 ? 160 : double.infinity,
                height: 13,
                radius: 4,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
