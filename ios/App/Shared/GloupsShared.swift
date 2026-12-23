import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif

// Une tâche à la fois, dans l'ordre d'arrivée
actor GloupsGate {
    static let card = GloupsGate()      // carte : l'app et les boutons ne peuvent pas en créer deux en même temps
    static let network = GloupsGate()   // saisies : un arrêt ne part jamais avant le départ qu'il termine
    private var last: Task<Void, Never>?
    func run(_ work: @escaping @Sendable () async -> Void) async {
        let before = last
        let t = Task { await before?.value; await work() }
        last = t
        await t.value
    }
}

// Partagé entre l'app et l'extension GloupsWidget
enum GloupsShared {
    static let appGroup = "group.info.gloups.app"
    static let summaryKey = "gloups.widget.summary"

    struct Summary: Codable {
        var childId: String?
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
        var runBreastAt: String?     // début de la tétée en cours (feedAt : dernier repas terminé)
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

    // at : moment où ces données étaient vraies (maintenant, sauf reprise d'un envoi du serveur)
    static func saveSummary(_ s: Summary, at: Date = Date()) {
        var s = s; s.updatedAt = iso(at)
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
        var run: RunState? = nil    // minuteur affiché dans la carte permanente, à la place du repos
    }
    // Minuteur en cours, montré par la carte permanente elle-même
    public struct RunState: Codable, Hashable {
        var id: String
        var kind: String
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
        // Contenu calculé par le serveur après une saisie de l'autre parent (voir adopt)
        var server: Date? = nil
        var sleepId: String? = nil
        var sleepStart: Date? = nil
    }
    var eventId: String
    var kind: String
    var child: String
}
#endif

#if canImport(ActivityKit)
// Carte « journée en direct » : une seule Activité en direct, qui montre le repos ou le minuteur en cours.
// Elle change de contenu sans être remplacée : une Activité créée téléphone verrouillé s'affiche en plus
// en bannière, par-dessus l'horloge, sur les iPhone sans Dynamic Island.
// iOS limite une Activité à 8 h : l'app ouverte la renouvelle dès 30 min (rien ne se voit), l'app en
// arrière-plan seulement après 6 h.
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
        let sleeping = s.runSleepId != nil || s.sleepRunning == true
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
        var st = GloupsTimerAttributes.ContentState(title: s.child ?? "Gloups", startedAt: from, day: ds)
        if let b = s.runBreastId {
            st.title = s.runBreastSide == "left" ? "Sein gauche" : s.runBreastSide == "right" ? "Sein droit" : "Tétée"
            st.startedAt = GloupsShared.date(s.runBreastAt ?? s.feedAt) ?? Date()
            st.run = .init(id: b, kind: "feed.breast")
        } else if let z = s.runSleepId {
            st.title = "Sommeil"
            st.startedAt = GloupsShared.date(s.sleepAt) ?? Date()
            st.run = .init(id: z, kind: "sleep")
        }
        return st
    }

    // Résumé à jour. Quand l'autre parent a noté quelque chose, le serveur a mis la carte à jour mais l'app,
    // endormie, ne le sait pas : on reprend ce que montre la carte avant d'agir, sinon elle reviendrait en arrière.
    static func fresh() -> GloupsShared.Summary? {
        guard let s = GloupsShared.loadSummary() else { return nil }
        guard #available(iOS 16.2, *),
              let a = Activity<GloupsTimerAttributes>.activities.first(where: { $0.attributes.kind == "day" && $0.activityState == .active }),
              let n = adopt(a.content.state, in: s) else { return s }
        GloupsShared.saveSummary(n, at: a.content.state.day?.server ?? Date())
        return n
    }

    @available(iOS 16.2, *)
    static func adopt(_ st: GloupsTimerAttributes.ContentState, in old: GloupsShared.Summary) -> GloupsShared.Summary? {
        // Une milliseconde de marge : le résumé garde ses dates arrondies à la milliseconde
        guard let d = st.day, let at = d.server, old.day != nil,
              at.timeIntervalSince(GloupsShared.date(old.updatedAt) ?? .distantPast) > 0.001 else { return nil }
        var s = old
        let iso = { (x: Date?) in x.map(GloupsShared.iso) }
        s.feedAt = iso(d.feedAt); s.feedLabel = d.feedLabel
        s.runSleepId = d.sleepId; s.sleepRunning = d.sleepId != nil
        s.sleepAt = iso(d.sleepId != nil ? d.sleepStart : d.awakeSince)
        s.runBreastId = nil; s.runBreastSide = nil; s.runBreastAt = nil
        if let r = st.run, r.kind == "feed.breast" {
            s.runBreastId = r.id; s.runBreastAt = iso(st.startedAt)
            s.runBreastSide = st.title == "Sein gauche" ? "left" : st.title == "Sein droit" ? "right" : "both"
        }
        s.day?.bottleMl = d.q; s.day?.milk = d.milk; s.day?.breast = d.breast; s.day?.nextSide = d.nextSide
        return s
    }

    // Change l'étape de la carte sans rien enregistrer (Repas, Biberon, Couche, retour, quantité)
    static func setStep(_ step: String, q: Int? = nil, hit: Int? = nil, okTitle: String? = nil, okSub: String? = nil) async {
        await GloupsGate.card.run { await show(step, q: q, hit: hit, okTitle: okTitle, okSub: okSub) }
    }

    private static func show(_ step: String, q: Int?, hit: Int?, okTitle: String?, okSub: String?) async {
        if #available(iOS 16.2, *) {
            guard let a = Activity<GloupsTimerAttributes>.activities.first(where: { $0.attributes.kind == "day" && $0.activityState == .active }) else { return }
            var st = a.content.state
            if step.isEmpty || step == "ok", let s = fresh(), let now = state(s) { st = now }
            guard var d = st.day, st.run == nil || step.isEmpty else { return }   // un minuteur est affiché : il reste
            d.step = step
            if let q = q { d.q = q }
            d.okTitle = okTitle; d.okSub = okSub; d.hit = hit
            st.day = d
            await a.update(ActivityContent(state: st, staleDate: nil))
        }
    }

    // front : l'app est ouverte à l'écran
    static func sync(front: Bool = false) async {
        await GloupsGate.card.run { await refresh(front: front) }
    }

    private static func refresh(front: Bool) async {
        if #available(iOS 16.2, *) {
            let all = Activity<GloupsTimerAttributes>.activities
            let days = all.filter { $0.attributes.kind == "day" }
            // Un minuteur de pleurs lancé par une ancienne version garde sa propre carte
            let cry = all.contains { $0.attributes.kind == "cry" && $0.activityState == .active }
            guard let s = fresh(), !cry, let st = state(s), ActivityAuthorizationInfo().areActivitiesEnabled else {
                for a in days { await a.end(nil, dismissalPolicy: .immediate) }
                return
            }
            // Minuteurs lancés par une version précédente, qui avaient chacun leur carte
            for a in all where a.attributes.kind != "day" { await a.end(nil, dismissalPolicy: .immediate) }
            let age = Date().timeIntervalSince1970 - (GloupsShared.store?.double(forKey: startedKey) ?? 0)
            if age < (front ? 1800 : 6 * 3600), let a = days.first(where: { $0.activityState == .active }) {
                if st.run == nil, a.content.state.day?.step == "ok", Date().timeIntervalSince1970 < GloupsShared.store?.double(forKey: holdKey) ?? 0 { return }
                var keep = st
                if st.run == nil, a.content.state.run == nil, let cur = a.content.state.day, ["repas", "biberon", "couche"].contains(cur.step), var nd = keep.day {
                    nd.step = cur.step; nd.q = cur.q; keep.day = nd
                }
                await a.update(ActivityContent(state: keep, staleDate: nil))
                for b in days where b.id != a.id { await b.end(nil, dismissalPolicy: .immediate) }
                GloupsLivePush.watchAll()
                GloupsLivePush.register()
                return
            }
            for a in days { await a.end(nil, dismissalPolicy: .immediate) }
            if (try? Activity.request(attributes: GloupsTimerAttributes(eventId: "day", kind: "day", child: s.child ?? ""),
                                      content: ActivityContent(state: st, staleDate: nil), pushType: GloupsLivePush.pushType)) != nil {
                GloupsShared.store?.set(Date().timeIntervalSince1970, forKey: startedKey)
            }
            GloupsLivePush.watchAll()
        }
    }
}
#endif
