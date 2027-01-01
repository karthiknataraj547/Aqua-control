import 'package:flutter/material.dart';

/// Light Tricolor Smart-Home Water Automation Theme.
/// Strictly disciplined 3-color palette — zero gradients, zero neon glows:
///   1. Neutral Canvas & Surfaces: #F4F6F9 canvas / #FFFFFF cards / #E2E8F0 hairlines
///   2. Water Blue (Primary):      #0284C7 (live water, active nav, primary actions)
///   3. Deep Slate + Sea Teal:     #0F172A structure & ink / #0D9488 healthy status
class AquaTheme {
  // 1. Light Neutral Surfaces
  static const Color canvas = Color(0xFFF4F6F9);
  static const Color canvasDeep = Color(0xFFFFFFFF);
  static const Color canvasMid = Color(0xFFEEF2F6);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color surfaceSolid = Color(0xFFFFFFFF);
  static const Color surfaceElevated = Color(0xFFF1F5F9);

  // Hairline Borders
  static const Color border = Color(0xFFE2E8F0);
  static const Color borderStrong = Color(0xFFCBD5E1);
  static const Color borderWater = Color(0xFF0284C7);
  static const Color borderAmber = Color(0xFF0284C7);

  // 2. Water Blue (Primary) & 3. Sea Teal + Deep Slate
  static const Color water = Color(0xFF0284C7);
  static const Color waterSoft = Color(0xFFE0F2FE);
  static const Color waterDeep = Color(0xFF0369A1);
  static const Color aquaBright = Color(0xFF0284C7);
  static const Color tealGlow = Color(0xFF0D9488);
  static const Color amber = Color(0xFF0284C7);
  static const Color amberBright = Color(0xFF0369A1);
  static const Color amberDeep = Color(0xFF075985);
  static const Color warn = Color(0xFFD97706);
  static const Color ok = Color(0xFF0D9488);
  static const Color okSoft = Color(0xFFCCFBF1);
  static const Color danger = Color(0xFFDC2626);
  static const Color dangerSoft = Color(0xFFFEE2E2);

  // Typography (Deep Slate Ink)
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF475569);
  static const Color textMuted = Color(0xFF94A3B8);

  static BoxDecoration oceanBackdrop() {
    return const BoxDecoration(color: canvas);
  }

  static BoxDecoration glassCard({
    double radius = 18,
    Color? borderColor,
    bool highlighted = false,
  }) {
    return BoxDecoration(
      color: surface,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(
        color: borderColor ?? (highlighted ? water : border),
        width: 1.0,
      ),
    );
  }

  static ThemeData dark() => light();

  static ThemeData light() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: canvas,
      colorScheme: const ColorScheme.light(
        primary: water,
        onPrimary: Colors.white,
        secondary: tealGlow,
        onSecondary: Colors.white,
        surface: surface,
        onSurface: textPrimary,
        error: danger,
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: border),
        ),
      ),
      dividerColor: border,
      appBarTheme: const AppBarTheme(
        backgroundColor: canvas,
        foregroundColor: textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: textPrimary,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.3,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: textPrimary,
          backgroundColor: surface,
          side: const BorderSide(color: borderStrong),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          elevation: 0,
          backgroundColor: water,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: water),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: textPrimary,
        contentTextStyle: const TextStyle(color: Colors.white, fontSize: 13),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        labelStyle: const TextStyle(color: textSecondary, fontSize: 13),
        hintStyle: const TextStyle(color: textMuted, fontSize: 13),
        prefixIconColor: textSecondary,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderStrong),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: water, width: 1.4),
        ),
      ),
    );
  }
}
