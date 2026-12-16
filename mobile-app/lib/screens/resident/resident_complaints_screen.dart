import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/complaint_card.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';

class ResidentComplaintsScreen extends StatefulWidget {
  final bool initialAllScope;
  final ValueChanged<AppRoute> onNavigate;

  const ResidentComplaintsScreen({
    super.key,
    this.initialAllScope = false,
    required this.onNavigate,
  });

  @override
  State<ResidentComplaintsScreen> createState() =>
      _ResidentComplaintsScreenState();
}

class _ResidentComplaintsScreenState extends State<ResidentComplaintsScreen> {
  late bool _allScope;
  ComplaintStatus? _statusFilter;
  String _search = '';
  List<ComplaintSummary> _items = [];
  bool _loading = true;
  String? _error;
  String? _togglingId;
  String? _confirmingId;
  int _lastVersion = -1;

  @override
  void initState() {
    super.initState();
    _allScope = widget.initialAllScope;
  }

  @override
  void didUpdateWidget(covariant ResidentComplaintsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialAllScope != widget.initialAllScope) {
      _allScope = widget.initialAllScope;
      _load();
    }
  }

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
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = _allScope
          ? await ApiService.getApartmentComplaints(status: _statusFilter)
          : await ApiService.getMyComplaints(status: _statusFilter);
      if (mounted) {
        setState(() {
          _items = page.items;
          _loading = false;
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

  Future<void> _toggleMeToo(String complaintId) async {
    setState(() => _togglingId = complaintId);
    try {
      final res = await ApiService.toggleMeToo(complaintId);
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
        final i18n = context.read<I18nProvider>();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              res.hasMeToo
                  ? '${i18n.t('meTooJoined')} — ${i18n.t('myComplaintsTab')}'
                  : i18n.t('meToo'),
            ),
            duration: const Duration(seconds: 2),
          ),
        );
      }
      await _load();
    } finally {
      if (mounted) {
        setState(() => _togglingId = null);
      }
    }
  }

  Future<void> _confirmFix(String complaintId) async {
    setState(() => _confirmingId = complaintId);
    try {
      await ApiService.confirmComplaint(complaintId);
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
        final i18n = context.read<I18nProvider>();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(i18n.t('fixConfirmedBadge')),
            duration: const Duration(seconds: 2),
          ),
        );
      }
      await _load();
    } finally {
      if (mounted) {
        setState(() => _confirmingId = null);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final q = _search.trim().toLowerCase();
    final filtered = q.isEmpty
        ? _items
        : _items
            .where((item) =>
                item.title.toLowerCase().contains(q) ||
                item.complaintCode.toLowerCase().contains(q) ||
                item.locationLabel.toLowerCase().contains(q) ||
                item.categoryName.toLowerCase().contains(q))
            .toList();

    final statusFilters = <(ComplaintStatus?, String)>[
      (null, i18n.t('all')),
      (ComplaintStatus.pending, i18n.t('statusPending')),
      (ComplaintStatus.accepted, i18n.t('statusAccepted')),
      (ComplaintStatus.inProgress, i18n.t('statusInProgress')),
      (ComplaintStatus.completed, i18n.t('statusCompleted')),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0x1AFFFFFF),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: _SegmentBtn(
                        label: i18n.t('myComplaintsTab'),
                        selected: !_allScope,
                        onTap: () {
                          if (_allScope) {
                            setState(() => _allScope = false);
                            _load();
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: _SegmentBtn(
                        label: i18n.t('allComplaintsTab'),
                        selected: _allScope,
                        onTap: () {
                          if (!_allScope) {
                            setState(() => _allScope = true);
                            _load();
                          }
                        },
                      ),
                    ),
                  ],
                ),
              ),
              if (_allScope) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 9,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0x24B7F26B),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0x5CB7F26B)),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.people_outline_rounded,
                        size: 16,
                        color: GlassColors.leaf,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          i18n.t('sharedIssueHint'),
                          style: const TextStyle(
                            color: GlassColors.ink,
                            fontSize: 12,
                            height: 1.35,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 12),
              TextField(
                onChanged: (val) => setState(() => _search = val),
                style: const TextStyle(color: GlassColors.ink),
                decoration: InputDecoration(
                  prefixIcon: const Icon(
                    Icons.search_rounded,
                    color: GlassColors.ink2,
                    size: 18,
                  ),
                  hintText: i18n.t('searchPlaceholder'),
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: statusFilters.map((entry) {
                  final selected = _statusFilter == entry.$1;
                  return InkWell(
                    onTap: () {
                      setState(() => _statusFilter = entry.$1);
                      _load();
                    },
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 11,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: selected
                            ? GlassColors.leaf
                            : const Color(0x1AFFFFFF),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: selected
                              ? GlassColors.leaf
                              : GlassColors.edgeSoft,
                        ),
                      ),
                      child: Text(
                        entry.$2,
                        style: TextStyle(
                          color: selected
                              ? GlassColors.leafInk
                              : GlassColors.ink2,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  );
                }).toList(),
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
            title: i18n.t('noComplaintsFound'),
            description: i18n.t('noComplaintsDesc'),
          )
        else
          ...filtered.map(
            (complaint) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: ComplaintCard(
                complaint: complaint,
                showMeToo: _allScope || complaint.hasMeToo,
                meTooLoading: _togglingId == complaint.id,
                onToggleMeToo: () => _toggleMeToo(complaint.id),
                confirmLoading: _confirmingId == complaint.id,
                onConfirmFix: () => _confirmFix(complaint.id),
                onTap: () =>
                    widget.onNavigate(ResidentDetailRoute(complaint.id)),
              ),
            ),
          ),
      ],
    );
  }
}

class _SegmentBtn extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _SegmentBtn({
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
