// chat-test.js - chat with the bot in your terminal (no Facebook needed).
// Needs ANTHROPIC_API_KEY. Type "exit" to stop.
const fs = require('fs'), path = require('path'), readline = require('readline');
try { fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split('\n').forEach((l) => {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]] && m[2]) process.env[m[1]] = m[2]; }); } catch (_) {}
const bot = require('./bot');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
let paused = false;
console.log('CHEWSY test chat. Type as a customer. "exit" to quit, "reset" to restart.\n');
const ask = () => rl.question('Customer: ', async (t) => {
  if (t.trim() === 'exit') return rl.close();
  if (t.trim() === 'reset') { bot.resetHistory('test'); paused = false; console.log('(reset)\n'); return ask(); }
  if (paused) { console.log('(bot is paused: admin takes over. type "reset" to start over)\n'); return ask(); }
  const out = await bot.respond('test', t);
  out.replies.forEach((r) => console.log('\nCHEWSY bot:\n' + r));
  if (out.handoff) { paused = true; console.log(`\n*** HANDOFF (${out.handoff.kind}): ${out.handoff.reason} -> bot stops replying`); }
  console.log(); ask();
});
ask();
