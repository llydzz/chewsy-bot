// Simple public pages Meta asks for: privacy policy and data deletion instructions.
const PAGE = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#3b2a20}
h1{color:#5C2E14}</style></head><body>${body}</body></html>`;

const PRIVACY = PAGE('CHEWSY Privacy Policy', `
<h1>CHEWSY Privacy Policy</h1>
<p>Last updated: December 2026</p>
<p>CHEWSY is a small cookie business. This policy explains how our Facebook page chat assistant (the "Assistant") handles your information when you message the CHEWSY Facebook page.</p>
<h2>What we collect</h2>
<p>When you send a message to our page we receive your message text, your Facebook name and your Messenger ID. If you place an order, you give us your name, contact number, order details, delivery address and delivery time.</p>
<h2>How we use it</h2>
<p>We use it only to answer your questions, take and fulfil your order, and deliver it. Messages are processed by an AI service (Google Gemini or Anthropic Claude) to write replies. We do not sell your information and we do not use it for advertising.</p>
<h2>How long we keep it</h2>
<p>The Assistant keeps only your last few messages in temporary memory, for up to 24 hours. Order details are kept in our Facebook page inbox for as long as needed to process your order and for our records.</p>
<h2>Sharing</h2>
<p>We share information only with the services needed to run the chat (Meta, our hosting provider and the AI provider) and with delivery riders when needed to deliver your order.</p>
<h2>Your choices</h2>
<p>You can ask us to delete your data at any time. See <a href="/data-deletion">data deletion instructions</a>.</p>
<h2>Contact</h2>
<p>Message the CHEWSY Facebook page directly.</p>`);

const DELETION = PAGE('CHEWSY Data Deletion', `
<h1>Data Deletion Instructions</h1>
<p>To have your information deleted, send a message to the CHEWSY Facebook page with the words "Delete my data". We will remove your order details we hold and confirm in the chat.</p>
<p>You can also delete the conversation yourself in Messenger. The Assistant's temporary memory of your chat clears automatically within 24 hours.</p>`);

module.exports = { PRIVACY, DELETION };
