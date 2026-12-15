import 'package:flutter/material.dart';

class GlassColors {
  static const Color ink = Color(0xFFF4FBEA);
  static const Color ink2 = Color(0xFFD5E3C2);
  static const Color inkMuted = Color(0xC7D5E3C2);
  static const Color glass = Color(0x7512200E);
  static const Color glassDeep = Color(0xAD0E1A0B);
  static const Color glassHi = Color(0x29FFFFFF);
  static const Color glassHiStrong = Color(0x3DFFFFFF);
  static const Color edge = Color(0x5CFFFFFF);
  static const Color edgeSoft = Color(0x38FFFFFF);
  static const Color sun = Color(0xFFFFE27A);
  static const Color sunInk = Color(0xFF2B2200);
  static const Color leaf = Color(0xFFB7F26B);
  static const Color leafInk = Color(0xFF173300);
  static const Color sky = Color(0xFF93D8FF);
  static const Color skyInk = Color(0xFF06263A);
  static const Color inProgressBg = Color(0xF0D8C8FF);
  static const Color inProgressInk = Color(0xFF22124D);
  static const Color coral = Color(0xFFFFB4A2);
  static const Color coralBg = Color(0x3DFF6E58);
  static const Color coralEdge = Color(0x8CFFB4A2);
  static const Color deep = Color(0xFF0E1A0B);
  static const Color scrimTop = Color(0x47081006);
  static const Color scrimMid = Color(0x75081006);
  static const Color scrimBottom = Color(0xAD081006);
}

ThemeData buildCivicSoluTheme() {
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: GlassColors.deep,
    colorScheme: const ColorScheme.dark(
      primary: GlassColors.sun,
      onPrimary: GlassColors.sunInk,
      secondary: GlassColors.leaf,
      onSecondary: GlassColors.leafInk,
      surface: GlassColors.glassDeep,
      onSurface: GlassColors.ink,
      error: GlassColors.coral,
    ),
    textTheme: const TextTheme(
      headlineMedium: TextStyle(
        color: GlassColors.ink,
        fontSize: 25,
        fontWeight: FontWeight.w800,
        height: 1.18,
      ),
      titleLarge: TextStyle(
        color: GlassColors.ink,
        fontSize: 20,
        fontWeight: FontWeight.w800,
      ),
      titleMedium: TextStyle(
        color: GlassColors.ink,
        fontSize: 16,
        fontWeight: FontWeight.w700,
      ),
      bodyMedium: TextStyle(
        color: GlassColors.ink2,
        fontSize: 14,
        height: 1.4,
      ),
      bodySmall: TextStyle(
        color: GlassColors.inkMuted,
        fontSize: 12,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: const Color(0x1FFFFFFF),
      hintStyle: const TextStyle(color: Color(0x8CD5E3C2)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: GlassColors.edgeSoft),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: GlassColors.edgeSoft),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: GlassColors.sun, width: 1.4),
      ),
    ),
  );
}
