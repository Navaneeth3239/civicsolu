import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../models/api_models.dart';
import '../../providers/i18n_provider.dart';
import '../../providers/sync_provider.dart';
import '../../services/api_service.dart';
import '../../theme/glass_theme.dart';
import '../../utils/formatters.dart';
import '../../widgets/glass_button.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/state_views.dart';
import '../../widgets/status_badges.dart';

class ProviderTaskDetailScreen extends StatefulWidget {
  final String complaintId;

  const ProviderTaskDetailScreen({super.key, required this.complaintId});

  @override
  State<ProviderTaskDetailScreen> createState() =>
      _ProviderTaskDetailScreenState();
}

class _ProviderTaskDetailScreenState extends State<ProviderTaskDetailScreen> {
  final _notesCtrl = TextEditingController();
  final _picker = ImagePicker();

  ComplaintDetail? _detail;
  XFile? _photo;
  Uint8List? _photoBytes;
  bool _loading = true;
  bool _busy = false;
  String? _error;
  String? _actionError;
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

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final detail = await ApiService.getComplaintDetail(widget.complaintId);
      if (mounted) {
        setState(() {
          _detail = detail;
          _loading = false;
          _error = null;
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
          _actionError = null;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() => _actionError = 'Unable to access ${source == ImageSource.camera ? 'camera' : 'gallery'}: $err');
      }
    }
  }

  Future<void> _runAction(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _actionError = null;
    });
    try {
      await action();
      if (mounted) {
        context.read<SyncProvider>().bumpDataVersion();
      }
      await _load();
    } catch (err) {
      if (mounted) {
        setState(() => _actionError = err.toString());
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final i18n = context.watch<I18nProvider>();
    if (_loading) {
      return LoadingCard(label: i18n.t('loading'));
    }
    if (_error != null || _detail == null) {
      return ErrorCard(
        message: _error ?? 'Unable to load task details.',
        retryLabel: i18n.t('retry'),
        onRetry: _load,
      );
    }

    final c = _detail!;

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
                    c.complaintCode,
                    style: const TextStyle(
                      color: GlassColors.ink2,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  StatusBadge(status: c.status),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                c.title,
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                c.description,
                style: const TextStyle(color: GlassColors.ink2, fontSize: 14),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  if (c.categoryName.isNotEmpty)
                    Container(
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
                        c.categoryName,
                        style: const TextStyle(
                          color: GlassColors.ink,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  PriorityBadge(priority: c.priority),
                ],
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.only(top: 10),
                decoration: const BoxDecoration(
                  border: Border(top: BorderSide(color: Color(0x33FFFFFF))),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.location_on_outlined,
                      size: 15,
                      color: GlassColors.leaf,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        c.locationLabel,
                        style: const TextStyle(
                          color: GlassColors.ink,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    Text(
                      formatRelativeDate(c.createdAt),
                      style: const TextStyle(
                        color: GlassColors.inkMuted,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (c.status == ComplaintStatus.pending) ...[
          const SizedBox(height: 12),
          GlassCard(
            highlighted: true,
            child: GlassButton(
              label: i18n.t('acceptBtn'),
              loading: _busy,
              expand: true,
              onPressed: () => _runAction(() => ApiService.acceptComplaint(c.id)),
            ),
          ),
        ],
        if (c.status == ComplaintStatus.accepted) ...[
          const SizedBox(height: 12),
          GlassCard(
            highlighted: true,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    i18n.t('readyToBeginWork'),
                    style: const TextStyle(
                      color: GlassColors.ink,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                GlassButton(
                  label: i18n.t('startWorkBtn'),
                  icon: Icons.play_arrow_rounded,
                  loading: _busy,
                  compact: true,
                  onPressed: () =>
                      _runAction(() => ApiService.startComplaint(c.id)),
                ),
              ],
            ),
          ),
        ],
        if (c.status == ComplaintStatus.accepted ||
            c.status == ComplaintStatus.inProgress) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('completeServiceRequest'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _notesCtrl,
                  maxLines: 3,
                  style: const TextStyle(color: GlassColors.ink),
                  decoration: const InputDecoration(
                    hintText:
                        'Summarize work completed, parts replaced, and verification...',
                  ),
                ),
                const SizedBox(height: 10),
                if (_photo != null && _photoBytes != null)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: Column(
                      children: [
                        Image.memory(
                          _photoBytes!,
                          height: 150,
                          width: double.infinity,
                          fit: BoxFit.cover,
                        ),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Padding(
                                padding: const EdgeInsets.only(left: 8),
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
                            ),
                            IconButton(
                              onPressed: () => setState(() {
                                _photo = null;
                                _photoBytes = null;
                              }),
                              icon: const Icon(
                                Icons.delete_outline_rounded,
                                color: GlassColors.coral,
                                size: 18,
                              ),
                            ),
                          ],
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
                if (_actionError != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    _actionError!,
                    style: const TextStyle(
                      color: GlassColors.coral,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                GlassButton(
                  label: i18n.t('markCompletedBtn'),
                  variant: GlassButtonVariant.leaf,
                  icon: Icons.check_circle_outline_rounded,
                  loading: _busy,
                  expand: true,
                  onPressed: () {
                    if (_notesCtrl.text.trim().length < 5) {
                      setState(() => _actionError =
                          'Enter at least 5 characters of completion notes.');
                      return;
                    }
                    _runAction(() async {
                      if (_photo != null && _photoBytes != null) {
                        final mime = _photo!.name.toLowerCase().endsWith('.png')
                            ? 'image/png'
                            : _photo!.name.toLowerCase().endsWith('.webp')
                                ? 'image/webp'
                                : 'image/jpeg';
                        await ApiService.uploadAttachment(
                          complaintId: c.id,
                          bytes: _photoBytes!,
                          fileName: _photo!.name,
                          mimeType: mime,
                          attachmentType: 'completion_photo',
                        );
                      }
                      await ApiService.completeComplaint(
                        id: c.id,
                        completionNotes: _notesCtrl.text.trim(),
                      );
                      _notesCtrl.clear();
                      _photo = null;
                      _photoBytes = null;
                    });
                  },
                ),
              ],
            ),
          ),
        ],
        if (c.status == ComplaintStatus.completed &&
            c.completionNotes != null &&
            c.completionNotes!.isNotEmpty) ...[
          const SizedBox(height: 12),
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  i18n.t('completionNoteLabel'),
                  style: const TextStyle(
                    color: GlassColors.ink,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  c.completionNotes!,
                  style: const TextStyle(color: GlassColors.ink2, fontSize: 14),
                ),
                if (c.feedback != null) ...[
                  const SizedBox(height: 10),
                  RatingStars(value: c.feedback!.rating, size: 18),
                  if (c.feedback!.comment.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      c.feedback!.comment,
                      style: const TextStyle(
                        color: GlassColors.ink,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ],
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                i18n.t('statusTimelineTitle'),
                style: const TextStyle(
                  color: GlassColors.ink,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              ...c.history.asMap().entries.map((entry) {
                final h = entry.value;
                final isLast = entry.key == c.history.length - 1;
                final label = h.oldStatus != null
                    ? '${statusToApi(h.oldStatus!)} → ${statusToApi(h.newStatus)}'
                    : statusToApi(h.newStatus);
                return IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SizedBox(
                        width: 18,
                        child: Column(
                          children: [
                            Container(
                              width: 10,
                              height: 10,
                              margin: const EdgeInsets.only(top: 4),
                              decoration: const BoxDecoration(
                                color: GlassColors.leaf,
                                shape: BoxShape.circle,
                              ),
                            ),
                            if (!isLast)
                              Expanded(
                                child: Container(
                                  width: 2,
                                  color: const Color(0x3DFFFFFF),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.only(bottom: 14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                label,
                                style: const TextStyle(
                                  color: GlassColors.ink,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              if (h.remarks != null && h.remarks!.isNotEmpty)
                                Text(
                                  h.remarks!,
                                  style: const TextStyle(
                                    color: GlassColors.ink2,
                                    fontSize: 12,
                                  ),
                                ),
                              Text(
                                formatRelativeDate(h.createdAt),
                                style: const TextStyle(
                                  color: GlassColors.inkMuted,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ],
          ),
        ),
      ],
    );
  }
}
