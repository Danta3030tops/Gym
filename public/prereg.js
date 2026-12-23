/* Public Gym app: "Have a preregister code?" in onboarding and Settings, and the preregister list for whoever runs Spott.
   Database side: dev/public-version/supabase-public-update-6.sql. Until that has been run PR.ready stays false and none of this shows.
   The database works out every percent and checks every code; this only shows what it says. Loaded after safety.js, before bigz.js; wraps renderOb, renderMore, startSafety and stopSafety. */
'use strict';
const PR = { ready: false, mine: null, adm: null, open: null, busy: false };
const PR_SAY = { bad: 'That email and code don’t match. Check them both against the email we sent you.', used: 'That code has already been used on a Spott account.', expired: 'That code has run out.', have: 'This account already has a code.', slow: 'Too many tries. Wait an hour and try again.' };
const prCan = () => PR.ready && !!PR.mine && !PR.mine.has && !PR.mine.closed; // a code can still go on this account

async function loadPrereg() {
  if (!sb || !session || !navigator.onLine) return; const id = uid(), r = await chRpc('app_prereg_mine');
  if (r.error || !r.data || !session || uid() !== id) return;
  PR.ready = true; PR.mine = r.data; prOnb(); if (!appOff() && tab === 'more') renderMore();
}

/* ---------- entering a code ---------- */
const prCode = v => { const c = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 13); return c.startsWith('SPOTT') && c.length > 5 ? ['SPOTT', c.slice(5, 9), c.slice(9)].filter(Boolean).join('-') : c; };
function prSheet() {
  openSheet(`<h3>Preregister code</h3><div class="sub">Use the email you preregistered with. It doesn’t have to be the one on this account.</div>
    <label class="fld">Email<input id="prEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="254"></label>
    <label class="fld">Code<input id="prCode" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="24" placeholder="SPOTT-XXXX-XXXX"></label>
    <div id="prMsg" role="alert" style="min-height:20px;margin:10px 2px;color:var(--bad)"></div>
    <button class="btn acc" data-prsend>Save my discount</button><button class="btn ghost" data-sheetclose>Cancel</button>`);
}
async function prSend() {
  const e = $('prEmail'), c = $('prCode'), say = t => { const m = $('prMsg'); if (m) m.textContent = t; }; if (!e || PR.busy) return;
  if (!e.value.trim() || c.value.replace(/[^a-z0-9]/gi, '').length < 8) return say('Type the email and the whole code.');
  if (!sb || !navigator.onLine) return say('You’re offline. Try again when you’re connected.');
  PR.busy = true; say(''); const id = uid(), r = await chRpc('app_prereg_redeem', { p_email: e.value.trim(), p_code: c.value }); PR.busy = false; if (!session || uid() !== id) return;
  if (r.error || !r.data) return say('Couldn’t check that. Try again in a moment.');
  if (r.data.error) { say(PR_SAY[r.data.error] || PR_SAY.bad); if (r.data.error === 'have') loadPrereg(); return; }
  PR.mine = r.data; PR.ready = true; prOnb(); if (!appOff() && tab === 'more') renderMore(); prMine('Saved to your account');
}
const prNext = m => m.used ? '' : m.locked ? 'Locked in for the payment you’ve started.' : m.need ? `${+m.need === 1 ? 'One more friend' : +m.need + ' more friends'} takes you to ${+m.next}%. Your link to share is on your page, from the email with your code.` : 'That’s the most you can get.';
function prMine(head) {
  const m = PR.mine; if (!m || !m.has) return;
  openSheet(`${head ? `<div class="sub" style="margin:0">${esc(head)}</div>` : ''}<h3>${+m.pct}% off your first month</h3><div class="sub">${m.used ? 'You’ve used this discount.' : 'It comes off the first month of any monthly plan, once. Yearly plans don’t use it up.'}</div>
    ${m.used ? '' : `<p style="margin:0 2px 14px">${+m.friends ? `<b>${+m.friends === 1 ? '1 friend' : +m.friends + ' friends'}</b> joined with your link. ` : ''}${esc(prNext(m))}</p>`}<button class="btn" data-sheetclose>Done</button>`);
}

/* ---------- where it shows ---------- */
function prOnb() { // the first step of setting up a new account
  const f = OB_STEPS[OB.i] === 'profile' && $('onb').classList.contains('show') && $('obStep').querySelector('.ob-foot'); if (!f) return; const old = $('prOb'); if (old) old.remove(); if (!PR.ready) return;
  if (PR.mine.has) f.insertAdjacentHTML('beforeend', `<p id="prOb" class="ob-p" style="margin:14px 0 0;text-align:center">${+PR.mine.pct}% off your first month is saved.</p>`);
  else if (prCan()) f.insertAdjacentHTML('beforeend', '<button id="prOb" class="btn ghost" data-prcode>Have a preregister code?</button>');
}
const _prRenderOb = renderOb; renderOb = function (dir) { _prRenderOb(dir); if (OB_STEPS[OB.i] !== 'profile') return; if (PR.ready) prOnb(); else if (dir !== '') loadPrereg(); };
const _prRenderMore = renderMore;
renderMore = function () {
  _prRenderMore(); if (appOff() || !PR.ready) return; const card = document.querySelector('#more > .card'), m = PR.mine, adm = $('sfAdmin');
  if (card && m.has) card.insertAdjacentHTML('beforeend', `<div class="hrow" id="prRow"><span>First month discount</span><button class="chip" data-prmine>${m.used ? 'Used' : +m.pct + '% off'}</button></div>`);
  else if (card && prCan()) card.insertAdjacentHTML('beforeend', '<div class="hrow" id="prRow"><span>Have a preregister code?</span><button class="chip" data-prcode>Enter it</button></div>');
  if (adm) adm.insertAdjacentHTML('beforeend', '<div class="hrow" id="prAdm"><span>Preregister list</span><button class="chip" data-pradm>Open</button></div>');
};

/* ---------- the list, for people in app_admins (the database checks) ---------- */
const prWhy = w => w === 'same phone' ? 'Same phone or browser' : w === 'same internet' ? 'Same internet connection' : 'Same phone and internet';
const prWhen = t => t ? new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' }) : '';
function prFriend(f) {
  return `<div class="hrow"><span${f.removed ? ' class="muted"' : ''}>${esc(f.email)}<br><small class="muted">${[prWhen(f.at), f.removed ? 'Removed' : f.why ? prWhy(f.why) : ''].filter(Boolean).map(esc).join(' · ')}</small></span><button class="chip" data-prref="${f.removed ? 'restore' : 'remove'}:${esc(f.id)}">${f.removed ? 'Put back' : 'Remove'}</button></div>`;
}
async function prAdmin() {
  if (PR.busy || chOffline()) return; PR.busy = true; const r = await chRpc('app_admin_prereg'); PR.busy = false; if (r.error || !r.data) return toast('Couldn’t load the list. Try again in a moment.', 3500); PR.adm = r.data; prAdmSheet();
}
function prAdmSheet() {
  const a = PR.adm, fl = a.flagged || [], top = (a.top || []), n = (k, t) => `<div class="hrow"><span>${t}</span><b>${+a[k] || 0}</b></div>`, end = a.launch ? new Date(Date.parse(a.launch + 'T12:00:00') + a.expire_days * 864e5) : null;
  openSheet(`<h3>Preregister list</h3><div class="sub">${!a.open ? 'The page isn’t open yet: its address hasn’t been set.' : end ? `Launch: ${esc(prWhen(a.launch + 'T12:00:00'))}. Codes run out ${esc(prWhen(end))}.` : 'No launch date set, so codes don’t run out yet.'}</div>
    ${n('total', 'Signed up')}${n('confirmed', 'Confirmed their email')}${n('redeemed', 'Used their code in the app')}${n('used', 'Paid with the discount')}
    <div class="hrow"><span>Lifters and coaches</span><b>${+a.lifters || 0} and ${+a.coaches || 0}</b></div>${n('referrals', 'Friends referred')}${n('news', 'Want launch news')}
    ${fl.length ? `<h3 style="margin-top:18px">To check</h3><div class="muted" style="margin-bottom:10px">These still count unless you remove them. Friends can share a gym’s Wi-Fi.</div>${fl.map(f => `<div class="pv"><b style="overflow-wrap:anywhere">${esc(f.email)}</b><div class="muted">${prWhy(f.why)} as ${esc(f.by_email)}, who referred them, or as another of their friends</div><div class="row" style="margin-top:8px"><button class="chip" data-prref="keep:${esc(f.id)}">It’s fine</button><button class="chip" data-prref="remove:${esc(f.id)}" style="color:var(--bad)">Remove</button></div></div>`).join('')}` : ''}
    ${top.length ? `<h3 style="margin-top:18px">Top referrers</h3>${top.map((p, i) => `<div class="hrow"><span style="overflow-wrap:anywhere">${esc(p.email)}<br><small class="muted">${+p.pct}% off</small></span><button class="chip ${PR.open === p.email ? 'on' : ''}" data-prtop="${i}">${+p.n === 1 ? '1 friend' : +p.n + ' friends'}</button></div>${PR.open === p.email ? `<div style="padding-left:14px">${(p.friends || []).map(prFriend).join('')}</div>` : ''}`).join('')}` : ''}
    <button class="btn acc" data-prcsv style="margin-top:16px">Download as a spreadsheet (.csv)</button>`);
}
async function prRef(act, id) {
  if (PR.busy || chOffline()) return; PR.busy = true; const r = await chRpc('app_admin_prereg_ref', { p: id, act }); PR.busy = false; if (r.error) return toast('Couldn’t do that. Try again in a moment.', 3500);
  toast(act === 'remove' ? 'Referral removed' : act === 'restore' ? 'Referral put back' : 'Marked as fine'); const y = $('sheet').scrollTop; await prAdmin(); $('sheet').scrollTop = y;
}
async function prCsv() {
  if (PR.busy || chOffline()) return; PR.busy = true; const r = await chRpc('app_admin_prereg_csv'); PR.busy = false; if (r.error || !Array.isArray(r.data)) return toast('Couldn’t make the file. Try again in a moment.', 3500);
  const k = ['email', 'role', 'news', 'registered', 'confirmed', 'code', 'percent', 'friends', 'referred_by', 'referral_removed', 'flag', 'redeemed', 'used', 'unsubscribe'];
  download(`spott-preregister-${stamp()}.csv`, new Blob([csv([k, ...r.data.map(x => k.map(c => x[c]))])], { type: 'text/csv' }));
}

document.addEventListener('input', e => { if (e.target.id !== 'prCode') return; const el = e.target, v = prCode(el.value); if (v !== el.value && el.selectionStart === el.value.length) el.value = v; }); // adds the dashes as they type
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'prCode' || e.target.id === 'prEmail')) { e.preventDefault(); if (e.target.id === 'prEmail') $('prCode').focus(); else prSend(); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sheetclose],[data-prcode],[data-prsend],[data-prmine],[data-pradm],[data-prtop],[data-prref],[data-prcsv]'); if (!t || !session) return; const d = t.dataset;
  if (d.sheetclose !== undefined) return appOff() && closeSheet(); // while setting up, the app's own handler (coach.js) is off
  if (d.prcode !== undefined) return prSheet(); if (d.prsend !== undefined) return prSend(); if (appOff()) return;
  if (d.prmine !== undefined) return prMine(); if (d.pradm !== undefined) { PR.open = null; return prAdmin(); } if (d.prcsv !== undefined) return prCsv();
  if (d.prtop) { const p = PR.adm.top[+d.prtop], y = $('sheet').scrollTop; PR.open = PR.open === p.email ? null : p.email; prAdmSheet(); $('sheet').scrollTop = y; return; }
  const [act, id] = d.prref.split(':'); if (act === 'remove' && !d.sure) { d.sure = '1'; t.textContent = 'Tap again to remove'; return; } prRef(act, id);
});
const _prStart = startSafety; startSafety = function () { _prStart(); loadPrereg(); };
const _prStop = stopSafety; stopSafety = function () { _prStop(); Object.assign(PR, { ready: false, mine: null, adm: null, open: null, busy: false }); };
