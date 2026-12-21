import WidgetKit
import SwiftUI
#if canImport(ActivityKit)
import ActivityKit
#endif

private let green = Color(red: 0x1F / 255, green: 0x4A / 255, blue: 0x3A / 255)
private let cream = Color(red: 0xF4 / 255, green: 0xEF / 255, blue: 0xE4 / 255)
private let amber = Color(red: 0xE9 / 255, green: 0xB9 / 255, blue: 0x7A / 255)
private let ink = Color(red: 0x1E / 255, green: 0x2A / 255, blue: 0x24 / 255)
private let night = Color(red: 0x5B / 255, green: 0x55 / 255, blue: 0xA6 / 255)

@main
struct GloupsWidgetBundle: WidgetBundle {
    var body: some Widget {
        GloupsHomeWidget()
        GloupsLockWidget()
        if #available(iOSApplicationExtension 18.0, *) {
            GloupsSleepControl()
            GloupsBreastLeftControl()
            GloupsBreastRightControl()
        }
        #if canImport(ActivityKit)
        GloupsTimerLiveActivity()
        #endif
    }
}

// MARK: - Widget d'écran d'accueil

struct GloupsEntry: TimelineEntry {
    let date: Date
    let summary: GloupsShared.Summary?
}

struct GloupsProvider: TimelineProvider {
    func placeholder(in context: Context) -> GloupsEntry { GloupsEntry(date: Date(), summary: sample) }
    func getSnapshot(in context: Context, completion: @escaping (GloupsEntry) -> Void) {
        completion(GloupsEntry(date: Date(), summary: context.isPreview ? sample : (GloupsShared.loadSummary() ?? sample)))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<GloupsEntry>) -> Void) {
        let e = GloupsEntry(date: Date(), summary: GloupsShared.loadSummary())
        completion(Timeline(entries: [e], policy: .after(Date().addingTimeInterval(30 * 60))))
    }
    private var sample: GloupsShared.Summary {
        let f = ISO8601DateFormatter()
        return GloupsShared.Summary(child: "Léa", color: nil, feedAt: f.string(from: Date().addingTimeInterval(-95 * 60)), feedLabel: "Sein gauche",
                                    sleepRunning: false, sleepAt: f.string(from: Date().addingTimeInterval(-40 * 60)), diapers: 4,
                                    diaperAt: f.string(from: Date().addingTimeInterval(-60 * 60)), updatedAt: nil)
    }
}

struct Stat: View {
    let title: String
    let color: Color
    let since: Date?
    let detail: String
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.caption2.weight(.semibold)).foregroundStyle(color)
            if let d = since {
                Text(d, style: .relative).font(.headline).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
            } else {
                Text("-").font(.headline).foregroundStyle(ink)
            }
            Text(detail).font(.caption2).foregroundStyle(ink.opacity(0.6)).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// Bouton du widget : lance ou arrête un minuteur sans ouvrir l'app (iOS 17)
struct QuickButton: View {
    let action: String
    let label: String
    let icon: String
    let active: Bool
    let compact: Bool
    var body: some View {
        let content = VStack(spacing: 3) {
            Image(systemName: active ? "stop.fill" : icon).font(compact ? .caption : .subheadline.weight(.semibold))
            Text(active ? "Arrêter" : label).font(.system(size: compact ? 10 : 12, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, minHeight: compact ? 40 : 44)
        .foregroundStyle(active ? cream : green)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(active ? green : green.opacity(0.10)))
        if #available(iOS 17.0, *) {
            Button(intent: GloupsQuickIntent(action: action)) { content }.buttonStyle(.plain)
        } else {
            Link(destination: URL(string: "gloups://minuteur?action=" + action)!) { content }
        }
    }
}

struct GloupsHomeView: View {
    @Environment(\.widgetFamily) var family
    let entry: GloupsEntry
    var body: some View {
        if let s = entry.summary {
            let compact = family == .systemSmall
            let buttons = HStack(spacing: compact ? 5 : 8) {
                QuickButton(action: "g", label: "Sein G", icon: "drop.fill", active: s.runBreastSide == "left", compact: compact)
                QuickButton(action: "d", label: "Sein D", icon: "drop.fill", active: s.runBreastSide == "right", compact: compact)
                QuickButton(action: "sommeil", label: "Sieste", icon: "moon.zzz.fill", active: s.sleepRunning == true, compact: compact)
            }
            let feed = Stat(title: "Dernier repas", color: Color(red: 0.66, green: 0.42, blue: 0.13),
                            since: GloupsShared.date(s.feedAt), detail: s.runBreastId != nil ? "tétée en cours" : (s.feedLabel ?? "aucun"))
            let sleep = Stat(title: s.sleepRunning == true ? "Dort depuis" : "Éveillé depuis", color: night,
                             since: GloupsShared.date(s.sleepAt), detail: s.sleepRunning == true ? "sieste en cours" : "dernier sommeil")
            VStack(alignment: .leading, spacing: compact ? 6 : 8) {
                HStack {
                    Text(s.child ?? "Gloups").font(.subheadline.weight(.bold)).foregroundStyle(green)
                    Spacer()
                    if !compact {
                        Text("\(s.diapers ?? 0) couche\((s.diapers ?? 0) > 1 ? "s" : "") aujourd'hui").font(.caption2).foregroundStyle(ink.opacity(0.6))
                    }
                }
                if compact {
                    feed
                } else {
                    HStack(alignment: .top, spacing: 10) { feed; sleep }
                }
                Spacer(minLength: 0)
                buttons
            }
        } else {
            VStack(alignment: .leading, spacing: 6) {
                Text("Gloups").font(.headline).foregroundStyle(green)
                Text("Ouvrez l'app pour afficher le carnet de bébé.").font(.caption).foregroundStyle(ink.opacity(0.7))
            }
        }
    }
}

struct GloupsHomeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GloupsHome", provider: GloupsProvider()) { entry in
            if #available(iOS 17.0, *) {
                GloupsHomeView(entry: entry).containerBackground(cream, for: .widget)
            } else {
                GloupsHomeView(entry: entry).padding().background(cream)
            }
        }
        .configurationDisplayName("Gloups")
        .description("Dernier repas et sommeil, et un minuteur lancé d'un tap.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Écran verrouillé : statut du jour (au-dessus ou à côté de l'heure)

struct GloupsLockView: View {
    @Environment(\.widgetFamily) var family
    let entry: GloupsEntry
    var body: some View {
        let s = entry.summary
        let feed = GloupsShared.date(s?.feedAt)
        let sleeping = s?.sleepRunning == true
        let sleepAt = GloupsShared.date(s?.sleepAt)
        switch family {
        case .accessoryInline:
            // Une ligne à côté de la date
            if let f = feed {
                Text("Repas il y a ") + Text(f, style: .relative)
            } else {
                Text("Gloups : aucun repas noté")
            }
        case .accessoryCircular:
            // Pastille : temps depuis le dernier repas
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Image(systemName: s?.runBreastId != nil ? "drop.fill" : "fork.knife").font(.caption2)
                    if let f = feed {
                        Text(f, style: .timer).font(.system(size: 12, weight: .semibold).monospacedDigit())
                            .multilineTextAlignment(.center).minimumScaleFactor(0.6).lineLimit(1)
                    } else {
                        Text("-").font(.caption.weight(.semibold))
                    }
                }
                .padding(4)
            }
            .widgetAccentable()
        default:
            // Rectangle sous l'heure : repas, sommeil, couches
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 4) {
                    Image(systemName: "fork.knife").font(.caption2)
                    if let f = feed {
                        (Text(s?.runBreastId != nil ? "Tétée depuis " : "Repas il y a ") + Text(f, style: .relative)).font(.headline).lineLimit(1).minimumScaleFactor(0.7)
                    } else {
                        Text("Aucun repas noté").font(.headline).lineLimit(1)
                    }
                }
                .widgetAccentable()
                HStack(spacing: 4) {
                    Image(systemName: sleeping ? "moon.zzz.fill" : "sun.max.fill").font(.caption2)
                    if let z = sleepAt {
                        (Text(sleeping ? "Dort depuis " : "Éveillé depuis ") + Text(z, style: .relative)).font(.caption).lineLimit(1).minimumScaleFactor(0.7)
                    } else {
                        Text("Sommeil : rien de noté").font(.caption).lineLimit(1)
                    }
                }
                Text("\(s?.diapers ?? 0) couche\((s?.diapers ?? 0) > 1 ? "s" : "") aujourd'hui").font(.caption2).opacity(0.75).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct GloupsLockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GloupsLock", provider: GloupsProvider()) { entry in
            GloupsLockView(entry: entry).containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Gloups · écran verrouillé")
        .description("Le dernier repas, le sommeil et les couches du jour, sans déverrouiller.")
        .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

// MARK: - Commandes (iOS 18) : boutons de l'écran verrouillé et du Centre de contrôle, sans ouvrir l'app

@available(iOSApplicationExtension 18.0, *)
struct GloupsSleepControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "info.gloups.app.control.sleep") {
            ControlWidgetButton(action: GloupsQuickIntent(action: "sommeil")) {
                Label("Sieste", systemImage: "moon.zzz.fill")
            }
        }
        .displayName("Gloups · Sieste")
        .description("Lance ou arrête le minuteur de sommeil.")
    }
}

// Une structure par côté : WidgetKit crée chaque commande sans paramètre (init() obligatoire)
@available(iOSApplicationExtension 18.0, *)
private func breastControl(_ side: String) -> some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "info.gloups.app.control.breast." + side) {
        ControlWidgetButton(action: GloupsQuickIntent(action: side)) {
            Label(side == "g" ? "Sein gauche" : "Sein droit", systemImage: "drop.fill")
        }
    }
    .displayName(side == "g" ? "Gloups · Sein gauche" : "Gloups · Sein droit")
    .description("Lance ou arrête la tétée de ce côté.")
}

@available(iOSApplicationExtension 18.0, *)
struct GloupsBreastLeftControl: ControlWidget {
    var body: some ControlWidgetConfiguration { breastControl("g") }
}

@available(iOSApplicationExtension 18.0, *)
struct GloupsBreastRightControl: ControlWidget {
    var body: some ControlWidgetConfiguration { breastControl("d") }
}

// MARK: - Activité en direct : minuteur en cours sur l'écran verrouillé et dans la Dynamic Island

#if canImport(ActivityKit)
private func icon(_ kind: String) -> String {
    switch kind {
    case "sleep": return "moon.zzz.fill"
    case "cry": return "waveform"
    default: return "drop.fill"
    }
}

// Boutons du minuteur sur l'écran verrouillé et dans la Dynamic Island (iOS 17)
struct TimerActions: View {
    let ctx: ActivityViewContext<GloupsTimerAttributes>
    var body: some View {
        if #available(iOS 17.0, *) {
            HStack(spacing: 8) {
                if ctx.attributes.kind == "feed.breast" {
                    Button(intent: GloupsQuickIntent(action: "switch")) { pill("Changer de sein", "arrow.left.arrow.right", filled: false) }.buttonStyle(.plain)
                }
                Button(intent: GloupsQuickIntent(action: "stop:" + ctx.attributes.eventId)) {
                    pill(ctx.attributes.kind == "sleep" ? "Réveil" : "Arrêter", ctx.attributes.kind == "sleep" ? "sun.max.fill" : "stop.fill", filled: true)
                }.buttonStyle(.plain)
            }
        }
    }
    func pill(_ t: String, _ icon: String, filled: Bool) -> some View {
        Label(t, systemImage: icon).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
            .frame(maxWidth: .infinity, minHeight: 38)
            .foregroundStyle(filled ? green : cream)
            .background(Capsule().fill(filled ? amber : Color.white.opacity(0.14)))
    }
}

// ---------- Carte permanente de l'écran verrouillé ----------
// Même style que la carte du minuteur. Chaque toucher passe par GloupsQuickIntent, qui change l'étape
// de la carte (repas, biberon, couche, confirmation) ; iOS anime le passage d'une étape à l'autre.
private func dayPill(_ t: String, _ icon: String?, filled: Bool) -> some View {
    HStack(spacing: 6) {
        if let icon = icon { Image(systemName: icon).font(.subheadline.weight(.semibold)) }
        Text(t).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
    }
    .frame(maxWidth: .infinity, minHeight: 38)
    .foregroundStyle(filled ? green : cream)
    .background(Capsule().fill(filled ? amber : Color.white.opacity(0.14)))
}

private func roundButton(_ action: String, _ icon: String) -> some View {
    Button(intent: GloupsQuickIntent(action: action)) {
        Image(systemName: icon).font(.footnote.weight(.bold)).foregroundStyle(cream)
            .frame(width: 32, height: 32).background(Circle().fill(Color.white.opacity(0.12)))
    }.buttonStyle(.plain)
}

private func iconDisc(_ icon: String, _ size: CGFloat = 44) -> some View {
    Image(systemName: icon).font(size > 40 ? .title2 : .title3).foregroundStyle(amber)
        .frame(width: size, height: size).background(Circle().fill(Color.white.opacity(0.12)))
}

struct DayAgo: View {
    let f: Date
    var body: some View {
        if #available(iOS 18.0, *) {
            Text(.currentDate, format: .reference(to: f, allowedFields: [.hour, .minute], maxFieldCount: 2, thresholdField: .minute))
        } else {
            Text(f, style: .relative)
        }
    }
}

struct DayIdle: View {
    let child: String
    let d: GloupsTimerAttributes.DayState
    var body: some View {
        VStack(spacing: 13) {
            HStack(spacing: 14) {
                iconDisc("fork.knife")
                VStack(alignment: .leading, spacing: 2) {
                    Text("Dernier repas").font(.headline).foregroundStyle(cream)
                    Text((d.feedLabel ?? "Aucun repas noté") + " · " + child).font(.subheadline).foregroundStyle(cream.opacity(0.7)).lineLimit(1)
                }
                Spacer(minLength: 6)
                if let f = d.feedAt {
                    DayAgo(f: f).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(cream)
                        .multilineTextAlignment(.trailing).lineLimit(2).minimumScaleFactor(0.7).frame(maxWidth: 120, alignment: .trailing)
                }
            }
            HStack(spacing: 8) {
                Button(intent: GloupsQuickIntent(action: "ui:repas")) { dayPill("Repas", "drop.fill", filled: true) }.buttonStyle(.plain)
                Button(intent: GloupsQuickIntent(action: "ui:couche")) { dayPill("Couche", "checkmark.circle", filled: false) }.buttonStyle(.plain)
                Button(intent: GloupsQuickIntent(action: "sommeil")) { dayPill("Dodo", "moon.fill", filled: false) }.buttonStyle(.plain)
            }
        }
    }
}

struct DayRepas: View {
    let d: GloupsTimerAttributes.DayState
    var body: some View {
        VStack(spacing: 13) {
            HStack(spacing: 14) {
                iconDisc("fork.knife")
                VStack(alignment: .leading, spacing: 2) {
                    Text("Nouveau repas").font(.headline).foregroundStyle(cream)
                    Text("Dernier : " + (d.feedLabel ?? "aucun").lowercased()).font(.subheadline).foregroundStyle(cream.opacity(0.7)).lineLimit(1)
                }
                Spacer(minLength: 6)
                roundButton("ui:idle", "xmark")
            }
            HStack(spacing: 8) {
                Button(intent: GloupsQuickIntent(action: "ui:biberon")) { dayPill("Biberon", "waterbottle.fill", filled: true) }.buttonStyle(.plain)
                Button(intent: GloupsQuickIntent(action: "g")) { dayPill("Sein G", "drop.fill", filled: false) }.buttonStyle(.plain)
                Button(intent: GloupsQuickIntent(action: "d")) { dayPill("Sein D", "drop.fill", filled: false) }.buttonStyle(.plain)
            }
        }
    }
}

// Barre de quantité : on touche une graduation, le curseur y glisse (iOS n'autorise pas le glissement au doigt ici)
struct DayBottle: View {
    let d: GloupsTimerAttributes.DayState
    var body: some View {
        let qs = d.qs.isEmpty ? [60, 90, 120, 150, 180, 210] : d.qs
        let i = qs.firstIndex(of: d.q) ?? 0
        VStack(spacing: 6) {
            HStack(spacing: 10) {
                iconDisc("waterbottle.fill", 34)
                Text("Biberon").font(.headline).foregroundStyle(cream)
                Spacer(minLength: 6)
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    Text("\(d.q)").font(.title2.weight(.bold).monospacedDigit()).contentTransition(.numericText(value: Double(d.q)))
                    Text("ml").font(.footnote.weight(.semibold)).opacity(0.7)
                }.foregroundStyle(cream)
                roundButton("ui:repas", "chevron.left")
            }
            GeometryReader { g in
                let w = g.size.width, n = CGFloat(qs.count), x = (CGFloat(i) + 0.5) / n * w
                ZStack(alignment: .topLeading) {
                    Capsule().fill(Color.white.opacity(0.12)).frame(width: w * (1 - 1 / n), height: 8).offset(x: w / n / 2, y: 13)
                    Capsule().fill(LinearGradient(colors: [amber.opacity(0.5), amber], startPoint: .leading, endPoint: .trailing))
                        .frame(width: max(8, x - w / n / 2), height: 8).offset(x: w / n / 2, y: 13)
                    Circle().fill(Color(red: 1, green: 0.973, blue: 0.918)).frame(width: 24, height: 24)
                        .overlay(Circle().stroke(amber.opacity(0.4), lineWidth: 4)).offset(x: x - 12, y: 5)
                    HStack(spacing: 0) {
                        ForEach(qs, id: \.self) { v in
                            Button(intent: GloupsQuickIntent(action: "q:\(v)")) {
                                VStack(spacing: 0) {
                                    Capsule().fill(cream.opacity(0.35)).frame(width: 2, height: 10).padding(.top, 12)
                                    Spacer(minLength: 0)
                                    Text("\(v)").font(.caption.weight(v == d.q ? .heavy : .semibold))
                                        .foregroundStyle(v == d.q ? amber : cream.opacity(0.6))
                                }
                                .frame(maxWidth: .infinity, maxHeight: .infinity).contentShape(Rectangle())
                            }.buttonStyle(.plain)
                        }
                    }
                }
            }
            .frame(height: 44)
            Button(intent: GloupsQuickIntent(action: "bib")) { dayPill("Noter \(d.q) ml", "waterbottle.fill", filled: true) }.buttonStyle(.plain)
        }
    }
}

struct DayCouche: View {
    var body: some View {
        VStack(spacing: 13) {
            HStack(spacing: 14) {
                iconDisc("checkmark.circle")
                VStack(alignment: .leading, spacing: 2) {
                    Text("Couche").font(.headline).foregroundStyle(cream)
                    Text("Qu'y avait-il ?").font(.subheadline).foregroundStyle(cream.opacity(0.7))
                }
                Spacer(minLength: 6)
                roundButton("ui:idle", "xmark")
            }
            HStack(spacing: 8) {
                Button(intent: GloupsQuickIntent(action: "c:pipi")) { dayPill("Pipi", nil, filled: true) }.buttonStyle(.plain)
                Button(intent: GloupsQuickIntent(action: "c:selles")) { dayPill("Selles", nil, filled: false) }.buttonStyle(.plain)
                Button(intent: GloupsQuickIntent(action: "c:deux")) { dayPill("Les deux", nil, filled: false) }.buttonStyle(.plain)
            }
        }
    }
}

struct DayOk: View {
    let d: GloupsTimerAttributes.DayState
    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: "checkmark.circle").font(.system(size: 40, weight: .medium)).foregroundStyle(amber)
            VStack(alignment: .leading, spacing: 2) {
                Text(d.okTitle ?? "Noté").font(.headline).foregroundStyle(cream)
                Text(d.okSub ?? "").font(.subheadline).foregroundStyle(cream.opacity(0.7)).lineLimit(1)
            }
            Spacer()
        }
        .padding(.vertical, 6)
    }
}

struct DayCard: View {
    let child: String
    let d: GloupsTimerAttributes.DayState
    var body: some View {
        Group {
            switch d.step {
            case "repas": DayRepas(d: d)
            case "biberon": DayBottle(d: d)
            case "couche": DayCouche()
            case "ok": DayOk(d: d)
            default: DayIdle(child: child, d: d)
            }
        }
        .id(d.step)
        .transition(.push(from: d.step.isEmpty || d.step == "ok" ? .leading : .trailing))
    }
}

struct GloupsTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GloupsTimerAttributes.self) { ctx in
            if ctx.attributes.kind == "day", let d = ctx.state.day {
                DayCard(child: ctx.state.title, d: d)
                    .padding(16)
                    .activityBackgroundTint(green)
                    .activitySystemActionForegroundColor(cream)
            } else {
            VStack(spacing: 12) {
            HStack(spacing: 14) {
                Image(systemName: icon(ctx.attributes.kind)).font(.title2).foregroundStyle(amber)
                    .frame(width: 44, height: 44).background(Circle().fill(Color.white.opacity(0.12)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(ctx.state.title).font(.headline).foregroundStyle(cream)
                    Text(ctx.attributes.child).font(.subheadline).foregroundStyle(cream.opacity(0.7))
                }
                Spacer()
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                    .font(.title2.monospacedDigit().weight(.semibold)).foregroundStyle(cream)
                    .multilineTextAlignment(.trailing).frame(maxWidth: 110)
            }
            TimerActions(ctx: ctx)
            }
            .padding(16)
            .activityBackgroundTint(green)
            .activitySystemActionForegroundColor(cream)
            }
        } dynamicIsland: { ctx in
            if ctx.attributes.kind == "day", let d = ctx.state.day {
                return DynamicIsland {
                    DynamicIslandExpandedRegion(.bottom) { DayCard(child: ctx.state.title, d: d) }
                } compactLeading: {
                    Image(systemName: "fork.knife").foregroundStyle(amber)
                } compactTrailing: {
                    if let f = d.feedAt {
                        Text(timerInterval: f...Date.distantFuture, countsDown: false).monospacedDigit().frame(maxWidth: 52)
                    }
                } minimal: {
                    Image(systemName: "fork.knife").foregroundStyle(amber)
                }
                .keylineTint(amber)
            }
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(ctx.state.title, systemImage: icon(ctx.attributes.kind)).font(.subheadline).foregroundStyle(amber)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                        .font(.title3.monospacedDigit()).multilineTextAlignment(.trailing).frame(maxWidth: 90)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    TimerActions(ctx: ctx)
                }
            } compactLeading: {
                Image(systemName: icon(ctx.attributes.kind)).foregroundStyle(amber)
            } compactTrailing: {
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                    .monospacedDigit().frame(maxWidth: 52)
            } minimal: {
                Image(systemName: icon(ctx.attributes.kind)).foregroundStyle(amber)
            }
            .keylineTint(amber)
        }
    }
}
#endif
