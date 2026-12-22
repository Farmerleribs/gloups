import SwiftUI
import ActivityKit

// Données fictives, et un serveur qui ne répond jamais : la carte doit réagir sans attendre le réseau.
@main
struct BancApp: App {
    init() {
        GloupsShared.store?.removeObject(forKey: GloupsShared.queueKey)
        let now = Date()
        let iso = GloupsShared.iso
        GloupsShared.saveSummary(.init(child: "Léa", feedAt: iso(now.addingTimeInterval(-73 * 60)), feedLabel: "Biberon 90 ml", sleepRunning: false,
                                       sleepAt: iso(now.addingTimeInterval(-40 * 60)), diapers: 4,
                                       day: .init(from: iso(now.addingTimeInterval(-12 * 3600)), span: 900, sleeps: [], feeds: [], bottleMl: 90, milk: "formula", ageDays: 30)))
        let auth = GloupsShared.Auth(url: "https://10.255.255.1", key: "k", token: "t", exp: now.timeIntervalSince1970 + 3600, family: "f", child: "c", childName: "Léa")
        GloupsShared.store?.set(String(data: try! JSONEncoder().encode(auth), encoding: .utf8), forKey: GloupsShared.authKey)
    }
    var body: some Scene {
        WindowGroup { Banc() }
    }
}

// Liste les saisies gardées en attente, pour vérifier que chaque toucher a compté une seule fois
struct Banc: View {
    @Environment(\.scenePhase) private var phase
    @State private var queue = ""
    @State private var state = ""
    var body: some View {
        VStack { Text("Banc"); Text(state).accessibilityIdentifier("etat"); Text(queue).accessibilityIdentifier("file") }
            .task {
                await GloupsDay.sync()
                let n = Activity<GloupsTimerAttributes>.activities.count
                state = "cartes:\(n) autorisées:\(ActivityAuthorizationInfo().areActivitiesEnabled) résumé:\(GloupsShared.loadSummary() != nil)"
                if n == 0, let c = GloupsShared.loadSummary().flatMap(GloupsDay.state) {
                    do { _ = try Activity.request(attributes: GloupsTimerAttributes(eventId: "day", kind: "day", child: "Léa"), content: ActivityContent(state: c, staleDate: nil), pushType: nil) }
                    catch { state += " erreur:\(error)" }
                }
            }
            .onChange(of: phase, initial: true) { _, _ in read() }
    }
    func read() {
        let raw = GloupsShared.store?.string(forKey: GloupsShared.queueKey) ?? "[]"
        let q = (try? JSONSerialization.jsonObject(with: Data(raw.utf8))) as? [[String: Any]] ?? []
        queue = "file:" + q.map { o in
            let d = o["data"] as? [String: Any] ?? [:]
            let more = d["ml"].map { "\($0)" } ?? d["side"].map { "\($0)" } ?? (d["pee"].map { p in "\((p as? Bool) == true ? "p" : "")\((d["poo"] as? Bool) == true ? "s" : "")" } ?? "")
            return "\(o["op"] ?? "")-\(o["type"] ?? "")-\(more)"
        }.joined(separator: ",")
    }
}
