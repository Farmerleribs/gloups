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
            for await data in a.pushTokenUpdates { await upload(hex(data), eventId: eid, kind: kind) }
        }
    }

    private static func hex(_ d: Data) -> String { d.map { String(format: "%02x", $0) }.joined() }

    private static func upload(_ token: String, eventId: String, kind: String) async {
        guard let auth = GloupsShared.loadAuth(), Date().timeIntervalSince1970 < auth.exp - 30,
              let u = URL(string: auth.url + "/rest/v1/live_activity_tokens?on_conflict=token") else { return }
        var req = URLRequest(url: u)
        req.httpMethod = "POST"
        req.setValue(auth.key, forHTTPHeaderField: "apikey")
        req.setValue("Bearer " + auth.token, forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
        req.timeoutInterval = 8
        let now = ISO8601DateFormatter().string(from: Date())
        req.httpBody = try? JSONSerialization.data(withJSONObject: [["token": token, "family_id": auth.family,
                                                                      "event_id": eventId, "kind": kind, "updated_at": now]])
        _ = try? await URLSession.shared.data(for: req)
    }
}
#endif
