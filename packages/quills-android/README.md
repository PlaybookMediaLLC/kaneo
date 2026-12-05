# Quills for Android (Kotlin & Jetpack Compose)

Native Kotlin SDK for embedding Kaneo's Quills AI Support Agent in Android apps (Min SDK 24):

- **`quills-kit`:** Coroutines REST client (`QuillsClient`) supporting AI support conversations, replies, deterministic human handoff, KB Ask, team presence, unread count, SHA-256 PoW anti-spam solver, and server-side session revocation (`DELETE /widget/session`).
- **`quills-widget`:** Jetpack Compose `QuillsSupportView` rendering the support agent inline in an ephemeral `WebView` with `@JavascriptInterface` event bridging and external link opening.

## Security

Never bundle `QUILLS_WIDGET_SECRET` in your APK or Gradle properties. Pass a `suspend () -> String?` lambda that fetches a short-lived HS256 JWT from your authenticated backend.
