import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../providers/auth_provider.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';

class ResidentReportScreen extends StatefulWidget {
  final String? initialCategoryId;
  final ValueChanged<String> onSubmitted;

  const ResidentReportScreen({
    super.key,
    this.initialCategoryId,
    required this.onSubmitted,
  });

  @override
  State<ResidentReportScreen> createState() => _ResidentReportScreenState();
}

class _ResidentReportScreenState extends State<ResidentReportScreen> {
  final _titleCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _picker = ImagePicker();

  List<CategorySummary> _categories = [];
  String _categoryId = '';
  ComplaintPriority _priority = ComplaintPriority.medium;
  XFile? _photo;
  Uint8List? _photoBytes;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _categoryId = widget.initialCategoryId ?? '';
    _loadCategories();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_locationCtrl.text.isEmpty) {
      final unit = context.read<AuthProvider>().me?.unit?.displayLabel;
      if (unit != null && unit.isNotEmpty) {
        _locationCtrl.text = unit;
      }
    }
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _locationCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCategories() async {
    try {
      final items = await ApiService.getCategories();
      if (mounted) {
        setState(() {
          _categories = items;
          if (_categoryId.isEmpty && items.isNotEmpty) {
            _categoryId = items.first.id;
          }
        });
      }
    } catch (_) {
      // ignore
    }
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final file = await _picker.pickImage(
        source: source,
        imageQuality: 80,
      );
      if (file == null) return;
      final bytes = await file.readAsBytes();
      if (mounted) {
        setState(() {
          _photo = file;
          _photoBytes = bytes;
          _error = null;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = 'Unable to access ${source == ImageSource.camera ? 'camera' : 'gallery'}: $err');
      }
    }
  }

  Future<void> _submit() async {
    final title = _titleCtrl.text.trim();
    final location = _locationCtrl.text.trim();
    final desc = _descCtrl.text.trim();

    if (_categoryId.isEmpty) {
      setState(() => _error = 'Select a service category.');
      return;
    }
    if (title.length < 5) {
      setState(() => _error = 'Issue title must be at least 5 characters.');
      return;
    }
    if (location.isEmpty) {
      setState(() => _error = 'Provide a location (flat or block area).');
      return;
    }
    if (desc.length < 10) {
      setState(
        () => _error = 'Please describe the issue in at least 10 characters.',
      );
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      final created = await ApiService.createComplaint(
        categoryId: _categoryId,
        title: title,
        description: desc,
        locationLabel: location,
        priority: _priority,
      );
      if (_photo != null && _photoBytes != null) {
        final mime = _photo!.name.toLowerCase().endsWith('.png')
            ? 'image/png'
            : _photo!.name.toLowerCase().endsWith('.webp')
                ? 'image/webp'
                : 'image/jpeg';
        await ApiService.uploadAttachment(
          complaintId: created.id,
          bytes: _photoBytes!,
          fileName: _photo!.name,
          mimeType: mime,
          attachmentType: 'issue_photo',
        );
      }
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
        widget.onSubmitted(created.id);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString());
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
    final priorities = [
      (ComplaintPriority.low, i18n.t('priorityLow')),
      (ComplaintPriority.medium, i18n.t('priorityMedium')),
      (ComplaintPriority.high, i18n.t('priorityHigh')),
      (ComplaintPriority.urgent, i18n.t('priorityUrgent')),
    ];

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            i18n.t('reportComplaintTitle'),
            style: const TextStyle(
              color: GlassColors.ink,
              fontSize: 20,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 14),
          _Label(i18n.t('serviceCategory')),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: _categories.map((cat) {
              final selected = _categoryId == cat.id;
              return InkWell(
                onTap: () => setState(() => _categoryId = cat.id),
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: selected ? GlassColors.leaf : GlassColors.glassHi,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(
                      color: selected ? GlassColors.leaf : GlassColors.edgeSoft,
                    ),
                  ),
                  child: Text(
                    cat.name,
                    style: TextStyle(
                      color: selected ? GlassColors.leafInk : GlassColors.ink2,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),
          _Label(i18n.t('issueTitle')),
          TextField(
            controller: _titleCtrl,
            style: const TextStyle(color: GlassColors.ink),
            decoration: const InputDecoration(
              hintText: 'Leaking pipe near bathroom sink',
            ),
          ),
          const SizedBox(height: 14),
          _Label(i18n.t('locationLabel')),
          TextField(
            controller: _locationCtrl,
            style: const TextStyle(color: GlassColors.ink),
            decoration: const InputDecoration(hintText: 'Block A - 304'),
          ),
          const SizedBox(height: 14),
          _Label(i18n.t('priorityLabel')),
          Row(
            children: priorities.map((item) {
              final selected = _priority == item.$1;
              return Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: InkWell(
                    onTap: () => setState(() => _priority = item.$1),
                    borderRadius: BorderRadius.circular(14),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 9),
                      decoration: BoxDecoration(
                        color:
                            selected ? GlassColors.sun : GlassColors.glassHi,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: selected
                              ? GlassColors.sun
                              : GlassColors.edgeSoft,
                        ),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        item.$2,
                        style: TextStyle(
                          color:
                              selected ? GlassColors.sunInk : GlassColors.ink2,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),
          _Label(i18n.t('descriptionLabel')),
          TextField(
            controller: _descCtrl,
            maxLines: 4,
            style: const TextStyle(color: GlassColors.ink),
            decoration: const InputDecoration(
              hintText: 'Describe the problem and access details...',
            ),
          ),
          const SizedBox(height: 14),
          _Label(i18n.t('attachPhoto')),
          if (_photo != null && _photoBytes != null)
            Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: GlassColors.edgeSoft),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                children: [
                  Image.memory(
                    _photoBytes!,
                    height: 170,
                    width: double.infinity,
                    fit: BoxFit.cover,
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            _photo!.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: GlassColors.ink2,
                              fontSize: 12,
                            ),
                          ),
                        ),
                        IconButton(
                          icon: const Icon(
                            Icons.delete_outline_rounded,
                            color: GlassColors.coral,
                            size: 18,
                          ),
                          onPressed: () => setState(() {
                            _photo = null;
                            _photoBytes = null;
                          }),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            )
          else
            Row(
              children: [
                Expanded(
                  child: GlassButton(
                    label: 'Take Photo',
                    onPressed: () => _pickPhoto(ImageSource.camera),
                    variant: GlassButtonVariant.sun,
                    icon: Icons.photo_camera_outlined,
                    compact: true,
                    expand: true,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: GlassButton(
                    label: 'Choose Photo',
                    onPressed: () => _pickPhoto(ImageSource.gallery),
                    variant: GlassButtonVariant.glass,
                    icon: Icons.photo_library_outlined,
                    compact: true,
                    expand: true,
                  ),
                ),
              ],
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
                : i18n.t('submitComplaintBtn'),
            onPressed: _submit,
            loading: _submitting,
            expand: true,
          ),
        ],
      ),
    );
  }
}

class _Label extends StatelessWidget {
  final String text;
  const _Label(this.text);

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
