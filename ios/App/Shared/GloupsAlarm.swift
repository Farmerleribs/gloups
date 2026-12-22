import Foundation
#if canImport(AppIntents)
import AppIntents
#endif
#if canImport(AlarmKit)
import AlarmKit
import ActivityKit
import SwiftUI
#endif

// Alarme du prochain repas (iOS 26) : une seule alarme système à la fois. Elle sonne même app fermée,
// en silencieux ou en mode Concentration. Pas de compte à rebours : la carte du minuteur garde sa place sur l'écran verrouillé.
enum GloupsAlarm {
    static let planKey = "gloups.alarm.plan", idKey = "gloups.alarm.id", testKey = "gloups.alarm.test", openKey = "gloups.alarm.open"
    static let opened = Notification.Name("gloups.alarm.opened")

    // Réglage envoyé par l'app. « at » vide : rien à programmer pour l'instant (tétée en cours, repas à venir)
    struct Plan: Codable, Equatable {
        var on: Bool
        var at: Double?        // heure de sonnerie, en secondes depuis 1970
        var minutes: Int       // délai après le repas
        var fromEnd: Bool      // compté depuis la fin du repas, sinon depuis son début
        var child: String      // identifiant de l'enfant
        var title: String
        var sound: String      // nom du fichier, extension comprise
        var w0: Int? = nil     // plage de nuit, en minutes depuis minuit : l'alarme n'y survit pas
        var w1: Int? = nil

        func inNight(_ t: Double) -> Bool {
            guard let a = w0, let b = w1, a != b else { return true }
            let c = Calendar.current.dateComponents([.hour, .minute], from: Date(timeIntervalSince1970: t))
            let x = (c.hour ?? 0) * 60 + (c.minute ?? 0)
            return a < b ? (x >= a && x < b) : (x >= a || x < b)
        }
    }

    static var plan: Plan? {
        get { GloupsShared.store?.data(forKey: planKey).flatMap { try? JSONDecoder().decode(Plan.self, from: $0) } }
        set { if let p = newValue, let d = try? JSONEncoder().encode(p) { GloupsShared.store?.set(d, forKey: planKey) } else { GloupsShared.store?.removeObject(forKey: planKey) } }
    }

    static var supported: Bool {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { return true }
        #endif
        return false
    }

    // Repas noté depuis l'écran verrouillé ou le widget, sans ouvrir l'app : l'alarme suit
    static func mealLogged(_ concerned: Bool, child: String, start: Date?, end: Date?) async {
        guard concerned, var p = plan, p.on, p.child == child else { return }
        p.at = end.map { ((p.fromEnd ? $0 : (start ?? $0)).addingTimeInterval(Double(p.minutes) * 60)).timeIntervalSince1970 }
        // Le repas du matin termine la nuit : pas d'alarme en pleine journée
        if let at = p.at, !p.inNight(at) { p.on = false; p.at = nil }
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { try? await GloupsAlarmKit.queue.apply(p) }
        #endif
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct GloupsAlarmInfo: AlarmMetadata {}

@available(iOS 26.0, *)
enum GloupsAlarmKit {
    enum Failure: Error { case denied }
    static let queue = Queue()

    // Un seul changement à la fois : deux demandes rapprochées ne doivent pas laisser deux alarmes
    actor Queue {
        private var tail: Task<Void, Error>?
        func apply(_ p: GloupsAlarm.Plan) async throws {
            let before = tail
            let mine = Task { _ = try? await before?.value; try await GloupsAlarmKit.apply(p) }
            tail = mine
            try await mine.value
        }
    }

    static func authorize() async throws {
        let m = AlarmManager.shared
        if m.authorizationState == .notDetermined { _ = try await m.requestAuthorization() }
        guard m.authorizationState == .authorized else { throw Failure.denied }
    }

    private static func storedId(_ key: String) -> UUID? { GloupsShared.store?.string(forKey: key).flatMap { UUID(uuidString: $0) } }

    private static func apply(_ p: GloupsAlarm.Plan) async throws {
        let all = (try? AlarmManager.shared.alarms) ?? []
        let old = storedId(GloupsAlarm.idKey), current = all.first { $0.id == old }
        guard p.on, let at = p.at, at > Date().timeIntervalSince1970 else {
            // L'heure vient d'arriver : elle est en train de sonner, ou sonne dans l'instant. On n'y touche pas.
            if p.on, current != nil, let was = GloupsAlarm.plan?.at, abs(was - Date().timeIntervalSince1970) < 60 { return }
            GloupsAlarm.plan = p
            // Celle qui sonne en ce moment s'arrête avec ses propres boutons, sauf si l'alarme vient d'être coupée
            if let c = current, c.state != .alerting || !p.on { try? AlarmManager.shared.cancel(id: c.id) }
            return
        }
        if let c = current, c.state != .alerting, GloupsAlarm.plan == p { return }
        try await authorize()
        // La nouvelle d'abord, l'ancienne ensuite : jamais de moment sans alarme
        let id = UUID()
        _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration(at: Date(timeIntervalSince1970: at), title: p.title, sound: p.sound, note: true))
        GloupsShared.store?.set(id.uuidString, forKey: GloupsAlarm.idKey)
        GloupsAlarm.plan = p
        let test = storedId(GloupsAlarm.testKey)
        for a in all where a.id != test { if a.state == .alerting { try? AlarmManager.shared.stop(id: a.id) }; try? AlarmManager.shared.cancel(id: a.id) }
    }

    static func test(sound: String) async throws {
        try await authorize()
        if let t = storedId(GloupsAlarm.testKey) { try? AlarmManager.shared.cancel(id: t) }
        let id = UUID()
        _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration(at: Date().addingTimeInterval(10), title: "Essai de l'alarme du repas", sound: sound, note: false))
        GloupsShared.store?.set(id.uuidString, forKey: GloupsAlarm.testKey)
    }

    static func stopRinging() {
        for a in (try? AlarmManager.shared.alarms) ?? [] where a.state == .alerting { try? AlarmManager.shared.stop(id: a.id) }
    }

    private static func configuration(at: Date, title: String, sound: String, note: Bool) -> AlarmManager.AlarmConfiguration<GloupsAlarmInfo> {
        let t = LocalizedStringResource(stringLiteral: title)
        let button = note ? AlarmButton(text: "Noter le repas", textColor: .black, systemImageName: "drop.fill") : nil
        let alert: AlarmPresentation.Alert
        if #available(iOS 26.1, *) {
            alert = AlarmPresentation.Alert(title: t, secondaryButton: button, secondaryButtonBehavior: note ? .custom : nil)
        } else {
            alert = AlarmPresentation.Alert(title: t, stopButton: AlarmButton(text: "Arrêter", textColor: .white, systemImageName: "stop.fill"),
                                            secondaryButton: button, secondaryButtonBehavior: note ? .custom : nil)
        }
        let attributes = AlarmAttributes<GloupsAlarmInfo>(presentation: AlarmPresentation(alert: alert), metadata: GloupsAlarmInfo(),
                                                          tintColor: Color(red: 0xE9 / 255, green: 0xB9 / 255, blue: 0x7A / 255))
        // Son absent de l'app : celui du système plutôt qu'une alarme muette
        let found = Bundle.main.url(forResource: sound, withExtension: nil) != nil
        return .alarm(schedule: .fixed(at), attributes: attributes, secondaryIntent: note ? GloupsAlarmOpenIntent() : nil, sound: found ? .named(sound) : .default)
    }
}

// Bouton « Noter le repas » de l'alarme : arrête la sonnerie et ouvre l'app sur la saisie
@available(iOS 26.0, *)
struct GloupsAlarmOpenIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Noter le repas"
    static var openAppWhenRun: Bool = true
    static var isDiscoverable: Bool = false
    func perform() async throws -> some IntentResult {
        GloupsAlarmKit.stopRinging()
        GloupsShared.store?.set(true, forKey: GloupsAlarm.openKey)
        await MainActor.run { NotificationCenter.default.post(name: GloupsAlarm.opened, object: nil) }
        return .result()
    }
}
#endif
