import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/api_models.dart';
import '../providers/i18n_provider.dart';
import '../theme/glass_theme.dart';

enum NavTabId { home, complaints, report, requests, tasks, alerts, profile }

class GlassShell extends StatelessWidget {
  final Widget child;
  final String? title;
  final AppRole? role;
  final NavTabId? activeTab;
  final ValueChanged<NavTabId>? onSelectTab;
  final VoidCallback? onBack;
  final VoidCallback? onOpenNotifications;
  final int unreadCount;
  final NotificationItem? liveAlert;
  final VoidCallback? onDismissAlert;
  final ValueChanged<NotificationItem>? onPressAlert;
  final Future<void> Function()? onRefresh;
  final bool hideChrome;

  const GlassShell({
    super.key,
    required this.child,
    this.title,
    this.role,
    this.activeTab,
    this.onSelectTab,
    this.onBack,
    this.onOpenNotifications,
    this.unreadCount = 0,
    this.liveAlert,
    this.onDismissAlert,
    this.onPressAlert,
    this.onRefresh,
    this.hideChrome = false,
  });

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();

    final navItems = role == AppRole.serviceProvider
        ? [
            (NavTabId.home, i18n.t('navHome'), Icons.home_rounded),
            (NavTabId.requests, i18n.t('navRequests'), Icons.work_rounded),
            (NavTabId.tasks, i18n.t('navMyTasks'), Icons.assignment_rounded),
            (NavTabId.alerts, i18n.t('navAlerts'), Icons.notifications_rounded),
            (NavTabId.profile, i18n.t('navProfile'), Icons.person_rounded),
          ]
        : [
            (NavTabId.home, i18n.t('navHome'), Icons.home_rounded),
            (
              NavTabId.complaints,
              i18n.t('navComplaints'),
              Icons.assignment_rounded,
            ),
            (NavTabId.report, i18n.t('navReport'), Icons.add_circle_rounded),
            (NavTabId.alerts, i18n.t('navAlerts'), Icons.notifications_rounded),
            (NavTabId.profile, i18n.t('navProfile'), Icons.person_rounded),
          ];

    Widget scrollBody = SingleChildScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        14,
        8,
        14,
        (!hideChrome && activeTab != null) ? 94 : 24,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: child,
        ),
      ),
    );

    if (onRefresh != null) {
      scrollBody = RefreshIndicator(
        color: GlassColors.sun,
        backgroundColor: GlassColors.deep,
        onRefresh: onRefresh!,
        child: scrollBody,
      );
    }

    return Scaffold(
      backgroundColor: GlassColors.deep,
      body: Stack(
        children: [
          Positioned.fill(
            child: Image.asset(
              'assets/images/mobile-bg.jpg',
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) =>
                  Container(color: GlassColors.deep),
            ),
          ),
          const Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  stops: [0.0, 0.55, 1.0],
                  colors: [
                    GlassColors.scrimTop,
                    GlassColors.scrimMid,
                    GlassColors.scrimBottom,
                  ],
                ),
              ),
            ),
          ),
          SafeArea(
            child: Column(
              children: [
                if (!hideChrome)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 6, 14, 6),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(22),
                      child: BackdropFilter(
                        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: GlassColors.glass,
                            borderRadius: BorderRadius.circular(22),
                            border: Border.all(color: GlassColors.edge),
                          ),
                          child: Row(
                            children: [
                              if (onBack != null)
                                _CircleIconBtn(
                                  icon: Icons.arrow_back_rounded,
                                  onTap: onBack!,
                                )
                              else
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(11),
                                  child: Image.asset(
                                    'assets/images/app-logo.png',
                                    width: 34,
                                    height: 34,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Container(
                                      width: 34,
                                      height: 34,
                                      color: GlassColors.sun,
                                      child: const Icon(
                                        Icons.apartment_rounded,
                                        color: GlassColors.sunInk,
                                        size: 20,
                                      ),
                                    ),
                                  ),
                                ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  title ?? 'CivicSolu',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: GlassColors.ink,
                                    fontSize: 18,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: -0.3,
                                  ),
                                ),
                              ),
                              if (onOpenNotifications != null)
                                Stack(
                                  clipBehavior: Clip.none,
                                  children: [
                                    _CircleIconBtn(
                                      icon: Icons.notifications_outlined,
                                      onTap: onOpenNotifications!,
                                    ),
                                    if (unreadCount > 0)
                                      Positioned(
                                        top: -4,
                                        right: -4,
                                        child: Container(
                                          constraints: const BoxConstraints(
                                            minWidth: 18,
                                            minHeight: 18,
                                          ),
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 4,
                                          ),
                                          decoration: BoxDecoration(
                                            color: GlassColors.sun,
                                            borderRadius:
                                                BorderRadius.circular(9),
                                          ),
                                          alignment: Alignment.center,
                                          child: Text(
                                            unreadCount > 9
                                                ? '9+'
                                                : '$unreadCount',
                                            style: const TextStyle(
                                              color: GlassColors.sunInk,
                                              fontSize: 10,
                                              fontWeight: FontWeight.w800,
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                if (liveAlert != null)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 0, 14, 6),
                    child: InkWell(
                      onTap: () {
                        onDismissAlert?.call();
                        onPressAlert?.call(liveAlert!);
                      },
                      borderRadius: BorderRadius.circular(18),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xE012200E),
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: GlassColors.sun),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.notifications_active_rounded,
                              size: 18,
                              color: GlassColors.sun,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    liveAlert!.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: GlassColors.sun,
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    liveAlert!.message,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: GlassColors.ink2,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              onPressed: onDismissAlert,
                              icon: const Icon(
                                Icons.close_rounded,
                                size: 16,
                                color: GlassColors.ink2,
                              ),
                              padding: EdgeInsets.zero,
                              constraints: const BoxConstraints(),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                Expanded(child: scrollBody),
              ],
            ),
          ),
          if (!hideChrome && role != null && activeTab != null && onSelectTab != null)
            Positioned(
              left: 14,
              right: 14,
              bottom: 12,
              child: SafeArea(
                top: false,
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 460),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: BackdropFilter(
                        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xC70E1A0B),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(color: GlassColors.edge),
                          ),
                          child: Row(
                            children: navItems.map((item) {
                              final isActive = activeTab == item.$1;
                              final showDot =
                                  item.$1 == NavTabId.alerts && unreadCount > 0;
                              return Expanded(
                                child: InkWell(
                                  onTap: () => onSelectTab!(item.$1),
                                  borderRadius: BorderRadius.circular(999),
                                  child: Container(
                                    padding:
                                        const EdgeInsets.symmetric(vertical: 6),
                                    decoration: BoxDecoration(
                                      color: isActive
                                          ? GlassColors.glassHi
                                          : Colors.transparent,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Stack(
                                          clipBehavior: Clip.none,
                                          children: [
                                            Icon(
                                              item.$3,
                                              size: 20,
                                              color: isActive
                                                  ? GlassColors.sun
                                                  : GlassColors.ink,
                                            ),
                                            if (showDot)
                                              Positioned(
                                                top: -2,
                                                right: -3,
                                                child: Container(
                                                  width: 7,
                                                  height: 7,
                                                  decoration:
                                                      const BoxDecoration(
                                                    color: GlassColors.sun,
                                                    shape: BoxShape.circle,
                                                  ),
                                                ),
                                              ),
                                          ],
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          item.$2,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            color: isActive
                                                ? GlassColors.sun
                                                : GlassColors.ink2,
                                            fontSize: 10,
                                            fontWeight: isActive
                                                ? FontWeight.w700
                                                : FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _CircleIconBtn extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;

  const _CircleIconBtn({required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: GlassColors.glassHi,
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: GlassColors.edge),
          ),
          alignment: Alignment.center,
          child: Icon(icon, size: 18, color: GlassColors.ink),
        ),
      ),
    );
  }
}
