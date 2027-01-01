import 'package:flutter/material.dart';

/// Spatial 3D Water-Theme design system for AquaControl:
/// - Deep oceanic canvas with layered luminous radial depth
/// - Frosted translucent water-glass surfaces with top-left specular borders
/// - Crystalline aqua & cyan action hierarchy, emerald health, coral safety alerts
class AquaTheme {
  // Core Oceanic Palette
  static const Color canvas = Color(0xFF04101A);
  static const Color canvasDeep = Color(0xFF020911);
  static const Color canvasMid = Color(0xFF071A2B);
  static const Color surface = Color(0xCC0C2235);
  static const Color surfaceSolid = Color(0xFF0B2032);
  static const Color surfaceElevated = Color(0xFF12304A);

  // Specular Glass Borders
  static const Color border = Color(0x1EBAE6FD);
  static const Color borderStrong = Color(0x387DD3FC);
  static const Color borderWater = Color(0x6638BDF8);
  static const Color borderAmber = Color(0x6638BDF8);

  // Water & Semantic Accents
  static const Color water = Color(0xFF38BDF8);
  static const Color waterDeep = Color(0xFF0284C7);
  static const Color aquaBright = Color(0xFF7DD3FC);
  static const Color tealGlow = Color(0xFF2DD4BF);
  static const Color amber = Color(0xFF38BDF8); // Unified primary accent across sibling screens
  static const Color amberBright = Color(0xFFBAE6FD);
  static const Color amberDeep = Color(0xFF0369A1);
  static const Color warn = Color(0xFFFBBF24);
  static const Color ok = Color(0xFF34D399);
  static const Color danger = Color(0xFFF87171);

  // Typography
  static const Color textPrimary = Color(0xFFF1F7FC);
  static const Color textSecondary = Color(0xFF96B1C7);
  static const Color textMuted = Color(0xFF5D7A92);

  /// Layered 3D ocean backdrop used behind primary screens.
  static BoxDecoration oceanBackdrop() {
    return const BoxDecoration(
      gradient: LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          Color(0xFF061B2E),
          Color(0xFF04121E),
          Color(0xFF020911),
        ],
      ),
    );
  }

  /// Frosted 3D glass card with subtle top-lit gradient and soft depth shadow.
  static BoxDecoration glassCard({
    double radius = 22,
    Color? borderColor,
    bool highlighted = false,
  }) {
    return BoxDecoration(
      borderRadius: BorderRadius.circular(radius),
      gradient: LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: highlighted
            ? const [Color(0xE6143A59), Color(0xCC0A2236)]
            : const [Color(0xD90E2940), Color(0xCC081A2A)],
      ),
      border: Border.all(
        color: borderColor ?? (highlighted ? borderWater : border),
        width: highlighted ? 1.2 : 1.0,
      ),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: 0.36),
          blurRadius: 24,
          offset: const Offset(0, 12),
        ),
        if (highlighted)
          BoxShadow(
            color: water.withValues(alpha: 0.14),
            blurRadius: 28,
            spreadRadius: -4,
            offset: const Offset(0, 6),
          ),
      ],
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
          borderRadius: BorderRadius.circular(22),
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
        fillColor: const Color(0x99051624),
        labelStyle: const TextStyle(color: textSecondary, fontSize: 13),
        prefixIconColor: aquaBright,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: water, width: 1.4),
        ),
      ),
    );
  }
}
