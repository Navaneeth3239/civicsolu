import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/i18n_provider.dart';
import '../../services/supabase_service.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';

class ForgotPasswordScreen extends StatefulWidget {
  final VoidCallback onBack;

  const ForgotPasswordScreen({super.key, required this.onBack});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _emailCtrl = TextEditingController();
  bool _sending = false;
  bool _sent = false;
  String? _error;

  @override
  void dispose() {
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendReset() async {
    final email = _emailCtrl.text.trim();
    if (email.isEmpty) {
      setState(() => _error = 'Enter your registered email address.');
      return;
    }
    final client = SupabaseService.client;
    if (client == null) {
      setState(() => _error = 'Supabase is not configured.');
      return;
    }
    setState(() {
      _error = null;
      _sending = true;
    });
    try {
      await client.auth.resetPasswordForEmail(email);
      if (mounted) {
        setState(() => _sent = true);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString());
      }
    } finally {
      if (mounted) {
        setState(() => _sending = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 12),
        GlassButton(
          label: i18n.t('back'),
          onPressed: widget.onBack,
          variant: GlassButtonVariant.glass,
          icon: Icons.arrow_back_rounded,
          compact: true,
        ),
        const SizedBox(height: 12),
        GlassCard(
          child: _sent
              ? Column(
                  children: [
                    const Icon(
                      Icons.mark_email_read_outlined,
                      size: 40,
                      color: GlassColors.leaf,
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Check your email',
                      style: TextStyle(
                        color: GlassColors.ink,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'If ${_emailCtrl.text.trim()} is registered in CivicSolu, a password reset link has been sent.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                        height: 1.4,
                      ),
                    ),
                    const SizedBox(height: 16),
                    GlassButton(
                      label: i18n.t('back'),
                      onPressed: widget.onBack,
                      expand: true,
                    ),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      i18n.t('forgotPassword'),
                      style: const TextStyle(
                        color: GlassColors.ink,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Enter your registered email to receive a password reset link.',
                      style: TextStyle(color: GlassColors.ink2, fontSize: 13),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      autocorrect: false,
                      style: const TextStyle(color: GlassColors.ink),
                      decoration: const InputDecoration(
                        hintText: 'name@civicsolu.app',
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        _error!,
                        style: const TextStyle(
                          color: GlassColors.coral,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    GlassButton(
                      label: _sending
                          ? i18n.t('submittingBtn')
                          : 'Send Reset Link',
                      onPressed: _sendReset,
                      loading: _sending,
                      expand: true,
                    ),
                  ],
                ),
        ),
      ],
    );
  }
}
