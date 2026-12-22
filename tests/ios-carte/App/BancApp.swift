import SwiftUI
import ActivityKit

// Données fictives, et un serveur qui ne répond jamais : la carte doit réagir sans attendre le réseau.
@main
struct BancApp: App {
    init() {
        let now = Date()
        let iso = GloupsShared.iso
        GloupsShared.saveSummary(.init(child: "Léa", feedAt: iso(now.addingTimeInterval(-73 * 60)), feedLabel: "Biberon 90 ml", sleepRunning: false,
                                       sleepAt: iso(now.addingTimeInterval(-40 * 60)), diapers: 4,
                                       day: .init(from: iso(now.addingTimeInterval(-12 * 3600)), span: 900, sleeps: [], feeds: [], bottleMl: 90, milk: "formula", ageDays: 30)))
        let auth = GloupsShared.Auth(url: "https://10.255.255.1", key: "k", token: "t", exp: now.timeIntervalSince1970 + 3600, family: "f", child: "c", childName: "Léa")
        GloupsShared.store?.set(String(data: try! JSONEncoder().encode(auth), encoding: .utf8), forKey: GloupsShared.authKey)
    }
    var body: some Scene {
        WindowGroup { Text("Banc").task { await GloupsDay.sync() } }
    }
}
