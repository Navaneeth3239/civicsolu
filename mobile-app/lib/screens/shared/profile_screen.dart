import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/language_modal.dart';
import '../../widgets/status_badges.dart';

class ProfileScreen extends StatelessWidget {
  final ValueChanged<AppRoute> onNavigate;

  const ProfileScreen({super.key, required this.onNavigate});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final i18n = context.watch<I18nProvider>();
    final sync = context.watch<SyncProvider>();
    final me = auth.me;
    if (me == null) {
      return const SizedBox.shrink();
    }

    final isProvider = me.role == AppRole.serviceProvider;
    final currentLang = i18n.languages
        .firstWhere((item) => item.code == i18n.language,
            orElse: () => i18n.languages.first)
        .nativeLabel;
    final initials = me.fullName.length >= 2
        ? me.fullName.substring(0, 2).toUpperCase()
        : me.fullName.toUpperCase();
    final unitLabel = me.unit?.displayLabel ?? '';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 56,
                    height: 56,
                    decoration: BoxDecoration(
                      color: GlassColors.sun,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      initials,
                      style: const TextStyle(
                        color: GlassColors.sunInk,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          me.fullName,
                          style: const TextStyle(
                            color: GlassColors.ink,
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0x29B7F26B),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.verified_user_outlined,
                                size: 12,
                                color: GlassColors.leaf,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                isProvider
                                    ? i18n.t('approvedProvider')
                                    : i18n.t('verifiedResident'),
                                style: const TextStyle(
                                  color: GlassColors.leaf,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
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
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.only(top: 12),
                decoration: const BoxDecoration(
                  border: Border(top: BorderSide(color: Color(0x2EFFFFFF))),
                ),
                child: Column(
                  children: [
                    _InfoRow(icon: Icons.mail_outline_rounded, text: me.email),
                    if (me.phone.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      _InfoRow(
                        icon: Icons.phone_outlined,
                        text: me.phone,
                      ),
                    ],
                    const SizedBox(height: 8),
                    _InfoRow(
                      icon: Icons.apartment_rounded,
                      text:
                          '${me.apartment.name}${unitLabel.isNotEmpty ? ' • $unitLabel' : ''}',
                      iconColor: GlassColors.leaf,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (isProvider) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('serviceRatingLabel'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Text(
                      me.averageRating != null
                          ? me.averageRating!.toStringAsFixed(1)
                          : '—',
                      style: const TextStyle(
                        color: GlassColors.sun,
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(width: 10),
                    RatingStars(
                      value: (me.averageRating ?? 0).round(),
                      size: 18,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      '(${me.ratingCount})',
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  i18n.t('authorizedCategoriesLabel'),
                  style: const TextStyle(
                    color: GlassColors.ink2,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: me.eligibleCategories
                      .map(
                        (cat) => Container(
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
                            cat.name,
                            style: const TextStyle(
                              color: GlassColors.ink,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      )
                      .toList(),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        GlassCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              InkWell(
                onTap: () => showLanguagePickerDialog(context),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 14,
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.language_rounded,
                        color: GlassColors.leaf,
                        size: 20,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              i18n.t('languageLabel'),
                              style: const TextStyle(
                                color: GlassColors.ink,
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              currentLang,
                              style: const TextStyle(
                                color: GlassColors.ink2,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: GlassColors.sun,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          i18n.t('languageEditorBtn'),
                          style: const TextStyle(
                            color: GlassColors.sunInk,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const Divider(height: 1, color: Color(0x33FFFFFF)),
              InkWell(
                onTap: () => onNavigate(const CalendarRoute()),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 14,
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.calendar_month_rounded,
                        color: GlassColors.sun,
                        size: 20,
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
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              i18n.t('calendarSubtitle'),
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
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: GlassColors.ink2,
                      ),
                    ],
                  ),
                ),
              ),
              const Divider(height: 1, color: Color(0x33FFFFFF)),
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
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
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                i18n.t('pushAlertsTitle'),
                                style: const TextStyle(
                                  color: GlassColors.ink,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                sync.pushPermission ==
                                        PushPermissionState.granted
                                    ? i18n.t('pushAlertsEnabled')
                                    : sync.pushPermission ==
                                            PushPermissionState.denied
                                        ? i18n.t('pushAlertsBlocked')
                                        : i18n.t('pushAlertsHint'),
                                style: const TextStyle(
                                  color: GlassColors.ink2,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (sync.pushPermission !=
                        PushPermissionState.granted) ...[
                      const SizedBox(height: 10),
                      GlassButton(
                        label: i18n.t('pushAlertsEnableBtn'),
                        onPressed: () => sync.requestPushAlerts(),
                        compact: true,
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        GlassButton(
          label: i18n.t('signOut'),
          variant: GlassButtonVariant.danger,
          icon: Icons.logout_rounded,
          expand: true,
          onPressed: () => auth.signOut(),
        ),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color iconColor;

  const _InfoRow({
    required this.icon,
    required this.text,
    this.iconColor = GlassColors.ink2,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 16, color: iconColor),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(color: GlassColors.ink2, fontSize: 13),
          ),
        ),
      ],
    );
  }
}
