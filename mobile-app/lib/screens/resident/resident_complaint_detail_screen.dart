import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../utils/formatters.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';
import '../../widgets/status_badges.dart';

class ResidentComplaintDetailScreen extends StatefulWidget {
  final String complaintId;

  const ResidentComplaintDetailScreen({super.key, required this.complaintId});

  @override
  State<ResidentComplaintDetailScreen> createState() =>
      _ResidentComplaintDetailScreenState();
}

class _ResidentComplaintDetailScreenState
    extends State<ResidentComplaintDetailScreen> {
  ComplaintDetail? _detail;
  bool _loading = true;
  String? _error;
  bool _busy = false;
  bool _showReopen = false;
  bool _reassign = false;
  int _rating = 5;
  final _reopenCtrl = TextEditingController();
  final _feedbackCtrl = TextEditingController();
  String? _actionError;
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

  @override
  void dispose() {
    _reopenCtrl.dispose();
    _feedbackCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final detail = await ApiService.getComplaintDetail(widget.complaintId);
      if (mounted) {
        setState(() {
          _detail = detail;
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

  Future<void> _runAction(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _actionError = null;
    });
    try {
      await action();
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
      }
      await _load();
    } catch (err) {
      if (mounted) {
        setState(() => _actionError = err.toString());
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    if (_loading) {
      return LoadingCard(label: i18n.t('loading'));
    }
    if (_error != null || _detail == null) {
      return ErrorCard(
        message: _error ?? 'Unable to load complaint details.',
        retryLabel: i18n.t('retry'),
        onRetry: _load,
      );
    }

    final c = _detail!;
    final isOwn = c.isOwnComplaint != false;
    final providerName = c.providerFullName ?? c.assignedProviderName;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    c.complaintCode,
                    style: const TextStyle(
                      color: GlassColors.ink2,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  StatusBadge(status: c.status),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                c.title,
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                c.description,
                style: const TextStyle(
                  color: GlassColors.ink2,
                  fontSize: 14,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  if (c.categoryName.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: GlassColors.glassHi,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: GlassColors.edgeSoft),
                      ),
                      child: Text(
                        c.categoryName,
                        style: const TextStyle(
                          color: GlassColors.ink,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  PriorityBadge(priority: c.priority),
                ],
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.only(top: 10),
                decoration: const BoxDecoration(
                  border: Border(top: BorderSide(color: Color(0x33FFFFFF))),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.location_on_outlined,
                      size: 15,
                      color: GlassColors.leaf,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        c.locationLabel,
                        style: const TextStyle(
                          color: GlassColors.ink,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    Text(
                      formatRelativeDate(c.createdAt),
                      style: const TextStyle(
                        color: GlassColors.inkMuted,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (!isOwn || c.meTooCount > 1) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${c.meTooCount} ${i18n.t('neighborsAffected')}',
                        style: const TextStyle(
                          color: GlassColors.ink,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      if (!isOwn) ...[
                        const SizedBox(height: 4),
                        Text(
                          i18n.t('sharedIssueHint'),
                          style: const TextStyle(
                            color: GlassColors.ink2,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                if (!isOwn)
                  GlassButton(
                    label: c.hasMeToo ? i18n.t('meTooJoined') : i18n.t('meToo'),
                    onPressed: () =>
                        _runAction(() => ApiService.toggleMeToo(c.id)),
                    variant: c.hasMeToo
                        ? GlassButtonVariant.sun
                        : GlassButtonVariant.glass,
                    compact: true,
                    loading: _busy,
                  ),
              ],
            ),
          ),
        ],
        if (providerName != null && providerName.isNotEmpty) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('assignedProviderLabel'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  providerName,
                  style: const TextStyle(
                    color: GlassColors.sun,
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (c.completionNotes != null &&
                    c.completionNotes!.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0x1AFFFFFF),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: GlassColors.edgeSoft),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          i18n.t('completionNoteLabel'),
                          style: const TextStyle(
                            color: GlassColors.inkMuted,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          c.completionNotes!,
                          style: const TextStyle(
                            color: GlassColors.ink,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
        if (c.status == ComplaintStatus.completed && isOwn) ...[
          const SizedBox(height: 12),
          GlassCard(
            highlighted: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('confirmOrReopenTitle'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  i18n.t('confirmOrReopenDesc'),
                  style: const TextStyle(color: GlassColors.ink2, fontSize: 13),
                ),
                const SizedBox(height: 12),
                if (c.residentConfirmedAt != null)
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0x29B7F26B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.check_circle_rounded,
                          color: GlassColors.leaf,
                          size: 18,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            '${i18n.t('fixConfirmedBadge')} (${formatRelativeDate(c.residentConfirmedAt)})',
                            style: const TextStyle(
                              color: GlassColors.leaf,
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  )
                else ...[
                  Row(
                    children: [
                      Expanded(
                        child: GlassButton(
                          label: i18n.t('confirmFixBtn'),
                          onPressed: () =>
                              _runAction(() => ApiService.confirmComplaint(c.id)),
                          variant: GlassButtonVariant.leaf,
                          loading: _busy,
                          compact: true,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: GlassButton(
                          label: i18n.t('reopenIssueBtn'),
                          onPressed: () =>
                              setState(() => _showReopen = !_showReopen),
                          variant: GlassButtonVariant.glass,
                          compact: true,
                        ),
                      ),
                    ],
                  ),
                  if (_showReopen) ...[
                    const SizedBox(height: 12),
                    TextField(
                      controller: _reopenCtrl,
                      maxLines: 3,
                      style: const TextStyle(color: GlassColors.ink),
                      decoration: InputDecoration(
                        hintText: i18n.t('reopenReasonPlaceholder'),
                      ),
                    ),
                    const SizedBox(height: 8),
                    CheckboxListTile(
                      value: _reassign,
                      onChanged: (v) => setState(() => _reassign = v ?? false),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      activeColor: GlassColors.sun,
                      checkColor: GlassColors.sunInk,
                      title: Text(
                        i18n.t('reassignCheckbox'),
                        style: const TextStyle(
                          color: GlassColors.ink2,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    GlassButton(
                      label: i18n.t('submitReopenBtn'),
                      loading: _busy,
                      expand: true,
                      onPressed: () {
                        if (_reopenCtrl.text.trim().length < 5) {
                          setState(() => _actionError =
                              'Enter at least 5 characters explaining the issue.');
                          return;
                        }
                        _runAction(() async {
                          await ApiService.reopenComplaint(
                            complaintId: c.id,
                            reason: _reopenCtrl.text.trim(),
                            reassign: _reassign,
                          );
                          _showReopen = false;
                          _reopenCtrl.clear();
                        });
                      },
                    ),
                  ],
                ],
                if (_actionError != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    _actionError!,
                    style: const TextStyle(
                      color: GlassColors.coral,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
        if (c.status == ComplaintStatus.completed) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('rateWorkTitle'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                if (c.feedback != null) ...[
                  RatingStars(value: c.feedback!.rating, size: 22),
                  if (c.feedback!.comment.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      c.feedback!.comment,
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ] else if (isOwn) ...[
                  RatingStars(
                    value: _rating,
                    onChanged: (v) => setState(() => _rating = v),
                    size: 28,
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _feedbackCtrl,
                    maxLines: 3,
                    style: const TextStyle(color: GlassColors.ink),
                    decoration: const InputDecoration(
                      hintText:
                          'Share feedback on timeliness and workmanship...',
                    ),
                  ),
                  const SizedBox(height: 12),
                  GlassButton(
                    label: i18n.t('submitRatingBtn'),
                    loading: _busy,
                    expand: true,
                    onPressed: () => _runAction(() async {
                      await ApiService.submitFeedback(
                        complaintId: c.id,
                        rating: _rating,
                        comment: _feedbackCtrl.text.trim(),
                      );
                      _feedbackCtrl.clear();
                    }),
                  ),
                ],
              ],
            ),
          ),
        ],
        if (c.attachments.isNotEmpty) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('attachmentsTitle'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                ...c.attachments
                    .where((a) => a.signedUrl != null && a.signedUrl!.isNotEmpty)
                    .map(
                      (att) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: Image.network(
                            att.signedUrl!,
                            height: 200,
                            width: double.infinity,
                            fit: BoxFit.cover,
                          ),
                        ),
                      ),
                    ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                i18n.t('statusTimelineTitle'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              ...c.history.asMap().entries.map((entry) {
                final h = entry.value;
                final isLast = entry.key == c.history.length - 1;
                final label = h.oldStatus != null
                    ? '${statusToApi(h.oldStatus!)} → ${statusToApi(h.newStatus)}'
                    : statusToApi(h.newStatus);
                return IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SizedBox(
                        width: 18,
                        child: Column(
                          children: [
                            Container(
                              width: 10,
                              height: 10,
                              margin: const EdgeInsets.only(top: 4),
                              decoration: const BoxDecoration(
                                color: GlassColors.leaf,
                                shape: BoxShape.circle,
                              ),
                            ),
                            if (!isLast)
                              Expanded(
                                child: Container(
                                  width: 2,
                                  color: const Color(0x3DFFFFFF),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.only(bottom: 14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                label,
                                style: const TextStyle(
                                  color: GlassColors.ink,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              if (h.remarks != null && h.remarks!.isNotEmpty)
                                Text(
                                  h.remarks!,
                                  style: const TextStyle(
                                    color: GlassColors.ink2,
                                    fontSize: 12,
                                  ),
                                ),
                              Text(
                                formatRelativeDate(h.createdAt),
                                style: const TextStyle(
                                  color: GlassColors.inkMuted,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ],
          ),
        ),
      ],
    );
  }
}
