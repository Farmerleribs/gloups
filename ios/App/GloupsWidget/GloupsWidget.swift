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

// Goutte de lait (forme des pastilles de quantité)
struct MilkDrop: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        let w = r.width, h = r.height
        p.move(to: CGPoint(x: r.midX, y: r.minY))
        p.addCurve(to: CGPoint(x: r.minX, y: r.minY + h * 0.64), control1: CGPoint(x: r.midX - w * 0.1, y: r.minY + h * 0.18), control2: CGPoint(x: r.minX, y: r.minY + h * 0.4))
        p.addArc(center: CGPoint(x: r.midX, y: r.minY + h * 0.64), radius: w / 2, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: true)
        p.addCurve(to: CGPoint(x: r.midX, y: r.minY), control1: CGPoint(x: r.maxX, y: r.minY + h * 0.4), control2: CGPoint(x: r.midX + w * 0.1, y: r.minY + h * 0.18))
        p.closeSubpath()
        return p
    }
}

private let milkC = Color(red: 1, green: 0.973, blue: 0.918)

// Gouttes de lait : un toucher enregistre le biberon, sans confirmation (Axel, 21/12)
struct DayBottle: View {
    let child: String
    let d: GloupsTimerAttributes.DayState
    var body: some View {
        let qs = d.qs.isEmpty ? [30, 60, 90, 120] : d.qs
        VStack(spacing: 6) {
            HStack(spacing: 14) {
                iconDisc("waterbottle.fill")
                VStack(alignment: .leading, spacing: 2) {
                    Text("Biberon").font(.headline).foregroundStyle(cream)
                    Text("Quelle quantité a bu \(child) ?").font(.subheadline).foregroundStyle(cream.opacity(0.7)).lineLimit(1).minimumScaleFactor(0.8)
                }
                Spacer(minLength: 6)
                roundButton("ui:repas", "chevron.left")
            }
            HStack(spacing: 0) {
                ForEach(Array(qs.enumerated()), id: \.offset) { i, v in
                    let usual = v == d.q, hit = d.hit == v
                    let level = hit ? 0.95 : 0.22 + 0.5 * Double(i) / Double(max(1, qs.count - 1))
                    Button(intent: GloupsQuickIntent(action: "bq:\(v)")) {
                        VStack(spacing: 2) {
                            ZStack(alignment: .bottom) {
                                MilkDrop().fill(Color.white.opacity(0.10))
                                GeometryReader { g in
                                    VStack(spacing: 0) {
                                        Spacer(minLength: 0)
                                        ZStack(alignment: .top) {
                                            Rectangle().fill(LinearGradient(colors: [milkC, Color(red: 0.95, green: 0.87, blue: 0.74)], startPoint: .top, endPoint: .bottom))
                                            Rectangle().fill(amber.opacity(0.55)).frame(height: 3)
                                        }
                                        .frame(height: g.size.height * level)
                                    }
                                }
                                .clipShape(MilkDrop())
                                MilkDrop().stroke(milkC.opacity(0.55), lineWidth: 1.5)
                                Capsule().fill(Color.white.opacity(0.35)).frame(width: 5, height: 11).rotationEffect(.degrees(20))
                                    .offset(x: -9, y: -17)
                            }
                            .frame(width: 36, height: 46)
                            .shadow(color: amber.opacity(usual || hit ? 0.75 : 0), radius: 7)
                            .scaleEffect(hit ? 1.15 : 1)
                            Text("\(v)").font(.system(size: 15, weight: .bold).monospacedDigit())
                                .foregroundStyle(usual || hit ? amber : cream)
                        }
                        .frame(maxWidth: .infinity).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .transition(.asymmetric(insertion: .move(edge: .top).combined(with: .opacity), removal: .opacity))
                    .animation(.spring(response: 0.45, dampingFraction: 0.55).delay(Double(i) * 0.08), value: d.step)
                }
            }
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
            case "biberon": DayBottle(child: child, d: d)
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
