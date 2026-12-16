import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import '../config/env.dart';
import '../models/api_models.dart';
import 'supabase_service.dart';

class ApiException implements Exception {
  final int statusCode;
  final String code;
  final String message;

  const ApiException({
    required this.statusCode,
    required this.code,
    required this.message,
  });

  @override
  String toString() => message;
}

class ApiService {
  static String _activeBase = AppEnv.apiBaseUrl;

  static Future<http.Response> _sendWithFallback(
    Future<http.Response> Function(String baseUrl) runner,
  ) async {
    try {
      return await runner(_activeBase).timeout(const Duration(seconds: 35));
    } catch (firstErr) {
      debugPrint('[CivicSolu API] Primary request to $_activeBase failed: $firstErr');
      final fallback = AppEnv.getEmulatorFallbackUrl(_activeBase);
      if (fallback == null) {
        rethrow;
      }
      try {
        final response =
            await runner(fallback).timeout(const Duration(seconds: 5));
        _activeBase = fallback;
        return response;
      } catch (fallbackErr) {
        debugPrint('[CivicSolu API] Fallback request to $fallback failed: $fallbackErr');
        throw ApiException(
          statusCode: 0,
          code: 'network_unreachable',
          message:
              'Cannot reach backend at $_activeBase. On a physical Android phone over USB, run: adb reverse tcp:8000 tcp:8000',
        );
      }
    }
  }

  static Map<String, String> _headers({
    required bool allowPublic,
    bool jsonContentType = true,
  }) {
    final token = SupabaseService.client?.auth.currentSession?.accessToken;
    if (token == null && !allowPublic) {
      throw const ApiException(
        statusCode: 401,
        code: 'unauthorized',
        message: 'Authentication required',
      );
    }
    return {
      if (token != null) 'Authorization': 'Bearer $token',
      if (jsonContentType) 'Content-Type': 'application/json',
    };
  }

  static dynamic _decodeOrThrow(http.Response response) {
    if (response.statusCode == 204) {
      return null;
    }
    dynamic payload;
    try {
      payload = jsonDecode(response.body);
    } catch (_) {
      payload = {};
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final errMap = payload is Map ? payload['error'] : null;
      throw ApiException(
        statusCode: response.statusCode,
        code: errMap is Map ? (errMap['code']?.toString() ?? 'request_failed') : 'request_failed',
        message: errMap is Map
            ? (errMap['message']?.toString() ?? 'Request failed')
            : 'Request failed',
      );
    }
    return payload;
  }

  static Future<List<ApartmentSummary>> getPublicApartments() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/public/apartments'),
        headers: _headers(allowPublic: true),
      ),
    );
    final data = _decodeOrThrow(res) as List<dynamic>;
    return data
        .map((e) => ApartmentSummary.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  static Future<List<CategorySummary>> getPublicCategories() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/public/categories'),
        headers: _headers(allowPublic: true),
      ),
    );
    final data = _decodeOrThrow(res) as List<dynamic>;
    return data
        .map((e) => CategorySummary.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  static Future<ProviderSignupResponse> registerProvider({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required String apartmentId,
    required List<String> categoryIds,
  }) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/auth/provider-signup'),
        headers: _headers(allowPublic: true),
        body: jsonEncode({
          'full_name': fullName,
          'email': email,
          'phone': phone,
          'password': password,
          'apartment_id': apartmentId,
          'category_ids': categoryIds,
        }),
      ),
    );
    return ProviderSignupResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<MeResponse> getMe() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/me'),
        headers: _headers(allowPublic: false),
      ),
    );
    return MeResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<List<CategorySummary>> getCategories() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/categories'),
        headers: _headers(allowPublic: false),
      ),
    );
    final data = _decodeOrThrow(res) as List<dynamic>;
    return data
        .map((e) => CategorySummary.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  static Future<ComplaintDetail> createComplaint({
    required String categoryId,
    required String title,
    required String description,
    required String locationLabel,
    required ComplaintPriority priority,
  }) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints'),
        headers: _headers(allowPublic: false),
        body: jsonEncode({
          'category_id': categoryId,
          'title': title,
          'description': description,
          'location_label': locationLabel,
          'priority': priorityToApi(priority),
        }),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<PaginatedResponse<ComplaintSummary>> getMyComplaints({
    ComplaintStatus? status,
  }) async {
    final params = {
      'page': '1',
      'page_size': '30',
      if (status != null) 'status': statusToApi(status),
    };
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/complaints/me').replace(queryParameters: params),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      ComplaintSummary.fromJson,
    );
  }

  static Future<PaginatedResponse<ComplaintSummary>> getApartmentComplaints({
    ComplaintStatus? status,
  }) async {
    final params = {
      'page': '1',
      'page_size': '40',
      if (status != null) 'status': statusToApi(status),
    };
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/complaints/apartment').replace(queryParameters: params),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      ComplaintSummary.fromJson,
    );
  }

  static Future<ComplaintDetail> getComplaintDetail(String id) async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/complaints/$id'),
        headers: _headers(allowPublic: false),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<AttachmentItem> uploadAttachment({
    required String complaintId,
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
    required String attachmentType,
  }) async {
    final headers = _headers(allowPublic: false, jsonContentType: false);
    final req = http.MultipartRequest(
      'POST',
      Uri.parse('$_activeBase/complaints/$complaintId/attachments'),
    );
    req.headers.addAll(headers);
    req.fields['attachment_type'] = attachmentType;
    req.files.add(
      http.MultipartFile.fromBytes(
        'file',
        bytes,
        filename: fileName,
        contentType: MediaType.parse(mimeType),
      ),
    );
    final streamed = await req.send();
    final res = await http.Response.fromStream(streamed);
    return AttachmentItem.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<MeTooResponse> toggleMeToo(String complaintId) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$complaintId/me-too'),
        headers: _headers(allowPublic: false),
      ),
    );
    return MeTooResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<ComplaintDetail> confirmComplaint(String complaintId) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$complaintId/confirm'),
        headers: _headers(allowPublic: false),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<ComplaintDetail> reopenComplaint({
    required String complaintId,
    required String reason,
    bool reassign = false,
  }) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$complaintId/reopen'),
        headers: _headers(allowPublic: false),
        body: jsonEncode({
          'reason': reason,
          'reassign': reassign,
        }),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<ComplaintFeedbackItem> submitFeedback({
    required String complaintId,
    required int rating,
    required String comment,
  }) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$complaintId/feedback'),
        headers: _headers(allowPublic: false),
        body: jsonEncode({
          'rating': rating,
          'comment': comment,
        }),
      ),
    );
    return ComplaintFeedbackItem.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<PaginatedResponse<ComplaintSummary>> getProviderAvailable({
    String? categoryId,
  }) async {
    final params = {
      'page': '1',
      'page_size': '25',
      if (categoryId != null && categoryId.isNotEmpty) 'category_id': categoryId,
    };
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/provider/available').replace(queryParameters: params),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      ComplaintSummary.fromJson,
    );
  }

  static Future<PaginatedResponse<ComplaintSummary>> getProviderTasks({
    ComplaintStatus? status,
  }) async {
    final params = {
      'page': '1',
      'page_size': '30',
      if (status != null) 'status': statusToApi(status),
    };
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/provider/tasks').replace(queryParameters: params),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      ComplaintSummary.fromJson,
    );
  }

  static Future<ComplaintDetail> acceptComplaint(String id) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$id/accept'),
        headers: _headers(allowPublic: false),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<ComplaintDetail> startComplaint(String id) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$id/start'),
        headers: _headers(allowPublic: false),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<ComplaintDetail> completeComplaint({
    required String id,
    required String completionNotes,
  }) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/complaints/$id/complete'),
        headers: _headers(allowPublic: false),
        body: jsonEncode({'completion_notes': completionNotes}),
      ),
    );
    return ComplaintDetail.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<PaginatedResponse<ComplaintFeedbackItem>>
      getProviderFeedback() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/provider/feedback'),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      ComplaintFeedbackItem.fromJson,
    );
  }

  static Future<PaginatedResponse<NotificationItem>> getNotifications() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/notifications?page=1&page_size=30'),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      NotificationItem.fromJson,
    );
  }

  static Future<NotificationItem> markNotificationRead(String id) async {
    final res = await _sendWithFallback(
      (base) => http.patch(
        Uri.parse('$base/notifications/$id/read'),
        headers: _headers(allowPublic: false),
      ),
    );
    return NotificationItem.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
    );
  }

  static Future<PaginatedResponse<AnnouncementItem>> getAnnouncements() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/announcements?page=1&page_size=20'),
        headers: _headers(allowPublic: false),
      ),
    );
    return PaginatedResponse.fromJson(
      Map<String, dynamic>.from(_decodeOrThrow(res) as Map),
      AnnouncementItem.fromJson,
    );
  }

  static Future<List<PreventiveScheduleItem>> getMaintenanceSchedules() async {
    final res = await _sendWithFallback(
      (base) => http.get(
        Uri.parse('$base/maintenance/schedules'),
        headers: _headers(allowPublic: false),
      ),
    );
    final data = _decodeOrThrow(res) as List<dynamic>;
    return data
        .map((e) =>
            PreventiveScheduleItem.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  static Future<void> registerPushToken({
    required String token,
    required String platform,
    required String deviceLabel,
  }) async {
    final res = await _sendWithFallback(
      (base) => http.post(
        Uri.parse('$base/me/push-tokens'),
        headers: _headers(allowPublic: false),
        body: jsonEncode({
          'token': token,
          'platform': platform,
          'device_label': deviceLabel,
        }),
      ),
    );
    _decodeOrThrow(res);
  }
}
