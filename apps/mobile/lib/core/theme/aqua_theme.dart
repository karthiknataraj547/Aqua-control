import 'package:flutter/material.dart';

/// Dark Warm Obsidian + Luminous Amber design system extracted from the
/// uploaded reference UI (status-before-control, exact steppers, glow accents).
class AquaTheme {
  static const Color canvas = Color(0xFF141210);
  static const Color canvasDeep = Color(0xFF110F0D);
  static const Color surface = Color(0xFF211D19);
  static const Color surfaceElevated = Color(0xFF2B2520);
  static const Color border = Color(0x14FFFFFF);
  static const Color borderAmber = Color(0x66F5B461);

  static const Color amber = Color(0xFFF5B461);
  static const Color amberBright = Color(0xFFFFD08A);
  static const Color amberDeep = Color(0xFFD98D32);

  static const Color water = Color(0xFF38BDF8);
  static const Color waterDeep = Color(0xFF0284C7);
  static const Color ok = Color(0xFF34D399);
  static const Color danger = Color(0xFFF87171);

  static const Color textPrimary = Color(0xFFF7F5F2);
  static const Color textSecondary = Color(0xFFA39E96);
  static const Color textMuted = Color(0xFF7A736B);

  static ThemeData dark() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: canvas,
      colorScheme: const ColorScheme.dark(
        primary: amber,
        onPrimary: canvasDeep,
        secondary: water,
        surface: surface,
        onSurface: textPrimary,
        error: danger,
      ),
      cardTheme: CardThemeData(
        color: surface,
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
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        backgroundColor: canvasDeep,
        selectedItemColor: amber,
        unselectedItemColor: textMuted,
        type: BottomNavigationBarType.fixed,
        elevation: 0,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surfaceElevated,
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
          borderSide: const BorderSide(color: amber),
        ),
      ),
    );
  }
}
