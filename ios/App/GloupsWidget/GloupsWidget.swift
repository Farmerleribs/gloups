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

struct GloupsTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GloupsTimerAttributes.self) { ctx in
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
        } dynamicIsland: { ctx in
            DynamicIsland {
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
