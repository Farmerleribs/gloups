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
    let id: String
    let kind: String
    var body: some View {
        if #available(iOS 17.0, *) {
            HStack(spacing: 8) {
                if kind == "feed.breast" {
                    Button(intent: GloupsQuickIntent(action: "switch")) { pill("Changer de sein", "arrow.left.arrow.right", filled: false) }.buttonStyle(.plain)
                }
                Button(intent: GloupsQuickIntent(action: "stop:" + id)) {
                    pill(kind == "sleep" ? "Réveil" : "Arrêter", kind == "sleep" ? "sun.max.fill" : "stop.fill", filled: true)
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

// Carte d'un minuteur en cours (sommeil, tétée)
struct TimerCard: View {
    let id: String
    let kind: String
    let child: String
    let st: GloupsTimerAttributes.ContentState
    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 14) {
                Image(systemName: icon(kind)).font(.title2).foregroundStyle(amber)
                    .frame(width: 44, height: 44).background(Circle().fill(Color.white.opacity(0.12)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(st.title).font(.headline).foregroundStyle(cream)
                    Text(child).font(.subheadline).foregroundStyle(cream.opacity(0.7))
                }
                Spacer()
                Text(timerInterval: st.startedAt...Date.distantFuture, countsDown: false)
                    .font(.title2.monospacedDigit().weight(.semibold)).foregroundStyle(cream)
                    .multilineTextAlignment(.trailing).frame(maxWidth: 110)
            }
            TimerActions(id: id, kind: kind)
        }
    }
}

// La même carte montre le repos ou le minuteur : l'un se fond dans l'autre, sans deuxième carte
struct LiveCard: View {
    let attrs: GloupsTimerAttributes
    let st: GloupsTimerAttributes.ContentState
    var body: some View {
        ZStack {
            if attrs.kind == "day", let r = st.run {
                TimerCard(id: r.id, kind: r.kind, child: attrs.child, st: st).transition(AnyTransition(.blurReplace).animation(DayMotion.swap))
            } else if attrs.kind == "day", let d = st.day {
                DayCard(child: st.title, d: d).transition(AnyTransition(.blurReplace).animation(DayMotion.swap))
            } else {
                TimerCard(id: attrs.eventId, kind: attrs.kind, child: attrs.child, st: st)
            }
        }
    }
}

// ---------- Carte permanente de l'écran verrouillé ----------
// Même style que la carte du minuteur. Chaque toucher passe par GloupsQuickIntent, qui change l'étape
// de la carte (repas, biberon, couche, confirmation).
// La carte garde la même ossature d'une étape à l'autre : l'en-tête et les capsules restent en place et
// seul leur contenu change. Rien ne traverse la carte, et chaque élément a sa propre animation.
// Limites d'iOS : 2 s au plus par animation, aucune en boucle.
private enum DayMotion {
    static let frame = Animation.smooth(duration: 0.38)
    static let swap = Animation.smooth(duration: 0.32)
    static let leave = Animation.easeOut(duration: 0.16)
    static func pop(_ i: Int) -> Animation { .spring(response: 0.42, dampingFraction: 0.72).delay(0.05 + Double(i) * 0.05) }
    static func fall(_ i: Int) -> Animation { .spring(response: 0.46, dampingFraction: 0.58).delay(0.04 + Double(i) * 0.06) }
    static func pour(_ i: Int) -> Animation { .spring(response: 0.62, dampingFraction: 0.62).delay(0.22 + Double(i) * 0.07) }
    static let hit = Animation.spring(response: 0.3, dampingFraction: 0.5)
}

private struct DayAction {
    let label: String
    let icon: String?
    let action: String
}

// « 2h 30min » : avance seul, minute par minute, sans réveiller l'app (iOS 18)
struct DayAgo: View {
    let f: Date
    var body: some View {
        if #available(iOS 18.0, *) {
            Text(TimeDataSource<Date>.durationOffset(to: f),
                 format: .units(allowed: [.hours, .minutes], width: .narrow, fractionalPart: .hide(rounded: .down)))
        } else {
            Text(f, style: .relative)
        }
    }
}

struct DayHeader: View {
    let child: String
    let d: GloupsTimerAttributes.DayState

    private var symbol: String {
        switch d.step {
        case "biberon": return "waterbottle.fill"
        case "couche", "ok": return "checkmark.circle"
        default: return "fork.knife"
        }
    }
    private var title: String {
        switch d.step {
        case "repas": return "Nouveau repas"
        case "biberon": return "Biberon"
        case "couche": return "Couche"
        case "ok": return d.okTitle ?? "Noté"
        default: return "Dernier repas"
        }
    }
    private var subtitle: String {
        switch d.step {
        case "repas": return "Dernier : " + (d.feedLabel == nil ? "aucun" : shortFeed.lowercased())
        case "biberon": return "Quelle quantité a bu \(child) ?"
        case "couche": return "Qu'y avait-il ?"
        case "ok": return d.okSub ?? ""
        default: return (d.feedLabel ?? "Aucun repas noté") + " · " + child
        }
    }

    private var shortFeed: String { (d.feedLabel ?? "").components(separatedBy: " · ").first ?? "" }

    // Heure du dernier repas, seulement au repos
    private var lastFeed: Date? { d.step.isEmpty ? d.feedAt : nil }

    var body: some View {
        let ok = d.step == "ok", inside = ["repas", "biberon", "couche"].contains(d.step)
        HStack(spacing: 14) {
            Image(systemName: symbol)
                .font(ok ? .system(size: 40, weight: .medium) : .title2)
                .contentTransition(.symbolEffect(.replace))
                .foregroundStyle(amber)
                .frame(width: ok ? nil : 44, height: ok ? nil : 44)
                .background(Circle().fill(Color.white.opacity(ok ? 0 : 0.12)))
            ZStack(alignment: .leading) {
                if let f = lastFeed {
                    // Au repos : le temps écoulé d'abord, l'heure en petit à droite (Axel, 22/12)
                    VStack(alignment: .leading, spacing: 0) {
                        Text("Dernier repas il y a").font(.subheadline).foregroundStyle(cream.opacity(0.7)).lineLimit(1).fixedSize()
                        Text(verbatim: "0").font(.title2.weight(.semibold)).hidden()
                    }
                    // Un temps qui avance réclame toute la largeur : posé par-dessus, il laisse sa place à l'heure, à droite
                    .overlay(alignment: .bottomLeading) {
                        DayAgo(f: f).font(.title2.weight(.semibold).monospacedDigit()).foregroundStyle(cream).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    .transition(AnyTransition(.blurReplace).animation(DayMotion.swap))
                } else {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(title).font(.headline).foregroundStyle(cream).lineLimit(1)
                        Text(subtitle).font(.subheadline).foregroundStyle(cream.opacity(0.7)).lineLimit(1)
                            .minimumScaleFactor(d.step == "biberon" ? 0.8 : 1)
                    }
                    .transition(AnyTransition(.blurReplace).animation(DayMotion.swap))
                }
            }
            Spacer(minLength: 6)
            if inside {
                // Même bouton pour fermer et revenir : seul le symbole change
                Button(intent: GloupsQuickIntent(action: d.step == "biberon" ? "ui:repas" : "ui:idle")) {
                    Image(systemName: d.step == "biberon" ? "chevron.left" : "xmark")
                        .contentTransition(.symbolEffect(.replace))
                        .font(.footnote.weight(.bold)).foregroundStyle(cream)
                        .frame(width: 32, height: 32).background(Circle().fill(Color.white.opacity(0.12)))
                }
                .buttonStyle(.plain)
                .transition(.asymmetric(insertion: .scale(scale: 0.6).combined(with: .opacity).animation(DayMotion.pop(1)),
                                        removal: .opacity.animation(DayMotion.leave)))
            } else if let f = lastFeed {
                VStack(alignment: .trailing, spacing: 2) {
                    Text(f, style: .time)
                    // « Biberon 120 ml · lait maternel » s'il y a la place, sinon « Biberon 120 ml »
                    ViewThatFits(in: .horizontal) {
                        Text(d.feedLabel ?? "")
                        Text(shortFeed).minimumScaleFactor(0.8)
                    }
                }
                .font(.footnote).foregroundStyle(cream.opacity(0.7)).lineLimit(1)
                .layoutPriority(1)
                .transition(.asymmetric(insertion: .opacity.animation(DayMotion.swap.delay(0.1)),
                                        removal: .opacity.animation(DayMotion.leave)))
            }
        }
        .animation(DayMotion.swap, value: d.step)
    }
}

// Capsule fixe dont le texte et l'icône se fondent dans les suivants
private struct DayPill: View {
    let a: DayAction
    let filled: Bool
    let order: Int
    var body: some View {
        ZStack {
            HStack(spacing: 6) {
                if let icon = a.icon { Image(systemName: icon).font(.subheadline.weight(.semibold)) }
                Text(a.label).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
            }
            .id(a.label)
            .transition(AnyTransition(.blurReplace).animation(DayMotion.swap.delay(Double(order) * 0.04)))
        }
        .frame(maxWidth: .infinity, minHeight: 38)
        .foregroundStyle(filled ? green : cream)
        .background(Capsule().fill(filled ? amber : Color.white.opacity(0.14)))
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
private let dropSize = CGSize(width: 36, height: 46)

// Le lait des gouttes. Toujours présent, invisible hors de l'étape Biberon : une vue qui vient d'apparaître
// ne peut pas animer son contenu dans une Activité en direct, une vue déjà là peut faire monter son niveau.
private struct DayMilk: View {
    let d: GloupsTimerAttributes.DayState
    let qs: [Int]
    var body: some View {
        let on = d.step == "biberon"
        HStack(spacing: 0) {
            ForEach(Array(qs.enumerated()), id: \.offset) { i, v in
                let hit = on && d.hit == v, glow = on && (hit || v == d.q)
                let level = hit ? 0.95 : 0.22 + 0.5 * Double(i) / Double(max(1, qs.count - 1))
                ZStack(alignment: .bottom) {
                    MilkDrop().fill(Color.white.opacity(0.10))
                    ZStack(alignment: .top) {
                        Rectangle().fill(LinearGradient(colors: [milkC, Color(red: 0.95, green: 0.87, blue: 0.74)], startPoint: .top, endPoint: .bottom))
                        Rectangle().fill(amber.opacity(0.55)).frame(height: 3)
                    }
                    .frame(height: on ? dropSize.height * level : 0)
                    .animation(on ? DayMotion.pour(i) : DayMotion.leave, value: on)
                    .animation(DayMotion.hit, value: hit)
                }
                .frame(width: dropSize.width, height: dropSize.height, alignment: .bottom)
                .clipShape(MilkDrop())
                .shadow(color: amber.opacity(glow ? 0.75 : 0), radius: 7)
                .scaleEffect(hit ? 1.15 : 1)
                .animation(DayMotion.hit, value: hit)
                .offset(y: on ? 0 : -22)
                .opacity(on ? 1 : 0)
                .animation(on ? DayMotion.fall(i) : DayMotion.leave, value: on)
                .frame(maxWidth: .infinity)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

// Contour, reflet et quantité : un toucher enregistre le biberon, sans confirmation (Axel, 21/12)
private struct DayDropButton: View {
    let v: Int
    let usual: Bool
    let hit: Bool
    var body: some View {
        Button(intent: GloupsQuickIntent(action: "bq:\(v)")) {
            VStack(spacing: 2) {
                ZStack(alignment: .bottom) {
                    MilkDrop().stroke(milkC.opacity(0.55), lineWidth: 1.5)
                    Capsule().fill(Color.white.opacity(0.35)).frame(width: 5, height: 11).rotationEffect(.degrees(20))
                        .offset(x: -9, y: -17)
                }
                .frame(width: dropSize.width, height: dropSize.height)
                .scaleEffect(hit ? 1.15 : 1)
                Text("\(v)").font(.system(size: 15, weight: .bold).monospacedDigit())
                    .foregroundStyle(usual || hit ? amber : cream)
            }
            .frame(maxWidth: .infinity).contentShape(Rectangle())
            .animation(DayMotion.hit, value: hit)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(v) ml")
    }
}

struct DayCard: View {
    let child: String
    let d: GloupsTimerAttributes.DayState

    private var actions: [DayAction] {
        switch d.step {
        case "biberon", "ok": return []
        case "repas": return [DayAction(label: "Biberon", icon: "waterbottle.fill", action: "ui:biberon"),
                              DayAction(label: "Sein G", icon: "drop.fill", action: "g"),
                              DayAction(label: "Sein D", icon: "drop.fill", action: "d")]
        case "couche": return [DayAction(label: "Pipi", icon: nil, action: "c:pipi"),
                               DayAction(label: "Selles", icon: nil, action: "c:selles"),
                               DayAction(label: "Les deux", icon: nil, action: "c:deux")]
        default: return [DayAction(label: "Repas", icon: "drop.fill", action: "ui:repas"),
                         DayAction(label: "Couche", icon: "checkmark.circle", action: "ui:couche"),
                         DayAction(label: "Dodo", icon: "moon.fill", action: "sommeil")]
        }
    }

    var body: some View {
        let ok = d.step == "ok", bottle = d.step == "biberon"
        let qs = d.qs.isEmpty ? [30, 60, 90, 120] : d.qs
        VStack(spacing: ok ? 0 : bottle ? 6 : 13) {
            DayHeader(child: child, d: d).padding(.vertical, ok ? 6 : 0)
            ZStack(alignment: .top) {
                Color.clear.frame(height: 0)
                HStack(spacing: 8) {
                    ForEach(Array(actions.enumerated()), id: \.offset) { i, a in
                        Button(intent: GloupsQuickIntent(action: a.action)) { DayPill(a: a, filled: i == 0, order: i) }
                            .buttonStyle(.plain)
                            .transition(.asymmetric(insertion: .scale(scale: 0.8).combined(with: .opacity).animation(DayMotion.pop(i)),
                                                    removal: .scale(scale: 0.92).combined(with: .opacity).animation(DayMotion.leave)))
                    }
                }
                HStack(spacing: 0) {
                    ForEach(Array((bottle ? qs : []).enumerated()), id: \.offset) { i, v in
                        DayDropButton(v: v, usual: v == d.q, hit: d.hit == v)
                            .transition(.asymmetric(insertion: .offset(y: -22).combined(with: .opacity).animation(DayMotion.fall(i)),
                                                    removal: .opacity.animation(DayMotion.leave)))
                    }
                }
            }
            .background(alignment: .top) { DayMilk(d: d, qs: qs) }
        }
        .animation(DayMotion.frame, value: d.step)
    }
}

struct GloupsTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GloupsTimerAttributes.self) { ctx in
            LiveCard(attrs: ctx.attributes, st: ctx.state)
                .padding(16)
                .activityBackgroundTint(green)
                .activitySystemActionForegroundColor(cream)
        } dynamicIsland: { ctx in
            if ctx.attributes.kind == "day", ctx.state.run == nil, let d = ctx.state.day {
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
            let kind = ctx.state.run?.kind ?? ctx.attributes.kind
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(ctx.state.title, systemImage: icon(kind)).font(.subheadline).foregroundStyle(amber)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                        .font(.title3.monospacedDigit()).multilineTextAlignment(.trailing).frame(maxWidth: 90)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    TimerActions(id: ctx.state.run?.id ?? ctx.attributes.eventId, kind: kind)
                }
            } compactLeading: {
                Image(systemName: icon(kind)).foregroundStyle(amber)
            } compactTrailing: {
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                    .monospacedDigit().frame(maxWidth: 52)
            } minimal: {
                Image(systemName: icon(kind)).foregroundStyle(amber)
            }
            .keylineTint(amber)
        }
    }
}
#endif
