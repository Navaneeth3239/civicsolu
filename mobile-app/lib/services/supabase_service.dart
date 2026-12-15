import 'package:supabase_flutter/supabase_flutter.dart';
import '../config/env.dart';

class SupabaseService {
  static bool _initialized = false;

  static bool get isConfigured => AppEnv.isConfigured;
  static bool get isInitialized => _initialized;

  static Future<void> initialize() async {
    if (_initialized || !AppEnv.isConfigured) {
      return;
    }
    await Supabase.initialize(
      url: AppEnv.supabaseUrl,
      anonKey: AppEnv.supabaseAnonKey,
    );
    _initialized = true;
  }

  static SupabaseClient? get client =>
      _initialized ? Supabase.instance.client : null;
}
