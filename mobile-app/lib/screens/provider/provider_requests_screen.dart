import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../models/app_route.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/complaint_card.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';

class ProviderRequestsScreen extends StatefulWidget {
  final ValueChanged<AppRoute> onNavigate;

  const ProviderRequestsScreen({super.key, required this.onNavigate});

  @override
  State<ProviderRequestsScreen> createState() => _ProviderRequestsScreenState();
}

class _ProviderRequestsScreenState extends State<ProviderRequestsScreen> {
  String _categoryId = '';
  List<ComplaintSummary> _items = [];
  bool _loading = true;
  String? _error;
  String? _acceptingId;
  int _lastVersion = -1;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final version = context.watch<SyncProvider>().dataVersion;
    if (version != _lastVersion) {
      _lastVersion = version;
      _load();
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await ApiService.getProviderAvailable(
        categoryId: _categoryId.isEmpty ? null : _categoryId,
      );
      if (mounted) {
        setState(() {
          _items = page.items;
          _loading = false;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() {
          _error = err.toString();
          _loading = false;
        });
      }
    }
  }

  Future<void> _accept(String id) async {
    setState(() {
      _acceptingId = id;
      _error = null;
    });
    try {
      final accepted = await ApiService.acceptComplaint(id);
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
        widget.onNavigate(ProviderDetailRoute(accepted.id));
      }
    } on ApiException catch (err) {
      if (mounted) {
        setState(() {
          _error = err.statusCode == 409
              ? 'This complaint was just accepted by another service provider.'
              : err.message;
        });
        await _load();
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString());
      }
    } finally {
      if (mounted) {
        setState(() => _acceptingId = null);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    final categories = context.watch<AuthProvider>().me?.eligibleCategories ?? [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    i18n.t('availableRequestsTitle'),
                    style: const TextStyle(
                      color: GlassColors.ink,
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  IconButton(
                    onPressed: _load,
                    icon: const Icon(
                      Icons.refresh_rounded,
                      color: GlassColors.ink,
                      size: 20,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _FilterChip(
                    label: i18n.t('allEligible'),
                    selected: _categoryId.isEmpty,
                    onTap: () {
                      setState(() => _categoryId = '');
                      _load();
                    },
                  ),
                  ...categories.map(
                    (cat) => _FilterChip(
                      label: cat.name,
                      selected: _categoryId == cat.id,
                      onTap: () {
                        setState(() => _categoryId = cat.id);
                        _load();
                      },
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          GlassCard(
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
        const SizedBox(height: 12),
        if (_loading)
          LoadingCard(label: i18n.t('loading'))
        else if (_items.isEmpty)
          EmptyCard(
            title: i18n.t('availableRequestsTitle'),
            description:
                'No unassigned complaints match your authorized categories right now.',
          )
        else
          ..._items.map(
            (complaint) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: ComplaintCard(
                complaint: complaint,
                acceptLoading: _acceptingId == complaint.id,
                onAccept: () => _accept(complaint.id),
                onTap: () =>
                    widget.onNavigate(ProviderDetailRoute(complaint.id)),
              ),
            ),
          ),
      ],
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _FilterChip({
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
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? GlassColors.leaf : const Color(0x1AFFFFFF),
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
