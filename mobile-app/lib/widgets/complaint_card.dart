import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/api_models.dart';
import '../providers/i18n_provider.dart';
import '../theme/glass_theme.dart';
import '../utils/formatters.dart';
import 'glass_button.dart';
import 'glass_card.dart';
import 'status_badges.dart';

class ComplaintCard extends StatelessWidget {
  final ComplaintSummary complaint;
  final VoidCallback onTap;
  final bool showMeToo;
  final VoidCallback? onToggleMeToo;
  final bool meTooLoading;
  final VoidCallback? onAccept;
  final bool acceptLoading;
  final VoidCallback? onConfirmFix;
  final bool confirmLoading;

  const ComplaintCard({
    super.key,
    required this.complaint,
    required this.onTap,
    this.showMeToo = false,
    this.onToggleMeToo,
    this.meTooLoading = false,
    this.onAccept,
    this.acceptLoading = false,
    this.onConfirmFix,
    this.confirmLoading = false,
  });

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final isEscalated = complaint.escalatedAt != null &&
        complaint.status != ComplaintStatus.completed;
    final canQuickConfirm = onConfirmFix != null &&
        complaint.status == ComplaintStatus.completed &&
        complaint.isOwnComplaint != false &&
        complaint.residentConfirmedAt == null;
    final showFooterActions = showMeToo ||
        complaint.meTooCount > 1 ||
        onAccept != null ||
        canQuickConfirm;

    return GlassCard(
      onTap: onTap,
      highlighted: isEscalated,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      complaint.complaintCode,
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.4,
                      ),
                    ),
                    if (complaint.isPreventive || complaint.scheduleId != null)
                      _TinyBadge(
                        icon: Icons.calendar_today_rounded,
                        label: i18n.t('preventiveTag'),
                        bg: const Color(0x29B7F26B),
                        fg: GlassColors.leaf,
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              StatusBadge(status: complaint.status),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            complaint.title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: GlassColors.ink,
              fontSize: 16,
              fontWeight: FontWeight.w700,
              height: 1.25,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (complaint.categoryName.isNotEmpty)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                  decoration: BoxDecoration(
                    color: GlassColors.glassHi,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: GlassColors.edgeSoft),
                  ),
                  child: Text(
                    complaint.categoryName,
                    style: const TextStyle(
                      color: GlassColors.ink,
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              PriorityBadge(priority: complaint.priority),
              if (isEscalated)
                _TinyBadge(
                  icon: Icons.warning_amber_rounded,
                  label: i18n.t('escalationWarning'),
                  bg: GlassColors.coralBg,
                  fg: GlassColors.coral,
                ),
              if (complaint.reopenCount > 0)
                _TinyBadge(
                  icon: Icons.replay_rounded,
                  label:
                      '${i18n.t('reopenedCountBadge')} (${complaint.reopenCount})',
                  bg: const Color(0x2EFFE27A),
                  fg: GlassColors.sun,
                ),
              if (complaint.residentConfirmedAt != null)
                _TinyBadge(
                  icon: Icons.check_circle_outline_rounded,
                  label: i18n.t('fixConfirmedBadge'),
                  bg: const Color(0x29B7F26B),
                  fg: GlassColors.leaf,
                ),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.only(top: 8),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: Color(0x2EFFFFFF))),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.location_on_outlined,
                  size: 14,
                  color: GlassColors.ink2,
                ),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    complaint.locationLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style:
                        const TextStyle(color: GlassColors.ink2, fontSize: 12),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  formatRelativeDate(complaint.createdAt),
                  style: const TextStyle(
                    color: GlassColors.inkMuted,
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          if (showFooterActions) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.only(top: 10),
              decoration: const BoxDecoration(
                border: Border(top: BorderSide(color: Color(0x2EFFFFFF))),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (complaint.meTooCount > 1)
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.people_outline_rounded,
                                size: 14,
                                color: GlassColors.ink2,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                '${complaint.meTooCount} ${i18n.t('neighborsAffected')}',
                                style: const TextStyle(
                                  color: GlassColors.ink2,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        if (showMeToo && complaint.isOwnComplaint == true)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 9,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0x2EB7F26B),
                              borderRadius: BorderRadius.circular(999),
                              border:
                                  Border.all(color: const Color(0x73B7F26B)),
                            ),
                            child: Text(
                              i18n.t('yourReport'),
                              style: const TextStyle(
                                color: GlassColors.leaf,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (showMeToo &&
                      complaint.isOwnComplaint != true &&
                      onToggleMeToo != null)
                    GlassButton(
                      key: Key('me-too-btn-${complaint.id}'),
                      label: complaint.hasMeToo
                          ? i18n.t('meTooJoined')
                          : i18n.t('meToo'),
                      onPressed: onToggleMeToo,
                      variant: complaint.hasMeToo
                          ? GlassButtonVariant.sun
                          : GlassButtonVariant.glass,
                      icon: Icons.people_outline_rounded,
                      compact: true,
                      loading: meTooLoading,
                    ),
                  if (onAccept != null) ...[
                    const SizedBox(width: 8),
                    GlassButton(
                      label: i18n.t('acceptBtn'),
                      onPressed: onAccept,
                      variant: GlassButtonVariant.sun,
                      compact: true,
                      loading: acceptLoading,
                    ),
                  ],
                  if (canQuickConfirm) ...[
                    const SizedBox(width: 8),
                    GlassButton(
                      key: Key('confirm-fix-btn-${complaint.id}'),
                      label: confirmLoading
                          ? i18n.t('confirmingBtn')
                          : i18n.t('confirmFixBtn'),
                      onPressed: onConfirmFix,
                      variant: GlassButtonVariant.leaf,
                      icon: Icons.check_circle_outline_rounded,
                      compact: true,
                      loading: confirmLoading,
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _TinyBadge extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color bg;
  final Color fg;

  const _TinyBadge({
    required this.icon,
    required this.label,
    required this.bg,
    required this.fg,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 11, color: fg),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              color: fg,
              fontSize: 10,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}
