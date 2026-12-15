import '../models/api_models.dart';

sealed class AuthRoute {
  const AuthRoute();
}

class RoleSelectRoute extends AuthRoute {
  const RoleSelectRoute();
}

class PortalLoginRoute extends AuthRoute {
  final AppRole role;
  const PortalLoginRoute(this.role);
}

class ProviderSignupRoute extends AuthRoute {
  const ProviderSignupRoute();
}

class ForgotPasswordRoute extends AuthRoute {
  final AppRole? returnRole;
  const ForgotPasswordRoute({this.returnRole});
}

sealed class AppRoute {
  const AppRoute();
}

class HomeRoute extends AppRoute {
  const HomeRoute();
}

class ComplaintsRoute extends AppRoute {
  final bool initialAllScope;
  const ComplaintsRoute({this.initialAllScope = false});
}

class ReportRoute extends AppRoute {
  final String? initialCategoryId;
  const ReportRoute({this.initialCategoryId});
}

class ResidentDetailRoute extends AppRoute {
  final String complaintId;
  const ResidentDetailRoute(this.complaintId);
}

class ProviderRequestsRoute extends AppRoute {
  const ProviderRequestsRoute();
}

class ProviderTasksRoute extends AppRoute {
  const ProviderTasksRoute();
}

class ProviderDetailRoute extends AppRoute {
  final String complaintId;
  const ProviderDetailRoute(this.complaintId);
}

class AlertsRoute extends AppRoute {
  const AlertsRoute();
}

class AnnouncementsRoute extends AppRoute {
  const AnnouncementsRoute();
}

class CalendarRoute extends AppRoute {
  const CalendarRoute();
}

class ProfileRoute extends AppRoute {
  const ProfileRoute();
}
