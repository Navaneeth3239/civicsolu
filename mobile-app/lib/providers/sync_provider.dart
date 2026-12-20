import 'dart:async';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../config/env.dart';
import '../models/api_models.dart';
import '../services/api_service.dart';
import '../services/push_notification_service.dart';
import '../services/supabase_service.dart';

enum PushPermissionState { granted, denied, prompt, unsupported }

class SyncProvider extends ChangeNotifier {
  static const String _tokenKey = 'civicsolu_flutter_push_token';
  static const String _seenKey = 'civicsolu_flutter_seen_ids';
  static const MethodChannel _bgPushChannel =
      MethodChannel('com.example.civicsolu_flutter/bg_push');

  int _dataVersion = 0;
  int get dataVersion => _dataVersion;

  List<NotificationItem> _notifications = [];
  List<NotificationItem> get notifications => _notifications;
  int get unreadCount => _notifications.where((n) => !n.isRead).length;

  NotificationItem? _liveAlert;
  NotificationItem? get liveAlert => _liveAlert;

  PushPermissionState _pushPermission = PushPermissionState.prompt;
  PushPermissionState get pushPermission => _pushPermission;

  bool _registered = false;
  String? _userId;
  String? _apartmentId;
  AppRole? _role;
  RealtimeChannel? _channel;
  Timer? _pollTimer;
  StreamSubscription<String>? _tokenRefreshSub;
  StreamSubscription<void>? _fgMessageSub;
  final Set<String> _seenIds = {};

  void bumpDataVersion() {
    _dataVersion++;
    notifyListeners();
  }

  void dismissAlert() {
    _liveAlert = null;
    notifyListeners();
  }

  void bindUser(MeResponse? me) {
    if (me == null) {
      _cleanup();
      _stopBackgroundWorker();
      _userId = null;
      _apartmentId = null;
      _role = null;
      _notifications = [];
      _liveAlert = null;
      _registered = false;
      notifyListeners();
      return;
    }

    if (_userId == me.id && _apartmentId == me.apartment.id) {
      return;
    }

    _cleanup();
    _userId = me.id;
    _apartmentId = me.apartment.id;
    _role = me.role;

    _checkPermissionAndRegister();
    _subscribeRealtime();
    _subscribePushStreams();
    fetchNotifications();
    _pollTimer = Timer.periodic(
      const Duration(seconds: 30),
      (_) => fetchNotifications(),
    );
  }

  Future<void> _checkPermissionAndRegister() async {
    try {
      final rawSeen =
          (await SharedPreferences.getInstance()).getStringList(_seenKey) ?? [];
      _seenIds
        ..clear()
        ..addAll(rawSeen);

      final status = await Permission.notification.status;
      if (status.isGranted) {
        _pushPermission = PushPermissionState.granted;
        await _registerDeviceToken();
        await _startBackgroundWorker();
      } else if (status.isPermanentlyDenied) {
        _pushPermission = PushPermissionState.denied;
      } else {
        _pushPermission = PushPermissionState.prompt;
        if (_role == AppRole.serviceProvider && !kIsWeb) {
          await requestPushAlerts();
        }
      }
      notifyListeners();
    } catch (_) {
      _pushPermission = PushPermissionState.unsupported;
    }
  }

  Future<void> requestPushAlerts() async {
    try {
      final status = await Permission.notification.request();
      if (status.isGranted) {
        _pushPermission = PushPermissionState.granted;
        await _registerDeviceToken();
        await _startBackgroundWorker();
      } else if (status.isPermanentlyDenied) {
        _pushPermission = PushPermissionState.denied;
      } else {
        _pushPermission = PushPermissionState.prompt;
      }
      notifyListeners();
    } catch (_) {
      _pushPermission = PushPermissionState.unsupported;
      notifyListeners();
    }
  }

  Future<void> _registerDeviceToken({String? overrideToken}) async {
    if (_userId == null) {
      return;
    }
    if (_registered && overrideToken == null) {
      return;
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final fcmToken = overrideToken ??
          await PushNotificationService.requestPermissionAndGetToken();
      String? token = fcmToken;
      if (token == null || token.isEmpty) {
        token = prefs.getString(_tokenKey);
        if (token == null || token.isEmpty) {
          final rand = Random().nextInt(99999999).toRadixString(36);
          token =
              'local-${defaultTargetPlatform.name}-${DateTime.now().millisecondsSinceEpoch}-$rand';
        }
      }
      await prefs.setString(_tokenKey, token);
      await ApiService.registerPushToken(
        token: token,
        platform: defaultTargetPlatform.name,
        deviceLabel: 'CivicSolu Flutter App',
      );
      _registered = true;
    } catch (_) {
      // Ignore registration error when backend unreachable
    }
  }

  Future<void> _startBackgroundWorker() async {
    if (kIsWeb || _role != AppRole.serviceProvider) {
      return;
    }
    try {
      final accessToken = SupabaseService.client?.auth.currentSession?.accessToken;
      if (accessToken == null || accessToken.isEmpty) {
        return;
      }
      await _bgPushChannel.invokeMethod('startBackgroundJobAlerts', {
        'apiBase': AppEnv.apiBaseUrl,
        'accessToken': accessToken,
      });
    } catch (_) {
      // Ignore on unsupported platforms
    }
  }

  Future<void> _stopBackgroundWorker() async {
    if (kIsWeb) {
      return;
    }
    try {
      await _bgPushChannel.invokeMethod('stopBackgroundJobAlerts');
    } catch (_) {
      // Ignore
    }
  }

  void _subscribePushStreams() {
    _tokenRefreshSub = PushNotificationService.onTokenRefresh.listen((newToken) {
      _registered = false;
      _registerDeviceToken(overrideToken: newToken);
    });
    _fgMessageSub = PushNotificationService.onForegroundMessage.listen((_) {
      bumpDataVersion();
      fetchNotifications();
    });
  }

  Future<void> fetchNotifications() async {
    if (_userId == null) {
      return;
    }
    try {
      final page = await ApiService.getNotifications();
      _notifications = page.items;
      _detectFreshAlert(page.items);
      notifyListeners();
    } catch (_) {
      // Silent background poll failure
    }
  }

  void _detectFreshAlert(List<NotificationItem> items) {
    if (_pushPermission != PushPermissionState.granted) {
      return;
    }
    NotificationItem? fresh;
    for (final n in items) {
      if (!n.isRead && !_seenIds.contains(n.id)) {
        fresh = n;
        break;
      }
    }
    if (fresh == null) {
      return;
    }
    _seenIds.add(fresh.id);
    SharedPreferences.getInstance().then((prefs) {
      prefs.setStringList(_seenKey, _seenIds.toList().reversed.take(100).toList());
    });
    if (_role == AppRole.serviceProvider ||
        fresh.eventType == 'escalation_alert' ||
        fresh.eventType == 'new_complaint') {
      HapticFeedback.mediumImpact();
    }
    _liveAlert = fresh;
  }

  Future<void> markRead(String id) async {
    try {
      await ApiService.markNotificationRead(id);
      await fetchNotifications();
    } catch (_) {
      // Ignore
    }
  }

  void _subscribeRealtime() {
    final client = SupabaseService.client;
    if (client == null || _userId == null || _apartmentId == null) {
      return;
    }
    _channel = client
        .channel('flutter-sync-$_apartmentId-$_userId')
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'complaints',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'apartment_id',
            value: _apartmentId!,
          ),
          callback: (_) => bumpDataVersion(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'notifications',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'user_id',
            value: _userId!,
          ),
          callback: (_) => fetchNotifications(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'announcements',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'apartment_id',
            value: _apartmentId!,
          ),
          callback: (_) => bumpDataVersion(),
        )
        .subscribe();
  }

  void _cleanup() {
    _pollTimer?.cancel();
    _pollTimer = null;
    _tokenRefreshSub?.cancel();
    _tokenRefreshSub = null;
    _fgMessageSub?.cancel();
    _fgMessageSub = null;
    if (_channel != null && SupabaseService.client != null) {
      SupabaseService.client!.removeChannel(_channel!);
      _channel = null;
    }
  }

  @override
  void dispose() {
    _cleanup();
    super.dispose();
  }
}
