import 'package:flutter/material.dart';

/// Clean Home-Automation Water Control design system.
/// Flat solid architectural surfaces, crisp hairline borders, zero unnecessary gradients.
class AquaTheme {
  // Core Solid Palette
  static const Color canvas = Color(0xFF0B1218);
  static const Color canvasDeep = Color(0xFF070D12);
  static const Color canvasMid = Color(0xFF0F1922);
  static const Color surface = Color(0xFF121D26);
  static const Color surfaceSolid = Color(0xFF121D26);
  static const Color surfaceElevated = Color(0xFF1A2A36);

  // Hairline Borders
  static const Color border = Color(0xFF223342);
  static const Color borderStrong = Color(0xFF2F475C);
  static const Color borderWater = Color(0xFF38BDF8);
  static const Color borderAmber = Color(0xFF38BDF8);

  // Water & Semantic Accents
  static const Color water = Color(0xFF38BDF8);
  static const Color waterDeep = Color(0xFF0284C7);
  static const Color aquaBright = Color(0xFF7DD3FC);
  static const Color tealGlow = Color(0xFF2DD4BF);
  static const Color amber = Color(0xFF38BDF8);
  static const Color amberBright = Color(0xFFBAE6FD);
  static const Color amberDeep = Color(0xFF0369A1);
  static const Color warn = Color(0xFFFBBF24);
  static const Color ok = Color(0xFF34D399);
  static const Color danger = Color(0xFFF87171);

  // Typography
  static const Color textPrimary = Color(0xFFF1F5F9);
  static const Color textSecondary = Color(0xFF94A8B8);
  static const Color textMuted = Color(0xFF607688);

  /// Solid flat canvas backdrop (no gradient).
  static BoxDecoration oceanBackdrop() {
    return const BoxDecoration(color: canvas);
  }

  /// Crisp flat home-automation card (solid surface + hairline border, no gradients).
  static BoxDecoration glassCard({
    double radius = 20,
    Color? borderColor,
    bool highlighted = false,
  }) {
    return BoxDecoration(
      color: highlighted ? surfaceElevated : surfaceSolid,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(
        color: borderColor ?? (highlighted ? borderWater : border),
        width: 1.0,
      ),
    );
  }

  static ThemeData dark() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: canvas,
      colorScheme: const ColorScheme.dark(
        primary: water,
        onPrimary: canvasDeep,
        secondary: tealGlow,
        surface: surfaceSolid,
        onSurface: textPrimary,
        error: danger,
      ),
      cardTheme: CardThemeData(
        color: surfaceSolid,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: border),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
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
          side: const BorderSide(color: borderStrong),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          shape: const StadiumBorder(),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          shape: const StadiumBorder(),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: surfaceElevated,
        contentTextStyle: const TextStyle(color: textPrimary, fontSize: 13),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: borderWater),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: canvasDeep,
        labelStyle: const TextStyle(color: textSecondary, fontSize: 13),
        prefixIconColor: aquaBright,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: water, width: 1.3),
        ),
      ),
    );
  }
}
