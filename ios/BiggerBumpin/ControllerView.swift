import SwiftUI
import WebKit

struct ControllerView: View {
    let link: GameLink
    let leave: () -> Void
    @State private var failed = false
    @State private var attempt = 0
    @State private var driving = false
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        ZStack {
            Pier.sea.ignoresSafeArea()
            GamePage(link: link, failed: $failed, driving: $driving)
                .id(attempt)
                .ignoresSafeArea()
            if failed { lost }
        }
        // Every other screen of the page has its own Leave button, and its pause button sits in this corner.
        .overlay(alignment: height == .compact ? .topLeading : .topTrailing) {
            if !failed && !driving {
                Button(action: leave) {
                    Image(systemName: "xmark")
                        .font(.body.weight(.bold))
                        .foregroundStyle(.white)
                        .frame(width: 44, height: 44)
                        .background(Pier.ink.opacity(0.7), in: Circle())
                }
                .accessibilityLabel("Close")
                .padding(8)
            }
        }
        .statusBarHidden()
        .persistentSystemOverlays(.hidden)
        .defersSystemGestures(on: .all) // a thumb at the edge must steer, not pull down Notification Center
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }

    private var lost: some View {
        ZStack {
            Pier.sea.ignoresSafeArea()
            VStack(spacing: 14) {
                Text("Can't reach the game")
                    .font(.title.weight(.bold))
                Text("Check that this phone is on the same Wi-Fi as the laptop, and that Local Network is on for BiggerBumpin in Settings.")
                    .padding(.bottom, 8)
                Button("Try again") { failed = false; driving = false; attempt += 1 }
                    .buttonStyle(SignButton(fill: Pier.mustard, text: Pier.ink))
                Button("Back", action: leave)
                    .buttonStyle(SignButton(fill: Pier.ink, text: .white))
            }
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .frame(maxWidth: 420)
            .padding(24)
        }
    }
}

private struct GamePage: UIViewRepresentable {
    let link: GameLink
    @Binding var failed: Bool
    @Binding var driving: Bool

    func makeCoordinator() -> Coordinator { Coordinator(link: link, failed: $failed, driving: $driving) }

    func makeUIView(context: Context) -> WKWebView {
        // iPhone browsers have no navigator.vibrate, so the game's bumps are silent there. This gives the page one.
        let vibrate = "navigator.vibrate = p => { webkit.messageHandlers.haptic.postMessage(p); return true; };"
        let screen = """
            const tell = () => webkit.messageHandlers.screen.postMessage(document.body.dataset.s || '');
            new MutationObserver(tell).observe(document.body, { attributes: true, attributeFilter: ['data-s'] }); tell();
            """
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addUserScript(WKUserScript(source: vibrate, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addUserScript(WKUserScript(source: screen, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController.add(context.coordinator, name: "haptic")
        config.userContentController.add(context.coordinator, name: "screen")

        let page = WKWebView(frame: .zero, configuration: config)
        page.navigationDelegate = context.coordinator
        page.scrollView.isScrollEnabled = false
        page.scrollView.bounces = false
        page.scrollView.contentInsetAdjustmentBehavior = .never
        page.isOpaque = false
        page.backgroundColor = .clear
        #if DEBUG
        page.isInspectable = true
        #endif
        page.load(URLRequest(url: link.url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8))
        return page
    }

    func updateUIView(_ page: WKWebView, context: Context) {}

    static func dismantleUIView(_ page: WKWebView, coordinator: Coordinator) {
        page.configuration.userContentController.removeAllScriptMessageHandlers() // they hold the coordinator strongly
        page.stopLoading()
        page.loadHTMLString("", baseURL: nil) // closes the socket now, so the car goes to a bot right away
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        private let link: GameLink
        private let failed: Binding<Bool>
        private let driving: Binding<Bool>
        private var lastBuzz = Date.distantPast
        private let light = UIImpactFeedbackGenerator(style: .light)
        private let medium = UIImpactFeedbackGenerator(style: .medium)
        private let heavy = UIImpactFeedbackGenerator(style: .heavy)

        init(link: GameLink, failed: Binding<Bool>, driving: Binding<Bool>) {
            self.link = link
            self.failed = failed
            self.driving = driving
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "screen" {
                driving.wrappedValue = ["drive", "menu"].contains(message.body as? String)
                return
            }
            let times = (message.body as? [NSNumber]) ?? (message.body as? NSNumber).map { [$0] } ?? []
            guard let longest = times.map(\.doubleValue).max(), longest > 0, Date.now.timeIntervalSince(lastBuzz) > 0.05 else { return }
            lastBuzz = .now
            (longest < 20 ? light : longest < 60 ? medium : heavy).impactOccurred()
        }

        // Only the game itself may load here.
        func webView(_ page: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            let url = action.request.url
            if url?.absoluteString == "about:blank" { return .allow }
            return url?.scheme == "http" && url?.host() == link.url.host() && url?.port == link.url.port ? .allow : .cancel
        }

        func webView(_ page: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { lose(error) }
        func webView(_ page: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { lose(error) }
        func webViewWebContentProcessDidTerminate(_ page: WKWebView) { failed.wrappedValue = true }

        private func lose(_ error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { failed.wrappedValue = true }
        }
    }
}
