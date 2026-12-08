import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:http/http.dart' as http;

import 'configuration.dart';

typedef QuillsIdentityProvider = Future<String?> Function();

class QuillsHttpException implements Exception {
  final int status;
  final String message;
  final String? code;
  const QuillsHttpException(this.status, this.message, [this.code]);

  @override
  String toString() => 'QuillsHttpException($status): $message';
}

/// Dart client for Kaneo's Quills AI Support Agent & widget API.
/// Keeps bearer tokens strictly in memory, solves SHA-256 PoW anti-spam challenges,
/// and revokes the active session server-side on `signOut()`.
class QuillsClient {
  final QuillsConfiguration configuration;
  final QuillsIdentityProvider? identityToken;
  final http.Client _http;
  String? _sessionToken;
  String? _anonymousToken;

  QuillsClient({
    required this.configuration,
    this.identityToken,
    http.Client? httpClient,
  }) : _http = httpClient ?? http.Client();

  Future<void> signOut() async {
    final active = _sessionToken;
    _sessionToken = null;
    _anonymousToken = null;
    if (active != null) {
      try {
        await _request('DELETE', '/widget/session', bearer: active);
      } catch (_) {
        // Best-effort remote session revoke; local tokens are already cleared.
      }
    }
  }

  Future<int> unreadCount() async {
    final res = await _call('GET', '/widget/unread');
    return (res['unreadCount'] as num?)?.toInt() ?? 0;
  }

  Future<Map<String, dynamic>> startConversation({
    required String content,
    String? subject,
    Map<String, String> metadata = const {},
    String? idempotencyKey,
  }) async {
    final merged = {...configuration.defaultMetadata, ...metadata};
    return _call(
      'POST',
      '/widget/conversations',
      body: {
        'content': content,
        if (subject != null) 'subject': subject,
        'idempotencyKey':
            idempotencyKey ?? 'msg-${DateTime.now().microsecondsSinceEpoch}',
        'attachmentIds': const <String>[],
        if (merged.isNotEmpty) 'metadata': merged,
      },
    );
  }

  Future<Map<String, dynamic>> sendMessage({
    required String conversationId,
    required String content,
    Map<String, String> metadata = const {},
    String? idempotencyKey,
  }) async {
    final merged = {...configuration.defaultMetadata, ...metadata};
    return _call(
      'POST',
      '/widget/conversations/${Uri.encodeComponent(conversationId)}/messages',
      body: {
        'content': content,
        'idempotencyKey':
            idempotencyKey ?? 'msg-${DateTime.now().microsecondsSinceEpoch}',
        'attachmentIds': const <String>[],
        if (merged.isNotEmpty) 'metadata': merged,
      },
    );
  }

  Future<Map<String, dynamic>> handoffConversation(String conversationId) =>
      _call(
        'POST',
        '/widget/conversations/${Uri.encodeComponent(conversationId)}/handoff',
      );

  Future<Map<String, dynamic>> askHelpCenter(String question) =>
      _call('POST', '/widget/kb-ask', body: {'question': question});

  Future<Map<String, dynamic>> helpCenterAnswer(String runId) =>
      _call('GET', '/widget/kb-ask/${Uri.encodeComponent(runId)}');

  Future<Map<String, dynamic>> teamPresence() =>
      _request('GET', '/widget/presence');

  Future<String> _ensureSession() async {
    if (_sessionToken != null) return _sessionToken!;
    final sso = identityToken != null ? await identityToken!() : null;
    if (sso != null && sso.isNotEmpty) {
      final res = await _request(
        'POST',
        '/widget/identify',
        body: {
          'ssoToken': sso,
          if (_anonymousToken != null) 'previousToken': _anonymousToken,
        },
        bearer: _anonymousToken,
      );
      _anonymousToken = null;
      _sessionToken = res['sessionToken'] as String;
      return _sessionToken!;
    }
    final anon = await _request('POST', '/widget/anonymous-session');
    final token = anon['sessionToken'] as String;
    _anonymousToken = token;
    _sessionToken = token;
    return token;
  }

  Future<Map<String, dynamic>> _call(
    String method,
    String route, {
    Map<String, dynamic>? body,
  }) async {
    final token = await _ensureSession();
    try {
      return await _request(method, route, body: body, bearer: token);
    } on QuillsHttpException catch (err) {
      if (err.status != 401) rethrow;
      _sessionToken = null;
      final fresh = await _ensureSession();
      return _request(method, route, body: body, bearer: fresh);
    }
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String route, {
    Map<String, dynamic>? body,
    String? bearer,
    Map<String, String> extraHeaders = const {},
    bool isChallengeRetry = false,
  }) async {
    final urlStr = configuration.baseUrl != null && route.startsWith('/widget/')
        ? '${configuration.webViewBaseUrl}${route.substring('/widget'.length)}'
        : '${configuration.apiBase}$route';
    final uri = Uri.parse(urlStr);
    final req = http.Request(method, uri);
    req.headers['accept'] = 'application/json';
    if (bearer != null) req.headers['authorization'] = 'Bearer $bearer';
    req.headers.addAll(extraHeaders);
    if (body != null) {
      req.headers['content-type'] = 'application/json; charset=utf-8';
      req.body = jsonEncode(body);
    }
    final streamed = await _http.send(req);
    final raw = await streamed.stream.bytesToString();
    Map<String, dynamic> parsed = <String, dynamic>{};
    if (raw.isNotEmpty) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) parsed = decoded;
      } catch (_) {
        parsed = <String, dynamic>{};
      }
    }

    if (streamed.statusCode < 200 || streamed.statusCode >= 300) {
      if (streamed.statusCode == 403 &&
          !isChallengeRetry &&
          route != '/widget/challenge' &&
          parsed['code'] == 'CHALLENGE_REQUIRED' &&
          parsed['provider'] == 'pow') {
        final ch = await _request(
          'POST',
          '/widget/challenge',
          isChallengeRetry: true,
        );
        final token = ch['token'] as String?;
        final diff = (ch['difficulty'] as num?)?.toInt();
        final nonce =
            token != null && diff != null ? _solvePow(token, diff) : null;
        if (nonce != null) {
          return _request(
            method,
            route,
            body: body,
            bearer: bearer,
            extraHeaders: {
              ...extraHeaders,
              'x-quills-challenge-provider': 'pow',
              'x-quills-challenge-token': token!,
              'x-quills-challenge-nonce': nonce,
            },
            isChallengeRetry: true,
          );
        }
      }
      throw QuillsHttpException(
        streamed.statusCode,
        (parsed['message'] as String?) ?? 'HTTP ${streamed.statusCode}',
        parsed['code'] as String?,
      );
    }
    return parsed;
  }

  String? _solvePow(String token, int difficulty) {
    if (difficulty < 1 || difficulty > 24) return null;
    for (var nonce = 0; nonce < 2000000; nonce++) {
      final digest = sha256.convert(utf8.encode('$token:$nonce')).bytes;
      if (_hasLeadingZeroBits(digest, difficulty)) return nonce.toString();
    }
    return null;
  }

  bool _hasLeadingZeroBits(List<int> bytes, int bits) {
    var remaining = bits;
    for (final byte in bytes) {
      if (remaining <= 0) return true;
      if (remaining >= 8) {
        if (byte != 0) return false;
        remaining -= 8;
      } else {
        final mask = (0xFF << (8 - remaining)) & 0xFF;
        return (byte & mask) == 0;
      }
    }
    return true;
  }
}
