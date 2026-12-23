import Foundation
import Capacitor
import UIKit
import WidgetKit
#if canImport(ActivityKit)
import ActivityKit
#endif

// Pont JavaScript → widget d'écran d'accueil et Activité en direct
@objc(GloupsWidgetPlugin)
public class GloupsWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GloupsWidgetPlugin"
    public let jsName = "GloupsWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startTimer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopTimer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAuth", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeQueue", returnType: CAPPluginReturnPromise)
    ]

    // Session partagée avec les boutons du widget (vide = déconnecté)
    @objc func setAuth(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? ""
        if json.isEmpty { GloupsShared.store?.removeObject(forKey: GloupsShared.authKey) } else { GloupsShared.store?.set(json, forKey: GloupsShared.authKey) }
        #if canImport(ActivityKit)
        // La carte a pu être créée pendant que la session était expirée : le serveur doit la connaître
        if #available(iOS 16.2, *), !json.isEmpty { GloupsLivePush.register() }
        #endif
        call.resolve()
    }

    // Saisies faites depuis le widget sans réseau : l'app les envoie puis vide la file
    @objc func takeQueue(_ call: CAPPluginCall) {
        let st = GloupsShared.store
        let q = st?.string(forKey: GloupsShared.queueKey) ?? "[]"
        st?.removeObject(forKey: GloupsShared.queueKey)
        call.resolve(["json": q])
    }

    @objc func update(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? ""
        let store = UserDefaults(suiteName: GloupsShared.appGroup)
        if json.isEmpty { store?.removeObject(forKey: GloupsShared.summaryKey) } else { store?.set(json, forKey: GloupsShared.summaryKey) }
        WidgetCenter.shared.reloadAllTimelines()
        #if canImport(ActivityKit)
        Task { await GloupsDay.sync(front: await Self.front()) }
        #endif
        call.resolve()
    }

    @MainActor private static func front() -> Bool { UIApplication.shared.applicationState == .active }

    @objc func startTimer(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let started = GloupsShared.date(call.getString("startedAt")) else {
            call.reject("Minuteur incomplet"); return
        }
        let title = call.getString("title") ?? "Minuteur"
        let kind = call.getString("kind") ?? ""
        let child = call.getString("child") ?? ""
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(); return }
            // La carte permanente montre elle-même le sommeil et les tétées
            if kind != "cry", GloupsShared.loadSummary()?.day != nil {
                Task { await GloupsDay.sync(front: await Self.front()); call.resolve() }
                return
            }
            Task {
                let state = GloupsTimerAttributes.ContentState(title: title, startedAt: started)
                var found = false
                for a in Activity<GloupsTimerAttributes>.activities {
                    if a.attributes.eventId == id {
                        found = true
                        await a.update(ActivityContent(state: state, staleDate: nil))
                    } else {
                        await a.end(nil, dismissalPolicy: .immediate)
                    }
                }
                if !found {
                    let attrs = GloupsTimerAttributes(eventId: id, kind: kind, child: child)
                    _ = try? Activity.request(attributes: attrs, content: ActivityContent(state: state, staleDate: nil), pushType: GloupsLivePush.pushType)
                }
                GloupsLivePush.watchAll()
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }

    @objc func stopTimer(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            Task {
                for a in Activity<GloupsTimerAttributes>.activities where a.attributes.kind != "day" { await a.end(nil, dismissalPolicy: .immediate) }
                await GloupsDay.sync(front: await Self.front())
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }
}
