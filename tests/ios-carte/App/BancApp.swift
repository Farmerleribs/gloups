import SwiftUI
import ActivityKit

// Données fictives, et un serveur qui ne répond jamais : la carte doit réagir sans attendre le réseau.
@main
struct BancApp: App {
    init() {
        GloupsShared.store?.removeObject(forKey: GloupsShared.queueKey)
        let now = Date()
        let iso = GloupsShared.iso
        GloupsShared.saveSummary(.init(child: "Léa", feedAt: iso(now.addingTimeInterval(-73 * 60)), feedLabel: "Biberon 120 ml · lait maternel", sleepRunning: false,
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
    @State private var same = ""
    @State private var firstId = ""
    @State private var state = ""
    var body: some View {
        VStack { Text("Banc"); Text(durees()).accessibilityIdentifier("durees"); Text(state).accessibilityIdentifier("etat"); Text(queue).accessibilityIdentifier("file"); Text(same).accessibilityIdentifier("meme") }
            .task {
                await GloupsDay.sync()
                let n = Activity<GloupsTimerAttributes>.activities.count
                state = "cartes:\(n) autorisées:\(ActivityAuthorizationInfo().areActivitiesEnabled) résumé:\(GloupsShared.loadSummary() != nil)"
                if n == 0, let c = GloupsShared.loadSummary().flatMap(GloupsDay.state) {
                    do { _ = try Activity.request(attributes: GloupsTimerAttributes(eventId: "day", kind: "day", child: "Léa"), content: ActivityContent(state: c, staleDate: nil), pushType: nil) }
                    catch { state += " erreur:\(error)" }
                }
                try? await Task.sleep(nanoseconds: 300_000_000)
                firstId = Activity<GloupsTimerAttributes>.activities.first?.id ?? "?"
            }
            .onChange(of: phase, initial: true) { _, _ in read() }
    }
    // Écritures possibles de « il y a 2 h 30 » en français
    func durees() -> String {
        let fr = Locale(identifier: "fr_FR")
        var out: [String] = []
        for m in [0, 12, 60, 150, 605] {
            let d = Duration.seconds(m * 60 + 5)
            out.append(d.formatted(.units(allowed: [.hours, .minutes], width: .abbreviated).locale(fr)))
            out.append(d.formatted(.units(allowed: [.hours, .minutes], width: .narrow).locale(fr)))
            if #available(iOS 18.0, *) {
                let f: SystemFormatStyle.DateOffset = .offset(to: Date().addingTimeInterval(-Double(m * 60 + 5)), allowedFields: [.hour, .minute], maxFieldCount: 2)
                let a: AttributedString = f.locale(fr).format(Date())
                out.append(String(a.characters))
            }
        }
        return out.joined(separator: " | ")
    }
    func read() {
        same = "meme:\(Activity<GloupsTimerAttributes>.activities.map(\.id) == [firstId])"
        let raw = GloupsShared.store?.string(forKey: GloupsShared.queueKey) ?? "[]"
        let q = (try? JSONSerialization.jsonObject(with: Data(raw.utf8))) as? [[String: Any]] ?? []
        var names: [String] = []
        for o in q {
            let d = o["data"] as? [String: Any] ?? [:]
            var more = ""
            if let ml = d["ml"] as? Int { more = String(ml) }
            if let side = d["side"] as? String { more = side }
            if d["pee"] as? Bool == true { more += "p" }
            if d["poo"] as? Bool == true { more += "s" }
            let op = o["op"] as? String ?? "", type = o["type"] as? String ?? ""
            names.append([op, type, more].joined(separator: "-"))
        }
        queue = "file:" + names.joined(separator: ",")
    }
}
