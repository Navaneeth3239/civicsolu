import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/api_models.dart';
import '../providers/i18n_provider.dart';
import '../theme/glass_theme.dart';

class StatusBadge extends StatelessWidget {
  final ComplaintStatus status;

  const StatusBadge({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final Color bg;
    final Color fg;
    final String label;

    switch (status) {
      case ComplaintStatus.pending:
        bg = GlassColors.sun;
        fg = const Color(0xFF3A2E00);
        label = i18n.t('statusPending');
        break;
      case ComplaintStatus.accepted:
        bg = GlassColors.sky;
        fg = GlassColors.skyInk;
        label = i18n.t('statusAccepted');
        break;
      case ComplaintStatus.inProgress:
        bg = GlassColors.inProgressBg;
        fg = GlassColors.inProgressInk;
        label = i18n.t('statusInProgress');
        break;
      case ComplaintStatus.completed:
        bg = GlassColors.leaf;
        fg = GlassColors.leafInk;
        label = i18n.t('statusCompleted');
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(color: fg, fontSize: 11, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class PriorityBadge extends StatelessWidget {
  final ComplaintPriority priority;

  const PriorityBadge({super.key, required this.priority});

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final Color bg;
    final Color fg;
    final String label;

    switch (priority) {
      case ComplaintPriority.low:
        bg = const Color(0x29FFFFFF);
        fg = GlassColors.ink2;
        label = i18n.t('priorityLow');
        break;
      case ComplaintPriority.medium:
        bg = const Color(0x3893D8FF);
        fg = const Color(0xFFC7EAFF);
        label = i18n.t('priorityMedium');
        break;
      case ComplaintPriority.high:
        bg = const Color(0x3DFFE27A);
        fg = GlassColors.sun;
        label = i18n.t('priorityHigh');
        break;
      case ComplaintPriority.urgent:
        bg = const Color(0x47FF6E58);
        fg = GlassColors.coral;
        label = i18n.t('priorityUrgent');
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: const Color(0x33FFFFFF)),
      ),
      child: Text(
        label,
        style: TextStyle(color: fg, fontSize: 11, fontWeight: FontWeight.w600),
      ),
    );
  }
}

class RatingStars extends StatelessWidget {
  final int value;
  final ValueChanged<int>? onChanged;
  final double size;

  const RatingStars({
    super.key,
    required this.value,
    this.onChanged,
    this.size = 20,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(5, (index) {
        final star = index + 1;
        final active = star <= value;
        final icon = Icon(
          active ? Icons.star_rounded : Icons.star_outline_rounded,
          size: size,
          color: active ? GlassColors.sun : const Color(0x55FFFFFF),
        );
        if (onChanged == null) {
          return Padding(
            padding: const EdgeInsets.only(right: 4),
            child: icon,
          );
        }
        return InkWell(
          onTap: () => onChanged!(star),
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(3),
            child: icon,
          ),
        );
      }),
    );
  }
}
