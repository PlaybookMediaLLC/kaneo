import 'package:flutter_test/flutter_test.dart';
import 'package:quills_support/src/configuration.dart';

void main() {
  group('QuillsConfiguration', () {
    test('rejects non-http(s) URLs and invalid workspace identifiers', () {
      expect(
        () => QuillsConfiguration(
          instanceUrl: Uri.parse('javascript:alert(1)'),
          workspace: 'acme',
        ),
        throwsArgumentError,
      );
      expect(
        () => QuillsConfiguration(
          instanceUrl: Uri.parse('https://support.example.com'),
          workspace: '../escape',
        ),
        throwsArgumentError,
      );
    });

    test('prevents host-prefix bypasses on WebView navigation checks', () {
      final config = QuillsConfiguration(
        instanceUrl: Uri.parse('https://support.example.com'),
        workspace: 'acme',
      );
      expect(
        config.isTrustedWebViewUrl('https://support.example.com/portal'),
        isTrue,
      );
      expect(
        config.isTrustedWebViewUrl(
          'https://support.example.com.attacker.tld/portal',
        ),
        isFalse,
      );
      expect(config.isTrustedWebViewUrl('http://support.example.com'), isFalse);
      expect(config.isTrustedWebViewUrl(null), isFalse);
      expect(
        config.apiBase,
        equals('https://support.example.com/api/quills-public/acme'),
      );
    });
  });
}
