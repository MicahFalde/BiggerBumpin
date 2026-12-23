import SwiftUI

/// The game's own colors, so the phone and the TV look like one thing.
enum Pier {
    static let sea = Color(red: 31 / 255, green: 138 / 255, blue: 147 / 255)
    static let rail = Color(red: 244 / 255, green: 241 / 255, blue: 230 / 255)
    static let coral = Color(red: 200 / 255, green: 68 / 255, blue: 30 / 255)
    static let mustard = Color(red: 242 / 255, green: 182 / 255, blue: 50 / 255)
    static let ink = Color(red: 23 / 255, green: 58 / 255, blue: 64 / 255)
}

struct SignButton: ButtonStyle {
    var fill: Color
    var text: Color

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.title3.weight(.bold))
            .foregroundStyle(text)
            .frame(maxWidth: .infinity, minHeight: 58)
            .background(fill, in: RoundedRectangle(cornerRadius: 16))
            .opacity(configuration.isPressed ? 0.8 : 1)
    }
}

struct HomeView: View {
    let open: (GameLink) -> Void
    @State private var scanning = false
    @State private var typing = false
    @State private var address = ""
    @State private var refused = false
    @FocusState private var focused: Bool

    var body: some View {
        GeometryReader { area in
            ScrollView {
                VStack(spacing: 14) {
                    Text("BiggerBumpin")
                        .font(.system(size: 48, weight: .heavy, design: .rounded))
                        .foregroundStyle(Pier.rail)
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .padding(.bottom, 18)
                    Button("Scan the TV") { scanning = true }
                        .buttonStyle(SignButton(fill: Pier.coral, text: .white))
                    if let last = GameLink.last {
                        Button("Rejoin last game") { open(last) }
                            .buttonStyle(SignButton(fill: Pier.mustard, text: Pier.ink))
                    }
                    if typing {
                        typedAddress
                    } else {
                        Button("Type the address") { typing = true; focused = true }
                            .font(.body.weight(.semibold))
                            .foregroundStyle(.white)
                            .frame(minHeight: 48)
                    }
                }
                .frame(maxWidth: 420)
                .padding(24)
                .frame(maxWidth: .infinity, minHeight: area.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .background(Pier.sea.ignoresSafeArea())
        .fullScreenCover(isPresented: $scanning) {
            ScannerView { found in
                scanning = false
                if let found { open(found) }
            }
        }
    }

    private var typedAddress: some View {
        VStack(spacing: 12) {
            TextField("Address", text: $address, prompt: Text("192.168.0.10:8765/p?ABCD").foregroundStyle(Pier.ink.opacity(0.65)))
                .keyboardType(.URL)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)
                .submitLabel(.join)
                .focused($focused)
                .onSubmit(join)
                .foregroundStyle(Pier.ink)
                .padding(.horizontal, 16)
                .frame(minHeight: 56)
                .background(Pier.rail, in: RoundedRectangle(cornerRadius: 16))
            if refused {
                Text("Use the address shown under the QR code.")
                    .foregroundStyle(.white)
            }
            Button("Join", action: join)
                .buttonStyle(SignButton(fill: Pier.ink, text: .white))
        }
    }

    private func join() {
        if let link = GameLink(address) { open(link) } else { refused = true }
    }
}
