// server.js - receives Facebook Messenger messages, asks Claude (via bot.js), replies.
// No npm packages needed. Node 18+ only.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Load .env if present (local testing only)
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split('\n').forEach((l) => {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]] && m[2]) process.env[m[1]] = m[2];
  });
} catch (_) {}

const bot = require('./bot');
const PORT = process.env.PORT || 3000;
const { VERIFY_TOKEN, PAGE_ACCESS_TOKEN, APP_SECRET, ADMIN_KEY } = process.env;
const GRAPH = process.env.GRAPH_API_VERSION || 'v23.0';
const PAUSE_MS = Number(process.env.PAUSE_HOURS ?? 12) * 3600e3; // 0 = pause until admin resumes
const STATE_FILE = path.join(__dirname, 'state.json');
const HANDOFF_LOG = path.join(__dirname, 'handoffs.log');

// ---------- paused customers (human handoff) ----------
let paused = {}; // userId -> { since, until|null, reason }
let botOff = false; // global switch: /admin/off and /admin/on
try {
  const st = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  if (st && st.paused) { paused = st.paused; botOff = !!st.botOff; } else paused = st || {};
} catch (_) {}
const saveState = () => { try { fs.writeFileSync(STATE_FILE, JSON.stringify({ paused, botOff })); } catch (_) {} };
function isPaused(id) {
  const p = paused[id];
  if (!p) return false;
  if (p.until && Date.now() > p.until) { delete paused[id]; saveState(); return false; }
  return true;
}
function pause(id, reason) {
  paused[id] = { since: new Date().toISOString(), until: PAUSE_MS > 0 ? Date.now() + PAUSE_MS : null, reason };
  saveState();
}
function logHandoff(id, h, extra) {
  const line = `[${new Date().toISOString()}] HANDOFF user=${id} kind=${h.kind} reason="${h.reason}"${extra ? '\n' + extra : ''}`;
  console.log('\n*** ' + line + '\n');
  try { fs.appendFileSync(HANDOFF_LOG, line + '\n'); } catch (_) {}
}

// ---------- Facebook Send API ----------
const sentMids = new Set();
const lastSend = {};
async function fb(body) {
  const res = await fetch(`https://graph.facebook.com/${GRAPH}/me/messages?access_token=${encodeURIComponent(PAGE_ACCESS_TOKEN)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) console.error('[send error]', res.status, JSON.stringify(data).slice(0, 300));
  return data;
}
async function sendText(userId, text) {
  for (let i = 0; i < text.length; i += 1900) { // FB limit is 2000 chars
    const d = await fb({ recipient: { id: userId }, messaging_type: 'RESPONSE', message: { text: text.slice(i, i + 1900) } });
    if (d.message_id) { sentMids.add(d.message_id); if (sentMids.size > 500) sentMids.delete(sentMids.values().next().value); }
    lastSend[userId] = Date.now();
  }
}

// ---------- handle one incoming event ----------
const seen = new Set();
const queues = {}; // per-user chain so messages are answered in order
async function handleEvent(ev) {
  // Admin typed a reply manually in Page Inbox -> bot goes quiet for that customer
  if (ev.message && ev.message.is_echo) {
    const customer = ev.recipient && ev.recipient.id;
    const fromThisApp = process.env.APP_ID && String(ev.message.app_id) === String(process.env.APP_ID);
    const mine = fromThisApp || sentMids.has(ev.message.mid) || (lastSend[customer] && Date.now() - lastSend[customer] < 20000);
    console.log(`[echo] to=${customer} app_id=${ev.message.app_id || 'none'} mine=${!!mine}`);
    if (customer && !mine) {
      const waiting = cancelPending(customer); // admin answered in time: bot stays quiet for those messages
      bot.noteAdminReply(customer, ev.message.text, waiting);
      if (DELAY_MS <= 0) { pause(customer, 'admin replied manually'); console.log('[admin replied] bot paused for', customer); }
      else console.log('[admin replied] bot will wait again on the next message from', customer);
    }
    return;
  }
  const userId = ev.sender && ev.sender.id;
  if (!userId || !ev.message) return;
  if (ev.message.mid) { if (seen.has(ev.message.mid)) return; seen.add(ev.message.mid); if (seen.size > 1000) seen.delete(seen.values().next().value); }
  if (botOff) { console.log('[bot is OFF] ignoring message from', userId); return; }
  if (isPaused(userId)) { console.log('[paused] ignoring message from', userId); return; }

  let text = ev.message.text;
  if (!text) {
    const kinds = (ev.message.attachments || []).map((a) => a.type).join(', ') || 'attachment';
    text = `[customer sent: ${kinds}]`;
  }
  schedule(userId, text);
}

// ---------- wait for the admin first, then answer ----------
// If the admin does not reply within REPLY_DELAY_MINUTES (default 10), the bot answers
// everything the customer sent in the meantime. 0 = answer immediately.
const DELAY_MS = Number(process.env.REPLY_DELAY_MINUTES ?? 10) * 60e3;
const pending = {}; // userId -> { texts: [], timer }
async function answer(userId, text) {
  fb({ recipient: { id: userId }, sender_action: 'typing_on' }).catch(() => {});
  const out = await bot.respond(userId, text);
  for (const r of out.replies) await sendText(userId, r);
  if (out.handoff) {
    pause(userId, out.handoff.reason);
    logHandoff(userId, out.handoff, out.orderText ? 'ORDER MESSAGE:\n' + out.orderText : '');
  }
}
function queueAnswer(userId, text) {
  queues[userId] = (queues[userId] || Promise.resolve()).then(() => answer(userId, text)).catch((e) => console.error('[handler error]', e));
}
function schedule(userId, text) {
  if (DELAY_MS <= 0) { queueAnswer(userId, text); return; }
  const p = pending[userId] || (pending[userId] = { texts: [], timer: null });
  p.texts.push(text);
  if (!p.timer) {
    console.log(`[waiting] ${userId}: bot will answer in ${DELAY_MS / 60e3} min if admin does not reply`);
    p.timer = setTimeout(() => {
      const joined = p.texts.join('\n');
      delete pending[userId];
      if (botOff || isPaused(userId)) return;
      console.log(`[auto-reply] admin did not answer ${userId}, bot answers now`);
      queueAnswer(userId, joined);
    }, DELAY_MS);
  }
}
function cancelPending(userId) {
  const p = pending[userId];
  if (!p) return [];
  clearTimeout(p.timer); delete pending[userId];
  return p.texts;
}

// ---------- HTTP server ----------
function readBody(req) {
  return new Promise((resolve) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => resolve(Buffer.concat(c))); });
}
function validSignature(raw, header) {
  if (!APP_SECRET) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(header || '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');

  if (url.pathname === '/' ) { res.end('CHEWSY bot is running 🍪'); return; }

  // Meta webhook verification
  if (req.method === 'GET' && url.pathname === '/webhook') {
    if (url.searchParams.get('hub.mode') === 'subscribe' && VERIFY_TOKEN && url.searchParams.get('hub.verify_token') === VERIFY_TOKEN) {
      res.end(url.searchParams.get('hub.challenge'));
    } else { res.statusCode = 403; res.end('Forbidden'); }
    return;
  }

  // Incoming messages
  if (req.method === 'POST' && url.pathname === '/webhook') {
    const raw = await readBody(req);
    if (!validSignature(raw, req.headers['x-hub-signature-256'])) { res.statusCode = 403; res.end('Bad signature'); return; }
    res.end('EVENT_RECEIVED'); // answer Meta fast, work after
    let body; try { body = JSON.parse(raw.toString()); } catch (_) { return; }
    if (body.object !== 'page') return;
    for (const entry of body.entry || []) for (const ev of entry.messaging || []) {
      const key = (ev.sender && ev.sender.id) || 'x';
      queues[key] = (queues[key] || Promise.resolve()).then(() => handleEvent(ev)).catch((e) => console.error('[handler error]', e));
    }
    return;
  }

  // Admin helper links: /admin/paused?key=...   /admin/resume?key=...&user=ID   /admin/resume?key=...&user=all
  if (url.pathname.startsWith('/admin/')) {
    if (!ADMIN_KEY || url.searchParams.get('key') !== ADMIN_KEY) { res.statusCode = 403; res.end('Forbidden'); return; }
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    if (url.pathname === '/admin/paused') { res.end((botOff ? 'BOT IS OFF FOR EVERYONE\n' : '') + JSON.stringify(paused, null, 2)); return; }
    if (url.pathname === '/admin/off') { botOff = true; saveState(); res.end('Bot is OFF for everyone. Use /admin/on to turn it back on.'); return; }
    if (url.pathname === '/admin/on') { botOff = false; saveState(); res.end('Bot is ON.'); return; }
    if (url.pathname === '/admin/pause') {
      const u = url.searchParams.get('user');
      if (!u) { res.end('Add &user=ID'); return; }
      cancelPending(u); pause(u, 'paused by admin link'); res.end('Bot paused for ' + u); return;
    }
    if (url.pathname === '/admin/resume') {
      const u = url.searchParams.get('user');
      if (!u) { res.end('Add &user=all or &user=ID'); return; }
      if (u === 'all') paused = {}; else delete paused[u];
      saveState(); res.end('OK, bot is back on for: ' + u); return;
    }
  }
  res.statusCode = 404; res.end('Not found');
});

if (require.main === module) {
  for (const k of [(process.env.AI_PROVIDER || '').toLowerCase() === 'gemini' ? 'GEMINI_API_KEY' : 'ANTHROPIC_API_KEY', 'PAGE_ACCESS_TOKEN', 'VERIFY_TOKEN', 'APP_SECRET']) {
    if (!process.env[k]) console.warn(`WARNING: ${k} is not set`);
  }
  server.listen(PORT, () => console.log(`CHEWSY bot listening on port ${PORT} (ai ${bot.providerLabel()})`));
}
module.exports = { server, handleEvent, validSignature };
