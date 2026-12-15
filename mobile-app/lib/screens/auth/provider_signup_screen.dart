import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../providers/i18n_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';

class ProviderSignupScreen extends StatefulWidget {
  final VoidCallback onBack;
  final VoidCallback onGoToProviderLogin;

  const ProviderSignupScreen({
    super.key,
    required this.onBack,
    required this.onGoToProviderLogin,
  });

  @override
  State<ProviderSignupScreen> createState() => _ProviderSignupScreenState();
}

class _ProviderSignupScreenState extends State<ProviderSignupScreen> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  List<ApartmentSummary> _apartments = [];
  List<CategorySummary> _categories = [];
  String _selectedApartmentId = '';
  final Set<String> _selectedCategoryIds = {};
  bool _submitting = false;
  String? _error;
  String? _successEmail;

  @override
  void initState() {
    super.initState();
    _loadOptions();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _passwordCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadOptions() async {
    try {
      final results = await Future.wait([
        ApiService.getPublicApartments(),
        ApiService.getPublicCategories(),
      ]);
      if (mounted) {
        setState(() {
          _apartments = results[0] as List<ApartmentSummary>;
          _categories = results[1] as List<CategorySummary>;
        });
      }
    } catch (_) {
      // Errors surfaced if user tries to submit
    }
  }

  Future<void> _submit() async {
    final fullName = _nameCtrl.text.trim();
    final email = _emailCtrl.text.trim();
    final phone = _phoneCtrl.text.trim();
    final password = _passwordCtrl.text;

    if (fullName.isEmpty || email.isEmpty) {
      setState(() => _error = 'Full name and email address are required.');
      return;
    }
    if (password.length < 8) {
      setState(() => _error = 'Password must be at least 8 characters long.');
      return;
    }
    if (password != _confirmCtrl.text) {
      setState(() => _error = 'Passwords do not match.');
      return;
    }
    if (_selectedApartmentId.isEmpty) {
      setState(() => _error = 'Select an apartment community to register.');
      return;
    }
    if (_selectedCategoryIds.isEmpty) {
      setState(() => _error = 'Select at least one service category.');
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      final res = await ApiService.registerProvider(
        fullName: fullName,
        email: email,
        phone: phone,
        password: password,
        apartmentId: _selectedApartmentId,
        categoryIds: _selectedCategoryIds.toList(),
      );
      if (mounted) {
        setState(() => _successEmail = res.email);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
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

    if (_successEmail != null) {
      return Padding(
        padding: const EdgeInsets.only(top: 12),
        child: GlassCard(
          child: Column(
            children: [
              const Icon(
                Icons.check_circle_outline_rounded,
                size: 48,
                color: GlassColors.leaf,
              ),
              const SizedBox(height: 12),
              Text(
                i18n.t('createProviderAccount'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Account created for $_successEmail. You can sign in once an apartment administrator approves your profile.',
                textAlign: TextAlign.center,
                style: const TextStyle(color: GlassColors.ink2, height: 1.4),
              ),
              const SizedBox(height: 16),
              GlassButton(
                label: i18n.t('providerSignIn'),
                onPressed: widget.onGoToProviderLogin,
                expand: true,
              ),
            ],
          ),
        ),
      );
    }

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
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                i18n.t('createProviderAccount'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 19,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Technicians & service contractors only. Admin approval enables job acceptance.',
                style: TextStyle(color: GlassColors.ink2, fontSize: 12),
              ),
              const SizedBox(height: 14),
              _FieldLabel('Full Name'),
              TextField(
                controller: _nameCtrl,
                style: const TextStyle(color: GlassColors.ink),
                decoration: const InputDecoration(hintText: 'Karthik Raja'),
              ),
              const SizedBox(height: 12),
              _FieldLabel(i18n.t('emailAddress')),
              TextField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                style: const TextStyle(color: GlassColors.ink),
                decoration:
                    const InputDecoration(hintText: 'provider@civicsolu.app'),
              ),
              const SizedBox(height: 12),
              _FieldLabel('Phone (optional)'),
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: GlassColors.ink),
                decoration: const InputDecoration(hintText: '+91 9876543210'),
              ),
              if (_apartments.isNotEmpty) ...[
                const SizedBox(height: 12),
                _FieldLabel('Apartment Community'),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _apartments.map((apt) {
                    final active = _selectedApartmentId == apt.id;
                    return _SelectChip(
                      label: '${apt.name} (${apt.code})',
                      selected: active,
                      onTap: () =>
                          setState(() => _selectedApartmentId = apt.id),
                    );
                  }).toList(),
                ),
              ],
              if (_categories.isNotEmpty) ...[
                const SizedBox(height: 12),
                _FieldLabel(i18n.t('authorizedCategoriesLabel')),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _categories.map((cat) {
                    final active = _selectedCategoryIds.contains(cat.id);
                    return _SelectChip(
                      label: cat.name,
                      selected: active,
                      onTap: () => setState(() {
                        if (active) {
                          _selectedCategoryIds.remove(cat.id);
                        } else {
                          _selectedCategoryIds.add(cat.id);
                        }
                      }),
                    );
                  }).toList(),
                ),
              ],
              const SizedBox(height: 12),
              _FieldLabel(i18n.t('password')),
              TextField(
                controller: _passwordCtrl,
                obscureText: true,
                style: const TextStyle(color: GlassColors.ink),
                decoration:
                    const InputDecoration(hintText: 'Minimum 8 characters'),
              ),
              const SizedBox(height: 12),
              _FieldLabel('Confirm Password'),
              TextField(
                controller: _confirmCtrl,
                obscureText: true,
                style: const TextStyle(color: GlassColors.ink),
                decoration:
                    const InputDecoration(hintText: 'Re-enter password'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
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
                label: _submitting
                    ? i18n.t('submittingBtn')
                    : i18n.t('createProviderAccount'),
                onPressed: _submit,
                loading: _submitting,
                expand: true,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _FieldLabel extends StatelessWidget {
  final String text;
  const _FieldLabel(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Text(
        text,
        style: const TextStyle(
          color: GlassColors.ink2,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _SelectChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _SelectChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? GlassColors.leaf : GlassColors.glassHi,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? GlassColors.leaf : GlassColors.edgeSoft,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? GlassColors.leafInk : GlassColors.ink2,
            fontSize: 12,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}
