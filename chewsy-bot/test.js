// Offline tests: no internet, no keys. Run: node --test test.js
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
process.env.APP_SECRET = 'shh';
const bot = require('./bot');
const { validSignature } = require('./server');

const fake = (reply) => async () => reply;

test('knowledge base parses exact form and completion text', () => {
  const kb = bot.readKnowledge();
  assert.match(bot.getOrderForm(kb), /^Pa fill-up nalang po\. Thank you! 🤗\nName:/);
  assert.match(bot.getOrderForm(kb), /Mode of Payment: GCash \/ GoTyme \/ MariBank \/ Cash:$/);
  assert.strictEqual(bot.getCompletedReply(kb), 'Noted po! Hihintayin po namin ang confirmation ng admin at payment details.');
});
test('system prompt contains prices', () => {
  const p = bot.buildSystemPrompt(bot.readKnowledge());
  assert.match(p, /P159/); assert.match(p, /P310/); assert.match(p, /Dark Peanut Chocolate/);
});
test('SEND_FORM tag sends intro + exact form, no handoff', async () => {
  const r = await bot.respond('u1', 'oorder po ako', fake('Sige po! 🍪 [[SEND_FORM]]'));
  assert.strictEqual(r.replies.length, 2); assert.match(r.replies[1], /^Pa fill-up/); assert.strictEqual(r.handoff, null);
});
test('ORDER_COMPLETE sends exact confirmation and hands off', async () => {
  const r = await bot.respond('u2', 'Name: Ana...', fake('Salamat! [[ORDER_COMPLETE]]'));
  assert.deepStrictEqual(r.replies, ['Noted po! Hihintayin po namin ang confirmation ng admin at payment details.']);
  assert.strictEqual(r.handoff.kind, 'order');
});
test('HANDOFF tag is stripped and reported', async () => {
  const r = await bot.respond('u3', 'galit ako', fake('Pasensya na po. [[HANDOFF: unhappy customer]]'));
  assert.strictEqual(r.replies[0], 'Pasensya na po.'); assert.strictEqual(r.handoff.reason, 'unhappy customer');
});
test('Claude failure -> polite message + handoff, history not corrupted', async () => {
  const r = await bot.respond('u4', 'hi', async () => { throw new Error('boom'); });
  assert.strictEqual(r.handoff.kind, 'error');
  const ok = await bot.respond('u4', 'hi', async (_s, msgs) => { assert.strictEqual(msgs.length, 1); return 'Hello po!'; });
  assert.strictEqual(ok.replies[0], 'Hello po!');
});
test('history alternates roles and starts with user', async () => {
  let seen;
  await bot.respond('u5', 'a', fake('r1'));
  await bot.respond('u5', 'b', async (_s, m) => { seen = m.map((x) => ({ ...x })); return 'r2'; });
  assert.deepStrictEqual(seen.map((m) => m.role), ['user', 'assistant', 'user']);
});
test('webhook signature check', () => {
  const raw = Buffer.from('{"a":1}');
  const good = 'sha256=' + crypto.createHmac('sha256', 'shh').update(raw).digest('hex');
  assert.ok(validSignature(raw, good)); assert.ok(!validSignature(raw, 'sha256=bad')); assert.ok(!validSignature(raw, undefined));
});
