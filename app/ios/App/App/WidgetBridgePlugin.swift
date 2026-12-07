import Foundation
import Capacitor
import WidgetKit

/// 웹앱이 만든 위젯 데이터(JSON)를 App Group에 저장하고 홈 화면 위젯을 새로 그립니다.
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
        UserDefaults(suiteName: Self.appGroup)?.set(data, forKey: "widget")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
