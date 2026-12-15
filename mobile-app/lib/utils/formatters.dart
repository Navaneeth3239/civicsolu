import 'package:intl/intl.dart';

String formatRelativeDate(String? raw) {
  if (raw == null || raw.isEmpty) {
    return '—';
  }
  final dt = DateTime.tryParse(raw)?.toLocal();
  if (dt == null) {
    return raw;
  }
  return DateFormat('MMM d, h:mm a').format(dt);
}

String formatShortDate(String? raw) {
  if (raw == null || raw.isEmpty) {
    return '—';
  }
  final dt = DateTime.tryParse(raw)?.toLocal();
  if (dt == null) {
    return raw;
  }
  return DateFormat('MMM d, y').format(dt);
}
