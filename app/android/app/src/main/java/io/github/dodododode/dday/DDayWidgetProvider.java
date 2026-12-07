package io.github.dodododode.dday;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.List;

/** 홈 화면 위젯: 가장 가까운 디데이 하나를 크게, 공간이 있으면 두 개 더. */
public class DDayWidgetProvider extends AppWidgetProvider {
    private static final int[][] ROWS = {
        {R.id.row1, R.id.row1_dot, R.id.row1_title, R.id.row1_num},
        {R.id.row2, R.id.row2_dot, R.id.row2_title, R.id.row2_num}
    };

    static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        int[] ids = m.getAppWidgetIds(new ComponentName(ctx, DDayWidgetProvider.class));
        for (int id : ids) draw(ctx, m, id);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(ctx, m, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle opts) {
        draw(ctx, m, id);
    }

    static void draw(Context ctx, AppWidgetManager m, int id) {
        String json = ctx.getSharedPreferences(WidgetBridgePlugin.PREFS, Context.MODE_PRIVATE).getString("widget", null);
        List<DDayData.Row> rows = DDayData.rows(json);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.dday_widget);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        if (rows.isEmpty()) {
            v.setViewVisibility(R.id.main, View.GONE);
            v.setViewVisibility(R.id.empty, View.VISIBLE);
            for (int[] r : ROWS) v.setViewVisibility(r[0], View.GONE);
            m.updateAppWidget(id, v);
            return;
        }
        v.setViewVisibility(R.id.main, View.VISIBLE);
        v.setViewVisibility(R.id.empty, View.GONE);
        DDayData.Row top = rows.get(0);
        v.setTextViewText(R.id.main_title, top.title);
        v.setTextViewText(R.id.main_num, top.num);
        v.setTextViewText(R.id.main_sub, top.sub);
        v.setInt(R.id.main_bar, "setColorFilter", top.color);

        Bundle opts = m.getAppWidgetOptions(id);
        int h = opts == null ? 0 : opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        boolean roomy = h >= 160;
        for (int i = 0; i < ROWS.length; i++) {
            int[] r = ROWS[i];
            if (roomy && rows.size() > i + 1) {
                DDayData.Row x = rows.get(i + 1);
                v.setViewVisibility(r[0], View.VISIBLE);
                v.setInt(r[1], "setColorFilter", x.color);
                v.setTextViewText(r[2], x.title);
                v.setTextViewText(r[3], x.num);
            } else {
                v.setViewVisibility(r[0], View.GONE);
            }
        }
        m.updateAppWidget(id, v);
    }
}
