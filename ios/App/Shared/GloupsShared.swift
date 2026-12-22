import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif

// Partagé entre l'app et l'extension GloupsWidget
enum GloupsShared {
    static let appGroup = "group.info.gloups.app"
    static let summaryKey = "gloups.widget.summary"

    struct Summary: Codable {
        var child: String?
        var color: String?
        var feedAt: String?
        var feedLabel: String?
        var sleepRunning: Bool?
        var sleepAt: String?
        var diapers: Int?
        var diaperAt: String?
        var updatedAt: String?
        // Minuteurs en cours (pour que les boutons du widget sachent arrêter ou changer de sein)
        var runSleepId: String?
        var runBreastId: String?
        var runBreastSide: String?
        // Carte « journée en direct » (réglage de l'app ; absente = désactivée)
        var day: Day?
    }

    // Frise de la journée envoyée par l'app : minutes comptées depuis « from », sur « span » minutes (12 h passées + 3 h à venir)
    struct Day: Codable {
        var from: String?
        var span: Int?
        var sleeps: [[Int]]?
        var feeds: [Int]?
        var nextAt: String?
        var nextLo: String?
        var nextHi: String?
        var breast: Bool?
        var nextSide: String?
        var bottleMl: Int?     // dernier biberon (point de départ de la barre)
        var milk: String?      // lait du dernier biberon (breastmilk / formula)
        var ageDays: Int?      // âge de l'enfant, pour proposer des quantités adaptées
    }

    // Accès à la base pour les boutons du widget (jeton de session de l'app, valable environ 1 h)
    struct Auth: Codable {
        var url: String
        var key: String
        var token: String
        var exp: Double        // expiration du jeton, en secondes depuis 1970
        var family: String
        var child: String
        var childName: String?
    }
    static let authKey = "gloups.widget.auth"
    static let queueKey = "gloups.widget.queue"

    static var store: UserDefaults? { UserDefaults(suiteName: appGroup) }

    static func loadAuth() -> Auth? {
        guard let raw = store?.string(forKey: authKey), let data = raw.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(Auth.self, from: data)
    }

    static func saveSummary(_ s: Summary) {
        if let d = try? JSONEncoder().encode(s), let t = String(data: d, encoding: .utf8) { store?.set(t, forKey: summaryKey) }
    }

    static func iso(_ d: Date) -> String {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f.string(from: d)
    }

    static func date(_ s: String?) -> Date? {
        guard let s = s else { return nil }
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: s) { return d }
        f.formatOptions = [.withInternetDateTime]
        return f.date(from: s)
    }

    static func loadSummary() -> Summary? {
        guard let raw = UserDefaults(suiteName: appGroup)?.string(forKey: summaryKey),
              let data = raw.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(Summary.self, from: data)
    }
}

#if canImport(ActivityKit)
@available(iOS 16.1, *)
struct GloupsTimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var title: String
        var startedAt: Date
        var day: DayState? = nil
    }
    // Contenu de la carte « journée en direct » (kind == "day")
    public struct DayState: Codable, Hashable {
        var from: Date
        var span: Int
        var sleeps: [[Int]]
        var feeds: [Int]
        var nextAt: Date?
        var nextLo: Date?
        var nextHi: Date?
        var feedAt: Date?
        var feedLabel: String?
        var awakeSince: Date?
        var breast: Bool
        var nextSide: String
        // Étape affichée : "" (repos), "repas", "biberon", "couche", "ok"
        var step: String = ""
        var q: Int = 120
        var qs: [Int] = []
        var milk: String? = nil
        var okTitle: String? = nil
        var okSub: String? = nil
        var hit: Int? = nil     // pastille touchée (petit rebond avant la confirmation)
    }
    var eventId: String
    var kind: String
    var child: String
}
#endif

#if canImport(ActivityKit)
// Carte « journée en direct » : une Activité en direct affichée tant qu'aucun minuteur ne tourne.
// iOS limite une Activité à 8 h : elle est recréée à chaque mise à jour au-delà de 6 h.
enum GloupsDay {
    static let startedKey = "gloups.day.started"
    static let holdKey = "gloups.day.hold"

    // La confirmation reste affichée 2 s, même si l'app se réveille et met la carte à jour pendant ce temps
    static func holdConfirmation() { GloupsShared.store?.set(Date().timeIntervalSince1970 + 2, forKey: holdKey) }

    // Quatre quantités en multiples de 30 ml (une mesure de lait), selon l'âge (Axel : 30, 60, 90, 120 à 1 semaine)
    static func steps(ageDays: Int?) -> [Int] {
        let a = ageDays ?? 30
        let lo = a < 21 ? 30 : a < 45 ? 60 : a < 90 ? 90 : a < 150 ? 120 : 150
        return (0..<4).map { lo + $0 * 30 }
    }

    @available(iOS 16.2, *)
    static func state(_ s: GloupsShared.Summary) -> GloupsTimerAttributes.ContentState? {
        guard let d = s.day, let from = GloupsShared.date(d.from) else { return nil }
        let sleeping = s.sleepRunning == true
        let qs = steps(ageDays: d.ageDays)
        let usual = d.bottleMl ?? qs[1]
        let q = qs.min(by: { abs($0 - usual) < abs($1 - usual) }) ?? qs[1]
        var ds = GloupsTimerAttributes.DayState(
            from: from, span: max(60, d.span ?? 900), sleeps: d.sleeps ?? [], feeds: d.feeds ?? [],
            nextAt: GloupsShared.date(d.nextAt), nextLo: GloupsShared.date(d.nextLo), nextHi: GloupsShared.date(d.nextHi),
            feedAt: GloupsShared.date(s.feedAt), feedLabel: s.feedLabel,
            awakeSince: sleeping ? nil : GloupsShared.date(s.sleepAt),
            breast: d.breast == true, nextSide: d.nextSide == "d" ? "d" : "g")
        ds.q = q; ds.qs = qs; ds.milk = d.milk
        return GloupsTimerAttributes.ContentState(title: s.child ?? "Gloups", startedAt: from, day: ds)
    }

    // Change l'étape de la carte sans rien enregistrer (Repas, Biberon, Couche, retour, quantité)
    static func setStep(_ step: String, q: Int? = nil, hit: Int? = nil, okTitle: String? = nil, okSub: String? = nil) async {
        if #available(iOS 16.2, *) {
            guard let a = Activity<GloupsTimerAttributes>.activities.first(where: { $0.attributes.kind == "day" && $0.activityState == .active }) else { return }
            var st = a.content.state
            if step.isEmpty || step == "ok", let s = GloupsShared.loadSummary(), let fresh = state(s) { st = fresh }
            guard var d = st.day else { return }
            d.step = step
            if let q = q { d.q = q }
            d.okTitle = okTitle; d.okSub = okSub; d.hit = hit
            st.day = d
            await a.update(ActivityContent(state: st, staleDate: nil))
        }
    }

    static func sync() async {
        if #available(iOS 16.2, *) {
            let all = Activity<GloupsTimerAttributes>.activities
            let days = all.filter { $0.attributes.kind == "day" }
            let timer = all.contains { $0.attributes.kind != "day" && $0.activityState == .active }
            let s = GloupsShared.loadSummary()
            guard let s = s, s.runSleepId == nil, s.runBreastId == nil, !timer,
                  let st = state(s), ActivityAuthorizationInfo().areActivitiesEnabled else {
                for a in days { await a.end(nil, dismissalPolicy: .immediate) }
                return
            }
            let content = ActivityContent(state: st, staleDate: nil)
            let started = GloupsShared.store?.double(forKey: startedKey) ?? 0
            let fresh = Date().timeIntervalSince1970 - started < 6 * 3600
            if fresh, let a = days.first(where: { $0.activityState == .active }) {
                if a.content.state.day?.step == "ok", Date().timeIntervalSince1970 < GloupsShared.store?.double(forKey: holdKey) ?? 0 { return }
                var keep = st
                if let cur = a.content.state.day, ["repas", "biberon", "couche"].contains(cur.step), var nd = keep.day {
                    nd.step = cur.step; nd.q = cur.q; keep.day = nd
                }
                await a.update(ActivityContent(state: keep, staleDate: nil))
                for b in days where b.id != a.id { await b.end(nil, dismissalPolicy: .immediate) }
                return
            }
            for a in days { await a.end(nil, dismissalPolicy: .immediate) }
            if (try? Activity.request(attributes: GloupsTimerAttributes(eventId: "day", kind: "day", child: s.child ?? ""),
                                      content: content, pushType: GloupsLivePush.pushType)) != nil {
                GloupsShared.store?.set(Date().timeIntervalSince1970, forKey: startedKey)
            }
            GloupsLivePush.watchAll()
        }
    }
}
#endif
