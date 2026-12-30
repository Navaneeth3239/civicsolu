import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/api_models.dart';
import '../services/api_service.dart';
import '../services/supabase_service.dart';

class AuthProvider extends ChangeNotifier {
  bool _loading = true;
  MeResponse? _me;
  String? _error;
  StreamSubscription<AuthState>? _authSub;

  bool get loading => _loading;
  MeResponse? get me => _me;
  String? get error => _error;

  AuthProvider() {
    _init();
  }

  void _init() {
    final client = SupabaseService.client;
    if (client != null) {
      _authSub = client.auth.onAuthStateChange.listen((state) {
        if (state.event == AuthChangeEvent.signedOut) {
          _me = null;
          _loading = false;
          notifyListeners();
        } else if (state.event == AuthChangeEvent.tokenRefreshed) {
          refreshProfile();
        }
      });
    }
    refreshProfile();
  }

  Future<void> refreshProfile() async {
    final client = SupabaseService.client;
    if (client == null) {
      _error = 'Supabase configuration is missing in .env.';
      _loading = false;
      notifyListeners();
      return;
    }

    if (client.auth.currentSession == null) {
      _me = null;
      _error = null;
      _loading = false;
      notifyListeners();
      return;
    }

    try {
      final profile = await ApiService.getMe();
      _me = profile;
      _error = null;
    } catch (err) {
      _me = null;
      _error = err is ApiException
          ? err.message
          : 'Unable to connect to CivicSolu backend.';
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> signInForPortal({
    required AppRole expectedRole,
    required String email,
    required String password,
  }) async {
    final client = SupabaseService.client;
    if (client == null) {
      throw Exception('Supabase configuration is missing in .env.');
    }

    _error = null;
    await client.auth.signInWithPassword(
      email: email.trim(),
      password: password,
    );

    try {
      final profile = await ApiService.getMe();
      if (profile.role != expectedRole) {
        await client.auth.signOut();
        final portalName = expectedRole == AppRole.resident
            ? 'Resident Login'
            : 'Service Provider Login';
        if (profile.role == AppRole.apartmentManager ||
            profile.role == AppRole.superAdmin) {
          throw Exception(
            'Apartment Manager and Super Admin accounts must use the CivicSolu Web Console.',
          );
        }
        throw Exception(
          'This account is registered as "${profile.role.name}" and cannot enter $portalName.',
        );
      }
      _me = profile;
      notifyListeners();
    } catch (err) {
      debugPrint('[CivicSolu Auth] signInForPortal failed: $err');
      await client.auth.signOut();
      rethrow;
    }
  }

  Future<void> signOut() async {
    final client = SupabaseService.client;
    if (client != null) {
      await client.auth.signOut();
    }
    _me = null;
    _error = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _authSub?.cancel();
    super.dispose();
  }
}
