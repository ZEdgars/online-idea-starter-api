// feedback.js
// Receives a thumbs up or a comment from aheadstudio.lv and files it in Netlify Forms ("thumbs-up" or "comments").
// Netlify Forms then keeps the list and sends the e-mail. The visitor's IP address is not passed on.
const SITE = process.env.URL || 'https://idea-starter-app.netlify.app';
const ALLOWED = ['https://aheadstudio.lv', 'https://www.aheadstudio.lv'];
const LANGS = ['en', 'lv', 'es', 'fr', 'de', 'pt', 'it'];
const MAX_PER_MINUTE = 30; // stops a simple flood; counted separately in each running copy of the function
let minute = 0;
let count = 0;

exports.handler = async (event) => {
  const origin = (event.headers && (event.headers.origin || event.headers.Origin)) || '';
  const ok = ALLOWED.includes(origin);
  const answer = (statusCode, text) => ({
    statusCode,
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store', Vary: 'Origin', ...(ok && { 'Access-Control-Allow-Origin': origin }) },
    body: text,
  });
  if (event.httpMethod !== 'POST') return answer(405, 'POST only');
  if (!ok) return answer(403, 'Not allowed');

  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) { minute = now; count = 0; }
  if (++count > MAX_PER_MINUTE) return answer(429, 'Too many messages');

  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
  if (raw.length > 12000) return answer(413, 'Too long');
  const form = new URLSearchParams(raw);
  if (form.get('website')) return answer(200, 'ok'); // the hidden field that only robots fill in

  const kind = form.get('kind');
  const lang = LANGS.includes(form.get('lang')) ? form.get('lang') : 'en';
  const comment = (form.get('comment') || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 1000);
  if (kind !== 'thumb' && !(kind === 'comment' && comment)) return answer(400, 'Nothing to send');

  const fields = kind === 'thumb' ? { 'form-name': 'thumbs-up', lang } : { 'form-name': 'comments', lang, comment };
  try {
    const r = await fetch(`${SITE}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    });
    if (!r.ok) throw new Error(`Netlify Forms answered ${r.status}`);
    return answer(200, 'ok');
  } catch (error) {
    console.error('Feedback not saved:', error.message);
    return answer(502, 'Not saved');
  }
};
