import Foundation

/// The page that the Apple widget sheet loads in its `WKWebView`: the web SDK (`widget/sdk.js`),
/// rendered inline and always open, with a bridge to the native app. The page posts each SDK event
/// to the `quills` script message handler as a JSON string `{"type": …, "payload": …}`, and the app
/// calls `window.quillsNative.identify(token)`, `.open(options)`, `.setTheme(theme)`,
/// `.setLocale(locale)`, `.metadata(patch)`, and `.logout(clearConversationData)`.
public enum QuillsWidgetPage {
  /// The `WKScriptMessageHandler` name.
  public static let messageHandler = "quills"

  /// The SDK events forwarded to the native app.
  public static let events = [
    "ready", "open", "close", "identify", "unread", "presence", "statechange",
    "email-submitted", "conversation:started", "message:sent", "agent:handoff",
    "post:created", "vote", "comment:created", "announcement", "error",
  ]

  public static func html(configuration: QuillsConfiguration, theme: String? = nil) -> String {
    var initOptions: [String: Any] = ["container": "#quills", "announcements": "none"]
    if let baseURL = configuration.baseURL {
      initOptions["baseUrl"] = baseURL.absoluteString.replacingOccurrences(
        of: "/+$", with: "", options: .regularExpression)
    }
    if let locale = configuration.locale { initOptions["locale"] = locale }
    if let theme { initOptions["theme"] = theme }
    if let mode = configuration.mode { initOptions["mode"] = mode.rawValue }
    if let tabs = configuration.tabs, !tabs.isEmpty {
      initOptions["tabs"] = Dictionary(uniqueKeysWithValues: tabs.map { ($0.key.rawValue, $0.value) })
    }
    if let boards = configuration.allowedBoards, !boards.isEmpty {
      initOptions["allowedBoards"] = boards
    }
    if let categories = configuration.changelogCategories, !categories.isEmpty {
      initOptions["changelogCategories"] = categories
    }
    if let email = configuration.fallbackEmail { initOptions["fallbackEmail"] = email }
    if let initialView = configuration.initialDestination?.openOptions["view"] {
      initOptions["initialView"] = initialView
    }
    return """
      <!doctype html>
      <html><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
      <style>html,body,#quills{margin:0;padding:0;height:100%;background:transparent}</style>
      </head><body><div id="quills"></div>
      <script src="\(attribute(configuration.sdkScriptURL.absoluteString))"></script>
      <script>
      (function () {
        var native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.\(messageHandler);
        function send(type, payload) {
          if (native) native.postMessage(JSON.stringify({ type: type, payload: payload === undefined ? null : payload }));
        }
        if (typeof window.Quills !== "function") return send("error", { code: "sdk_unavailable", message: "The widget script did not load" });
        \(json(events)).forEach(function (name) {
          window.Quills("on", name, function (payload) { send(name, payload); });
        });
        window.quillsNative = {
          identify: function (token) { window.Quills("identify", token ? { ssoToken: token } : undefined); },
          open: function (options) { window.Quills("open", options); },
          setTheme: function (value) { window.Quills("setTheme", value); },
          setLocale: function (value) { window.Quills("setLocale", value); },
          metadata: function (patch) { window.Quills("metadata", patch); },
          logout: function (clearData) {
            if (clearData) window.Quills("destroy", { clearConversationData: true });
            else window.Quills("logout");
          }
        };
        window.Quills("init", \(json(initOptions)));
      })();
      </script></body></html>
      """
  }

  /// A JavaScript call that opens `destination` in a loaded page.
  public static func openScript(_ destination: QuillsDestination) -> String {
    "window.quillsNative && window.quillsNative.open(\(json(destination.openOptions)));"
  }

  /// A JavaScript call that identifies the visitor with a signed identity token, or makes them
  /// anonymous with nil.
  public static func identifyScript(token: String?) -> String {
    "window.quillsNative && window.quillsNative.identify(\(token.map { json($0) } ?? "null"));"
  }

  /// A JavaScript call that updates the widget theme live (`auto`, `light`, or `dark`).
  public static func setThemeScript(_ theme: String) -> String {
    "window.quillsNative && window.quillsNative.setTheme(\(json(theme)));"
  }

  /// A JavaScript call that updates the widget locale live.
  public static func setLocaleScript(_ locale: String) -> String {
    "window.quillsNative && window.quillsNative.setLocale(\(json(locale)));"
  }

  /// A JavaScript call that merges metadata context keys into the widget.
  public static func metadataScript(_ metadata: [String: String]) -> String {
    "window.quillsNative && window.quillsNative.metadata(\(json(metadata)));"
  }

  /// A JavaScript call that signs out and revokes the widget session.
  public static func logoutScript(clearConversationData: Bool = false) -> String {
    "window.quillsNative && window.quillsNative.logout(\(clearConversationData ? "true" : "false"));"
  }

  /// One message from the page's bridge, decoded.
  public struct Message: Equatable, Sendable {
    public let type: String
    /// The event's JSON payload, as the web SDK sends it.
    public let payload: Data?

    /// Decodes the JSON string the page posted; nil for anything else.
    public init?(body: Any) {
      guard let text = body as? String, let data = text.data(using: .utf8),
        let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
        let type = object["type"] as? String
      else { return nil }
      self.type = type
      if let payload = object["payload"], !(payload is NSNull) {
        self.payload = try? JSONSerialization.data(withJSONObject: payload, options: [.fragmentsAllowed])
      } else {
        self.payload = nil
      }
    }

    /// The `unread` event's count.
    public var unreadCount: Int? {
      guard type == "unread", let payload,
        let object = try? JSONSerialization.jsonObject(with: payload) as? [String: Any]
      else { return nil }
      return object["count"] as? Int
    }
  }
}

/// JSON safe to put inside a `<script>`: `<`, `>`, `&` and the line separators are escaped.
func json(_ value: Any) -> String {
  let data = (try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed, .sortedKeys])) ?? Data("null".utf8)
  return String(decoding: data, as: UTF8.self)
    .replacingOccurrences(of: "<", with: "\\u003c")
    .replacingOccurrences(of: ">", with: "\\u003e")
    .replacingOccurrences(of: "&", with: "\\u0026")
    .replacingOccurrences(of: "\u{2028}", with: "\\u2028")
    .replacingOccurrences(of: "\u{2029}", with: "\\u2029")
}

private func attribute(_ value: String) -> String {
  value.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "\"", with: "&quot;")
    .replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;")
}
