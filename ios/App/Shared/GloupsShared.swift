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
