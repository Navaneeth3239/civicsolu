import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../utils/formatters.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';

class MaintenanceCalendarScreen extends StatefulWidget {
  const MaintenanceCalendarScreen({super.key});

  @override
  State<MaintenanceCalendarScreen> createState() =>
      _MaintenanceCalendarScreenState();
}

class _MaintenanceCalendarScreenState extends State<MaintenanceCalendarScreen> {
  List<PreventiveScheduleItem> _items = [];
  bool _loading = true;
  String? _error;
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
      final list = await ApiService.getMaintenanceSchedules();
      if (mounted) {
        setState(() {
          _items = list;
          _loading = false;
          _error = null;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() {
          _error = err.toString();
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    if (_loading) {
      return LoadingCard(label: i18n.t('loading'));
    }
    if (_error != null) {
      return ErrorCard(
        message: _error!,
        retryLabel: i18n.t('retry'),
        onRetry: _load,
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(
                Icons.calendar_month_rounded,
                size: 24,
                color: GlassColors.leaf,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      i18n.t('calendarTitle'),
                      style: const TextStyle(
                        color: GlassColors.ink,
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      i18n.t('calendarSubtitle'),
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_items.isEmpty)
          EmptyCard(
            title: i18n.t('calendarTitle'),
            description: i18n.t('noSchedules'),
          )
        else
          ..._items.map(
            (sched) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            sched.title,
                            style: const TextStyle(
                              color: GlassColors.ink,
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: GlassColors.leaf,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            sched.frequency.toUpperCase(),
                            style: const TextStyle(
                              color: GlassColors.leafInk,
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      sched.description,
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.only(top: 10),
                      decoration: const BoxDecoration(
                        border: Border(
                          top: BorderSide(color: Color(0x2EFFFFFF)),
                        ),
                      ),
                      child: Column(
                        children: [
                          Row(
                            children: [
                              const Icon(
                                Icons.location_on_outlined,
                                size: 14,
                                color: GlassColors.ink2,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                sched.locationLabel,
                                style: const TextStyle(
                                  color: GlassColors.ink2,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                          if (sched.categoryName.isNotEmpty) ...[
                            const SizedBox(height: 5),
                            Row(
                              children: [
                                const Icon(
                                  Icons.handyman_outlined,
                                  size: 14,
                                  color: GlassColors.leaf,
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  sched.categoryName,
                                  style: const TextStyle(
                                    color: GlassColors.ink2,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ],
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0x24FFE27A),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  '${i18n.t('nextDueLabel')}:',
                                  style: const TextStyle(
                                    color: GlassColors.ink2,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  formatShortDate(sched.nextRunAt),
                                  style: const TextStyle(
                                    color: GlassColors.sun,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
