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
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
    ]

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
