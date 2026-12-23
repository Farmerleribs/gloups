import Foundation
#if canImport(ActivityKit)
import ActivityKit

// Jetons APNs des Activités en direct, envoyés au serveur Gloups (table live_activity_tokens).
// Grâce à eux, quand un autre parent arrête ou lance un minuteur, le serveur met à jour
// la carte de l'écran verrouillé de cet iPhone, même si l'app dort.
@available(iOS 16.2, *)
enum GloupsLivePush {
    private static var watched = Set<String>()
    private static var startWatched = false
    private static let lock = NSLock()

    // Type de demande d'Activité : avec jeton push quand l'iPhone est connecté à une famille
    static var pushType: PushType? { GloupsShared.loadAuth() == nil ? nil : .token }

    // Suit les jetons de toutes les Activités en cours (appelé après chaque demande ou mise à jour)
    static func watchAll() {
        for a in Activity<GloupsTimerAttributes>.activities { watch(a) }
        lock.lock(); let first = !startWatched; startWatched = true; lock.unlock()
        if #available(iOS 17.2, *), first {
            Task {
                for await data in Activity<GloupsTimerAttributes>.pushToStartTokenUpdates {
                    await upload(hex(data), eventId: "start", kind: "start")
                }
            }
        }
    }

    static func watch(_ a: Activity<GloupsTimerAttributes>) {
        lock.lock(); let isNew = watched.insert(a.id).inserted; lock.unlock()
        guard isNew else { return }
        let eid = a.attributes.eventId, kind = a.attributes.kind
        Task {
            for await data in a.pushTokenUpdates {
                if kind == "day" { await tagNow(hex(data), a.content.state) } else { await upload(hex(data), eventId: eid, kind: kind) }
            }
        }
    }

    // Carte permanente : dit au serveur quel minuteur elle montre, et à quoi elle ressemble au repos.
    // Quand un autre parent arrête ce minuteur, le serveur la remet au repos au lieu de la fermer.
    private static var tagged = ""

    static func tag(_ a: Activity<GloupsTimerAttributes>, _ st: GloupsTimerAttributes.ContentState) {
        guard let t = a.pushToken else { return }
        Task { await tagNow(hex(t), st) }
    }

    static func release(next: String?) async {
        for a in Activity<GloupsTimerAttributes>.activities where a.attributes.kind == "day" {
            guard let t = a.pushToken else { continue }
            var st = a.content.state; st.run = next.map { .init(id: $0, kind: "") }   // changement de sein : la tétée suivante
            await tagNow(hex(t), st)
        }
    }

    private static func tagNow(_ token: String, _ st: GloupsTimerAttributes.ContentState) async {
        var rest: Any = NSNull()
        if st.run != nil {
            var r = st
            r.run = nil; r.title = GloupsShared.loadSummary()?.child ?? "Gloups"
            if let d = st.day { r.startedAt = d.from }
            r.day?.step = ""
            // Dates en secondes depuis 2001, le format attendu par ActivityKit
            if let d = try? JSONEncoder().encode(r), let o = try? JSONSerialization.jsonObject(with: d) { rest = o }
        }
        let key = token + (st.run?.id ?? "")
        lock.lock(); let same = tagged == key; lock.unlock()
        guard !same else { return }
        if await upload(token, eventId: st.run?.id ?? "day", kind: "day", rest: rest) { lock.lock(); tagged = key; lock.unlock() }
    }

    private static func hex(_ d: Data) -> String { d.map { String(format: "%02x", $0) }.joined() }

    @discardableResult
    private static func upload(_ token: String, eventId: String, kind: String, rest: Any? = nil) async -> Bool {
        guard let auth = GloupsShared.loadAuth(), Date().timeIntervalSince1970 < auth.exp - 30,
              let u = URL(string: auth.url + "/rest/v1/live_activity_tokens?on_conflict=token") else { return false }
        var req = URLRequest(url: u)
        req.httpMethod = "POST"
        req.setValue(auth.key, forHTTPHeaderField: "apikey")
        req.setValue("Bearer " + auth.token, forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
        req.timeoutInterval = rest == nil ? 8 : 3
        let now = ISO8601DateFormatter().string(from: Date())
        var row: [String: Any] = ["token": token, "family_id": auth.family, "event_id": eventId, "kind": kind, "updated_at": now]
        if let r = rest { row["rest"] = r }
        req.httpBody = try? JSONSerialization.data(withJSONObject: [row])
        guard let (_, resp) = try? await URLSession.shared.data(for: req), let h = resp as? HTTPURLResponse else { return false }
        return (200..<300).contains(h.statusCode)
    }
}
#endif
