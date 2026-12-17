// Posts due items from promo/schedule.json to Instagram (together.dday) and records them in promo/state.json.
// Needs env IG_ACCESS_TOKEN and IG_USER_ID. Optional: IG_API_HOST (default graph.instagram.com),
// MEDIA_BASE (default GitHub Pages), DRY_RUN=1 to only print what would be posted.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const schedule = JSON.parse(fs.readFileSync(path.join(dir, 'schedule.json'), 'utf8'));
const statePath = path.join(dir, 'state.json');
const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
state.posted ||= {};

const TOKEN = process.env.IG_ACCESS_TOKEN;
// Facebook-login tokens (EAA...) use graph.facebook.com; Instagram-login tokens (IG...) use graph.instagram.com.
const HOST = process.env.IG_API_HOST || (TOKEN && TOKEN.startsWith('IG') ? 'graph.instagram.com' : 'graph.facebook.com');
const API = `https://${HOST}/v23.0`;
const USER = process.env.IG_USER_ID;
const BASE = (process.env.MEDIA_BASE || 'https://dodododode.github.io/dday-app/promo/').replace(/\/?$/, '/');
const DRY = process.env.DRY_RUN === '1';
const now = Date.now();

const due = schedule
  .filter(it => !state.posted[it.id] && Date.parse(it.at) <= now)
  .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id));

console.log(`due: ${due.length} (${due.map(d => d.id).join(', ') || 'none'})`);
if (!due.length) process.exit(0);
if (!DRY && (!TOKEN || !USER)) { console.error('IG_ACCESS_TOKEN / IG_USER_ID secrets are missing'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(method, url, params) {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = method === 'GET'
    ? await fetch(`${url}?${body}`)
    : await fetch(url, { method, body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(`${res.status} ${JSON.stringify(json.error || json)}`);
  return json;
}

let failed = 0;
for (const it of due) {
  const url = BASE + it.file;
  console.log(`\n▶ ${it.id} (${it.type}) ${url}`);
  if (DRY) continue;
  try {
    const params = it.type === 'reel'
      ? { media_type: 'REELS', video_url: url, caption: it.caption, share_to_feed: 'true',
          // cover frame: the first frame is a blank fade-in, so default to 1.5s in
          thumb_offset: String(it.thumb_offset ?? 1500) }
      : { image_url: url, caption: it.caption };
    const { id: container } = await call('POST', `${API}/${USER}/media`, params);
    for (let i = 0; i < 60; i++) {           // wait up to ~5 min for processing
      const { status_code } = await call('GET', `${API}/${container}`, { fields: 'status_code' });
      if (status_code === 'FINISHED') break;
      if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`container ${status_code}`);
      await sleep(5000);
    }
    const { id: media } = await call('POST', `${API}/${USER}/media_publish`, { creation_id: container });
    state.posted[it.id] = { media_id: media, posted_at: new Date().toISOString() };
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n');
    console.log(`✓ posted ${it.id} → ${media}`);
    await sleep(5000);
  } catch (e) {
    failed++;
    console.error(`✗ ${it.id}: ${e.message}`);
    break; // keep order: later items wait for the next run
  }
}
process.exit(failed ? 1 : 0);
