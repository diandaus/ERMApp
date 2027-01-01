import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Preset tema warna ERM Tablet — menjaga 90% permukaan netral bersih
/// (#FFFFFF / #F6F7F8) dengan satu aksen warna klinis yang dapat diganti
/// langsung melalui Pengaturan > Display.
class AppThemePreset {
  final String id;
  final String name;
  final String description;
  final String hexLabel;
  final Color primary;
  final Color primaryDark;
  final Color primarySoft;

  const AppThemePreset({
    required this.id,
    required this.name,
    required this.description,
    required this.hexLabel,
    required this.primary,
    required this.primaryDark,
    required this.primarySoft,
  });
}

const List<AppThemePreset> kThemePresets = [
  AppThemePreset(
    id: 'emerald',
    name: 'Emerald Klinis',
    description: 'Hijau zamrud tenang, kontras tinggi & nyaman untuk penggunaan lama',
    hexLabel: '#0D7A67',
    primary: Color(0xFF0D7A67),
    primaryDark: Color(0xFF095E50),
    primarySoft: Color(0xFFEEF8F5),
  ),
  AppThemePreset(
    id: 'tosca',
    name: 'Tosca Klasik',
    description: 'Hijau tosca cerah bawaan ERM Tablet sebelumnya',
    hexLabel: '#04C99E',
    primary: Color(0xFF04C99E),
    primaryDark: Color(0xFF029E7C),
    primarySoft: Color(0xFFE8FBF6),
  ),
  AppThemePreset(
    id: 'cyan',
    name: 'Biru Cyan',
    description: 'Biru cyan segar & bersih bergaya klinik modern',
    hexLabel: '#00A3C4',
    primary: Color(0xFF00A3C4),
    primaryDark: Color(0xFF007B99),
    primarySoft: Color(0xFFE8F8FC),
  ),
  AppThemePreset(
    id: 'royal',
    name: 'Biru Royal',
    description: 'Biru medis klasik yang tegas & profesional',
    hexLabel: '#2563EB',
    primary: Color(0xFF2563EB),
    primaryDark: Color(0xFF1D4ED8),
    primarySoft: Color(0xFFEFF6FF),
  ),
  AppThemePreset(
    id: 'indigo',
    name: 'Indigo Medis',
    description: 'Indigo modern dengan karakter perangkat lunak klinis premium',
    hexLabel: '#4F46E5',
    primary: Color(0xFF4F46E5),
    primaryDark: Color(0xFF3730A3),
    primarySoft: Color(0xFFEEF2FF),
  ),
  AppThemePreset(
    id: 'rose',
    name: 'Rose Klinik',
    description: 'Aksen rose elegan, hangat untuk poliklinik KIA / obgyn',
    hexLabel: '#C8326B',
    primary: Color(0xFFC8326B),
    primaryDark: Color(0xFF9F2253),
    primarySoft: Color(0xFFFDF2F6),
  ),
  AppThemePreset(
    id: 'slate',
    name: 'Slate Grafit',
    description: 'Monokrom abu-abu grafit yang minimal & fokus pada data',
    hexLabel: '#334155',
    primary: Color(0xFF334155),
    primaryDark: Color(0xFF1E293B),
    primarySoft: Color(0xFFF1F5F9),
  ),
];

/// Pengelola tema aktif secara reaktif & tersimpan lokal di tablet.
class AppThemeController extends ValueNotifier<AppThemePreset> {
  static const _prefKey = 'erm_theme_preset';
  static final AppThemeController instance = AppThemeController._();

  AppThemeController._() : super(kThemePresets.first);

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedId = prefs.getString(_prefKey);
      if (savedId != null) {
        final match = kThemePresets.where((p) => p.id == savedId).firstOrNull;
        if (match != null) value = match;
      }
    } catch (_) {
      // Tetap gunakan default emerald jika SharedPreferences gagal dibaca.
    }
  }

  Future<void> select(AppThemePreset preset) async {
    if (value.id == preset.id) return;
    value = preset;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefKey, preset.id);
    } catch (_) {
      // Abaikan kegagalan penyimpanan lokal; tema tetap berlaku di sesi ini.
    }
  }
}

/// Warna aksen dinamis mengikuti tema aktif di Pengaturan > Display.
Color get kPrimary => AppThemeController.instance.value.primary;
Color get kPrimaryDark => AppThemeController.instance.value.primaryDark;
Color get kPrimarySoft => AppThemeController.instance.value.primarySoft;

/// Warna netral tetap (konstan) untuk seluruh permukaan kerja.
const kBg = Color(0xFFF6F7F8);            // Kanvas area kerja (Cool Alabaster)
const kSurfaceSubtle = Color(0xFFF9FAFB); // Permukaan sekunder (header tabel, readonly)
const kLine = Color(0xFFE4E7EC);          // Garis pembatas hairline
const kInputBorder = Color(0xFFD0D5DD);   // Border input & tombol sekunder
const kText = Color(0xFF101828);          // Teks utama
const kTextSub = Color(0xFF475467);       // Teks sekunder
const kTextMuted = Color(0xFF667085);     // Label / placeholder (tetap terbaca)

TextTheme _buildTextTheme() {
  return const TextTheme(
    titleLarge: TextStyle(fontFamily: 'Inter', fontSize: 18, fontWeight: FontWeight.w600, letterSpacing: -0.3, height: 1.3, color: kText),
    titleMedium: TextStyle(fontFamily: 'Inter', fontSize: 15, fontWeight: FontWeight.w600, letterSpacing: -0.2, height: 1.35, color: kText),
    titleSmall: TextStyle(fontFamily: 'Inter', fontSize: 13.5, fontWeight: FontWeight.w600, letterSpacing: 0, height: 1.4, color: kText),
    bodyLarge: TextStyle(fontFamily: 'Inter', fontSize: 14, fontWeight: FontWeight.w400, height: 1.45, color: kText),
    bodyMedium: TextStyle(fontFamily: 'Inter', fontSize: 13, fontWeight: FontWeight.w400, height: 1.45, color: kText),
    bodySmall: TextStyle(fontFamily: 'Inter', fontSize: 12, fontWeight: FontWeight.w400, height: 1.4, color: kTextSub),
    labelLarge: TextStyle(fontFamily: 'Inter', fontSize: 13, fontWeight: FontWeight.w600, height: 1.3, color: kText),
    labelMedium: TextStyle(fontFamily: 'Inter', fontSize: 11.5, fontWeight: FontWeight.w500, letterSpacing: 0.1, color: kTextMuted),
    labelSmall: TextStyle(fontFamily: 'Inter', fontSize: 11, fontWeight: FontWeight.w600, letterSpacing: 0.3, color: kTextMuted),
  );
}

ThemeData buildAppTheme([AppThemePreset? preset]) {
  final active = preset ?? AppThemeController.instance.value;
  final primary = active.primary;
  final primarySoft = active.primarySoft;
  final scheme = ColorScheme.fromSeed(
    seedColor: primary,
    primary: primary,
    onPrimary: Colors.white,
    surface: Colors.white,
    onSurface: kText,
  );
  return ThemeData(
    useMaterial3: true,
    fontFamily: 'Inter',
    colorScheme: scheme,
    scaffoldBackgroundColor: kBg,
    dividerColor: kLine,
    dividerTheme: const DividerThemeData(color: kLine, thickness: 1, space: 1),
    textTheme: _buildTextTheme(),
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: kText,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        elevation: 0,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontFamily: 'Inter', fontSize: 13.5, fontWeight: FontWeight.w600),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        elevation: 0,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontFamily: 'Inter', fontSize: 13.5, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: kText,
        side: const BorderSide(color: kInputBorder),
        backgroundColor: Colors.white,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontFamily: 'Inter', fontSize: 13.5, fontWeight: FontWeight.w500),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: kTextSub,
        minimumSize: const Size(0, 40),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontFamily: 'Inter', fontSize: 13, fontWeight: FontWeight.w500),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        side: const WidgetStatePropertyAll(BorderSide(color: kLine)),
        shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(8))),
        backgroundColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? primarySoft : Colors.white),
        foregroundColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? primary : kText),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      isDense: true,
      filled: true,
      fillColor: Colors.white,
      hintStyle: const TextStyle(fontSize: 13, color: Color(0xFF98A2B3)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: kInputBorder)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: primary, width: 1.5)),
      errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: Color(0xFFD92D20))),
      focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: Color(0xFFD92D20), width: 1.5)),
    ),
    dialogTheme: const DialogThemeData(backgroundColor: Colors.white, surfaceTintColor: Colors.transparent),
    bottomSheetTheme: const BottomSheetThemeData(backgroundColor: Colors.white, surfaceTintColor: Colors.transparent, modalBackgroundColor: Colors.white),
    popupMenuTheme: const PopupMenuThemeData(color: Colors.white, surfaceTintColor: Colors.transparent),
    datePickerTheme: const DatePickerThemeData(backgroundColor: Colors.white, surfaceTintColor: Colors.transparent),
    timePickerTheme: const TimePickerThemeData(backgroundColor: Colors.white),
    dropdownMenuTheme: const DropdownMenuThemeData(
      menuStyle: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(Colors.white),
        surfaceTintColor: WidgetStatePropertyAll(Colors.transparent),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: kLine),
      ),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: primary),
  );
}
