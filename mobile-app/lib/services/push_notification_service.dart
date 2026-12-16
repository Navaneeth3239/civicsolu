import 'dart:async';
import 'dart:convert';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

const AndroidNotificationChannel kJobsNotificationChannel =
    AndroidNotificationChannel(
  'civicsolu_jobs',
  'CivicSolu Job Alerts',
  description:
      'High-priority notifications for new service jobs and escalations.',
  importance: Importance.max,
  playSound: true,
  enableVibration: true,
);

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
  } catch (_) {
    // Firebase options may be absent if google-services.json is not yet added.
  }

  // System tray shows messages that already include a `notification` block.
  // If a data-only message arrives while closed/backgrounded, render it locally.
  if (message.notification == null && message.data.isNotEmpty) {
    await PushNotificationService.showLocalFromRemoteMessage(message);
  }
}

class PushNotificationService {
  static final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  static bool _firebaseReady = false;
  static bool _localReady = false;
  static bool get isFirebaseReady => _firebaseReady;

  static final StreamController<String> _openComplaintController =
      StreamController<String>.broadcast();
  static Stream<String> get onOpenComplaint => _openComplaintController.stream;

  static final StreamController<void> _foregroundMessageController =
      StreamController<void>.broadcast();
  static Stream<void> get onForegroundMessage =>
      _foregroundMessageController.stream;

  static final StreamController<String> _tokenRefreshController =
      StreamController<String>.broadcast();
  static Stream<String> get onTokenRefresh => _tokenRefreshController.stream;

  static String? _pendingInitialComplaintId;
  static String? consumePendingInitialComplaintId() {
    final id = _pendingInitialComplaintId;
    _pendingInitialComplaintId = null;
    return id;
  }

  static Future<void> _ensureLocalNotificationsInitialized() async {
    if (_localReady || kIsWeb) {
      return;
    }
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const initSettings = InitializationSettings(android: androidInit);
    await _localNotifications.initialize(
      initSettings,
      onDidReceiveNotificationResponse: (details) {
        final payload = details.payload;
        if (payload == null || payload.isEmpty) {
          return;
        }
        try {
          final decoded = jsonDecode(payload);
          if (decoded is Map<String, dynamic>) {
            final complaintId = decoded['complaint_id']?.toString();
            if (complaintId != null && complaintId.isNotEmpty) {
              _openComplaintController.add(complaintId);
            }
          }
        } catch (_) {
          // Ignore malformed payload
        }
      },
    );

    final androidPlugin = _localNotifications
        .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>();
    await androidPlugin?.createNotificationChannel(kJobsNotificationChannel);
    _localReady = true;
  }

  static Future<void> initialize() async {
    if (kIsWeb) {
      return;
    }

    try {
      await _ensureLocalNotificationsInitialized();
    } catch (e) {
      debugPrint('Local notifications init skipped: $e');
    }

    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp();
      }
      _firebaseReady = true;
    } catch (e) {
      // Expected when google-services.json has not been added yet.
      _firebaseReady = false;
      debugPrint('Firebase init skipped (add google-services.json for FCM): $e');
      return;
    }

    FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

    await FirebaseMessaging.instance
        .setForegroundNotificationPresentationOptions(
      alert: true,
      badge: true,
      sound: true,
    );

    FirebaseMessaging.onMessage.listen((message) async {
      await showLocalFromRemoteMessage(message);
      _foregroundMessageController.add(null);
    });

    FirebaseMessaging.onMessageOpenedApp.listen((message) {
      final complaintId = message.data['complaint_id']?.toString();
      if (complaintId != null && complaintId.isNotEmpty) {
        _openComplaintController.add(complaintId);
      }
    });

    final initialMessage = await FirebaseMessaging.instance.getInitialMessage();
    if (initialMessage != null) {
      final complaintId = initialMessage.data['complaint_id']?.toString();
      if (complaintId != null && complaintId.isNotEmpty) {
        _pendingInitialComplaintId = complaintId;
      }
    }

    FirebaseMessaging.instance.onTokenRefresh.listen((newToken) {
      if (newToken.isNotEmpty) {
        _tokenRefreshController.add(newToken);
      }
    });
  }

  static Future<String?> requestPermissionAndGetToken() async {
    if (kIsWeb || !_firebaseReady) {
      return null;
    }
    try {
      final settings = await FirebaseMessaging.instance.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      if (settings.authorizationStatus == AuthorizationStatus.denied) {
        return null;
      }
      return await FirebaseMessaging.instance.getToken();
    } catch (e) {
      debugPrint('FCM getToken error: $e');
      return null;
    }
  }

  static Future<void> showLocalFromRemoteMessage(RemoteMessage message) async {
    if (kIsWeb) {
      return;
    }
    try {
      await _ensureLocalNotificationsInitialized();
      final title = message.notification?.title ??
          message.data['title']?.toString() ??
          'New Job Available';
      final body = message.notification?.body ??
          message.data['body']?.toString() ??
          message.data['message']?.toString() ??
          'Tap to view job details.';

      await _localNotifications.show(
        message.hashCode,
        title,
        body,
        NotificationDetails(
          android: AndroidNotificationDetails(
            kJobsNotificationChannel.id,
            kJobsNotificationChannel.name,
            channelDescription: kJobsNotificationChannel.description,
            importance: Importance.max,
            priority: Priority.high,
            playSound: true,
            enableVibration: true,
            icon: '@mipmap/ic_launcher',
          ),
        ),
        payload: jsonEncode(message.data),
      );
    } catch (e) {
      debugPrint('Failed to show local notification: $e');
    }
  }
}
