import WidgetKit
import SwiftUI
import AppIntents
import UIKit

// 앱(웹앱)이 App Group에 저장한 위젯 데이터를 읽어, 그날 기준으로 숫자를 다시 계산합니다.
private let appGroup = "group.io.github.dodododode.dday"

struct DDayRow: Identifiable {
    let id: String
    let title: String
    let num: String
    let sub: String
    let color: Color
    let soon: Double
    var photo: Bool = false
}

private struct Payload: Decodable {
    struct Item: Decodable {
        let id: String?
        let title: String?
        let num: String?
        let sub: String?
        let color: String?
        let kind: String?
        let start: String?
        let first: Bool?
        let dates: [String]?
        let photo: Bool?
    }
    let items: [Item]?
    let all: [Item]?
}

enum DDayStore {
    static let weekdays = ["일", "월", "화", "수", "목", "금", "토"]
    static var calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        return c
    }()

    static func day(_ s: String) -> Date? {
        let p = s.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))
    }

    static func diff(_ a: Date, _ b: Date) -> Int {
        calendar.dateComponents([.day], from: calendar.startOfDay(for: b), to: calendar.startOfDay(for: a)).day ?? 0
    }

    static func fmt(_ d: Date) -> String {
        let c = calendar.dateComponents([.year, .month, .day, .weekday], from: d)
        return "\(c.year!).\(c.month!).\(c.day!) (\(weekdays[(c.weekday! - 1) % 7]))"
    }

    static func number(_ n: Int) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.locale = Locale(identifier: "ko_KR")
        return f.string(from: NSNumber(value: n)) ?? String(n)
    }

    static func color(_ hex: String?) -> Color {
        var s = (hex ?? "#e5484d").trimmingCharacters(in: .whitespaces)
        if s.hasPrefix("#") { s.removeFirst() }
        guard s.count == 6, let v = UInt32(s, radix: 16) else { return Color(red: 0.898, green: 0.282, blue: 0.302) }
        return Color(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    }

    /// 앱이 저장한 위젯 데이터: App Group 파일을 먼저, 없으면 UserDefaults
    static func loadData() -> Data? {
        if let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup)?.appendingPathComponent("widget.json"),
           let d = try? Data(contentsOf: url), !d.isEmpty {
            return d
        }
        return UserDefaults(suiteName: appGroup)?.string(forKey: "widget")?.data(using: .utf8)
    }

    private static func payload() -> Payload? {
        guard let data = loadData() else { return nil }
        return try? JSONDecoder().decode(Payload.self, from: data)
    }

    static func row(_ it: Payload.Item, index i: Int, today: Date) -> DDayRow {
        var num = it.num ?? "", sub = it.sub ?? "", soon = Double(i)
        if it.kind == "since", let startS = it.start, let start = day(startS) {
            let first = it.first ?? true
            let n = diff(today, start) + (first ? 1 : 0)
            if n < (first ? 1 : 0) {
                let k = diff(start, today)
                num = "D-" + number(k); soon = Double(k)
            } else {
                num = first ? number(n) + "일" : "D+" + number(n); soon = 1e6 + Double(n)
            }
            sub = fmt(start) + "부터"
        } else if it.kind == "count", let ds = it.dates?.compactMap({ day($0) }), !ds.isEmpty {
            let pick = ds.first(where: { $0 >= today }) ?? ds.last!
            let k = diff(pick, today)
            num = k == 0 ? "D-Day" : k > 0 ? "D-" + number(k) : "D+" + number(-k)
            soon = k >= 0 ? Double(k) : 5e5 - Double(k)
            sub = fmt(pick)
        }
        return DDayRow(id: it.id ?? String(i), title: it.title ?? "", num: num, sub: sub, color: color(it.color), soon: soon, photo: it.photo ?? false)
    }

    /// '가까운 디데이' 위젯: 설정에서 고른 그룹
    static func rows(on date: Date) -> [DDayRow] {
        let today = calendar.startOfDay(for: date)
        return (payload()?.items ?? []).enumerated().map { row($1, index: $0, today: today) }.sorted { $0.soon < $1.soon }
    }

    /// '디데이 고르기' 위젯: 모든 디데이
    static func allRows(on date: Date) -> [DDayRow] {
        let today = calendar.startOfDay(for: date)
        let p = payload()
        return (p?.all ?? p?.items ?? []).enumerated().map { row($1, index: $0, today: today) }.sorted { $0.soon < $1.soon }
    }

    static func photo(_ id: String) -> UIImage? {
        let safe = String(id.unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) || $0 == "-" })
        guard let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
            .appendingPathComponent("photos/\(safe).jpg") else { return nil }
        return UIImage(contentsOfFile: url.path)
    }
}

struct DDayEntry: TimelineEntry {
    let date: Date
    let rows: [DDayRow]
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> DDayEntry {
        DDayEntry(date: Date(), rows: [
            DDayRow(id: "1", title: "우리 사귄 날", num: "100일", sub: "2026.9.3 (목)부터", color: DDayStore.color(nil), soon: 0),
            DDayRow(id: "2", title: "여행", num: "D-5", sub: "2026.12.12 (토)", color: DDayStore.color("#496684"), soon: 1),
            DDayRow(id: "3", title: "생일", num: "D-21", sub: "2026.12.28 (월)", color: DDayStore.color("#a5636c"), soon: 2)
        ])
    }

    func getSnapshot(in context: Context, completion: @escaping (DDayEntry) -> Void) {
        let rows = DDayStore.rows(on: Date())
        completion(rows.isEmpty && context.isPreview ? placeholder(in: context) : DDayEntry(date: Date(), rows: rows))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DDayEntry>) -> Void) {
        // 오늘과 앞으로 7일, 매일 자정에 숫자가 바뀌게
        let cal = DDayStore.calendar
        let start = cal.startOfDay(for: Date())
        var entries = [DDayEntry(date: Date(), rows: DDayStore.rows(on: Date()))]
        for i in 1...7 {
            if let d = cal.date(byAdding: .day, value: i, to: start) {
                entries.append(DDayEntry(date: d, rows: DDayStore.rows(on: d)))
            }
        }
        // 아직 데이터가 없으면 15분 뒤에 다시 읽어요
        let policy: TimelineReloadPolicy = entries[0].rows.isEmpty ? .after(Date().addingTimeInterval(15 * 60)) : .atEnd
        completion(Timeline(entries: entries, policy: policy))
    }
}


struct DDayWidgetView: View {
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var scheme
    let entry: DDayEntry

    var accent: Color { scheme == .dark ? Color(red: 1, green: 0.42, blue: 0.435) : Color(red: 0.898, green: 0.282, blue: 0.302) }

    var body: some View {
        switch family {
        case .accessoryInline:
            if let r = entry.rows.first { Text("\(r.title) \(r.num)") } else { Text("함께 디데이") }
        case .accessoryRectangular:
            if let r = entry.rows.first {
                VStack(alignment: .leading, spacing: 0) {
                    Text(r.title).font(.system(size: 13, weight: .semibold)).lineLimit(1)
                    Text(r.num).font(.system(size: 24, weight: .bold, design: .rounded)).minimumScaleFactor(0.6).lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                Text("디데이를 추가해 보세요").font(.system(size: 13))
            }
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                Text(entry.rows.first?.num ?? "D")
                    .font(.system(size: 15, weight: .bold, design: .rounded))
                    .minimumScaleFactor(0.5).lineLimit(1).padding(4)
            }
        default:
            homeView
        }
    }

    @ViewBuilder var homeView: some View {
        if let top = entry.rows.first {
            let more = family == .systemSmall ? [] : Array(entry.rows.dropFirst().prefix(family == .systemLarge ? 5 : 2))
            if family == .systemSmall {
                bigBlock(top)
            } else {
                HStack(alignment: .center, spacing: 14) {
                    bigBlock(top)
                    if !more.isEmpty {
                        VStack(alignment: .leading, spacing: 10) {
                            ForEach(more) { r in smallRow(r) }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
        } else {
            VStack(spacing: 6) {
                Text("함께 디데이").font(.system(size: 15, weight: .bold)).foregroundStyle(accent)
                Text("앱에서 디데이를\n추가해 보세요").font(.system(size: 13)).multilineTextAlignment(.center).foregroundStyle(.secondary)
            }
        }
    }

    func bigBlock(_ r: DDayRow) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                Circle().fill(r.color).frame(width: 8, height: 8)
                Text(r.title).font(.system(size: 14, weight: .semibold)).lineLimit(1)
            }
            Spacer(minLength: 0)
            Text(r.num)
                .font(.system(size: 34, weight: .bold, design: .rounded))
                .foregroundStyle(accent)
                .minimumScaleFactor(0.5).lineLimit(1)
            Text(r.sub).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    func smallRow(_ r: DDayRow) -> some View {
        HStack(spacing: 8) {
            Circle().fill(r.color).frame(width: 7, height: 7)
            Text(r.title).font(.system(size: 13)).lineLimit(1)
            Spacer(minLength: 4)
            Text(r.num).font(.system(size: 14, weight: .bold, design: .rounded)).lineLimit(1)
        }
    }
}

struct DDayWidget: Widget {
    let kind = "DDayWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            DDayWidgetView(entry: entry)
                .containerBackground(for: .widget) { Color(UIColor.systemBackground) }
        }
        .configurationDisplayName("가까운 디데이")
        .description("가까운 디데이를 순서대로 보여 줘요. 앱 설정에서 고른 그룹만 보여요.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

@main
struct DDayWidgetBundle: WidgetBundle {
    var body: some Widget {
        DDayPickWidget()
        DDayWidget()
    }
}
