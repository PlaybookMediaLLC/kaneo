#if canImport(AppKit) && canImport(WebKit) && !targetEnvironment(macCatalyst)
  import AppKit
  import QuillsKit
  import WebKit

  /// The Quills support widget for native macOS apps (AppKit + WebKit).
  @MainActor
  public final class QuillsWidgetNSViewController: NSViewController {
    public let configuration: QuillsConfiguration
    private let identityToken: QuillsClient.IdentityProvider?
    private let theme: String?
    private var webView: WKWebView!
    private var ready = false
    private var pending: QuillsDestination?
    private var pendingMetadata: [String: String] = [:]
    private let handler = MacScriptMessageProxy()

    public var onUnreadChange: ((Int) -> Void)?
    public var onEvent: ((QuillsWidgetPage.Message) -> Void)?
    public var onError: ((Error) -> Void)?
    public var onClose: (() -> Void)?

    public init(
      configuration: QuillsConfiguration,
      identityToken: QuillsClient.IdentityProvider? = nil,
      theme: String? = nil
    ) {
      self.configuration = configuration
      self.identityToken = identityToken
      self.theme = theme
      self.pending = configuration.initialDestination
      super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

    public override func loadView() {
      let contents = WKUserContentController()
      handler.target = self
      contents.add(handler, name: QuillsWidgetPage.messageHandler)
      let settings = WKWebViewConfiguration()
      settings.userContentController = contents
      settings.websiteDataStore = .nonPersistent()
      webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 420, height: 640), configuration: settings)
      webView.navigationDelegate = self
      webView.uiDelegate = self
      view = webView
    }

    public override func viewDidLoad() {
      super.viewDidLoad()
      reloadWidget()
    }

    public func reloadWidget() {
      ready = false
      webView.loadHTMLString(
        QuillsWidgetPage.html(configuration: configuration, theme: theme),
        baseURL: configuration.webViewBaseURL)
    }

    public func open(_ destination: QuillsDestination) {
      guard ready else {
        pending = destination
        return
      }
      webView.evaluateJavaScript(QuillsWidgetPage.openScript(destination), completionHandler: nil)
    }

    public func setTheme(_ theme: String) {
      guard ready else { return }
      webView.evaluateJavaScript(QuillsWidgetPage.setThemeScript(theme), completionHandler: nil)
    }

    public func setLocale(_ locale: String) {
      guard ready else { return }
      webView.evaluateJavaScript(QuillsWidgetPage.setLocaleScript(locale), completionHandler: nil)
    }

    public func setMetadata(_ metadata: [String: String]) {
      pendingMetadata.merge(metadata) { _, new in new }
      guard ready else { return }
      webView.evaluateJavaScript(QuillsWidgetPage.metadataScript(metadata), completionHandler: nil)
    }

    public func refreshIdentity() {
      guard ready else { return }
      identify()
    }

    public func logout(clearConversationData: Bool = false) {
      guard ready else { return }
      webView.evaluateJavaScript(
        QuillsWidgetPage.logoutScript(clearConversationData: clearConversationData),
        completionHandler: nil)
    }

    private func identify() {
      guard let identityToken else { return }
      Task { [weak self] in
        do {
          let token = try await identityToken()
          guard let self else { return }
          _ = try? await self.webView.evaluateJavaScript(
            QuillsWidgetPage.identifyScript(token: token))
        } catch {
          self?.onError?(error)
        }
      }
    }

    private func defaultNativeMetadata() -> [String: String] {
      var meta = configuration.defaultMetadata
      meta["platform"] = meta["platform"] ?? "macos"
      meta["osVersion"] = meta["osVersion"] ?? ProcessInfo.processInfo.operatingSystemVersionString
      if let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String {
        meta["appVersion"] = meta["appVersion"] ?? version
      }
      meta.merge(pendingMetadata) { _, new in new }
      return meta
    }

    fileprivate func receive(_ body: Any) {
      guard let message = QuillsWidgetPage.Message(body: body) else { return }
      switch message.type {
      case "ready":
        ready = true
        let meta = defaultNativeMetadata()
        if !meta.isEmpty {
          webView.evaluateJavaScript(QuillsWidgetPage.metadataScript(meta), completionHandler: nil)
        }
        identify()
        if let pending {
          self.pending = nil
          open(pending)
        }
      case "close":
        if let onClose { onClose() } else { dismiss(self) }
      case "unread":
        if let count = message.unreadCount { onUnreadChange?(count) }
      default:
        break
      }
      onEvent?(message)
    }
  }

  extension QuillsWidgetNSViewController: WKNavigationDelegate, WKUIDelegate {
    public func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
      onError?(error)
    }

    public func webView(
      _ webView: WKWebView,
      didFailProvisionalNavigation navigation: WKNavigation!,
      withError error: Error
    ) {
      onError?(error)
    }

    public func webView(
      _ webView: WKWebView,
      createWebViewWith configuration: WKWebViewConfiguration,
      for navigationAction: WKNavigationAction,
      windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
      guard let url = navigationAction.request.url, url.scheme == "https" || url.scheme == "http"
      else { return nil }
      if url.host == self.configuration.instanceURL.host,
        url.path.hasSuffix("/auth/quills/portal-sign-in")
      {
        let child = WKWebView(frame: NSRect(x: 0, y: 0, width: 480, height: 640), configuration: configuration)
        let vc = NSViewController()
        vc.view = child
        presentAsSheet(vc)
        return child
      }
      NSWorkspace.shared.open(url)
      return nil
    }

    public func webView(
      _ webView: WKWebView,
      decidePolicyFor navigationAction: WKNavigationAction
    ) async -> WKNavigationActionPolicy {
      if navigationAction.targetFrame?.isMainFrame == true,
        navigationAction.navigationType == .linkActivated,
        let url = navigationAction.request.url,
        url.scheme == "https" || url.scheme == "http" || url.scheme == "mailto"
      {
        NSWorkspace.shared.open(url)
        return .cancel
      }
      return .allow
    }
  }

  private final class MacScriptMessageProxy: NSObject, WKScriptMessageHandler {
    weak var target: QuillsWidgetNSViewController?

    func userContentController(
      _ userContentController: WKUserContentController,
      didReceive message: WKScriptMessage
    ) {
      let body = message.body
      MainActor.assumeIsolated { target?.receive(body) }
    }
  }
#endif
