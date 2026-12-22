import SwiftUI
import Capacitor

// Contrôleur Capacitor qui enregistre les extensions propres à Gloups
class GloupsBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GloupsWidgetPlugin())
        bridge?.registerPluginInstance(GloupsAlarmPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GloupsBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
