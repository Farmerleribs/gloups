import Foundation
import UIKit
import Capacitor

// Pont JavaScript → alarme du prochain repas (AlarmKit, iOS 26)
@objc(GloupsAlarmPlugin)
public class GloupsAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GloupsAlarmPlugin"
    public let jsName = "GloupsAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "test", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(opened), name: GloupsAlarm.opened, object: nil)
        opened()
    }

    // L'app s'ouvre depuis le bouton de l'alarme : gardé jusqu'à ce que la page soit prête à l'entendre
    @objc private func opened() {
        guard GloupsShared.store?.bool(forKey: GloupsAlarm.openKey) == true else { return }
        GloupsShared.store?.removeObject(forKey: GloupsAlarm.openKey)
        notifyListeners("open", data: ["child": GloupsAlarm.plan?.child ?? ""], retainUntilConsumed: true)
    }

    @objc func status(_ call: CAPPluginCall) { call.resolve(["supported": GloupsAlarm.supported]) }

    @objc func set(_ call: CAPPluginCall) {
        let p = GloupsAlarm.Plan(on: call.getBool("on") ?? false, at: call.getDouble("at").map { $0 / 1000 }, minutes: call.getInt("minutes") ?? 210,
                                 fromEnd: call.getBool("fromEnd") ?? true, child: call.getString("child") ?? "",
                                 title: call.getString("title") ?? "C'est l'heure du repas", sound: call.getString("sound") ?? "", w0: call.getInt("w0"), w1: call.getInt("w1"))
        run(call) {
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *) { try await GloupsAlarmKit.queue.apply(p) }
            #endif
        }
    }

    @objc func test(_ call: CAPPluginCall) {
        let sound = call.getString("sound") ?? ""
        run(call) {
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *) { try await GloupsAlarmKit.test(sound: sound) }
            #endif
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }
            call.resolve()
        }
    }

    private func run(_ call: CAPPluginCall, _ work: @escaping () async throws -> Void) {
        guard GloupsAlarm.supported else { call.reject("iOS 26 requis", "unsupported"); return }
        Task {
            do { try await work(); call.resolve() } catch {
                #if canImport(AlarmKit)
                if #available(iOS 26.0, *), case GloupsAlarmKit.Failure.denied = error { call.reject("Alarmes refusées", "denied"); return }
                #endif
                call.reject("Alarme non programmée : \(error)", "failed")
            }
        }
    }
}
