import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';

class PortalLoginScreen extends StatefulWidget {
  final AppRole role;
  final VoidCallback onBack;
  final ValueChanged<AuthRoute> onNavigate;

  const PortalLoginScreen({
    super.key,
    required this.role,
    required this.onBack,
    required this.onNavigate,
  });

  @override
  State<PortalLoginScreen> createState() => _PortalLoginScreenState();
}

class _PortalLoginScreenState extends State<PortalLoginScreen> {
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final email = _emailCtrl.text.trim();
    final password = _passwordCtrl.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'Enter both email address and password.');
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      await context.read<AuthProvider>().signInForPortal(
            expectedRole: widget.role,
            email: email,
            password: password,
          );
    } catch (err) {
      if (mounted) {
        setState(() {
          _error = err.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final isResident = widget.role == AppRole.resident;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 12),
        GlassButton(
          label: i18n.t('changeRole'),
          onPressed: widget.onBack,
          variant: GlassButtonVariant.glass,
          icon: Icons.arrow_back_rounded,
          compact: true,
        ),
        const SizedBox(height: 12),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: isResident
                          ? const Color(0x29FFE27A)
                          : const Color(0x29B7F26B),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: isResident
                            ? const Color(0x73FFE27A)
                            : const Color(0x73B7F26B),
                      ),
                    ),
                    alignment: Alignment.center,
                    child: Icon(
                      isResident ? Icons.home_rounded : Icons.handyman_rounded,
                      color: isResident ? GlassColors.sun : GlassColors.leaf,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isResident
                              ? i18n.t('residentSignIn')
                              : i18n.t('providerSignIn'),
                          style: const TextStyle(
                            color: GlassColors.ink,
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          isResident
                              ? i18n.t('residentLoginDesc')
                              : i18n.t('providerLoginDesc'),
                          style: const TextStyle(
                            color: GlassColors.ink2,
                            fontSize: 12,
                            height: 1.35,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Text(
                i18n.t('emailAddress'),
                style: const TextStyle(
                  color: GlassColors.ink2,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                style: const TextStyle(color: GlassColors.ink),
                decoration:
                    const InputDecoration(hintText: 'name@civicsolu.app'),
              ),
              const SizedBox(height: 14),
              Text(
                i18n.t('password'),
                style: const TextStyle(
                  color: GlassColors.ink2,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _passwordCtrl,
                obscureText: true,
                style: const TextStyle(color: GlassColors.ink),
                decoration: const InputDecoration(hintText: '••••••••'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: GlassColors.coralBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: GlassColors.coralEdge),
                  ),
                  child: Text(
                    _error!,
                    style: const TextStyle(
                      color: GlassColors.coral,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 16),
              GlassButton(
                label: _submitting
                    ? i18n.t('verifyingAccount')
                    : i18n.t('signIn'),
                onPressed: _submit,
                loading: _submitting,
                expand: true,
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 16,
                runSpacing: 8,
                alignment: WrapAlignment.spaceBetween,
                children: [
                  TextButton(
                    onPressed: () => widget.onNavigate(
                      ForgotPasswordRoute(returnRole: widget.role),
                    ),
                    child: Text(
                      i18n.t('forgotPassword'),
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  if (!isResident)
                    TextButton(
                      onPressed: () =>
                          widget.onNavigate(const ProviderSignupRoute()),
                      child: Text(
                        i18n.t('createProviderAccount'),
                        style: const TextStyle(
                          color: GlassColors.sun,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}
