/* Spott's preregister pages: sign up, confirm, your discount, unsubscribe. The server side is the edge function "preregister"
   (dev/public-version/edge-preregister/). Percentages, limits and codes all come from there; nothing here decides anything.
   These pages never link to the app: Spott is "coming soon". */
'use strict';
const PRE = window.SPOTT_PRE || { // (tests set this first)
  url: 'https://uxxdikfpazjgdipadblt.supabase.co/functions/v1/preregister',
  key: 'sb_publishable_cJHDtY2OOlOyd7DDgQcblw_LVVIg_OJ', // the publishable key: safe in a public page
  turnstile: /(^|\.)spottfitness\.com$/.test(location.hostname) ? '0x4AAAAAAG9hJBGMWNzBZFuO' : '' // the SITE key from Cloudflare Turnstile (the secret key goes in Supabase, never here). It only works on our own domain, so anywhere else it is empty and the form stays closed.
};
const $ = id => document.getElementById(id), page = document.body.dataset.page, store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
const SAY = { email: 'That email doesn’t look right. Check it and try again.', role: 'Pick lifter or coach.', slow: 'Too many tries from here. Wait an hour and try again.', human: 'We couldn’t check that you’re a person. Try again.', closed: 'Preregistration has closed.',
  soon: 'Preregistration isn’t open yet. Check back soon.', mail: 'We couldn’t send the email just now. Try again in a minute.', link: 'This link doesn’t work. Use the button in the newest email from us.', net: 'Can’t reach us. Check your connection and try again.' };
const say = k => { $('err').textContent = SAY[k] || 'Something went wrong. Try again in a minute.'; };
async function ask(act, more) {
  try { const r = await fetch(PRE.url, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: PRE.key }, body: JSON.stringify({ act, ...more }) }); return await r.json(); } catch (e) { return { error: 'net' }; }
}
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
/* a random number for this browser: the server keeps a scrambled copy, to notice people referring themselves */
const dev = () => { let d = store.get('spott-pre-d'); if (!d) { d = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('spott-pre-d', d); } return d; };
const token = () => (location.hash.match(/^#t=([0-9a-f]{32})$/) || [])[1] || '';
const pct = n => String(+n || 0) + '%', friends = n => n === 1 ? '1 friend' : n + ' friends';
/* the bar: one plate a side for each step reached, at most three */
function bar(i, n) { const st = $('stage'), k = Math.max(0, Math.min(2, n > 3 ? Math.round(i * 2 / (n - 1)) : i)); [...st.children].forEach((im, j) => im.classList.toggle('on', j === k)); st.classList.remove('kick'); void st.offsetWidth; if (i) st.classList.add('kick'); }
const stepName = (i, n) => i === 0 ? 'Just you' : friends(i) + (i === n - 1 ? '+' : '');
/* swap the card for a message, and move the reader to it */
function done(title, lines, ...after) { const h = el('h2', { textContent: title, tabIndex: -1 }); $('box').replaceChildren(el('div', { className: 'stack' }, h, ...lines.map(t => el('p', { textContent: t })), ...after)); $('box').hidden = false; h.focus({ preventScroll: true }); $('box').scrollIntoView({ block: 'center' }); }

/* ---------- sign up ---------- */
let human = '', widget = null, early = false; // early: they pressed the button before the check had finished
function personCheck() { // (not called "turnstile": Cloudflare's script needs that name for itself)
  if (!PRE.turnstile) return; const s = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
  s.onload = () => { widget = window.turnstile.render('#human', { sitekey: PRE.turnstile, theme: 'light', size: 'flexible', callback: t => { human = t; if (early) { early = false; $('err').textContent = ''; } }, 'expired-callback': () => { human = ''; }, 'error-callback': () => { human = ''; } }); };
  document.head.append(s);
}
async function home() {
  const p = new URLSearchParams(location.search).get('ref') || ''; if (/^[A-Za-z0-9]{10}$/.test(p) && !store.get('spott-pre-ref')) store.set('spott-pre-ref', p); // the first friend's link counts
  const ref = store.get('spott-pre-ref') || (/^[A-Za-z0-9]{10}$/.test(p) ? p : ''); $('sent').hidden = !ref;
  let busy = false; const go = $('go'), idle = go.textContent, email = $('email');
  $('form').addEventListener('submit', async e => {
    e.preventDefault(); if (busy || go.disabled) return; const v = email.value.trim(); $('err').textContent = ''; email.removeAttribute('aria-invalid');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { email.setAttribute('aria-invalid', 'true'); email.focus(); return say('email'); }
    if (!human) { early = true; $('err').textContent = 'Still checking that you’re a person. Try again in a moment.'; return; }
    busy = true; go.textContent = 'Sending…';
    const r = await ask('start', { email: v, role: document.querySelector('[name=role]:checked').value, news: $('news').checked, website: $('website').value, ref, dev: dev(), human });
    busy = false; go.textContent = idle; human = ''; if (window.turnstile && widget != null) window.turnstile.reset(widget); // each check works once
    if (r.error) { if (r.error === 'email') email.setAttribute('aria-invalid', 'true'); return say(r.error); }
    done('Check your email', [`We’ve sent an email to ${v}. Open it to get your code.`, 'Nothing after a few minutes? Look in your spam folder, or make sure the address is right.'], el('button', { className: 'btn alt', textContent: 'Use a different email', onclick: () => location.reload() }));
  });
  if (!PRE.turnstile) { go.disabled = true; go.textContent = 'Opening soon'; }
  const i = await ask('info'); if (i.error || !Array.isArray(i.steps)) { personCheck(); return; }
  const n = i.steps.length, big = $('pct'); big.textContent = pct(i.steps[0]); big.classList.add('in-now'); if (i.days) $('days').textContent = ` Codes run out ${+i.days} days after Spott opens.`;
  if (n > 1) { $('top').textContent = `, up to ${pct(Math.max(...i.steps))} off`; const box = $('steps'); box.replaceChildren(...i.steps.map((s, k) => el('button', { type: 'button', className: k ? '' : 'on', onclick: ev => { [...box.children].forEach((b, j) => { b.classList.toggle('on', j === k); b.setAttribute('aria-pressed', j === k); }); bar(k, n); } }, el('b', { textContent: pct(s) }), stepName(k, n)))); [...box.children].forEach((b, j) => b.setAttribute('aria-pressed', !j)); box.hidden = false; }
  if (!i.open || !PRE.turnstile) { go.disabled = true; go.textContent = i.closed ? 'Preregistration has closed' : 'Opening soon'; } else personCheck();
}

/* ---------- the button in the email leads here; the code is only made when they press Confirm ---------- */
function confirm() {
  const go = $('go'); if (!token()) { say('link'); go.disabled = true; return; } let again = false;
  go.onclick = async () => {
    go.disabled = true; $('err').textContent = ''; const r = await ask('confirm', { t: token(), dev: dev(), again }); go.disabled = false;
    if (r.error) { say(r.error); if (r.error === 'link' || r.error === 'closed') go.disabled = true; return; }
    const see = el('a', { className: 'btn', href: '../status/#t=' + r.status, textContent: 'See your discount' }); $('h').textContent = 'You’re in';
    if (r.mailed) return done('Your code is in your email', ['Keep that email. You’ll need the code and this email address when Spott opens.', 'You also have a link to share. Friends who join with it raise your discount.'], see);
    again = true; done('You’re confirmed', ['We couldn’t email your code just now. Your place is saved.'], el('p', { className: 'err', id: 'err' }), Object.assign(go, { textContent: 'Send it again' }), Object.assign(see, { className: 'btn alt' }));
  };
}

/* ---------- your discount ---------- */
let last = '';
async function status() {
  const r = token() ? await ask('status', { t: token() }) : { error: 'link' };
  if (r.error) { if (last) return; $('h').textContent = r.error === 'link' ? 'That link doesn’t work' : 'Couldn’t load this'; $('sub').textContent = r.error === 'link' ? 'Use the button in the newest email from us.' : SAY[r.error] || 'Try again in a minute.'; $('stage').hidden = true; return; }
  $('stage').hidden = false;
  const sig = JSON.stringify(r); if (sig === last) return; last = sig;
  const n = r.steps.length, at = Math.min(r.friends, n - 1), shown = r.locked ? Math.max(0, r.steps.lastIndexOf(r.pct)) : at;
  $('h').replaceChildren(el('span', { className: 'pc in-now', textContent: pct(r.pct) }), ' off');
  $('sub').textContent = r.used ? 'You’ve used your discount. Thanks for being early.' : r.locked ? 'Locked in for the payment you’ve started.' : r.need ? `${r.need === 1 ? 'One more friend' : r.need + ' more friends'} takes you to ${pct(r.next)}.` : 'That’s the most you can get. Nice work.';
  bar(shown, n); $('steps').replaceChildren(...r.steps.map((s, k) => el('div', { className: k === shown ? 'on' : '' }, el('b', { textContent: pct(s) }), stepName(k, n))));
  $('count').textContent = r.friends ? `${friends(r.friends)} confirmed so far.` : 'No friends have confirmed yet.'; $('link').textContent = r.share; $('share').hidden = r.used;
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(`I’m on the list for Spott, a gym app that’s coming soon. Preregister with my link and get ${pct(r.steps[0])} off your first month: ${r.share}`);
  $('copy').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(r.share); } catch (e) { getSelection().selectAllChildren($('link')); ok = document.execCommand('copy'); } $('copy').textContent = ok ? 'Copied' : 'Hold the link to copy'; setTimeout(() => { $('copy').textContent = 'Copy link'; }, 2200); };
  $('box').hidden = false;
}

/* ---------- stop launch news ---------- */
function unsubscribe() {
  const go = $('go'); if (!token()) { say('link'); go.disabled = true; return; }
  go.onclick = async () => { go.disabled = true; const r = await ask('unsub', { t: token() }); if (r.error) { go.disabled = r.error === 'link'; return say(r.error); } $('h').textContent = 'Done'; done('You’re unsubscribed', ['No more launch news. Your discount code still works.']); };
}
const run = { home, confirm, status, unsubscribe }[page]; if (run) run();
if (page === 'status') document.addEventListener('visibilitychange', () => { if (!document.hidden) status(); });
