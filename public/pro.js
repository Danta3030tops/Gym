/* Spott: free and Pro. Loaded right after core.js, because the other files ask hasPro() before they show something that's Pro.
   Who has Pro is decided by the database (app_pro_mine in dev/public-version/supabase-public-update-7.sql). Until that has been run, or while Pro is switched off there,
   hasPro() is true for everyone and nothing in this file shows. Prices and limits come from the database too: never write a price in here.
   - hasPro(), proOn(), PRO.s (the last answer, kept on the phone so it also works offline)
   - proSheet(why): the upgrade screen. PRO_WHY has a title for each locked feature
   - lockCard / lockBlur / PRO_GATES: how a locked feature looks, and the buttons that open the upgrade screen instead
   - Settings row, the free days, and the owner's "See Spott as" row
   What's stored only on this phone (graphs, old weeks) is locked on screen only; messages, groups, coaching and challenges are also checked by the database. */
'use strict';
const PRO = { s: null, off: 0, day: '', at: 0, busy: false, pay: false };
const PRO_GRACE = 3 * 864e5; // someone who pays keeps Pro this long on a phone that has been offline since before the renewal
const proNow = () => Date.now() + PRO.off, proT = t => Date.parse(t || '') || 0;
const proOn = () => !!(PRO.s && PRO.s.on);
const proPaid = () => proOn() && PRO.s.pro && proT(PRO.s.paid_until) + PRO_GRACE > proNow();
const hasPro = () => !proOn() || proPaid() || (!!PRO.s.pro && proT(PRO.s.trial_end) > proNow());
const proTrial = () => (proOn() && hasPro() && !proPaid() ? Math.max(1, Math.ceil((proT(PRO.s.trial_end) - proNow()) / 864e5)) : 0); // free days left, today included
const proLim = (k, d) => (PRO.s && Number.isFinite(+PRO.s[k]) ? +PRO.s[k] : d);
const proMoney = n => '$' + Math.round(+n || 0).toLocaleString('en-US');
const jmDay = () => new Date(proNow() - 5 * 3600e3).toISOString().slice(0, 10); // Jamaica: always five hours behind UTC
const msgsLeft = () => Math.max(0, proLim('msgs', 20) - (PRO.day === jmDay() ? +PRO.s.sent || 0 : 0));
const weekLocked = wk => !hasPro() && wk < weekKeyOf(addDays(new Date(), -7 * proLim('weeks', 4)));
const isSS = n => String(n || '').includes(' + ');
const coachName = p => { const n = frName(p); return /^coach\b/i.test(n) ? n : 'Coach ' + n; };

async function loadPro() {
  if (!sb || !session || !navigator.onLine) return; const id = uid(), r = await sb.rpc('app_pro_mine').then(r => r, e => ({ error: e }));
  if (r.error || !r.data || !session || uid() !== id) return; // not switched on in the database yet, or a hiccup: keep what we knew
  const was = JSON.stringify([proOn(), hasPro(), proTrial()]); PRO.s = r.data; PRO.at = Date.now(); PRO.off = r.data.now ? proT(r.data.now) - Date.now() : 0; PRO.day = jmDay();
  cacheSet('gymp.pro.' + id, { s: PRO.s, off: PRO.off, day: PRO.day }); if (appOff()) return;
  if (was !== JSON.stringify([proOn(), hasPro(), proTrial()])) { proPaint(); loadTrainers(); loadChats(); } else if (tab === 'more') proPaint(); proHello();
}
function proPaint() { const a = document.activeElement; if (appOff() || (a && a.matches('input,textarea,select'))) return; renderAll(); frBadge(); }
function startPro() { const c = cacheGet('gymp.pro.' + uid()) || {}; Object.assign(PRO, { s: c.s || null, off: +c.off || 0, day: c.day || '', busy: false }); loadPro(); }
function stopPro() { Object.assign(PRO, { s: null, off: 0, day: '', busy: false }); }

/* ---------- the upgrade screen ---------- */
const PRO_WHY = {
  plan: ['A plan made for you', 'Answer a few questions and get a week built around your goal, your days and your equipment.'],
  weights: ['Weights that go up with you', 'Spott works out your next weight from your last sets.'],
  history: ['Every week you’ve trained', 'Your older weeks are saved. Pro opens them again.'],
  progress: ['See yourself getting stronger', 'Graphs and an estimated 1-rep max for every exercise.'],
  records: ['Your records', 'Your best lifts, and how your strength moves over time.'],
  muscles: ['What each muscle got', 'Sets per muscle every week, and which ones are behind.'],
  food: ['Your food, sorted', 'Log meals, plan the week and keep up with water, steps and cardio.'],
  body: ['See the change', 'Weight graph, measurements and before and after photos.'],
  photos: ['More progress photos', () => `Free has ${proLim('photos', 1)} photo a month. With Pro you can add front, side and back.`],
  msgs: [() => (msgsLeft() ? 'Message as much as you like' : `That’s your ${proLim('msgs', 20)} free messages for today`), () => (msgsLeft() ? `Free has ${proLim('msgs', 20)} messages a day. Pro has no limit.` : 'Pro has no limit. On free you can send more tomorrow.')],
  groups: ['Group chats', 'Make a group for your crew, and send a link to join it.'],
  challenge: ['Start a challenge', 'Take on a friend each week. They can join for free.'],
  superset: ['Supersets', 'Two exercises back to back, logged side by side.'],
  plates: ['Plate calculator', 'What to load on each side of the bar.'],
  effort: ['Smarter weight jumps', 'Say how hard a set felt and the next weight follows.'],
  recap: ['Your month on a card', 'Everything you did, in one picture to share.'],
  look: ['Your colour', 'Pick the colour of the whole app.'],
  coach: ['Train with a coach', 'They write your plan, follow your workouts and message you here.'],
  clients: ['Coach your clients on Spott', 'Write their plans, follow their training and message them, all in one place.'],
  trial: [() => (proTrial() === 1 ? 'Pro is free until the end of today' : `Pro is free for ${proTrial()} more days`), 'After that you choose. The free version stays free.'], main: ['Spott Pro', '']
};
const PLATE = '<svg class="lockp" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23"/><circle class="rim" cx="24" cy="24" r="18.500"/><path d="M24 14.500a6 6 0 0 1 3.200 11.100l1.600 7.900h-9.600l1.600-7.900A6 6 0 0 1 24 14.500z"/></svg>'; // a weight plate with a keyhole
const PRO_BITS = [['Your plan', 'Made for you, with weights that go up as you get stronger.'], ['Your food', 'Meals, macros, water and steps, planned by the week.'], ['Your progress', 'Every week, graph and record since you started.']];
const PRO_BITS_T = [['Your clients', 'Send an invite, write their plan and see every workout.'], ['Their food', 'A meal plan next to the workout plan.'], ['Your own training', 'Everything in Pro is included.']];
const proCoach = () => (typeof trInvites === 'function' && trInvites().find(x => x.r.wanted)) || null; // the coach they've said yes to, waiting for Pro
function proPrice() {
  const p = PRO.s.price || {}, tr = ME.role === 'trainer', c = !tr && proCoach(), mine = !tr && !c && trCoach(), linked = !!(mine && mine.r.status === 'accepted');
  const full = tr ? p.trainer : c || linked ? p.coached : p.lifter, m = PR.mine, pct = m && m.has && !m.used ? Math.min(100, +m.pct || 0) : 0;
  const first = pct ? `<div class="prof"><b>${proMoney(full * (100 - pct) / 100)}</b> for your first month with your ${pct}% off</div>` : '';
  const line = c ? `with ${esc(coachName(c.p))}, instead of ${proMoney(p.lifter)}` : linked ? `because you train with ${esc(coachName(mine.p))}` : '';
  const more = tr || c || linked ? '' : trInvites().length ? `<button class="prol" data-proinv="${trInvites()[0].r.id}">${esc(coachName(trInvites()[0].p))} invited you. With a coach it’s ${proMoney(p.coached)}.</button>` : `<div class="muted">With a coach on Spott it’s ${proMoney(p.coached)} a month.</div>`;
  return `<div class="propr"><div><b>${proMoney(full)}</b> a month</div>${line ? `<div class="muted">${line}</div>` : ''}${first}${more}</div>`;
}
function proSheet(why = 'main') {
  if (!proOn() || !PRO.s.price) return; const w = PRO_WHY[why] || PRO_WHY.main, say = x => (typeof x === 'function' ? x() : x), c = ME.role !== 'trainer' && proCoach(), tr = ME.role === 'trainer';
  openSheet(`<div class="prosh"><div class="proh">${PLATE}<div><h3>${esc(say(w[0]))}</h3>${say(w[1]) ? `<div class="sub">${esc(say(w[1]))}</div>` : ''}</div></div>
    <p class="prow1">${tr ? 'Your clients, their plans and your own training, all in one place.' : 'Your plan, your food and your progress, all in one place.'}</p>
    <ul class="probits">${(tr ? PRO_BITS_T : PRO_BITS).map(([a, b]) => `<li>${CHK}<span><b>${a}.</b> ${b}</span></li>`).join('')}</ul>
    ${proPrice()}<button class="btn acc" data-propay>Get Pro</button>${c ? `<button class="btn ghost" data-prowo>Get Pro without a coach, ${proMoney(PRO.s.price.lifter)}</button>` : ''}<button class="btn ghost" data-sheetclose>Not now</button>
    <div class="muted" style="text-align:center">Everything you’ve logged stays saved either way.</div></div>`);
}

const proPay = () => toast('Paying isn’t open yet. It’ll open right here.', 3500); // TODO(pay): app_checkout goes here once the payment company is chosen

/* ---------- how a locked feature looks ---------- */
const lockCard = (why, title, line, extra = '') => `<div class="card lockc" data-lock="${why}"><div class="proh">${PLATE}<div><h3>${title}</h3><div class="muted">${line}</div></div></div><button class="btn acc" data-pro="${why}">Unlock with Pro</button>${extra}</div>`;
const lockBlur = (why, html) => `<div class="lockb" data-lock="${why}"><div class="lockbi" aria-hidden="true" inert>${html}</div><button class="chip acc" data-pro="${why}">Unlock with Pro</button></div>`;
/* buttons that open the upgrade screen instead of what they normally do. A value can be a function that decides from the button itself. */
const PRO_GATES = {
  plates: 'plates', buildplan: 'plan', genre: 'plan', genyes: 'plan', recap: 'recap', askeffort: 'effort', autofill: 'weights', accent: 'look', clnew: 'challenge', chgroup: 'groups', chgmake: 'groups', chadd: 'groups', glon: 'groups', glnew: 'groups', gljoin: 'groups',
  pickn: v => (isSS(v) && !isSS(exOf(cur, +v.split('|')[0]).n) ? 'superset' : ''),
  edsave: v => { const n = $('esN') ? $('esN').value : '', was = v === 'new' || ED_FOR ? '' : ((edBase()[edDay] || { slots: [] }).slots[+v] || { opts: [{}] }).opts[0].n; return isSS(n) && !isSS(was) ? 'superset' : ''; },
  addphoto: v => { const [m, p] = v.split('|'); return !photoMeta(m, p) && POSES.filter(q => photoMeta(m, q)).length >= proLim('photos', 1) ? 'photos' : ''; }
};
const PRO_SEL = Object.keys(PRO_GATES).map(k => `[data-${k}]`).join(',');
document.addEventListener('click', e => { // first in line, so a gated button never reaches its own handler
  if (appOff() || hasPro()) return; const t = e.target.closest(PRO_SEL); if (!t) return;
  for (const k in PRO_GATES) if (t.dataset[k] !== undefined) {
    const g = PRO_GATES[k], why = typeof g === 'function' ? g(t.dataset[k]) : g; if (!why) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (k === 'gljoin') glForget(); return proSheet(why);
  }
}, true);

/* ---------- Settings: my Pro, and the owner's preview ---------- */
const proDate = t => new Date(proT(t)).toLocaleDateString([], { day: 'numeric', month: 'short' });
function proRowHtml() {
  if (!proOn()) return ''; const d = proTrial();
  return `<div class="hrow" id="proRow"><span>${proPaid() ? 'Spott Pro' : d ? 'Free days of Pro' : 'You’re on the free version'}</span>${proPaid() ? `<b>Until ${esc(proDate(PRO.s.paid_until))}</b>` : `<button class="chip${d ? '' : ' acc'}" data-pro="${d ? 'trial' : 'main'}">${d ? (d === 1 ? 'Last day' : d + ' left') : 'Get Pro'}</button>`}</div>`;
}
function proTryHtml() {
  if (!PRO.s || !PRO.s.admin) return ''; const v = PRO.s.view || '';
  return `<div class="hrow" id="proTry" style="flex-wrap:wrap"><span>See Spott as<br><small class="muted">Only changes your own account. Pro is ${PRO.s.live ? 'on for everyone' : 'still switched off for everyone else'}.</small></span><div class="row" style="gap:6px;flex-wrap:wrap">${[['', 'Normal'], ['free', 'Free'], ['trial', 'Trial'], ['pro', 'Pro']].map(([k, l]) => `<button class="chip ${v === k ? 'on' : ''}" data-protry="${k}">${l}</button>`).join('')}</div></div>`;
}
/* once per account and phone: the free days have started, and later that they're over */
function proHello() {
  if (!proOn() || PRO.s.view || proPaid() || $('sheet').classList.contains('show') || document.body.classList.contains('out')) return;
  const free = !hasPro(), k = 'gymp.proHi.' + uid(), seen = cacheGet(k) || {}, end = String(PRO.s.trial_end || '').slice(0, 10); if (seen[free ? 'over' : 'start'] === end) return;
  if (free && !seen.start && Date.now() - proT(PRO.s.trial_end) > 30 * 864e5) return; // a new phone long after: no need to say it again
  cacheSet(k, { ...seen, [free ? 'over' : 'start']: end });
  if (free) return openSheet(`<div class="prosh"><div class="proh">${PLATE}<div><h3>Your ${proLim('days', 7)} days of Pro are up</h3><div class="sub">Nothing is gone. Everything you made and logged is saved.</div></div></div>
    <p class="prow1">Still free: logging every workout, the 3D form guides, Coach Bigz, friends and leaderboards, and ${proLim('msgs', 20)} messages a day.</p>
    <button class="btn acc" data-pro="main">See Pro</button><button class="btn ghost" data-sheetclose>Stay on free</button></div>`);
  openSheet(`<div class="prosh"><div class="proh">${PLATE}<div><h3>You’ve got Pro free for ${proTrial()} ${proTrial() === 1 ? 'day' : 'days'}</h3><div class="sub">Everything in Spott is open. No card needed.</div></div></div>
    <p class="prow1">${ME.role === 'trainer' ? 'Invite your clients, write their plans and follow their training.' : 'Try the plan made for you, the food tab and your graphs.'} After that the free version stays free, and nothing you log is ever deleted.</p>
    <button class="btn acc" data-sheetclose>Let’s go</button></div>`);
}

document.addEventListener('click', async e => {
  if (appOff()) return; const t = e.target.closest('[data-pro],[data-propay],[data-prowo],[data-proinv],[data-protry]'); if (!t) return; const d = t.dataset;
  if (d.pro) return proSheet(d.pro);
  if (d.proinv) return trInviteSheet(d.proinv);
  if (d.propay !== undefined) return proPay();
  if (chOffline() || PRO.busy) return;
  if (d.prowo !== undefined) { PRO.busy = true; const r = await chRpc('app_coach_unwant'); PRO.busy = false; if (r.error) return toast('Couldn’t do that. Try again in a moment.', 3500); TR.rows.forEach(r => { r.wanted = false; }); if (tab === 'coach') renderCoachTab(); return proSheet('main'); }
  if (d.protry !== undefined) { PRO.busy = true; const r = await chRpc('app_pro_try', { v: d.protry || null }); PRO.busy = false; if (r.error) return toast('Couldn’t switch. Try again in a moment.', 3500); await loadPro(); await loadTrainers(); loadChats(); toast(d.protry ? 'This is how they see it' : 'Back to normal'); }
});
