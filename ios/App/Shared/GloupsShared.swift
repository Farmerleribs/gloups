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
    }
    var eventId: String
    var kind: String
    var child: String
}
#endif
