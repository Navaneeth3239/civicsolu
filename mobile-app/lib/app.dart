import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'models/api_models.dart';
import 'models/app_route.dart';
import 'providers/auth_provider.dart';
import 'providers/i18n_provider.dart';
import 'providers/sync_provider.dart';
import 'services/push_notification_service.dart';
import 'screens/auth/forgot_password_screen.dart';
import 'screens/auth/portal_login_screen.dart';
import 'screens/auth/provider_signup_screen.dart';
import 'screens/auth/role_select_screen.dart';
import 'screens/provider/provider_home_screen.dart';
import 'screens/provider/provider_requests_screen.dart';
import 'screens/provider/provider_task_detail_screen.dart';
import 'screens/provider/provider_tasks_screen.dart';
import 'screens/resident/resident_complaint_detail_screen.dart';
import 'screens/resident/resident_complaints_screen.dart';
import 'screens/resident/resident_home_screen.dart';
import 'screens/resident/resident_report_screen.dart';
import 'screens/shared/announcements_screen.dart';
import 'screens/shared/maintenance_calendar_screen.dart';
import 'screens/shared/notifications_screen.dart';
import 'screens/shared/profile_screen.dart';
import 'theme/glass_theme.dart';
import 'widgets/glass_shell.dart';
import 'widgets/state_views.dart';

class CivicSoluApp extends StatelessWidget {
  const CivicSoluApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => I18nProvider()),
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProvider(create: (_) => SyncProvider()),
      ],
      child: MaterialApp(
        title: 'CivicSolu',
        debugShowCheckedModeBanner: false,
        theme: buildCivicSoluTheme(),
        home: const _AppRouterHost(),
      ),
    );
  }
}

class _AppRouterHost extends StatefulWidget {
  const _AppRouterHost();

  @override
  State<_AppRouterHost> createState() => _AppRouterHostState();
}

class _AppRouterHostState extends State<_AppRouterHost> {
  AuthRoute _authRoute = const RoleSelectRoute();
  List<AppRoute> _stack = [const HomeRoute()];
  StreamSubscription<String>? _pushTapSub;

  @override
  void initState() {
    super.initState();
    _pushTapSub =
        PushNotificationService.onOpenComplaint.listen(_openComplaint);
  }

  @override
  void dispose() {
    _pushTapSub?.cancel();
    super.dispose();
  }

  void _openComplaint(String complaintId) {
    if (!mounted) return;
    final me = context.read<AuthProvider>().me;
    if (me == null) return;
    final isProvider = me.role == AppRole.serviceProvider;
    _push(
      isProvider
          ? ProviderDetailRoute(complaintId)
          : ResidentDetailRoute(complaintId),
    );
  }

  AppRoute get _current => _stack.isNotEmpty ? _stack.last : const HomeRoute();

  void _push(AppRoute route) {
    setState(() => _stack = [..._stack, route]);
  }

  void _pop() {
    if (_stack.length > 1) {
      setState(() => _stack = _stack.sublist(0, _stack.length - 1));
    }
  }

  void _selectTab(NavTabId tab) {
    setState(() {
      switch (tab) {
        case NavTabId.complaints:
          _stack = [const ComplaintsRoute(initialAllScope: false)];
          break;
        case NavTabId.report:
          _stack = [const ReportRoute()];
          break;
        case NavTabId.requests:
          _stack = [const ProviderRequestsRoute()];
          break;
        case NavTabId.tasks:
          _stack = [const ProviderTasksRoute()];
          break;
        case NavTabId.alerts:
          _stack = [const AlertsRoute()];
          break;
        case NavTabId.profile:
          _stack = [const ProfileRoute()];
          break;
        case NavTabId.home:
          _stack = [const HomeRoute()];
          break;
      }
    });
  }

  NavTabId _activeTabFor(AppRoute route) {
    if (route is ComplaintsRoute || route is ResidentDetailRoute) {
      return NavTabId.complaints;
    }
    if (route is ReportRoute) return NavTabId.report;
    if (route is ProviderRequestsRoute) return NavTabId.requests;
    if (route is ProviderTasksRoute || route is ProviderDetailRoute) {
      return NavTabId.tasks;
    }
    if (route is AlertsRoute) return NavTabId.alerts;
    if (route is ProfileRoute ||
        route is CalendarRoute ||
        route is AnnouncementsRoute) {
      return NavTabId.profile;
    }
    return NavTabId.home;
  }

  String _titleFor(AppRoute route, I18nProvider i18n) {
    if (route is ComplaintsRoute) return i18n.t('navComplaints');
    if (route is ReportRoute) return i18n.t('reportComplaintTitle');
    if (route is ProviderRequestsRoute) return i18n.t('availableRequestsTitle');
    if (route is ProviderTasksRoute) return i18n.t('myAssignedTasksTitle');
    if (route is AlertsRoute) return i18n.t('notificationsTitle');
    if (route is AnnouncementsRoute) return i18n.t('announcementsPageTitle');
    if (route is CalendarRoute) return i18n.t('calendarTitle');
    if (route is ProfileRoute) return i18n.t('profileTitle');
    return 'CivicSolu';
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final i18n = context.watch<I18nProvider>();
    final sync = context.watch<SyncProvider>();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        sync.bindUser(auth.me);
        if (auth.me != null) {
          final pendingId =
              PushNotificationService.consumePendingInitialComplaintId();
          if (pendingId != null) {
            _openComplaint(pendingId);
          }
        }
      }
    });

    if (auth.loading) {
      return GlassShell(
        hideChrome: true,
        child: LoadingCard(label: i18n.t('verifyingAccount')),
      );
    }

    if (auth.error != null && auth.me == null) {
      return GlassShell(
        hideChrome: true,
        child: ErrorCard(
          message: auth.error!,
          retryLabel: i18n.t('retry'),
          onRetry: () => auth.refreshProfile(),
        ),
      );
    }

    final me = auth.me;
    if (me == null) {
      Widget authChild;
      final r = _authRoute;
      if (r is PortalLoginRoute) {
        authChild = PortalLoginScreen(
          role: r.role,
          onBack: () => setState(() => _authRoute = const RoleSelectRoute()),
          onNavigate: (next) => setState(() => _authRoute = next),
        );
      } else if (r is ProviderSignupRoute) {
        authChild = ProviderSignupScreen(
          onBack: () => setState(() => _authRoute = const RoleSelectRoute()),
          onGoToProviderLogin: () => setState(
            () => _authRoute = const PortalLoginRoute(AppRole.serviceProvider),
          ),
        );
      } else if (r is ForgotPasswordRoute) {
        authChild = ForgotPasswordScreen(
          onBack: () => setState(
            () => _authRoute = r.returnRole != null
                ? PortalLoginRoute(r.returnRole!)
                : const RoleSelectRoute(),
          ),
        );
      } else {
        authChild = RoleSelectScreen(
          onNavigate: (next) => setState(() => _authRoute = next),
        );
      }

      return PopScope(
        canPop: r is RoleSelectRoute,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop && r is! RoleSelectRoute) {
            setState(() => _authRoute = const RoleSelectRoute());
          }
        },
        child: GlassShell(hideChrome: true, child: authChild),
      );
    }

    if (me.role == AppRole.apartmentManager || me.role == AppRole.superAdmin) {
      return GlassShell(
        hideChrome: true,
        child: ErrorCard(
          message:
              'Apartment Manager and Super Admin accounts must sign in using the CivicSolu Web Console.',
          retryLabel: i18n.t('signOut'),
          onRetry: () => auth.signOut(),
        ),
      );
    }

    final isProvider = me.role == AppRole.serviceProvider;
    final route = _current;
    Widget body;

    if (route is HomeRoute) {
      body = isProvider
          ? ProviderHomeScreen(onNavigate: _push)
          : ResidentHomeScreen(onNavigate: _push);
    } else if (route is ComplaintsRoute) {
      body = ResidentComplaintsScreen(
        initialAllScope: route.initialAllScope,
        onNavigate: _push,
      );
    } else if (route is ReportRoute) {
      body = ResidentReportScreen(
        initialCategoryId: route.initialCategoryId,
        onSubmitted: (complaintId) => setState(() {
          _stack = [
            const ComplaintsRoute(initialAllScope: false),
            ResidentDetailRoute(complaintId),
          ];
        }),
      );
    } else if (route is ResidentDetailRoute) {
      body = ResidentComplaintDetailScreen(complaintId: route.complaintId);
    } else if (route is ProviderRequestsRoute) {
      body = ProviderRequestsScreen(onNavigate: _push);
    } else if (route is ProviderTasksRoute) {
      body = ProviderTasksScreen(onNavigate: _push);
    } else if (route is ProviderDetailRoute) {
      body = ProviderTaskDetailScreen(complaintId: route.complaintId);
    } else if (route is AlertsRoute) {
      body = NotificationsScreen(onNavigate: _push);
    } else if (route is AnnouncementsRoute) {
      body = const AnnouncementsScreen();
    } else if (route is CalendarRoute) {
      body = const MaintenanceCalendarScreen();
    } else {
      body = ProfileScreen(onNavigate: _push);
    }

    return PopScope(
      canPop: _stack.length <= 1,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          _pop();
        }
      },
      child: GlassShell(
        title: _titleFor(route, i18n),
        role: me.role,
        activeTab: _activeTabFor(route),
        onSelectTab: _selectTab,
        onBack: _stack.length > 1 ? _pop : null,
        onOpenNotifications: () => _selectTab(NavTabId.alerts),
        unreadCount: sync.unreadCount,
        liveAlert: sync.liveAlert,
        onDismissAlert: sync.dismissAlert,
        onPressAlert: (alert) {
          if (alert.complaintId != null && alert.complaintId!.isNotEmpty) {
            _push(
              isProvider
                  ? ProviderDetailRoute(alert.complaintId!)
                  : ResidentDetailRoute(alert.complaintId!),
            );
          } else {
            _selectTab(NavTabId.alerts);
          }
        },
        onRefresh: () async {
          sync.bumpDataVersion();
          await sync.fetchNotifications();
        },
        child: body,
      ),
    );
  }
}
