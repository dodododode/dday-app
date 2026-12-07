package io.github.dodododode.dday;

import android.graphics.Color;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** 웹앱이 보낸 위젯 JSON을 오늘 날짜 기준으로 다시 계산합니다. (날짜가 바뀌어도 숫자가 맞게) */
final class DDayData {
    static final class Row {
        String title = "", num = "", sub = "";
        int color = 0xFFE5484D;
        double soon;
    }

    private static final String[] WK = {"일", "월", "화", "수", "목", "금", "토"};

    static long epochDay(int y, int m, int d) { // m: 1~12
        y -= m <= 2 ? 1 : 0;
        long era = (y >= 0 ? y : y - 399) / 400;
        long yoe = y - era * 400;
        long doy = (153L * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
        long doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return era * 146097 + doe - 719468;
    }

    static long parse(String s) {
        String[] p = s.split("-");
        return epochDay(Integer.parseInt(p[0]), Integer.parseInt(p[1]), Integer.parseInt(p[2]));
    }

    static long today() {
        Calendar c = Calendar.getInstance();
        return epochDay(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static String fmt(String s, long day) {
        String[] p = s.split("-");
        int w = (int) Math.floorMod(day + 4, 7L);
        return Integer.parseInt(p[0]) + "." + Integer.parseInt(p[1]) + "." + Integer.parseInt(p[2]) + " (" + WK[w] + ")";
    }

    static List<Row> rows(String json) {
        List<Row> out = new ArrayList<>();
        if (json == null) return out;
        NumberFormat nf = NumberFormat.getInstance(Locale.KOREA);
        long t = today();
        try {
            JSONArray arr = new JSONObject(json).optJSONArray("items");
            if (arr == null) return out;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                Row r = new Row();
                r.title = o.optString("title");
                r.num = o.optString("num");
                r.sub = o.optString("sub");
                try { r.color = Color.parseColor(o.optString("color", "#e5484d")); } catch (Exception ignored) { }
                r.soon = i;
                String kind = o.optString("kind");
                if ("since".equals(kind)) {
                    String start = o.getString("start");
                    long s = parse(start);
                    boolean first = o.optBoolean("first", true);
                    long n = t - s + (first ? 1 : 0);
                    if (n < (first ? 1 : 0)) { r.num = "D-" + nf.format(s - t); r.soon = s - t; }
                    else { r.num = first ? nf.format(n) + "일" : "D+" + nf.format(n); r.soon = 1e6 + n; }
                    r.sub = fmt(start, s) + "부터";
                } else if ("count".equals(kind)) {
                    JSONArray ds = o.optJSONArray("dates");
                    if (ds != null && ds.length() > 0) {
                        String pick = null;
                        for (int k = 0; k < ds.length(); k++) if (parse(ds.getString(k)) >= t) { pick = ds.getString(k); break; }
                        if (pick == null) pick = ds.getString(ds.length() - 1);
                        long d = parse(pick), k = d - t;
                        r.num = k == 0 ? "D-Day" : k > 0 ? "D-" + nf.format(k) : "D+" + nf.format(-k);
                        r.soon = k >= 0 ? k : 5e5 - k;
                        r.sub = fmt(pick, d);
                    }
                }
                out.add(r);
            }
        } catch (Exception e) {
            return out;
        }
        Collections.sort(out, (a, b) -> Double.compare(a.soon, b.soon));
        return out;
    }
}
