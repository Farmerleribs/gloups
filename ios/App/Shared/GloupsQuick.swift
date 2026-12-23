import Foundation
import WidgetKit
#if canImport(ActivityKit)
import ActivityKit
#endif
#if canImport(AppIntents)
import AppIntents
#endif

// Boutons du widget : lancer ou arrêter un minuteur sans ouvrir l'app.
// La saisie part directement dans la base ; sans réseau ou si la session a expiré,
// elle est gardée en attente et envoyée à la prochaine ouverture de l'app.
enum GloupsQuick {
    static func run(_ action: String) async {
        #if canImport(ActivityKit)
        // Navigation dans la carte de l'écran verrouillé : rien n'est enregistré
        if action.hasPrefix("ui:") { await GloupsDay.setStep(String(action.dropFirst(3)) == "idle" ? "" : String(action.dropFirst(3))); return }
        #endif
        #if canImport(ActivityKit)
        let known = GloupsDay.fresh()
        #else
        let known = GloupsShared.loadSummary()
        #endif
        guard var s = known, let auth = GloupsShared.loadAuth() else { return }
        #if canImport(ActivityKit)
        if action.hasPrefix("bq:"), let q = Int(action.dropFirst(3)) { await GloupsDay.setStep("biberon", q: q, hit: q) }
        #endif
        let now = Date(), at = GloupsShared.iso(now)
        var ops: [[String: Any]] = []
        func newId() -> String { UUID().uuidString.lowercased() }
        func start(_ id: String, _ type: String, _ data: [String: Any]) -> [String: Any] {
            ["op": "start", "id": id, "type": type, "data": data, "started_at": at, "family_id": auth.family, "child_id": auth.child]
        }
        func stop(_ id: String) -> [String: Any] { ["op": "stop", "id": id, "ended_at": at] }
        // Saisie instantanée (biberon, couche) : début = fin
        func log(_ type: String, _ data: [String: Any]) -> [String: Any] {
            ["op": "log", "id": newId(), "type": type, "data": data, "started_at": at, "ended_at": at, "family_id": auth.family, "child_id": auth.child]
        }
        var ok: (String, String)? = nil

        var action = action
        let startedBreast = s.runBreastId != nil ? GloupsShared.date(s.runBreastAt ?? s.feedAt) : nil
        // Depuis l'écran verrouillé : « switch » change de sein, « stop:<id> » arrête ce minuteur-là
        if action == "switch" { action = s.runBreastSide == "left" ? "d" : "g" }
        if action.hasPrefix("stop:") {
            let id = String(action.dropFirst(5))
            ops.append(stop(id))
            if s.runBreastId == id { s.feedLabel = breastLabel(s.runBreastSide); s.runBreastId = nil; s.runBreastSide = nil; s.runBreastAt = nil; s.feedAt = at }
            if s.runSleepId == id { s.runSleepId = nil; s.sleepRunning = false; s.sleepAt = at }
            action = "done"
        }
        switch action {
        case "done": break
        case _ where action.hasPrefix("bq:"):
            let q = Int(action.dropFirst(3)) ?? 120
            var milk: String? = s.day?.milk
            #if canImport(ActivityKit)
            if #available(iOS 16.2, *), let d = Activity<GloupsTimerAttributes>.activities.first(where: { $0.attributes.kind == "day" })?.content.state.day, d.milk != nil { milk = d.milk }
            #endif
            var data: [String: Any] = ["ml": q]
            if let m = milk { data["milk"] = m }
            ops.append(log("feed.bottle", data))
            s.feedAt = at; s.feedLabel = "Biberon \(q) ml"
            if var d = s.day { d.bottleMl = q; d.breast = false; s.day = d }
            ok = ("Biberon noté", "\(q) ml · à l'instant")
        case "c:pipi", "c:selles", "c:deux":
            let pee = action != "c:selles", poo = action != "c:pipi"
            ops.append(log("diaper", ["pee": pee, "poo": poo]))
            s.diapers = (s.diapers ?? 0) + 1; s.diaperAt = at
            ok = ("Couche notée", (pee && poo ? "Pipi et selles" : poo ? "Selles" : "Pipi") + " · à l'instant")
        case "sommeil":
            if let rid = s.runSleepId {
                ops.append(stop(rid)); s.runSleepId = nil; s.sleepRunning = false
            } else {
                let id = newId(); ops.append(start(id, "sleep", [:])); s.runSleepId = id; s.sleepRunning = true
            }
            s.sleepAt = at
        case "g", "d":
            let side = action == "g" ? "left" : "right"
            var sameSide = false
            if let rid = s.runBreastId {
                ops.append(stop(rid)); sameSide = s.runBreastSide == side
                s.feedLabel = breastLabel(s.runBreastSide)
                s.runBreastId = nil; s.runBreastSide = nil; s.runBreastAt = nil; s.feedAt = at
            }
            if !sameSide {
                let id = newId(); ops.append(start(id, "feed.breast", ["side": side]))
                s.runBreastId = id; s.runBreastSide = side; s.runBreastAt = at; s.feedAt = at
                s.feedLabel = side == "left" ? "Sein gauche" : "Sein droit"
            }
        default: return
        }
        GloupsShared.saveSummary(s)
        // L'envoi part en parallèle : la carte n'attend jamais le réseau pour réagir
        let batch = ops
        async let sent: Void = flush(batch, auth)
        // Repas noté ici : l'alarme du prochain repas se décale (tétée en cours : elle attend la fin)
        let breast = ops.contains { $0["type"] as? String == "feed.breast" }, fed = s.runBreastId == nil && s.feedAt == at
        let mealStart: Date? = fed ? (startedBreast ?? now) : nil, mealEnd: Date? = fed ? now : nil
        async let shifted: Void = GloupsAlarm.mealLogged(fed || breast, child: auth.child, start: mealStart, end: mealEnd)
        #if canImport(ActivityKit)
        if let ok = ok {
            // Le temps de voir la goutte se remplir avant la confirmation
            if action.hasPrefix("bq:") { try? await Task.sleep(nanoseconds: 420_000_000) }
            GloupsDay.holdConfirmation()
            await GloupsDay.setStep("ok", okTitle: ok.0, okSub: ok.1)
            WidgetCenter.shared.reloadAllTimelines()
            try? await Task.sleep(nanoseconds: 2_200_000_000)
            await GloupsDay.sync()   // retour au repos ; recrée la carte si iOS l'a retirée entre-temps
            _ = await (sent, shifted)
            return
        }
        #endif
        // Pleurs arrêtés depuis l'écran verrouillé : leur minuteur n'est pas suivi dans le résumé, on le ferme directement
        if let stopped = batch.first(where: { $0["op"] as? String == "stop" })?["id"] as? String { await endActivity(stopped) }
        await syncActivity(s, child: auth.childName ?? s.child ?? "")
        #if canImport(ActivityKit)
        await GloupsDay.sync()
        #endif
        WidgetCenter.shared.reloadAllTimelines()
        _ = await (sent, shifted)
    }

    // Envoie les saisies dans l'ordre ; celles qui ne passent pas attendent la prochaine ouverture de l'app
    static func flush(_ ops: [[String: Any]], _ auth: GloupsShared.Auth) async {
        await GloupsGate.network.run {
            var down = false
            for op in ops {
                // Réseau en panne, ou départ de ce minuteur encore en attente : la saisie rejoint la file, dans l'ordre
                if down || waiting(op["id"] as? String) { enqueue(op) }
                else if !(await send(op, auth)) { down = true; enqueue(op) }
            }
        }
    }

    static func breastLabel(_ side: String?) -> String { side == "left" ? "Sein gauche" : side == "right" ? "Sein droit" : "Tétée" }

    static func waiting(_ id: String?) -> Bool {
        guard let id = id, let raw = GloupsShared.store?.string(forKey: GloupsShared.queueKey) else { return false }
        return raw.contains(id)
    }

    static func send(_ op: [String: Any], _ auth: GloupsShared.Auth) async -> Bool {
        guard Date().timeIntervalSince1970 < auth.exp - 30 else { return false }
        var req: URLRequest
        var body: Any
        if op["op"] as? String == "log" {
            guard let u = URL(string: auth.url + "/rest/v1/events") else { return false }
            req = URLRequest(url: u); req.httpMethod = "POST"
            body = [["id": op["id"]!, "family_id": op["family_id"]!, "child_id": op["child_id"]!, "type": op["type"]!,
                     "data": op["data"]!, "started_at": op["started_at"]!, "ended_at": op["ended_at"]!, "source": "shortcut"]]
        } else if op["op"] as? String == "start" {
            guard let u = URL(string: auth.url + "/rest/v1/events") else { return false }
            req = URLRequest(url: u); req.httpMethod = "POST"
            body = [["id": op["id"]!, "family_id": op["family_id"]!, "child_id": op["child_id"]!, "type": op["type"]!,
                     "data": op["data"]!, "started_at": op["started_at"]!, "source": "shortcut"]]
        } else {
            guard let id = op["id"] as? String, let u = URL(string: auth.url + "/rest/v1/events?id=eq." + id) else { return false }
            req = URLRequest(url: u); req.httpMethod = "PATCH"
            body = ["ended_at": op["ended_at"]!]
        }
        req.setValue(auth.key, forHTTPHeaderField: "apikey")
        req.setValue("Bearer " + auth.token, forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("return=minimal", forHTTPHeaderField: "Prefer")
        req.timeoutInterval = 8
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (_, resp) = try? await URLSession.shared.data(for: req), let h = resp as? HTTPURLResponse else { return false }
        return (200..<300).contains(h.statusCode)
    }

    static func enqueue(_ op: [String: Any]) {
        let st = GloupsShared.store
        var q = (st?.string(forKey: GloupsShared.queueKey)).flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [[String: Any]] } ?? []
        q.append(op)
        if let d = try? JSONSerialization.data(withJSONObject: q), let t = String(data: d, encoding: .utf8) { st?.set(t, forKey: GloupsShared.queueKey) }
    }

    static func endActivity(_ id: String) async {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            for a in Activity<GloupsTimerAttributes>.activities where a.attributes.eventId == id { await a.end(nil, dismissalPolicy: .immediate) }
        }
        #endif
    }

    // Carte permanente désactivée dans Réglages : chaque minuteur a sa propre carte
    static func syncActivity(_ s: GloupsShared.Summary, child: String) async {
        #if canImport(ActivityKit)
        if s.day != nil { return }   // la carte permanente montre elle-même le minuteur (GloupsDay.sync)
        if #available(iOS 16.2, *) {
            var id: String? = nil, kind = "", title = "", startedAt = Date()
            if let b = s.runBreastId { id = b; kind = "feed.breast"; title = s.runBreastSide == "left" ? "Sein gauche" : "Sein droit"; startedAt = GloupsShared.date(s.runBreastAt ?? s.feedAt) ?? Date() }
            else if let z = s.runSleepId { id = z; kind = "sleep"; title = "Sommeil"; startedAt = GloupsShared.date(s.sleepAt) ?? Date() }
            for a in Activity<GloupsTimerAttributes>.activities where a.attributes.eventId != id && a.attributes.kind != "cry" { await a.end(nil, dismissalPolicy: .immediate) }
            guard let eid = id, ActivityAuthorizationInfo().areActivitiesEnabled else { return }
            let state = GloupsTimerAttributes.ContentState(title: title, startedAt: startedAt)
            if let a = Activity<GloupsTimerAttributes>.activities.first(where: { $0.attributes.eventId == eid }) {
                await a.update(ActivityContent(state: state, staleDate: nil))
            } else {
                _ = try? Activity.request(attributes: GloupsTimerAttributes(eventId: eid, kind: kind, child: child),
                                          content: ActivityContent(state: state, staleDate: nil), pushType: GloupsLivePush.pushType)
            }
            GloupsLivePush.watchAll()
        }
        #endif
    }
}

#if canImport(AppIntents)
// Exécuté dans l'app, en arrière-plan, pour pouvoir démarrer l'Activité en direct
@available(iOS 17.0, *)
struct GloupsQuickIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Minuteur Gloups"
    static var openAppWhenRun: Bool = false
    @Parameter(title: "Action") var action: String
    init() { action = "" }
    init(action: String) { self.action = action }
    func perform() async throws -> some IntentResult {
        await GloupsQuick.run(action)
        return .result()
    }
}
#endif
