import AVFoundation
import SwiftUI
import VisionKit

/// Calls `done` once: with the game that was scanned, or nil when the player backs out.
struct ScannerView: View {
    let done: (GameLink?) -> Void
    @Environment(\.openURL) private var openURL
    @Environment(\.scenePhase) private var phase
    @State private var camera = AVCaptureDevice.authorizationStatus(for: .video)
    @State private var wrongCode = false

    var body: some View {
        ZStack {
            Pier.ink.ignoresSafeArea()
            if !DataScannerViewController.isSupported {
                message("This device can't scan codes. Go back and type the address.")
            } else if camera == .denied || camera == .restricted {
                VStack(spacing: 18) {
                    message("Allow the camera to scan the code on the TV.")
                    Button("Open Settings") { openURL(URL(string: UIApplication.openSettingsURLString)!) }
                        .buttonStyle(SignButton(fill: Pier.mustard, text: Pier.ink))
                        .frame(maxWidth: 280)
                }
            } else if camera == .authorized {
                CodeScanner { text in
                    if let link = GameLink(text) { done(link) } else { wrongCode = true }
                }
                .ignoresSafeArea()
            }
        }
        .overlay(alignment: .bottom) {
            if wrongCode {
                message("That isn't a BiggerBumpin code.")
                    .background(Pier.ink, in: RoundedRectangle(cornerRadius: 16))
                    .padding()
            }
        }
        .overlay(alignment: .topLeading) {
            Button("Cancel") { done(nil) }
                .font(.body.weight(.bold))
                .foregroundStyle(.white)
                .padding(.horizontal, 18)
                .frame(minHeight: 48)
                .background(Pier.ink.opacity(0.85), in: Capsule())
                .padding()
        }
        .task {
            if camera == .notDetermined {
                _ = await AVCaptureDevice.requestAccess(for: .video)
                camera = AVCaptureDevice.authorizationStatus(for: .video)
            }
        }
        .onChange(of: phase) { camera = AVCaptureDevice.authorizationStatus(for: .video) }
    }

    private func message(_ text: String) -> some View {
        Text(text)
            .font(.title3)
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .padding(18)
    }
}

private struct CodeScanner: UIViewControllerRepresentable {
    let found: (String) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(found) }

    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scanner = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])], isHighlightingEnabled: true)
        scanner.delegate = context.coordinator
        return scanner
    }

    func updateUIViewController(_ scanner: DataScannerViewController, context: Context) {
        if !scanner.isScanning { try? scanner.startScanning() }
    }

    static func dismantleUIViewController(_ scanner: DataScannerViewController, coordinator: Coordinator) {
        scanner.stopScanning()
    }

    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        private let found: (String) -> Void
        private var finished = false

        init(_ found: @escaping (String) -> Void) { self.found = found }

        func dataScanner(_ scanner: DataScannerViewController, didAdd added: [RecognizedItem], allItems: [RecognizedItem]) {
            for case .barcode(let code) in added {
                guard !finished, let text = code.payloadStringValue else { continue }
                finished = GameLink(text) != nil // the same code is reported again while the screen closes
                found(text)
            }
        }
    }
}
