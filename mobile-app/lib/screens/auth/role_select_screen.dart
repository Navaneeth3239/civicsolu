import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/i18n_provider.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/glass_card.dart';

class RoleSelectScreen extends StatelessWidget {
  final ValueChanged<AuthRoute> onNavigate;

  const RoleSelectScreen({super.key, required this.onNavigate});

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 12),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                runSpacing: 10,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.asset(
                          'assets/images/app-logo.png',
                          width: 38,
                          height: 38,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            width: 38,
                            height: 38,
                            color: GlassColors.sun,
                            child: const Icon(
                              Icons.apartment_rounded,
                              color: GlassColors.sunInk,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      const Text(
                        'CivicSolu',
                        style: TextStyle(
                          color: GlassColors.ink,
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.4,
                        ),
                      ),
                    ],
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: const Color(0x1AFFFFFF),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: GlassColors.edgeSoft),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.language_rounded,
                          size: 14,
                          color: GlassColors.leaf,
                        ),
                        const SizedBox(width: 4),
                        ...i18n.languages.map((lang) {
                          final active = i18n.language == lang.code;
                          return InkWell(
                            borderRadius: BorderRadius.circular(999),
                            onTap: () => i18n.setLanguage(lang.code),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: active
                                    ? GlassColors.sun
                                    : Colors.transparent,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                lang.nativeLabel,
                                style: TextStyle(
                                  color: active
                                      ? GlassColors.sunInk
                                      : GlassColors.ink2,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          );
                        }),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Text(
                i18n.t('appTaglineTitle'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                  height: 1.2,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                i18n.t('appTaglineDesc'),
                style: const TextStyle(
                  color: GlassColors.ink2,
                  fontSize: 14,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _PortalCard(
          icon: Icons.home_rounded,
          iconColor: GlassColors.sun,
          iconBg: const Color(0x29FFE27A),
          iconBorder: const Color(0x73FFE27A),
          title: i18n.t('residentLogin'),
          description: i18n.t('residentLoginDesc'),
          onTap: () => onNavigate(const PortalLoginRoute(AppRole.resident)),
        ),
        const SizedBox(height: 12),
        _PortalCard(
          icon: Icons.handyman_rounded,
          iconColor: GlassColors.leaf,
          iconBg: const Color(0x29B7F26B),
          iconBorder: const Color(0x73B7F26B),
          title: i18n.t('providerLogin'),
          description: i18n.t('providerLoginDesc'),
          onTap: () =>
              onNavigate(const PortalLoginRoute(AppRole.serviceProvider)),
        ),
        const SizedBox(height: 12),
        GlassCard(
          onTap: () => onNavigate(const ProviderSignupRoute()),
          child: Row(
            children: [
              const Icon(
                Icons.person_add_alt_1_rounded,
                size: 19,
                color: GlassColors.sun,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  i18n.t('newProviderSignup'),
                  style: const TextStyle(
                    color: GlassColors.sun,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                color: GlassColors.sun,
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 6),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(
                Icons.verified_user_outlined,
                size: 15,
                color: GlassColors.leaf,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  i18n.t('roleFooterNote'),
                  style: const TextStyle(
                    color: GlassColors.inkMuted,
                    fontSize: 12,
                    height: 1.4,
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _PortalCard extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final Color iconBg;
  final Color iconBorder;
  final String title;
  final String description;
  final VoidCallback onTap;

  const _PortalCard({
    required this.icon,
    required this.iconColor,
    required this.iconBg,
    required this.iconBorder,
    required this.title,
    required this.description,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GlassCard(
      onTap: onTap,
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: iconBg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: iconBorder),
            ),
            alignment: Alignment.center,
            child: Icon(icon, size: 22, color: iconColor),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  description,
                  style: const TextStyle(
                    color: GlassColors.ink2,
                    fontSize: 13,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const Icon(Icons.chevron_right_rounded, color: GlassColors.ink2),
        ],
      ),
    );
  }
}
