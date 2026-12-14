// Saves Instagram numbers for together.dday into promo/insights.json so results can be reviewed later.
// Account: followers, post count, profile/link taps per day. Each posted item: views, reach, likes, comments, saves, shares.
// Needs env IG_ACCESS_TOKEN and IG_USER_ID. Missing permissions are recorded as "error" instead of failing the run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const state = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const outPath = path.join(dir, 'insights.json');
const out = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : {};
out.account ||= {}; out.daily ||= {}; out.media ||= {};

const TOKEN = process.env.IG_ACCESS_TOKEN;
const USER = process.env.IG_USER_ID;
if (!TOKEN || !USER) { console.log('no token, skip stats'); process.exit(0); }
const HOST = process.env.IG_API_HOST || (TOKEN.startsWith('IG') ? 'graph.instagram.com' : 'graph.facebook.com');
const API = `https://${HOST}/v23.0`;

async function get(p, params = {}) {
  const q = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = await fetch(`${API}/${p}?${q}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error((json.error && json.error.message) || `HTTP ${res.status}`);
  return json;
}
// Ask for several metrics at once; if that fails, ask one by one so one unsupported metric doesn't hide the rest.
async function insights(p, metrics, extra = {}) {
  const pick = data => Object.fromEntries(data.map(m => [m.name,
    m.total_value ? m.total_value.value : (m.values && m.values.length ? m.values[m.values.length - 1].value : null)]));
  try { return pick((await get(`${p}/insights`, { metric: metrics.join(','), ...extra })).data); }
  catch {
    const r = {};
    for (const m of metrics) {
      try { Object.assign(r, pick((await get(`${p}/insights`, { metric: m, ...extra })).data)); }
      catch (e) { (r.errors ||= {})[m] = e.message; }
    }
    return r;
  }
}

const kstDate = d => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const now = new Date();
out.updated_at = now.toISOString();

try {
  const a = await get(USER, { fields: 'username,followers_count,follows_count,media_count' });
  out.account = { username: a.username, followers: a.followers_count, following: a.follows_count, posts: a.media_count };
  console.log('account', JSON.stringify(out.account));
} catch (e) { out.account.error = e.message; console.log('account error', e.message); }

// Today's account activity (KST day so far).
const since = Math.floor(Date.parse(kstDate(now) + 'T00:00:00+09:00') / 1000);
const day = await insights(USER, ['reach', 'views', 'profile_views', 'profile_links_taps', 'accounts_engaged', 'follows_and_unfollows'],
  { period: 'day', metric_type: 'total_value', since: String(since), until: String(Math.floor(now / 1000)) });
out.daily[kstDate(now)] = { followers: out.account.followers ?? null, ...day, at: now.toISOString() };
console.log('today', JSON.stringify(out.daily[kstDate(now)]));

for (const [id, p] of Object.entries(state.posted || {})) {
  const m = { posted_at: p.posted_at };
  try {
    const f = await get(p.media_id, { fields: 'media_product_type,permalink,like_count,comments_count' });
    Object.assign(m, { type: f.media_product_type, link: f.permalink, likes: f.like_count, comments: f.comments_count });
  } catch (e) { m.error = e.message; }
  const metrics = m.type === 'REELS'
    ? ['views', 'reach', 'saved', 'shares', 'total_interactions', 'ig_reels_avg_watch_time']
    : ['views', 'reach', 'saved', 'shares', 'total_interactions', 'profile_visits', 'follows'];
  Object.assign(m, await insights(p.media_id, metrics));
  m.at = now.toISOString();
  out.media[id] = m;
  console.log(id, JSON.stringify(m));
}

fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
