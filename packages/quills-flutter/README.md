# quills_support (Flutter — iOS, Android, macOS)

Embed Kaneo's Quills AI Support Agent in Flutter apps:

- **`QuillsSupportView` & `showQuillsSupportSheet`:** Renders the AI support agent inside a `webview_flutter` modal or inline view with `QuillsFlutter` JS bridge and external link launching via `url_launcher`.
- **`QuillsClient`:** Headless Dart client supporting support conversations, replies, deterministic human handoff, KB Ask, team presence, unread counts, SHA-256 PoW anti-spam solver, and `DELETE /widget/session` revocation on `signOut()`.

## Security

Never bundle `QUILLS_WIDGET_SECRET` in Dart code or `--dart-define`. Pass an `identityToken` callback that fetches a short-lived HS256 JWT from your authenticated backend.
