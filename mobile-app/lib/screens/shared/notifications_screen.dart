import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../theme/glass_theme.dart';
import '../../utils/formatters.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';

class NotificationsScreen extends StatelessWidget {
  final ValueChanged<AppRoute> onNavigate;

  const NotificationsScreen({super.key, required this.onNavigate});

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final sync = context.watch<SyncProvider>();
    final me = context.watch<AuthProvider>().me;
    final items = sync.notifications;

    if (items.isEmpty) {
      return EmptyCard(
        title: i18n.t('notificationsTitle'),
        description: i18n.t('allCaughtUp'),
      );
    }

    return GlassCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: items.asMap().entries.map((entry) {
          final item = entry.value;
          return InkWell(
            onTap: () {
              if (!item.isRead) {
                sync.markRead(item.id);
              }
              if (item.complaintId != null && item.complaintId!.isNotEmpty) {
                onNavigate(
                  me?.role == AppRole.serviceProvider
                      ? ProviderDetailRoute(item.complaintId!)
                      : ResidentDetailRoute(item.complaintId!),
                );
              }
            },
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: BoxDecoration(
                color: item.isRead
                    ? Colors.transparent
                    : const Color(0x14FFE27A),
                border: entry.key > 0
                    ? const Border(top: BorderSide(color: Color(0x33FFFFFF)))
                    : null,
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: item.isRead
                          ? GlassColors.glassHi
                          : GlassColors.sun,
                      shape: BoxShape.circle,
                    ),
                    alignment: Alignment.center,
                    child: Icon(
                      Icons.notifications_rounded,
                      size: 16,
                      color:
                          item.isRead ? GlassColors.ink2 : GlassColors.sunInk,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.title,
                          style: const TextStyle(
                            color: GlassColors.ink,
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          item.message,
                          style: const TextStyle(
                            color: GlassColors.ink2,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          formatRelativeDate(item.createdAt),
                          style: const TextStyle(
                            color: GlassColors.inkMuted,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (item.isRead)
                    const Icon(
                      Icons.check_rounded,
                      size: 16,
                      color: GlassColors.leaf,
                    ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
