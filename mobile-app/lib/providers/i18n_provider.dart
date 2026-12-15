import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../i18n/translations.dart';

class I18nProvider extends ChangeNotifier {
  static const String _storageKey = 'civicsolu_language';

  AppLanguage _language = AppLanguage.en;
  AppLanguage get language => _language;
  List<LanguageOption> get languages => kLanguageOptions;

  I18nProvider() {
    _loadSavedLanguage();
  }

  Future<void> _loadSavedLanguage() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_storageKey);
      if (saved == 'ta') {
        _language = AppLanguage.ta;
        notifyListeners();
      } else if (saved == 'hi') {
        _language = AppLanguage.hi;
        notifyListeners();
      }
    } catch (_) {
      // Ignore storage error
    }
  }

  Future<void> setLanguage(AppLanguage next) async {
    _language = next;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_storageKey, next.name);
    } catch (_) {
      // Ignore storage error
    }
  }

  String t(String key) {
    return kTranslations[_language]?[key] ??
        kTranslations[AppLanguage.en]?[key] ??
        key;
  }
}
