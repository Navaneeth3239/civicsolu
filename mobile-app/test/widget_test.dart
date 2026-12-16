import 'package:civicsolu_flutter/i18n/translations.dart';
import 'package:civicsolu_flutter/models/api_models.dart';
import 'package:civicsolu_flutter/providers/i18n_provider.dart';
import 'package:civicsolu_flutter/widgets/complaint_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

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

  testWidgets('ComplaintCard renders Me too on shared issue and Confirm Fix on completed own issue',
      (tester) async {
    var meTooTapped = false;
    var confirmTapped = false;

    const sharedComplaint = ComplaintSummary(
      id: 'c-shared',
      complaintCode: 'CIVIC-20261216-00001',
      apartmentId: 'apt-1',
      categoryId: 'cat-1',
      categoryName: 'Elevator',
      categorySlug: 'elevator',
      title: 'Lift stuck on floor 2',
      description: 'Door does not close',
      locationLabel: 'Block A Lobby',
      priority: ComplaintPriority.high,
      status: ComplaintStatus.pending,
      meTooCount: 2,
      hasMeToo: false,
      isOwnComplaint: false,
      createdAt: '2026-12-16T05:00:00Z',
      updatedAt: '2026-12-16T05:00:00Z',
    );

    const completedOwnComplaint = ComplaintSummary(
      id: 'c-own-done',
      complaintCode: 'CIVIC-20261216-00002',
      apartmentId: 'apt-1',
      categoryId: 'cat-2',
      categoryName: 'Plumbing',
      categorySlug: 'plumbing',
      title: 'Kitchen sink leak',
      description: 'Fixed pipe joint',
      locationLabel: 'Block A - 101',
      priority: ComplaintPriority.medium,
      status: ComplaintStatus.completed,
      meTooCount: 1,
      hasMeToo: false,
      isOwnComplaint: true,
      residentConfirmedAt: null,
      createdAt: '2026-12-16T05:00:00Z',
      updatedAt: '2026-12-16T05:00:00Z',
    );

    await tester.pumpWidget(
      ChangeNotifierProvider(
        create: (_) => I18nProvider(),
        child: MaterialApp(
          home: Scaffold(
            body: ListView(
              children: [
                ComplaintCard(
                  complaint: sharedComplaint,
                  showMeToo: true,
                  onToggleMeToo: () => meTooTapped = true,
                  onTap: () {},
                ),
                ComplaintCard(
                  complaint: completedOwnComplaint,
                  onConfirmFix: () => confirmTapped = true,
                  onTap: () {},
                ),
              ],
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.byKey(const Key('me-too-btn-c-shared')));
    await tester.pump();
    expect(meTooTapped, isTrue);

    await tester.tap(find.byKey(const Key('confirm-fix-btn-c-own-done')));
    await tester.pump();
    expect(confirmTapped, isTrue);
  });
}
