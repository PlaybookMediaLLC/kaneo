enum QuillsMode { full, support }

class QuillsConfiguration {
  final Uri instanceUrl;
  final String workspace;
  final Uri? baseUrl;
  final String? locale;
  final QuillsMode mode;
  final Map<String, String> defaultMetadata;

  QuillsConfiguration({
    required this.instanceUrl,
    required this.workspace,
    this.baseUrl,
    this.locale,
    this.mode = QuillsMode.support,
    this.defaultMetadata = const {},
  }) {
    if (instanceUrl.scheme != 'https' && instanceUrl.scheme != 'http') {
      throw ArgumentError('instanceUrl must be an http(s) URL');
    }
    if (baseUrl != null &&
        baseUrl!.scheme != 'https' &&
        baseUrl!.scheme != 'http') {
      throw ArgumentError('baseUrl must be an http(s) URL');
    }
    if (!RegExp(r'^[A-Za-z0-9_-]{1,200}$').hasMatch(workspace)) {
      throw ArgumentError('workspace must be a valid workspace ID or slug');
    }
  }

  String get _cleanOrigin =>
      instanceUrl.toString().replaceAll(RegExp(r'/+$'), '');

  String get apiBase =>
      '$_cleanOrigin/api/quills-public/${Uri.encodeComponent(workspace)}';

  String get sdkScriptUrl => baseUrl != null
      ? '${baseUrl.toString().replaceAll(RegExp(r'/+$'), '')}/sdk.js'
      : '$apiBase/widget/sdk.js';

  String get webViewBaseUrl => baseUrl != null
      ? baseUrl.toString().replaceAll(RegExp(r'/+$'), '')
      : _cleanOrigin;

  /// Exact origin + path-boundary check preventing prefix bypasses (e.g. `host.attacker.tld`).
  bool isTrustedWebViewUrl(String? candidate) {
    if (candidate == null || candidate.isEmpty) return false;
    final base = Uri.tryParse(webViewBaseUrl);
    final target = Uri.tryParse(candidate);
    if (base == null || target == null) return false;
    if (base.scheme.toLowerCase() != target.scheme.toLowerCase()) return false;
    if (base.host.toLowerCase() != target.host.toLowerCase()) return false;
    if (base.port != target.port) return false;
    final basePath = base.path.replaceAll(RegExp(r'/+$'), '');
    if (basePath.isEmpty) return true;
    return target.path == basePath || target.path.startsWith('$basePath/');
  }
}
