enum AppRole { resident, serviceProvider, apartmentManager, superAdmin }

enum ComplaintPriority { low, medium, high, urgent }

enum ComplaintStatus { pending, accepted, inProgress, completed }

AppRole parseAppRole(String? value) {
  switch (value) {
    case 'service_provider':
      return AppRole.serviceProvider;
    case 'apartment_manager':
    case 'admin':
      return AppRole.apartmentManager;
    case 'super_admin':
      return AppRole.superAdmin;
    default:
      return AppRole.resident;
  }
}

ComplaintPriority parsePriority(String? value) {
  switch (value) {
    case 'low':
      return ComplaintPriority.low;
    case 'high':
      return ComplaintPriority.high;
    case 'urgent':
      return ComplaintPriority.urgent;
    default:
      return ComplaintPriority.medium;
  }
}

String priorityToApi(ComplaintPriority priority) => priority.name;

ComplaintStatus parseStatus(String? value) {
  switch (value) {
    case 'accepted':
      return ComplaintStatus.accepted;
    case 'in_progress':
      return ComplaintStatus.inProgress;
    case 'completed':
      return ComplaintStatus.completed;
    default:
      return ComplaintStatus.pending;
  }
}

String statusToApi(ComplaintStatus status) {
  switch (status) {
    case ComplaintStatus.accepted:
      return 'accepted';
    case ComplaintStatus.inProgress:
      return 'in_progress';
    case ComplaintStatus.completed:
      return 'completed';
    case ComplaintStatus.pending:
      return 'pending';
  }
}

class PaginatedResponse<T> {
  final List<T> items;
  final int total;
  final int page;
  final int pageSize;
  final bool hasMore;

  const PaginatedResponse({
    required this.items,
    required this.total,
    required this.page,
    required this.pageSize,
    required this.hasMore,
  });

  factory PaginatedResponse.fromJson(
    Map<String, dynamic> json,
    T Function(Map<String, dynamic>) itemParser,
  ) {
    final rawItems = (json['items'] as List<dynamic>? ?? []);
    return PaginatedResponse<T>(
      items: rawItems
          .map((e) => itemParser(Map<String, dynamic>.from(e as Map)))
          .toList(),
      total: (json['total'] as num?)?.toInt() ?? 0,
      page: (json['page'] as num?)?.toInt() ?? 1,
      pageSize: (json['page_size'] as num?)?.toInt() ?? 20,
      hasMore: json['has_more'] as bool? ?? false,
    );
  }
}

class ApartmentSummary {
  final String id;
  final String name;
  final String code;
  final String address;
  final String city;

  const ApartmentSummary({
    required this.id,
    required this.name,
    required this.code,
    required this.address,
    required this.city,
  });

  factory ApartmentSummary.fromJson(Map<String, dynamic> json) {
    return ApartmentSummary(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      code: json['code'] as String? ?? '',
      address: json['address'] as String? ?? '',
      city: json['city'] as String? ?? '',
    );
  }
}

class UnitSummary {
  final String id;
  final String blockId;
  final String blockName;
  final String unitNumber;
  final String floor;

  const UnitSummary({
    required this.id,
    required this.blockId,
    required this.blockName,
    required this.unitNumber,
    required this.floor,
  });

  String get displayLabel => '$blockName - $unitNumber';

  factory UnitSummary.fromJson(Map<String, dynamic> json) {
    return UnitSummary(
      id: json['id'] as String? ?? '',
      blockId: json['block_id'] as String? ?? '',
      blockName: json['block_name'] as String? ?? '',
      unitNumber: json['unit_number'] as String? ?? '',
      floor: json['floor'] as String? ?? '',
    );
  }
}

class CategorySummary {
  final String id;
  final String slug;
  final String name;
  final String description;
  final String iconName;
  final bool isActive;
  final int sortOrder;

  const CategorySummary({
    required this.id,
    required this.slug,
    required this.name,
    required this.description,
    required this.iconName,
    required this.isActive,
    required this.sortOrder,
  });

  factory CategorySummary.fromJson(Map<String, dynamic> json) {
    return CategorySummary(
      id: json['id'] as String? ?? '',
      slug: json['slug'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      iconName: json['icon_name'] as String? ?? '',
      isActive: json['is_active'] as bool? ?? true,
      sortOrder: (json['sort_order'] as num?)?.toInt() ?? 0,
    );
  }
}

class MeResponse {
  final String id;
  final String email;
  final String fullName;
  final String phone;
  final AppRole role;
  final bool isActive;
  final ApartmentSummary apartment;
  final UnitSummary? unit;
  final String? verificationStatus;
  final String? approvalStatus;
  final bool? isAvailable;
  final List<CategorySummary> eligibleCategories;
  final double? averageRating;
  final int ratingCount;

  const MeResponse({
    required this.id,
    required this.email,
    required this.fullName,
    required this.phone,
    required this.role,
    required this.isActive,
    required this.apartment,
    this.unit,
    this.verificationStatus,
    this.approvalStatus,
    this.isAvailable,
    required this.eligibleCategories,
    this.averageRating,
    this.ratingCount = 0,
  });

  factory MeResponse.fromJson(Map<String, dynamic> json) {
    final rawCategories = (json['eligible_categories'] as List<dynamic>? ?? []);
    return MeResponse(
      id: json['id'] as String? ?? '',
      email: json['email'] as String? ?? '',
      fullName: json['full_name'] as String? ?? '',
      phone: json['phone'] as String? ?? '',
      role: parseAppRole(json['role'] as String?),
      isActive: json['is_active'] as bool? ?? true,
      apartment: ApartmentSummary.fromJson(
        Map<String, dynamic>.from(json['apartment'] as Map? ?? {}),
      ),
      unit: json['unit'] is Map
          ? UnitSummary.fromJson(Map<String, dynamic>.from(json['unit'] as Map))
          : null,
      verificationStatus: json['verification_status'] as String?,
      approvalStatus: json['approval_status'] as String?,
      isAvailable: json['is_available'] as bool?,
      eligibleCategories: rawCategories
          .map((e) =>
              CategorySummary.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
      averageRating: (json['average_rating'] as num?)?.toDouble(),
      ratingCount: (json['rating_count'] as num?)?.toInt() ?? 0,
    );
  }
}

class StatusHistoryItem {
  final String id;
  final ComplaintStatus? oldStatus;
  final ComplaintStatus newStatus;
  final String actorId;
  final String actorName;
  final AppRole actorRole;
  final String? remarks;
  final String createdAt;

  const StatusHistoryItem({
    required this.id,
    this.oldStatus,
    required this.newStatus,
    required this.actorId,
    required this.actorName,
    required this.actorRole,
    this.remarks,
    required this.createdAt,
  });

  factory StatusHistoryItem.fromJson(Map<String, dynamic> json) {
    return StatusHistoryItem(
      id: json['id'] as String? ?? '',
      oldStatus: json['old_status'] != null
          ? parseStatus(json['old_status'] as String?)
          : null,
      newStatus: parseStatus(json['new_status'] as String?),
      actorId: json['actor_id'] as String? ?? '',
      actorName: json['actor_name'] as String? ?? '',
      actorRole: parseAppRole(json['actor_role'] as String?),
      remarks: json['remarks'] as String?,
      createdAt: json['created_at'] as String? ?? '',
    );
  }
}

class AttachmentItem {
  final String id;
  final String complaintId;
  final String uploadedBy;
  final String attachmentType;
  final String mimeType;
  final int byteSize;
  final String? signedUrl;
  final String createdAt;

  const AttachmentItem({
    required this.id,
    required this.complaintId,
    required this.uploadedBy,
    required this.attachmentType,
    required this.mimeType,
    required this.byteSize,
    this.signedUrl,
    required this.createdAt,
  });

  factory AttachmentItem.fromJson(Map<String, dynamic> json) {
    return AttachmentItem(
      id: json['id'] as String? ?? '',
      complaintId: json['complaint_id'] as String? ?? '',
      uploadedBy: json['uploaded_by'] as String? ?? '',
      attachmentType: json['attachment_type'] as String? ?? 'issue_photo',
      mimeType: json['mime_type'] as String? ?? 'image/jpeg',
      byteSize: (json['byte_size'] as num?)?.toInt() ?? 0,
      signedUrl: json['signed_url'] as String?,
      createdAt: json['created_at'] as String? ?? '',
    );
  }
}

class ComplaintFeedbackItem {
  final String id;
  final String complaintId;
  final String residentId;
  final String residentName;
  final String providerId;
  final String providerName;
  final int rating;
  final String comment;
  final String createdAt;

  const ComplaintFeedbackItem({
    required this.id,
    required this.complaintId,
    required this.residentId,
    required this.residentName,
    required this.providerId,
    required this.providerName,
    required this.rating,
    required this.comment,
    required this.createdAt,
  });

  factory ComplaintFeedbackItem.fromJson(Map<String, dynamic> json) {
    return ComplaintFeedbackItem(
      id: json['id'] as String? ?? '',
      complaintId: json['complaint_id'] as String? ?? '',
      residentId: json['resident_id'] as String? ?? '',
      residentName: json['resident_name'] as String? ?? '',
      providerId: json['provider_id'] as String? ?? '',
      providerName: json['provider_name'] as String? ?? '',
      rating: (json['rating'] as num?)?.toInt() ?? 0,
      comment: json['comment'] as String? ?? '',
      createdAt: json['created_at'] as String? ?? '',
    );
  }
}

class ComplaintSummary {
  final String id;
  final String complaintCode;
  final String apartmentId;
  final String categoryId;
  final String categoryName;
  final String categorySlug;
  final String title;
  final String description;
  final String locationLabel;
  final ComplaintPriority priority;
  final ComplaintStatus status;
  final String? assignedProviderId;
  final String? assignedProviderName;
  final String? residentName;
  final String? unitNumber;
  final int meTooCount;
  final bool hasMeToo;
  final String? residentConfirmedAt;
  final int reopenCount;
  final String? lastReopenedAt;
  final String? escalatedAt;
  final bool isPreventive;
  final String? scheduleId;
  final bool? isOwnComplaint;
  final String createdAt;
  final String? acceptedAt;
  final String? startedAt;
  final String? completedAt;
  final String updatedAt;

  const ComplaintSummary({
    required this.id,
    required this.complaintCode,
    required this.apartmentId,
    required this.categoryId,
    required this.categoryName,
    required this.categorySlug,
    required this.title,
    required this.description,
    required this.locationLabel,
    required this.priority,
    required this.status,
    this.assignedProviderId,
    this.assignedProviderName,
    this.residentName,
    this.unitNumber,
    this.meTooCount = 1,
    this.hasMeToo = false,
    this.residentConfirmedAt,
    this.reopenCount = 0,
    this.lastReopenedAt,
    this.escalatedAt,
    this.isPreventive = false,
    this.scheduleId,
    this.isOwnComplaint,
    required this.createdAt,
    this.acceptedAt,
    this.startedAt,
    this.completedAt,
    required this.updatedAt,
  });

  factory ComplaintSummary.fromJson(Map<String, dynamic> json) {
    return ComplaintSummary(
      id: json['id'] as String? ?? '',
      complaintCode: json['complaint_code'] as String? ?? '',
      apartmentId: json['apartment_id'] as String? ?? '',
      categoryId: json['category_id'] as String? ?? '',
      categoryName: json['category_name'] as String? ?? '',
      categorySlug: json['category_slug'] as String? ?? '',
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      locationLabel: json['location_label'] as String? ?? '',
      priority: parsePriority(json['priority'] as String?),
      status: parseStatus(json['status'] as String?),
      assignedProviderId: json['assigned_provider_id'] as String?,
      assignedProviderName: json['assigned_provider_name'] as String?,
      residentName: json['resident_name'] as String?,
      unitNumber: json['unit_number'] as String?,
      meTooCount: (json['me_too_count'] as num?)?.toInt() ?? 1,
      hasMeToo: json['has_me_too'] as bool? ?? false,
      residentConfirmedAt: json['resident_confirmed_at'] as String?,
      reopenCount: (json['reopen_count'] as num?)?.toInt() ?? 0,
      lastReopenedAt: json['last_reopened_at'] as String?,
      escalatedAt: json['escalated_at'] as String?,
      isPreventive: json['is_preventive'] as bool? ?? false,
      scheduleId: json['schedule_id'] as String?,
      isOwnComplaint: json['is_own_complaint'] as bool?,
      createdAt: json['created_at'] as String? ?? '',
      acceptedAt: json['accepted_at'] as String?,
      startedAt: json['started_at'] as String?,
      completedAt: json['completed_at'] as String?,
      updatedAt: json['updated_at'] as String? ?? '',
    );
  }
}

class ComplaintDetail extends ComplaintSummary {
  final String? completionNotes;
  final String? providerFullName;
  final String? providerPhone;
  final List<StatusHistoryItem> history;
  final List<AttachmentItem> attachments;
  final ComplaintFeedbackItem? feedback;

  const ComplaintDetail({
    required super.id,
    required super.complaintCode,
    required super.apartmentId,
    required super.categoryId,
    required super.categoryName,
    required super.categorySlug,
    required super.title,
    required super.description,
    required super.locationLabel,
    required super.priority,
    required super.status,
    super.assignedProviderId,
    super.assignedProviderName,
    super.residentName,
    super.unitNumber,
    super.meTooCount,
    super.hasMeToo,
    super.residentConfirmedAt,
    super.reopenCount,
    super.lastReopenedAt,
    super.escalatedAt,
    super.isPreventive,
    super.scheduleId,
    super.isOwnComplaint,
    required super.createdAt,
    super.acceptedAt,
    super.startedAt,
    super.completedAt,
    required super.updatedAt,
    this.completionNotes,
    this.providerFullName,
    this.providerPhone,
    this.history = const [],
    this.attachments = const [],
    this.feedback,
  });

  factory ComplaintDetail.fromJson(Map<String, dynamic> json) {
    final base = ComplaintSummary.fromJson(json);
    final providerMap = json['assigned_provider'] is Map
        ? Map<String, dynamic>.from(json['assigned_provider'] as Map)
        : null;
    final rawHistory = (json['history'] as List<dynamic>? ?? []);
    final rawAttachments = (json['attachments'] as List<dynamic>? ?? []);
    return ComplaintDetail(
      id: base.id,
      complaintCode: base.complaintCode,
      apartmentId: base.apartmentId,
      categoryId: base.categoryId,
      categoryName: base.categoryName,
      categorySlug: base.categorySlug,
      title: base.title,
      description: base.description,
      locationLabel: base.locationLabel,
      priority: base.priority,
      status: base.status,
      assignedProviderId: base.assignedProviderId,
      assignedProviderName: base.assignedProviderName,
      residentName: base.residentName,
      unitNumber: base.unitNumber,
      meTooCount: base.meTooCount,
      hasMeToo: base.hasMeToo,
      residentConfirmedAt: base.residentConfirmedAt,
      reopenCount: base.reopenCount,
      lastReopenedAt: base.lastReopenedAt,
      escalatedAt: base.escalatedAt,
      isPreventive: base.isPreventive,
      scheduleId: base.scheduleId,
      isOwnComplaint: base.isOwnComplaint,
      createdAt: base.createdAt,
      acceptedAt: base.acceptedAt,
      startedAt: base.startedAt,
      completedAt: base.completedAt,
      updatedAt: base.updatedAt,
      completionNotes: json['completion_notes'] as String?,
      providerFullName: providerMap?['full_name'] as String?,
      providerPhone: providerMap?['phone'] as String?,
      history: rawHistory
          .map((e) =>
              StatusHistoryItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
      attachments: rawAttachments
          .map((e) =>
              AttachmentItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
      feedback: json['feedback'] is Map
          ? ComplaintFeedbackItem.fromJson(
              Map<String, dynamic>.from(json['feedback'] as Map),
            )
          : null,
    );
  }
}

class NotificationItem {
  final String id;
  final String recipientId;
  final String? complaintId;
  final String eventType;
  final String title;
  final String message;
  final bool isRead;
  final String? readAt;
  final String createdAt;

  const NotificationItem({
    required this.id,
    required this.recipientId,
    this.complaintId,
    required this.eventType,
    required this.title,
    required this.message,
    required this.isRead,
    this.readAt,
    required this.createdAt,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: json['id'] as String? ?? '',
      recipientId: json['recipient_id'] as String? ?? '',
      complaintId: json['complaint_id'] as String?,
      eventType: json['event_type'] as String? ?? '',
      title: json['title'] as String? ?? '',
      message: json['message'] as String? ?? '',
      isRead: json['is_read'] as bool? ?? false,
      readAt: json['read_at'] as String?,
      createdAt: json['created_at'] as String? ?? '',
    );
  }
}

class AnnouncementItem {
  final String id;
  final String apartmentId;
  final String authorId;
  final String authorName;
  final String title;
  final String content;
  final bool isPinned;
  final String publishedAt;
  final String? expiresAt;

  const AnnouncementItem({
    required this.id,
    required this.apartmentId,
    required this.authorId,
    required this.authorName,
    required this.title,
    required this.content,
    required this.isPinned,
    required this.publishedAt,
    this.expiresAt,
  });

  factory AnnouncementItem.fromJson(Map<String, dynamic> json) {
    return AnnouncementItem(
      id: json['id'] as String? ?? '',
      apartmentId: json['apartment_id'] as String? ?? '',
      authorId: json['author_id'] as String? ?? '',
      authorName: json['author_name'] as String? ?? '',
      title: json['title'] as String? ?? '',
      content: json['content'] as String? ?? '',
      isPinned: json['is_pinned'] as bool? ?? false,
      publishedAt: json['published_at'] as String? ?? '',
      expiresAt: json['expires_at'] as String?,
    );
  }
}

class PreventiveScheduleItem {
  final String id;
  final String apartmentId;
  final String categoryId;
  final String categoryName;
  final String title;
  final String description;
  final String locationLabel;
  final ComplaintPriority priority;
  final String frequency;
  final int intervalDays;
  final String nextRunAt;
  final String? lastRunAt;
  final bool isActive;
  final String createdBy;
  final String createdAt;

  const PreventiveScheduleItem({
    required this.id,
    required this.apartmentId,
    required this.categoryId,
    required this.categoryName,
    required this.title,
    required this.description,
    required this.locationLabel,
    required this.priority,
    required this.frequency,
    required this.intervalDays,
    required this.nextRunAt,
    this.lastRunAt,
    required this.isActive,
    required this.createdBy,
    required this.createdAt,
  });

  factory PreventiveScheduleItem.fromJson(Map<String, dynamic> json) {
    return PreventiveScheduleItem(
      id: json['id'] as String? ?? '',
      apartmentId: json['apartment_id'] as String? ?? '',
      categoryId: json['category_id'] as String? ?? '',
      categoryName: json['category_name'] as String? ?? '',
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      locationLabel: json['location_label'] as String? ?? '',
      priority: parsePriority(json['priority'] as String?),
      frequency: json['frequency'] as String? ?? 'monthly',
      intervalDays: (json['interval_days'] as num?)?.toInt() ?? 30,
      nextRunAt: json['next_run_at'] as String? ?? '',
      lastRunAt: json['last_run_at'] as String?,
      isActive: json['is_active'] as bool? ?? true,
      createdBy: json['created_by'] as String? ?? '',
      createdAt: json['created_at'] as String? ?? '',
    );
  }
}

class ProviderSignupResponse {
  final String userId;
  final String email;
  final String fullName;
  final String approvalStatus;
  final String message;

  const ProviderSignupResponse({
    required this.userId,
    required this.email,
    required this.fullName,
    required this.approvalStatus,
    required this.message,
  });

  factory ProviderSignupResponse.fromJson(Map<String, dynamic> json) {
    return ProviderSignupResponse(
      userId: json['user_id'] as String? ?? '',
      email: json['email'] as String? ?? '',
      fullName: json['full_name'] as String? ?? '',
      approvalStatus: json['approval_status'] as String? ?? 'pending',
      message: json['message'] as String? ?? '',
    );
  }
}

class MeTooResponse {
  final String complaintId;
  final int meTooCount;
  final bool hasMeToo;

  const MeTooResponse({
    required this.complaintId,
    required this.meTooCount,
    required this.hasMeToo,
  });

  factory MeTooResponse.fromJson(Map<String, dynamic> json) {
    return MeTooResponse(
      complaintId: json['complaint_id'] as String? ?? '',
      meTooCount: (json['me_too_count'] as num?)?.toInt() ?? 1,
      hasMeToo: json['has_me_too'] as bool? ?? false,
    );
  }
}
