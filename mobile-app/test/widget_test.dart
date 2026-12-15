import 'package:civicsolu_flutter/i18n/translations.dart';
import 'package:civicsolu_flutter/models/api_models.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('parses ComplaintSummary with Me too and preventive fields', () {
    final model = ComplaintSummary.fromJson({
      'id': 'c-1',
      'complaint_code': 'CIVIC-20261212-00010',
      'apartment_id': 'apt-1',
      'category_id': 'cat-1',
      'category_name': 'Elevator',
      'category_slug': 'elevator',
      'title': 'Lift door jammed',
      'description': 'Floor 3 door sticks when closing',
      'location_label': 'Block B Lobby',
      'priority': 'high',
      'status': 'pending',
      'me_too_count': 3,
      'has_me_too': true,
      'is_own_complaint': false,
      'is_preventive': false,
      'created_at': '2026-12-12T08:00:00Z',
      'updated_at': '2026-12-12T08:00:00Z',
    });

    expect(model.priority, ComplaintPriority.high);
    expect(model.status, ComplaintStatus.pending);
    expect(model.meTooCount, 3);
    expect(model.hasMeToo, isTrue);
    expect(model.isOwnComplaint, isFalse);
  });

  test('provides translations for English, Tamil, and Hindi', () {
    expect(kTranslations[AppLanguage.en]!['allComplaintsBtn'], 'All Complaints');
    expect(kTranslations[AppLanguage.ta]!['meToo'], isNotEmpty);
    expect(kTranslations[AppLanguage.hi]!['meToo'], isNotEmpty);
    expect(kTranslations[AppLanguage.en]!['languageEditorBtn'], isNotEmpty);
  });
}
