package io.github.dodododode.dday;

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 웹앱이 만든 위젯 데이터를 저장하고 홈 화면 위젯을 새로 그립니다. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    static final String PREFS = "dday_widget";

    @PluginMethod
    public void set(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("data가 없어요"); return; }
        Context ctx = getContext();
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("widget", data).apply();
        DDayWidgetProvider.updateAll(ctx);
        call.resolve();
    }

    /** 사진 위젯은 아직 iOS만 지원해요. 앱이 멈추지 않게 바로 응답해요. */
    @PluginMethod
    public void setPhoto(PluginCall call) { call.resolve(); }

    @PluginMethod
    public void keepPhotos(PluginCall call) { call.resolve(); }
}
