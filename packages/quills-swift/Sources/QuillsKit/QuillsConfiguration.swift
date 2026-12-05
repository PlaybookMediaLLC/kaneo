import Foundation

/// Preset surface mode for the embedded widget.
public enum QuillsMode: String, Codable, Sendable, Equatable {
  case full
  case support
}

/// Widget navigation tabs that a host app may narrow client-side.
public enum QuillsTab: String, Codable, Sendable, CaseIterable, Hashable {
  case home
  case messages
  case help
  case feedback
  case updates
}

/// Where the widget lives: the instance's public URL and the workspace.
public struct QuillsConfiguration: Sendable, Equatable {
  /// The instance's public API URL, as in `init({ instanceUrl })` of the web SDK.
  public let instanceURL: URL
  /// The workspace ID or slug, as in `init({ workspace })` of the web SDK.
  public let workspace: String
  /// Optional custom widget domain or reverse-proxy base URL (e.g. `https://support.acme.com/widget`).
  public var baseURL: URL?
  /// A BCP-47 tag for the widget's language; nil follows the device.
  public var locale: String?
  /// Preset mode: `.support` narrows visible tabs to support surfaces and opens to AI chat.
  public var mode: QuillsMode?
  /// Optional client-side tab narrowing (strictly hides tabs; never enables disabled server tabs).
  public var tabs: [QuillsTab: Bool]?
  /// Optional board IDs or slugs (1..20) to scope feedback inside a multi-brand widget.
  public var allowedBoards: [String]?
  /// Optional changelog category names or IDs (1..20) to scope updates.
  public var changelogCategories: [String]?
  /// Optional support email shown as a fallback when the widget fails to load.
  public var fallbackEmail: String?
  /// Initial destination when the widget opens (defaults to `.chat` when `mode == .support`).
  public var initialDestination: QuillsDestination?
  /// Non-PII metadata attached to new support conversations and feedback posts.
  public var defaultMetadata: [String: String]

  public init(
    instanceURL: URL,
    workspace: String,
    baseURL: URL? = nil,
    locale: String? = nil,
    mode: QuillsMode? = nil,
    tabs: [QuillsTab: Bool]? = nil,
    allowedBoards: [String]? = nil,
    changelogCategories: [String]? = nil,
    fallbackEmail: String? = nil,
    initialDestination: QuillsDestination? = nil,
    defaultMetadata: [String: String] = [:]
  ) throws {
    guard instanceURL.scheme == "https" || instanceURL.scheme == "http", instanceURL.host != nil
    else { throw QuillsError.invalidConfiguration("instanceURL must be an http(s) URL") }
    guard workspace.range(of: "^[A-Za-z0-9_-]{1,200}$", options: .regularExpression) != nil
    else { throw QuillsError.invalidConfiguration("workspace must be a workspace ID or slug") }
    if let baseURL {
      guard baseURL.scheme == "https" || baseURL.scheme == "http", baseURL.host != nil
      else { throw QuillsError.invalidConfiguration("baseURL must be an http(s) URL") }
    }
    self.instanceURL = instanceURL
    self.workspace = workspace
    self.baseURL = baseURL
    self.locale = locale
    self.mode = mode
    self.tabs = tabs
    self.allowedBoards = allowedBoards
    self.changelogCategories = changelogCategories
    self.fallbackEmail = fallbackEmail
    self.initialDestination = initialDestination
    self.defaultMetadata = defaultMetadata
  }

  /// `{instance}/api/quills-public/{workspace}`: the widget routes.
  var apiBase: URL {
    instanceURL.appendingPathComponent("api/quills-public").appendingPathComponent(workspace)
  }

  /// Base URL used when resolving `/widget/*` requests (handles custom widget domains/proxies).
  var widgetRequestBase: URL {
    baseURL ?? apiBase.appendingPathComponent("widget")
  }

  /// The web SDK bundle that the widget sheet loads.
  public var sdkScriptURL: URL { widgetRequestBase.appendingPathComponent("sdk.js") }

  /// Base URL passed to `WKWebView.loadHTMLString(_:baseURL:)`.
  public var webViewBaseURL: URL { baseURL ?? instanceURL }
}
