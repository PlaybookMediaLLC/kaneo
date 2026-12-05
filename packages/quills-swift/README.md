# Quills for Swift (iOS & macOS)

A Swift Package Manager library for embedding Kaneo's Quills AI Support Agent and feedback widget in native Apple apps:

- **QuillsKit** (iOS 15+, macOS 12+, Linux): Actor-based REST client for the widget API — AI support conversations, messages, deterministic human handoff, help-center AI Ask (`kb-ask`), presence, CSAT, requests, votes, comments, roadmap, changelog, unread counts, transparent SHA-256 Proof-of-Work anti-spam handling, and server-side session revocation.
- **QuillsWidget** (iOS 15+ & macOS 12+): Native widget UI for **SwiftUI** (`QuillsSupportView`, `QuillsWidgetView`, `.quillsSupportSheet(...)`, `QuillsWidgetController`), **UIKit** (`QuillsWidgetViewController`), and **AppKit** (`QuillsWidgetNSViewController`), using a non-persistent `WKWebView` with native bridge and external link handling.

## Installation (Swift Package Manager)

Add the published SwiftPM mirror repository in Xcode (**File → Add Package Dependencies**) or `Package.swift`:

```swift
.package(url: "https://github.com/PlaybookMediaLLC/quills-swift.git", from: "0.2.0"),
```

```swift
.product(name: "QuillsKit", package: "quills-swift"),
.product(name: "QuillsWidget", package: "quills-swift"),
```

For local monorepo development, use `.package(path: "…/packages/quills-swift")`.

## Identity

Your backend signs short-lived HS256 JWTs with `QUILLS_WIDGET_SECRET` (`sub`, `email`, optional `name`/`avatarURL`, `exp <= iat + 3600`). **Never ship the secret inside the Swift app binary.** Pass an async closure returning the token, or `nil` when signed out (anonymous mode):

```swift
import QuillsKit

let config = try QuillsConfiguration(
  instanceURL: URL(string: "https://projects.example.com")!,
  workspace: "your_workspace_slug",
  mode: .support
)
```

## SwiftUI (iOS 15+ & macOS 12+)

```swift
import SwiftUI
import QuillsKit
import QuillsWidget

struct SupportButton: View {
  @State private var showSupport = false
  @StateObject private var controller = QuillsWidgetController()

  var body: some View {
    Button("Help \(controller.unreadCount > 0 ? "(\(controller.unreadCount))" : "")") {
      showSupport = true
    }
    .quillsSupportSheet(
      isPresented: $showSupport,
      configuration: config,
      destination: .chat,
      identityToken: { try await backend.quillsIdentityToken() },
      controller: controller
    )
  }
}
```

## UIKit (iOS) & AppKit (macOS)

```swift
// iOS (UIKit)
let widget = QuillsWidgetViewController(configuration: config) {
  try await backend.quillsIdentityToken()
}
widget.open(.chat)
present(widget, animated: true)

// macOS (AppKit)
let macWidget = QuillsWidgetNSViewController(configuration: config) {
  try await backend.quillsIdentityToken()
}
macWidget.open(.chat)
presentAsSheet(macWidget)
```

## Headless Support Agent API (`QuillsClient`)

```swift
let quills = QuillsClient(configuration: config) {
  try await backend.quillsIdentityToken()
}

// Start an AI support conversation
let started = try await quills.startConversation(
  content: "How do I invite a teammate?",
  metadata: ["screen": "team-settings"]
)

// Reply or trigger deterministic human handoff (zero LLM call)
let reply = try await quills.sendMessage(conversationId: started.conversation.id, content: "Still stuck")
let handoff = try await quills.handoffConversation(conversationId: started.conversation.id)

// Ask the help center AI directly and poll until complete
let run = try await quills.askHelpCenter(question: "How do I configure SSO?")
let finished = try await quills.waitForHelpCenterAnswer(runId: run.id)

// Unread badge & server-side session revocation on sign-out
let unread = try await quills.unreadCount()
await quills.signOut()
```

## Deep Links

`QuillsDestination(url:)` parses universal links and push notification URLs:
`quills_conversation=<id>`, `quills_post=<id>`, `quills_entry=<id>`, `quills_article=<id|slug>`, or `quills_view=home|chat|messages|help|changelog|tickets|new-post|notifications`.

## Checks

```bash
swift test
swift build
```
