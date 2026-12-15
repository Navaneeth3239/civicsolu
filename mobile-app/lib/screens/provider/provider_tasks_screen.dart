import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../utils/formatters.dart';
import '../../widgets/complaint_card.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';
import '../../widgets/status_badges.dart';

class ProviderTasksScreen extends StatefulWidget {
  final ValueChanged<AppRoute> onNavigate;

  const ProviderTasksScreen({super.key, required this.onNavigate});

  @override
  State<ProviderTasksScreen> createState() => _ProviderTasksScreenState();
}

class _ProviderTasksScreenState extends State<ProviderTasksScreen> {
  bool _showCompleted = false;
  List<ComplaintSummary> _tasks = [];
  List<ComplaintFeedbackItem> _feedbacks = [];
  int _totalReviews = 0;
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
      final results = await Future.wait([
        ApiService.getProviderTasks(),
        ApiService.getProviderFeedback(),
      ]);
      if (mounted) {
        final fbPage = results[1] as PaginatedResponse<ComplaintFeedbackItem>;
        setState(() {
          _tasks = (results[0] as PaginatedResponse<ComplaintSummary>).items;
          _feedbacks = fbPage.items;
          _totalReviews = fbPage.total;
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
    final me = context.watch<AuthProvider>().me;

    final filtered = _showCompleted
        ? _tasks.where((t) => t.status == ComplaintStatus.completed).toList()
        : _tasks.where((t) => t.status != ComplaintStatus.completed).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                i18n.t('myAssignedTasksTitle'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0x1AFFFFFF),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: _TabBtn(
                        label: i18n.t('activeLabel'),
                        selected: !_showCompleted,
                        onTap: () => setState(() => _showCompleted = false),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: _TabBtn(
                        label: i18n.t('completedLabel'),
                        selected: _showCompleted,
                        onTap: () => setState(() => _showCompleted = true),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_loading)
          LoadingCard(label: i18n.t('loading'))
        else if (_error != null)
          ErrorCard(
            message: _error!,
            retryLabel: i18n.t('retry'),
            onRetry: _load,
          )
        else if (filtered.isEmpty)
          EmptyCard(
            title: i18n.t('myAssignedTasksTitle'),
            description: _showCompleted
                ? 'Completed jobs and resident feedback will appear here.'
                : 'No active tasks assigned yet.',
          )
        else
          ...filtered.map(
            (task) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: ComplaintCard(
                complaint: task,
                onTap: () => widget.onNavigate(ProviderDetailRoute(task.id)),
              ),
            ),
          ),
        if (_showCompleted) ...[
          const SizedBox(height: 4),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.workspace_premium_rounded,
                      color: GlassColors.sun,
                      size: 20,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      i18n.t('serviceRatingLabel'),
                      style: const TextStyle(
                        color: GlassColors.ink,
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Text(
                      me?.averageRating != null
                          ? me!.averageRating!.toStringAsFixed(1)
                          : '—',
                      style: const TextStyle(
                        color: GlassColors.sun,
                        fontSize: 26,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(width: 10),
                    RatingStars(
                      value: (me?.averageRating ?? 0).round(),
                      size: 18,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      '($_totalReviews)',
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                if (_feedbacks.isEmpty)
                  const Text(
                    'No resident reviews received yet.',
                    style: TextStyle(color: GlassColors.ink2, fontSize: 13),
                  )
                else
                  ..._feedbacks.take(5).toList().asMap().entries.map((entry) {
                    final fb = entry.value;
                    return Container(
                      padding: const EdgeInsets.only(top: 8, bottom: 4),
                      decoration: BoxDecoration(
                        border: entry.key > 0
                            ? const Border(
                                top: BorderSide(color: Color(0x2EFFFFFF)),
                              )
                            : null,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              RatingStars(value: fb.rating, size: 14),
                              Text(
                                formatRelativeDate(fb.createdAt),
                                style: const TextStyle(
                                  color: GlassColors.inkMuted,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                          if (fb.comment.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              fb.comment,
                              style: const TextStyle(
                                color: GlassColors.ink,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  }),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _TabBtn extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _TabBtn({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 9),
        decoration: BoxDecoration(
          color: selected ? GlassColors.sun : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: TextStyle(
            color: selected ? GlassColors.sunInk : GlassColors.ink2,
            fontSize: 13,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}
