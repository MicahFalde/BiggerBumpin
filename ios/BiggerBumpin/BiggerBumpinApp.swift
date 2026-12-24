import SwiftUI

@main
struct BiggerBumpinApp: App {
    var body: some Scene {
        WindowGroup { RootView() }
    }
}

private struct RootView: View {
    @State private var link: GameLink? = RootView.launchLink

    var body: some View {
        if let link {
            ControllerView(link: link) { self.link = nil }
        } else {
            HomeView { found in
                GameLink.last = found
                link = found
            }
        }
    }

    // The simulator has no camera, so tests open a game with "-open <address>".
    private static var launchLink: GameLink? {
        #if DEBUG
        UserDefaults.standard.string(forKey: "open").flatMap(GameLink.init)
        #else
        nil
        #endif
    }
}
