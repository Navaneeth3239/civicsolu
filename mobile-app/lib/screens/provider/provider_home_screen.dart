import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/complaint_card.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';

class ProviderHomeScreen extends StatefulWidget {
  final ValueChanged<AppRoute> onNavigate;

  const ProviderHomeScreen({super.key, required this.onNavigate});

  @override
  State<ProviderHomeScreen> createState() => _ProviderHomeScreenState();
}

class _ProviderHomeScreenState extends State<ProviderHomeScreen> {
  List<ComplaintSummary> _available = [];
  List<ComplaintSummary> _tasks = [];
  bool _loading = true;
  int _lastVersion = -1;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final version = context.watch<SyncProvider>().dataVersion;
    if (version != _lastVersion) {
      _lastVersion = version;
      _load();
    }
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([
        ApiService.getProviderAvailable(),
        ApiService.getProviderTasks(),
      ]);
      if (mounted) {
        setState(() {
          _available =
              (results[0] as PaginatedResponse<ComplaintSummary>).items;
          _tasks = (results[1] as PaginatedResponse<ComplaintSummary>).items;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.watch<AuthProvider>().me;
    final i18n = context.watch<I18nProvider>();
    final sync = context.watch<SyncProvider>();

    final activeTasks =
        _tasks.where((c) => c.status != ComplaintStatus.completed).toList();
    final completedCount =
        _tasks.where((c) => c.status == ComplaintStatus.completed).length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${i18n.t('approvedProvider')} • ${me?.apartment.name ?? 'CivicSolu'}',
                style: const TextStyle(
                  color: GlassColors.leaf,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '${i18n.t('helloPrefix')} ${me?.fullName ?? ''}',
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 25,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                i18n.t('providerLoginDesc'),
                style: const TextStyle(color: GlassColors.ink2, fontSize: 13),
              ),
              const SizedBox(height: 14),
              GlassButton(
                label: i18n.t('viewAvailableBtn'),
                onPressed: () =>
                    widget.onNavigate(const ProviderRequestsRoute()),
                icon: Icons.work_outline_rounded,
                expand: true,
              ),
            ],
          ),
        ),
        if (sync.pushPermission != PushPermissionState.granted) ...[
          const SizedBox(height: 12),
          GlassCard(
            highlighted: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.notifications_active_outlined,
                      color: GlassColors.sun,
                      size: 20,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        i18n.t('pushAlertsTitle'),
                        style: const TextStyle(
                          color: GlassColors.ink,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  i18n.t('pushAlertsHint'),
                  style: const TextStyle(color: GlassColors.ink2, fontSize: 12),
                ),
                const SizedBox(height: 10),
                GlassButton(
                  label: i18n.t('pushAlertsEnableBtn'),
                  onPressed: () => sync.requestPushAlerts(),
                  compact: true,
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _Stat(
                value: _available.length,
                label: i18n.t('availableLabel'),
                color: GlassColors.sun,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _Stat(
                value: activeTasks.length,
                label: i18n.t('activeLabel'),
                color: GlassColors.sky,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _Stat(
                value: completedCount,
                label: i18n.t('completedLabel'),
                color: GlassColors.leaf,
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                i18n.t('activeTasksTitle'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                ),
              ),
              InkWell(
                onTap: () => widget.onNavigate(const ProviderTasksRoute()),
                child: Row(
                  children: [
                    Text(
                      i18n.t('allTasksLink'),
                      style: const TextStyle(
                        color: GlassColors.sun,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const Icon(
                      Icons.chevron_right_rounded,
                      size: 16,
                      color: GlassColors.sun,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        if (_loading)
          LoadingCard(label: i18n.t('loading'))
        else if (activeTasks.isEmpty)
          EmptyCard(
            title: i18n.t('myAssignedTasksTitle'),
            description:
                'No active assigned tasks yet. Open Available Requests to accept a new job.',
          )
        else
          ...activeTasks.take(4).map(
                (task) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: ComplaintCard(
                    complaint: task,
                    onTap: () =>
                        widget.onNavigate(ProviderDetailRoute(task.id)),
                  ),
                ),
              ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  final int value;
  final String label;
  final Color color;

  const _Stat({
    required this.value,
    required this.label,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return GlassCard(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
      child: Column(
        children: [
          Text(
            '$value',
            style: TextStyle(
              color: color,
              fontSize: 22,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(
              color: GlassColors.ink2,
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
