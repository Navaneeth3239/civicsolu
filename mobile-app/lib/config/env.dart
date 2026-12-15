import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

class AppEnv {
  static String get supabaseUrl => dotenv.env['SUPABASE_URL'] ?? '';
  static String get supabaseAnonKey => dotenv.env['SUPABASE_ANON_KEY'] ?? '';

  static String get apiBaseUrl {
    final raw = dotenv.env['API_BASE_URL'] ?? 'http://localhost:8000/api/v1';
    return raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
  }

  static bool get isConfigured =>
      supabaseUrl.isNotEmpty && supabaseAnonKey.isNotEmpty;

  static String? getEmulatorFallbackUrl(String url) {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return null;
    }
    if (url.contains('://localhost')) {
      return url.replaceFirst('://localhost', '://10.0.2.2');
    }
    if (url.contains('://127.0.0.1')) {
      return url.replaceFirst('://127.0.0.1', '://10.0.2.2');
    }
    return null;
  }
}
