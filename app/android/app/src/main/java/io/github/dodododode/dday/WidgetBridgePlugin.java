package io.github.dodododode.dday;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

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

    /** 백업 파일·궁합 카드를 안드로이드 공유 창으로 보내요. (웹뷰는 파일 공유와 다운로드를 지원하지 않아요) */
    @PluginMethod
    public void shareFile(PluginCall call) {
        String name = call.getString("name"), data = call.getString("data");
        String mime = call.getString("mime", "application/octet-stream");
        if (name == null || data == null) { call.reject("파일이 없어요"); return; }
        try {
            Context ctx = getContext();
            File dir = new File(ctx.getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) { call.reject("폴더를 만들지 못했어요"); return; }
            File file = new File(dir, new File(name).getName());
            try (FileOutputStream out = new FileOutputStream(file)) { out.write(Base64.decode(data, Base64.DEFAULT)); }
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri(name, uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, name));
            call.resolve();
        } catch (Exception e) {
            call.reject("파일을 보내지 못했어요", e);
        }
    }
}
