#if canImport(SwiftUI) && canImport(WebKit)
  import Combine
  import QuillsKit
  import SwiftUI

  /// Observable controller driving a SwiftUI `QuillsSupportView` / `QuillsWidgetView` on iOS & macOS.
  @MainActor
  public final class QuillsWidgetController: ObservableObject {
    @Published public private(set) var unreadCount: Int = 0
    @Published public private(set) var isReady: Bool = false
    @Published public private(set) var lastError: String?

    fileprivate var openAction: ((QuillsDestination) -> Void)?
    fileprivate var setThemeAction: ((String) -> Void)?
    fileprivate var setLocaleAction: ((String) -> Void)?
    fileprivate var setMetadataAction: (([String: String]) -> Void)?
    fileprivate var refreshIdentityAction: (() -> Void)?
    fileprivate var logoutAction: ((Bool) -> Void)?
    fileprivate var reloadAction: (() -> Void)?

    public init() {}

    public func open(_ destination: QuillsDestination) { openAction?(destination) }
    public func setTheme(_ theme: String) { setThemeAction?(theme) }
    public func setLocale(_ locale: String) { setLocaleAction?(locale) }
    public func setMetadata(_ metadata: [String: String]) { setMetadataAction?(metadata) }
    public func refreshIdentity() { refreshIdentityAction?() }
    public func logout(clearConversationData: Bool = false) { logoutAction?(clearConversationData) }
    public func reload() { reloadAction?() }

    fileprivate func handleEvent(_ message: QuillsWidgetPage.Message) {
      if message.type == "ready" {
        isReady = true
        lastError = nil
      } else if message.type == "unread", let count = message.unreadCount {
        unreadCount = count
      } else if message.type == "error", let payload = message.payload,
        let obj = try? JSONSerialization.jsonObject(with: payload) as? [String: Any],
        let msg = obj["message"] as? String
      {
        lastError = msg
      }
    }

    fileprivate func handleError(_ error: Error) {
      lastError = error.localizedDescription
    }
  }

  #if canImport(UIKit)
    /// Cross-platform SwiftUI view embedding Kaneo's Quills widget (iOS).
    @MainActor
    public struct QuillsWidgetView: UIViewControllerRepresentable {
      public let configuration: QuillsConfiguration
      public let destination: QuillsDestination?
      public let identityToken: QuillsClient.IdentityProvider?
      public let theme: String?
      public let controller: QuillsWidgetController?
      public let onEvent: ((QuillsWidgetPage.Message) -> Void)?
      public let onClose: (() -> Void)?

      public init(
        configuration: QuillsConfiguration,
        destination: QuillsDestination? = nil,
        identityToken: QuillsClient.IdentityProvider? = nil,
        theme: String? = nil,
        controller: QuillsWidgetController? = nil,
        onEvent: ((QuillsWidgetPage.Message) -> Void)? = nil,
        onClose: (() -> Void)? = nil
      ) {
        self.configuration = configuration
        self.destination = destination
        self.identityToken = identityToken
        self.theme = theme
        self.controller = controller
        self.onEvent = onEvent
        self.onClose = onClose
      }

      public func makeUIViewController(context: Context) -> QuillsWidgetViewController {
        let vc = QuillsWidgetViewController(
          configuration: configuration,
          identityToken: identityToken,
          theme: theme)
        if let destination { vc.open(destination) }
        vc.onEvent = { [weak controller] message in
          controller?.handleEvent(message)
          onEvent?(message)
        }
        vc.onError = { [weak controller] error in
          controller?.handleError(error)
        }
        vc.onClose = onClose
        if let controller {
          controller.openAction = { [weak vc] in vc?.open($0) }
          controller.setThemeAction = { [weak vc] in vc?.setTheme($0) }
          controller.setLocaleAction = { [weak vc] in vc?.setLocale($0) }
          controller.setMetadataAction = { [weak vc] in vc?.setMetadata($0) }
          controller.refreshIdentityAction = { [weak vc] in vc?.refreshIdentity() }
          controller.logoutAction = { [weak vc] in vc?.logout(clearConversationData: $0) }
          controller.reloadAction = { [weak vc] in vc?.reloadWidget() }
        }
        return vc
      }

      public func updateUIViewController(_ uiViewController: QuillsWidgetViewController, context: Context) {
        if let theme { uiViewController.setTheme(theme) }
      }
    }
  #elseif canImport(AppKit)
    /// Cross-platform SwiftUI view embedding Kaneo's Quills widget (macOS).
    @MainActor
    public struct QuillsWidgetView: NSViewControllerRepresentable {
      public let configuration: QuillsConfiguration
      public let destination: QuillsDestination?
      public let identityToken: QuillsClient.IdentityProvider?
      public let theme: String?
      public let controller: QuillsWidgetController?
      public let onEvent: ((QuillsWidgetPage.Message) -> Void)?
      public let onClose: (() -> Void)?

      public init(
        configuration: QuillsConfiguration,
        destination: QuillsDestination? = nil,
        identityToken: QuillsClient.IdentityProvider? = nil,
        theme: String? = nil,
        controller: QuillsWidgetController? = nil,
        onEvent: ((QuillsWidgetPage.Message) -> Void)? = nil,
        onClose: (() -> Void)? = nil
      ) {
        self.configuration = configuration
        self.destination = destination
        self.identityToken = identityToken
        self.theme = theme
        self.controller = controller
        self.onEvent = onEvent
        self.onClose = onClose
      }

      public func makeNSViewController(context: Context) -> QuillsWidgetNSViewController {
        let vc = QuillsWidgetNSViewController(
          configuration: configuration,
          identityToken: identityToken,
          theme: theme)
        if let destination { vc.open(destination) }
        vc.onEvent = { [weak controller] message in
          controller?.handleEvent(message)
          onEvent?(message)
        }
        vc.onError = { [weak controller] error in
          controller?.handleError(error)
        }
        vc.onClose = onClose
        if let controller {
          controller.openAction = { [weak vc] in vc?.open($0) }
          controller.setThemeAction = { [weak vc] in vc?.setTheme($0) }
          controller.setLocaleAction = { [weak vc] in vc?.setLocale($0) }
          controller.setMetadataAction = { [weak vc] in vc?.setMetadata($0) }
          controller.refreshIdentityAction = { [weak vc] in vc?.refreshIdentity() }
          controller.logoutAction = { [weak vc] in vc?.logout(clearConversationData: $0) }
          controller.reloadAction = { [weak vc] in vc?.reloadWidget() }
        }
        return vc
      }

      public func updateNSViewController(_ nsViewController: QuillsWidgetNSViewController, context: Context) {
        if let theme { nsViewController.setTheme(theme) }
      }
    }
  #endif

  /// Support-agent-first SwiftUI view (narrows to support surfaces & opens directly to AI chat).
  @MainActor
  public struct QuillsSupportView: View {
    private let configuration: QuillsConfiguration
    private let destination: QuillsDestination
    private let identityToken: QuillsClient.IdentityProvider?
    private let theme: String?
    private let controller: QuillsWidgetController?
    private let onEvent: ((QuillsWidgetPage.Message) -> Void)?
    private let onClose: (() -> Void)?

    public init(
      configuration: QuillsConfiguration,
      destination: QuillsDestination = .chat,
      identityToken: QuillsClient.IdentityProvider? = nil,
      theme: String? = nil,
      controller: QuillsWidgetController? = nil,
      onEvent: ((QuillsWidgetPage.Message) -> Void)? = nil,
      onClose: (() -> Void)? = nil
    ) {
      var supportConfig = configuration
      if supportConfig.mode == nil { supportConfig.mode = .support }
      if supportConfig.initialDestination == nil { supportConfig.initialDestination = destination }
      self.configuration = supportConfig
      self.destination = destination
      self.identityToken = identityToken
      self.theme = theme
      self.controller = controller
      self.onEvent = onEvent
      self.onClose = onClose
    }

    public var body: some View {
      QuillsWidgetView(
        configuration: configuration,
        destination: destination,
        identityToken: identityToken,
        theme: theme,
        controller: controller,
        onEvent: onEvent,
        onClose: onClose)
    }
  }

  public extension View {
    /// Presents Kaneo's AI Support Agent as a native SwiftUI sheet on iOS and macOS.
    func quillsSupportSheet(
      isPresented: Binding<Bool>,
      configuration: QuillsConfiguration,
      destination: QuillsDestination = .chat,
      identityToken: QuillsClient.IdentityProvider? = nil,
      theme: String? = nil,
      controller: QuillsWidgetController? = nil,
      onEvent: ((QuillsWidgetPage.Message) -> Void)? = nil
    ) -> some View {
      sheet(isPresented: isPresented) {
        QuillsSupportView(
          configuration: configuration,
          destination: destination,
          identityToken: identityToken,
          theme: theme,
          controller: controller,
          onEvent: onEvent,
          onClose: { isPresented.wrappedValue = false }
        )
        #if os(macOS)
          .frame(minWidth: 420, minHeight: 620)
        #endif
      }
    }
  }
#endif
