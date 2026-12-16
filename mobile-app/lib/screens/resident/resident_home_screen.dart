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
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';

class ResidentHomeScreen extends StatefulWidget {
  final ValueChanged<AppRoute> onNavigate;

  const ResidentHomeScreen({super.key, required this.onNavigate});

  @override
  State<ResidentHomeScreen> createState() => _ResidentHomeScreenState();
}

class _ResidentHomeScreenState extends State<ResidentHomeScreen> {
  List<ComplaintSummary> _complaints = [];
  List<AnnouncementItem> _announcements = [];
  bool _loading = true;
  String? _confirmingId;
  int _lastVersion = -1;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final version = context.watch<SyncProvider>().dataVersion;
    if (version != _lastVersion) {
      _lastVersion = version;
      _loadData();
    }
  }

  Future<void> _loadData() async {
    try {
      final results = await Future.wait([
        ApiService.getMyComplaints(),
        ApiService.getAnnouncements(),
      ]);
      if (!mounted) return;
      setState(() {
        _complaints =
            (results[0] as PaginatedResponse<ComplaintSummary>).items;
        _announcements =
            (results[1] as PaginatedResponse<AnnouncementItem>).items;
        _loading = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _confirmFix(String complaintId) async {
    setState(() => _confirmingId = complaintId);
    try {
      await ApiService.confirmComplaint(complaintId);
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
      }
      await _loadData();
    } finally {
      if (mounted) {
        setState(() => _confirmingId = null);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.watch<AuthProvider>().me;
    final i18n = context.watch<I18nProvider>();

    final pending =
        _complaints.where((c) => c.status == ComplaintStatus.pending).length;
    final active = _complaints
        .where((c) =>
            c.status == ComplaintStatus.accepted ||
            c.status == ComplaintStatus.inProgress)
        .length;
    final completed =
        _complaints.where((c) => c.status == ComplaintStatus.completed).length;
    final unitText = me?.unit?.displayLabel ?? '';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${me?.apartment.name ?? 'CivicSolu'}${unitText.isNotEmpty ? ' • $unitText' : ''}',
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
                i18n.t('appTaglineTitle'),
                style: const TextStyle(color: GlassColors.ink2, fontSize: 14),
              ),
              const SizedBox(height: 14),
              GlassButton(
                label: i18n.t('reportIssueBtn'),
                onPressed: () => widget.onNavigate(const ReportRoute()),
                icon: Icons.camera_alt_outlined,
                expand: true,
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _QuickTile(
                icon: Icons.people_outline_rounded,
                color: GlassColors.leaf,
                label: i18n.t('allComplaintsBtn'),
                onTap: () => widget.onNavigate(
                  const ComplaintsRoute(initialAllScope: true),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _QuickTile(
                icon: Icons.calendar_today_rounded,
                color: GlassColors.sun,
                label: i18n.t('maintenanceCalendarBtn'),
                onTap: () => widget.onNavigate(const CalendarRoute()),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: _QuickTile(
                icon: Icons.assignment_outlined,
                color: GlassColors.leaf,
                label: i18n.t('myComplaintsTab'),
                onTap: () => widget.onNavigate(
                  const ComplaintsRoute(initialAllScope: false),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _QuickTile(
                icon: Icons.campaign_outlined,
                color: GlassColors.sun,
                label: i18n.t('announcementsTitle'),
                onTap: () => widget.onNavigate(const AnnouncementsRoute()),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _StatCard(
                value: pending,
                label: i18n.t('pendingLabel'),
                color: GlassColors.sun,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _StatCard(
                value: active,
                label: i18n.t('activeLabel'),
                color: GlassColors.sky,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _StatCard(
                value: completed,
                label: i18n.t('completedLabel'),
                color: GlassColors.leaf,
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        _SectionHeader(
          title: i18n.t('announcementsTitle'),
          actionLabel: i18n.t('viewAll'),
          onTap: () => widget.onNavigate(const AnnouncementsRoute()),
        ),
        const SizedBox(height: 8),
        if (_announcements.isEmpty)
          GlassCard(
            padding: const EdgeInsets.all(14),
            child: Text(
              i18n.t('noAnnouncements'),
              style: const TextStyle(color: GlassColors.ink2, fontSize: 13),
            ),
          )
        else
          GlassCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: _announcements.take(2).toList().asMap().entries.map((e) {
                final item = e.value;
                return InkWell(
                  onTap: () => widget.onNavigate(const AnnouncementsRoute()),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 13,
                    ),
                    decoration: BoxDecoration(
                      border: e.key > 0
                          ? const Border(
                              top: BorderSide(color: Color(0x33FFFFFF)),
                            )
                          : null,
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: GlassColors.ink,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                item.content,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: GlassColors.ink2,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          formatRelativeDate(item.publishedAt),
                          style: const TextStyle(
                            color: GlassColors.inkMuted,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
        const SizedBox(height: 14),
        _SectionHeader(
          title: i18n.t('recentComplaintsTitle'),
          actionLabel: i18n.t('viewAll'),
          onTap: () =>
              widget.onNavigate(const ComplaintsRoute(initialAllScope: false)),
        ),
        const SizedBox(height: 8),
        if (_loading)
          LoadingCard(label: i18n.t('loading'))
        else if (_complaints.isEmpty)
          EmptyCard(
            title: i18n.t('noComplaintsFound'),
            description: i18n.t('noComplaintsYet'),
          )
        else
          ..._complaints.take(3).map(
                (complaint) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: ComplaintCard(
                    complaint: complaint,
                    confirmLoading: _confirmingId == complaint.id,
                    onConfirmFix: () => _confirmFix(complaint.id),
                    onTap: () => widget
                        .onNavigate(ResidentDetailRoute(complaint.id)),
                  ),
                ),
              ),
      ],
    );
  }
}

class _QuickTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback onTap;

  const _QuickTile({
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GlassCard(
      onTap: onTap,
      borderRadius: 18,
      padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 13),
      child: Row(
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: GlassColors.ink,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final int value;
  final String label;
  final Color color;

  const _StatCard({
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

class _SectionHeader extends StatelessWidget {
  final String title;
  final String actionLabel;
  final VoidCallback onTap;

  const _SectionHeader({
    required this.title,
    required this.actionLabel,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title,
            style: const TextStyle(
              color: GlassColors.ink,
              fontSize: 15,
              fontWeight: FontWeight.w700,
            ),
          ),
          InkWell(
            onTap: onTap,
            child: Row(
              children: [
                Text(
                  actionLabel,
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
    );
  }
}
