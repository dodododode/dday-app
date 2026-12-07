import UIKit
import Capacitor

/// 앱 안에 직접 만든 플러그인(위젯 연결)을 등록합니다.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
