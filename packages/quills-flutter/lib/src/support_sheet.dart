import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'client.dart';
import 'configuration.dart';
import 'widget_page.dart';

class QuillsSupportView extends StatefulWidget {
  final QuillsConfiguration configuration;
  final QuillsIdentityProvider? identityToken;
  final String theme;
  final ValueChanged<int>? onUnreadChange;
  final VoidCallback? onClose;

  const QuillsSupportView({
    super.key,
    required this.configuration,
    this.identityToken,
    this.theme = 'auto',
    this.onUnreadChange,
    this.onClose,
  });

  @override
  State<QuillsSupportView> createState() => _QuillsSupportViewState();
}

class _QuillsSupportViewState extends State<QuillsSupportView> {
  late final WebViewController _controller;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel(
        QuillsWidgetPage.channelName,
        onMessageReceived: (message) async {
          Map<String, dynamic> parsed;
          try {
            final decoded = jsonDecode(message.message);
            if (decoded is! Map<String, dynamic>) return;
            parsed = decoded;
          } catch (_) {
            return;
          }
          final type = parsed['type'] as String?;
          final payload = parsed['payload'];
          if (type == 'ready' && widget.identityToken != null) {
            final current = await _controller.currentUrl();
            if (!widget.configuration.isTrustedWebViewUrl(current)) return;
            final token = await widget.identityToken!();
            final stillCurrent = await _controller.currentUrl();
            if (!widget.configuration.isTrustedWebViewUrl(stillCurrent)) return;
            await _controller.runJavaScript(
              QuillsWidgetPage.identifyScript(token),
            );
          } else if (type == 'unread' && payload is Map<Object?, Object?>) {
            final count = (payload['count'] as num?)?.toInt();
            if (count != null) widget.onUnreadChange?.call(count);
          } else if (type == 'close') {
            widget.onClose?.call();
          }
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            if (widget.configuration.isTrustedWebViewUrl(request.url)) {
              return NavigationDecision.navigate;
            }
            final uri = Uri.tryParse(request.url);
            if (uri != null &&
                (uri.scheme == 'https' ||
                    uri.scheme == 'http' ||
                    uri.scheme == 'mailto')) {
              unawaited(launchUrl(uri, mode: LaunchMode.externalApplication));
            }
            return NavigationDecision.prevent;
          },
        ),
      )
      ..loadHtmlString(
        QuillsWidgetPage.html(widget.configuration, theme: widget.theme),
        baseUrl: widget.configuration.webViewBaseUrl,
      );
  }

  @override
  Widget build(BuildContext context) => WebViewWidget(controller: _controller);
}

Future<void> showQuillsSupportSheet(
  BuildContext context, {
  required QuillsConfiguration configuration,
  QuillsIdentityProvider? identityToken,
  String theme = 'auto',
  ValueChanged<int>? onUnreadChange,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (ctx) => SizedBox(
      height: MediaQuery.of(ctx).size.height * 0.88,
      child: QuillsSupportView(
        configuration: configuration,
        identityToken: identityToken,
        theme: theme,
        onUnreadChange: onUnreadChange,
        onClose: () => Navigator.of(ctx).maybePop(),
      ),
    ),
  );
}
