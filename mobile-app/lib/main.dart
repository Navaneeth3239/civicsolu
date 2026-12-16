import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'app.dart';
import 'services/push_notification_service.dart';
import 'services/supabase_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.light);

  try {
    await dotenv.load(fileName: '.env');
  } catch (_) {
    // Allow running with defaults / tests if .env is absent
  }

  await SupabaseService.initialize();
  await PushNotificationService.initialize();
  runApp(const CivicSoluApp());
}
