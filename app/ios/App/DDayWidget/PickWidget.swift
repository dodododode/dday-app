import WidgetKit
import SwiftUI
import AppIntents
import UIKit

// MARK: - 위젯 편집에서 고르는 항목

enum WidgetStyle: String, AppEnum {
    case photo, clean, color, number

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "모양"
    static var caseDisplayRepresentations: [WidgetStyle: DisplayRepresentation] = [
        .photo: "사진",
        .clean: "깔끔하게",
        .color: "디데이 색",
        .number: "숫자만 크게"
    ]
}

struct DDayEntity: AppEntity {
    let id: String
    let title: String
    let num: String

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "디데이"
    static var defaultQuery = DDayQuery()

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(title)", subtitle: "\(num)")
    }
}

struct DDayQuery: EntityQuery {
    private func all() -> [DDayEntity] {
        DDayStore.allRows(on: Date()).map { DDayEntity(id: $0.id, title: $0.title, num: $0.num) }
    }
    func entities(for identifiers: [DDayEntity.ID]) async throws -> [DDayEntity] {
        all().filter { identifiers.contains($0.id) }
    }
    func suggestedEntities() async throws -> [DDayEntity] { all() }
    func defaultResult() async -> DDayEntity? { all().first }
}

struct PickDDayIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "디데이 고르기"
    static var description = IntentDescription("위젯에 보여 줄 디데이와 모양을 골라요.")

    @Parameter(title: "디데이")
    var dday: DDayEntity?

    @Parameter(title: "모양", default: .photo)
    var style: WidgetStyle
}

// MARK: - 타임라인

struct PickEntry: TimelineEntry {
    let date: Date
    let row: DDayRow?
    let style: WidgetStyle
    let image: UIImage?
}

struct PickProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> PickEntry {
        PickEntry(date: Date(), row: DDayRow(id: "p", title: "우리 사귄 날", num: "100일", sub: "2026.9.3 (목)부터", color: DDayStore.color(nil), soon: 0), style: .clean, image: nil)
    }

    func snapshot(for configuration: PickDDayIntent, in context: Context) async -> PickEntry {
        let e = entry(for: configuration, on: Date())
        return e.row == nil && context.isPreview ? placeholder(in: context) : e
    }

    func timeline(for configuration: PickDDayIntent, in context: Context) async -> Timeline<PickEntry> {
        let cal = DDayStore.calendar
        let start = cal.startOfDay(for: Date())
        var entries = [entry(for: configuration, on: Date())]
        for i in 1...7 {
            if let d = cal.date(byAdding: .day, value: i, to: start) { entries.append(entry(for: configuration, on: d)) }
        }
        let policy: TimelineReloadPolicy = entries[0].row == nil ? .after(Date().addingTimeInterval(15 * 60)) : .atEnd
        return Timeline(entries: entries, policy: policy)
    }

    private func entry(for c: PickDDayIntent, on date: Date) -> PickEntry {
        let rows = DDayStore.allRows(on: date)
        let row = rows.first(where: { $0.id == c.dday?.id }) ?? rows.first
        let img = (c.style == .photo && row?.photo == true) ? row.flatMap { DDayStore.photo($0.id) } : nil
        return PickEntry(date: date, row: row, style: c.style, image: img)
    }
}

// MARK: - 모양

struct PickView: View {
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var scheme
    let entry: PickEntry

    var accent: Color { scheme == .dark ? Color(red: 1, green: 0.42, blue: 0.435) : Color(red: 0.898, green: 0.282, blue: 0.302) }
    var numSize: CGFloat {
        switch family {
        case .systemLarge: return 72
        case .systemMedium: return 48
        default: return 38
        }
    }

    var body: some View {
        if let r = entry.row {
            switch family {
            case .accessoryInline: Text("\(r.title) \(r.num)")
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 0) {
                    Text(r.title).font(.system(size: 13, weight: .semibold)).lineLimit(1)
                    Text(r.num).font(.system(size: 24, weight: .bold, design: .rounded)).minimumScaleFactor(0.6).lineLimit(1)
                }.frame(maxWidth: .infinity, alignment: .leading)
            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    Text(r.num).font(.system(size: 15, weight: .bold, design: .rounded)).minimumScaleFactor(0.5).lineLimit(1).padding(4)
                }
            default: home(r)
            }
        } else {
            VStack(spacing: 6) {
                Text("함께 디데이").font(.system(size: 15, weight: .bold)).foregroundStyle(accent)
                Text("앱에서 디데이를\n추가해 보세요").font(.system(size: 13)).multilineTextAlignment(.center).foregroundStyle(.secondary)
            }
        }
    }

    @ViewBuilder func home(_ r: DDayRow) -> some View {
        switch entry.style {
        case .number:
            VStack(spacing: 2) {
                Text(r.title).font(.system(size: 14, weight: .semibold)).lineLimit(1).foregroundStyle(.secondary)
                Text(r.num).font(.system(size: numSize * 1.25, weight: .heavy, design: .rounded))
                    .foregroundStyle(r.color).minimumScaleFactor(0.4).lineLimit(1)
                if family != .systemSmall { Text(r.sub).font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(1) }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .clean:
            textBlock(r, light: false)
        case .color, .photo:
            textBlock(r, light: true)
        }
    }

    func textBlock(_ r: DDayRow, light: Bool) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            if !light {
                HStack(spacing: 6) {
                    Circle().fill(r.color).frame(width: 8, height: 8)
                    Text(r.title).font(.system(size: 14, weight: .semibold)).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            if light { Text(r.title).font(.system(size: 15, weight: .semibold)).lineLimit(1) }
            Text(r.num)
                .font(.system(size: numSize, weight: .bold, design: .rounded))
                .foregroundStyle(light ? Color.white : accent)
                .minimumScaleFactor(0.5).lineLimit(1)
            Text(r.sub).font(.system(size: 11)).lineLimit(1).minimumScaleFactor(0.8)
                .foregroundStyle(light ? Color.white.opacity(0.85) : Color.secondary)
        }
        .foregroundStyle(light ? Color.white : Color.primary)
        .shadow(color: light ? .black.opacity(0.25) : .clear, radius: 3, y: 1)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

struct PickBackground: View {
    let entry: PickEntry

    var body: some View {
        switch entry.style {
        case .photo:
            if let img = entry.image {
                ZStack {
                    Image(uiImage: img).resizable().scaledToFill()
                    LinearGradient(colors: [.black.opacity(0), .black.opacity(0.55)], startPoint: .center, endPoint: .bottom)
                }
            } else {
                colorFill
            }
        case .color:
            colorFill
        default:
            Color(UIColor.systemBackground)
        }
    }

    var colorFill: some View {
        let c = entry.row?.color ?? DDayStore.color(nil)
        return LinearGradient(colors: [c.opacity(0.75), c], startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

struct DDayPickWidget: Widget {
    let kind = "DDayPickWidget"

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: kind, intent: PickDDayIntent.self, provider: PickProvider()) { entry in
            PickView(entry: entry)
                .containerBackground(for: .widget) { PickBackground(entry: entry) }
        }
        .configurationDisplayName("디데이 고르기")
        .description("길게 눌러 위젯 편집에서 디데이와 모양(사진·깔끔·색·숫자)을 골라요.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}
