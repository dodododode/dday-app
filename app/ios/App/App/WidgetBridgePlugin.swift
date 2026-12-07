import Foundation
import Capacitor
import WidgetKit

/// 웹앱이 만든 위젯 데이터(JSON)를 App Group에 저장하고 홈 화면 위젯을 새로 그립니다.
/// 파일(widget.json)과 UserDefaults 두 곳에 저장해서, 위젯이 어느 쪽이든 읽을 수 있게 합니다.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public static let appGroup = "group.io.github.dodododode.dday"
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setPhoto", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepPhotos", returnType: CAPPluginReturnPromise)
    ]

    private var photoDir: URL? {
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.appGroup) else { return nil }
        let dir = base.appendingPathComponent("photos", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    private static func safe(_ id: String) -> String {
        String(id.unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) || $0 == "-" })
    }

    /// 위젯 배경용 사진 (JPEG, base64)
    @objc func setPhoto(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let b64 = call.getString("data"),
              let data = Data(base64Encoded: b64), let dir = photoDir else {
            call.reject("사진을 저장하지 못했어요")
            return
        }
        do {
            try data.write(to: dir.appendingPathComponent(Self.safe(id) + ".jpg"), options: .atomic)
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve()
        } catch {
            call.reject(error.localizedDescription)
        }
    }

    /// 지운 디데이의 사진은 위젯 저장소에서도 지워요
    @objc func keepPhotos(_ call: CAPPluginCall) {
        let keep = Set((call.getArray("ids", String.self) ?? []).map { Self.safe($0) + ".jpg" })
        if let dir = photoDir, let files = try? FileManager.default.contentsOfDirectory(atPath: dir.path) {
            for f in files where !keep.contains(f) {
                try? FileManager.default.removeItem(at: dir.appendingPathComponent(f))
            }
        }
        call.resolve()
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let data = call.getString("data") else {
            call.reject("data가 없어요")
            return
        }
        var fileOK = false
        let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.appGroup)
        if let url = container?.appendingPathComponent("widget.json") {
            fileOK = (try? data.write(to: url, atomically: true, encoding: .utf8)) != nil
        }
        let defaults = UserDefaults(suiteName: Self.appGroup)
        defaults?.set(data, forKey: "widget")
        defaults?.synchronize()
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve(["group": container != nil, "file": fileOK])
    }
}
