/* Public Gym app: blocking, reporting, deleting your account, coach approval, and the admin card for whoever runs Spott.
   Database side: dev/public-version/supabase-public-update-5.sql. Until that has been run SF.ready stays false and none of this shows.
   The word filter is in the database only. Loaded after people.js, before bigz.js; wraps renderMore. */
'use strict';
const SF = { ready: false, blocks: [], admin: false, box: null, busy: false, for: null, why: 'harassment' };
const SF_WHY = [['harassment', 'Harassment or bullying'], ['hate', 'Hate or slurs'], ['sexual', 'Sexual content'], ['threat', 'Threats or self-harm'], ['spam', 'Spam or a scam'], ['other', 'Something else']];
const sfBlocked = id => SF.blocks.some(p => p.id === id);
const sfWho = id => FR.profs[id] || TR.profs[id] || CH.profs[id] || SF.blocks.find(p => p.id === id);

async function loadSafety() {
  if (appOff() || !sb || !navigator.onLine) return;
  const id = uid(), [b, a] = await Promise.all([chRpc('app_my_blocks'), chRpc('app_is_admin')]);
  if (!session || uid() !== id || b.error) return;
  SF.ready = true; SF.blocks = Array.isArray(b.data) ? b.data : []; cacheSet('gymp.blocks.' + id, SF.blocks);
  SF.admin = !a.error && a.data === true; if (SF.admin) await loadBox();
  if (!appOff() && tab === 'more') renderMore(); if (CH.open && tab === 'friends') renderFriends();
}
async function loadBox() { const r = await chRpc('app_admin_inbox'); if (!r.error && r.data) SF.box = r.data; }

/* ---------- one person: message them, report them, block them ---------- */
function sfPersonSheet(id) {
  const p = sfWho(id); if (!p || id === uid()) return; const bl = sfBlocked(id);
  openSheet(`<div class="hello" style="margin:0 0 12px">${frAv(p)}<div><b>${esc(frName(p))}</b><span>@${esc(p.username)}${p.role === 'trainer' ? ' · Coach' : ''}</span></div></div>
    <button class="btn" data-sfreport="${esc(id)}">Report</button>
    <button class="btn ghost" ${bl ? `data-sfunblock="${esc(id)}"` : `data-sfblock="${esc(id)}" style="color:var(--bad)"`}>${bl ? 'Unblock' : 'Block'}</button>`);
}
function sfBlockSheet(id) {
  const p = sfWho(id); if (!p) return;
  openSheet(`<h3>Block ${esc(frName(p))}?</h3><div class="sub">You stop being friends, and any coaching between you ends. They can’t find you, message you or send you requests, and you won’t see their messages in groups. They aren’t told.</div>
    <button class="btn acc" data-sfblockyes="${esc(id)}">Yes, block</button><button class="btn ghost" data-sheetclose>Cancel</button>`);
}
async function sfBlock(id, on) {
  if (SF.busy || chOffline()) return; SF.busy = true; const nm = frName(sfWho(id));
  const r = await chRpc(on ? 'app_block' : 'app_unblock', { p: id }); SF.busy = false;
  if (r.error) return toast('Couldn’t do that. Try again in a moment.', 3500);
  closeSheet(); toast(on ? `${nm} is blocked` : `${nm} is unblocked`);
  if (on) { const c = chConv(CH.open); if (c && c.kind !== 'group') closeChat(); if (TR.view === id) { TR.view = null; TR.vr = null; } delete LB.sums[id]; }
  await loadSafety(); await loadFriends(); await loadTrainers(); await loadChats(); if (CH.open) loadMsgs();
}
function sfBlocksSheet() {
  openSheet(`<h3>Blocked people</h3>${SF.blocks.length ? SF.blocks.map(p => `<div class="edrow frow">${frAv(p)}${frWho(p)}<button class="chip" data-sfunblock="${esc(p.id)}">Unblock</button></div>`).join('')
    : '<div class="muted">You haven’t blocked anyone. To block someone, open them from your friends, a chat or a group.</div>'}`);
}

/* ---------- report a person, or one of their messages ---------- */
function sfReportSheet(id, msg) {
  const p = sfWho(id); if (!p) return; SF.for = { id, msg: msg || null }; SF.why = msg ? 'harassment' : 'other';
  openSheet(`<h3>Report ${msg ? 'this message' : esc(frName(p))}</h3><div class="sub">${msg ? `From ${esc(frName(p))}. The message is sent along with your report.` : 'The people who run Spott will look at it.'} ${esc(frName(p))} isn’t told.</div>
    ${msg ? `<p class="muted" style="margin:0 2px 12px">“${esc(String(msg.body || '').slice(0, 200))}”</p>` : ''}
    <div class="row" id="sfWhy" style="flex-wrap:wrap;gap:8px">${SF_WHY.map(([k, t]) => `<button class="chip ${k === SF.why ? 'on' : ''}" data-sfwhy="${k}">${t}</button>`).join('')}</div>
    <label class="fld" style="margin-top:12px">Anything to add? (optional)<textarea id="sfNote" rows="3" maxlength="500"></textarea></label>
    <button class="btn acc" data-sfsend>Send report</button>`);
}
async function sfSend() {
  const f = SF.for; if (!f || SF.busy || chOffline()) return; SF.busy = true;
  const r = await chRpc('app_report', { p: f.id, msg: f.msg ? f.msg.id : null, why: SF.why, note: ($('sfNote').value || '').trim() }); SF.busy = false;
  if (r.error) return toast(/too many/i.test(r.error.message || '') ? 'That’s a lot of reports for one day. Try again tomorrow.' : 'Couldn’t send that. Try again in a moment.', 3500);
  SF.for = null;
  if (sfBlocked(f.id)) { closeSheet(); return toast('Thanks. We’ll look at it.'); }
  openSheet(`<h3>Thanks. We’ll look at it.</h3><div class="sub">Do you want to block ${esc(frName(sfWho(f.id)))} as well?</div><button class="btn acc" data-sfblockyes="${esc(f.id)}">Block</button><button class="btn ghost" data-sheetclose>No, just the report</button>`);
}
/* somebody else's message in a chat */
function sfMsgSheet(m) {
  openSheet(`<p style="margin:4px 2px 10px">${esc(m.body || '')}</p><div class="muted" style="margin:0 2px 12px">${esc(frName(chProf(m.sender)))}, ${chDay(m.created_at)}, ${chTime(m.created_at)}</div>
    <button class="btn" data-sfreportmsg="${esc(String(m.id))}">Report message</button><button class="btn ghost" data-sfperson="${esc(m.sender)}">Block or report ${esc(frName(chProf(m.sender)))}</button>`);
}

/* ---------- delete my account ---------- */
function sfDeleteSheet() {
  openSheet(`<h3>Delete your account?</h3><div class="sub">Your profile, workouts, plans, photos, messages, friends and coach link are deleted for good. This can’t be undone. If you want to keep your workouts, download a full backup first.</div>
    <label class="fld">Your password, to confirm<input type="password" id="sfPass" autocomplete="current-password" maxlength="200"></label><div class="muted" id="sfMsg" role="alert" style="min-height:18px;margin:8px 0"></div>
    <button class="btn" data-sfdelyes style="background:#d32517;color:#fff">Delete my account</button><button class="btn ghost" data-sheetclose>Keep my account</button>`);
}
async function sfFilesGone(id) { // the database refuses to delete the account while any of its files are left
  for (const b of ['app-photos', 'app-avatars']) for (let i = 0; i < 20; i++) {
    const l = await sb.storage.from(b).list(id, { limit: 100 }); if (l.error) throw l.error; if (!l.data || !l.data.length) break;
    const r = await sb.storage.from(b).remove(l.data.map(f => id + '/' + f.name)); if (r.error) throw r.error;
  }
}
async function sfDelete() {
  const el = $('sfPass'), say = t => { const m = $('sfMsg'); if (m) m.textContent = t; }; if (!el || SF.busy) return;
  if (!el.value) return say('Type your password first.');
  if (!sb || !navigator.onLine) return say('You’re offline. Try again when you’re connected.');
  SF.busy = true; say('Checking…'); const id = uid();
  try {
    const s = await sb.auth.signInWithPassword({ email: session.user.email, password: el.value });
    if (s.error) { SF.busy = false; return say(/invalid login/i.test(s.error.message) ? 'That password isn’t right.' : authMsg(s.error.message)); }
    if (!s.data.user || s.data.user.id !== id) throw new Error('other account');
    say('Deleting…'); clearTimeout(syncT); await sfFilesGone(id);
    const r = await sb.rpc('app_delete_me'); if (r.error) throw r.error;
  } catch (e) { SF.busy = false; return say('Couldn’t finish. Your account is still here. Check your connection and try again.'); }
  SF.busy = false; closeSheet(); stopApp(); await idbClearProfile().catch(() => { });
  await sb.auth.signOut({ scope: 'local' }).catch(() => { });
  session = null; ME = null; ROUTINE = null; MEALS = null; S = blankState(); forgetAccount(id); showAuth('in', { ok: true, text: 'Your account has been deleted.' });
}

/* ---------- a coach asks to be approved (trainer.js shows this above the client list) ---------- */
function coachApplyHtml() {
  if (trApproved()) return ''; const c = TR.coach;
  if (c.status === 'pending') return `<div class="card" id="trApply"><h3>Waiting for approval</h3><div class="muted">We’re looking at your details. You’ll get a notification under Friends once you’re approved. People can already send you requests.</div><button class="btn ghost" data-trapply>Change my details</button></div>`;
  return `<div class="card" id="trApply"><h3>${c.status === 'declined' ? 'Not approved yet' : 'Get approved to coach'}</h3><div class="muted">${c.status === 'declined' ? 'We couldn’t approve you with those details. You can add more and ask again.' : 'We check every coach by hand before they take on clients. Tell us a little about yourself.'}</div><button class="btn acc" data-trapply>${c.status === 'declined' ? 'Update my details' : 'Tell us about you'}</button></div>`;
}
function coachApplySheet() {
  const c = TR.coach || {};
  openSheet(`<h3>About your coaching</h3><div class="sub">Only the people who run Spott see this.</div>
    <label class="fld">Gym or business<input id="caGym" maxlength="100" value="${esc(c.gym || '')}" placeholder="Where you train people"></label>
    <label class="fld">Certification (if you have one)<input id="caCert" maxlength="200" value="${esc(c.cert || '')}"></label>
    <label class="fld">Your experience<textarea id="caAbout" rows="4" maxlength="600" placeholder="How long you’ve coached and who you work with">${esc(c.about || '')}</textarea></label>
    <div class="muted" id="caMsg" style="min-height:18px;margin:8px 0"></div><button class="btn acc" data-trapplysend>Send</button>`);
}
async function coachApplySend() {
  const v = id => $(id).value.trim(); if (SF.busy) return;
  if (v('caAbout').length < 10) { $('caMsg').textContent = 'Add a sentence or two about your experience.'; return; }
  if (chOffline()) return; SF.busy = true;
  const r = await chRpc('app_coach_apply', { gym: v('caGym'), cert: v('caCert'), about: v('caAbout') }); SF.busy = false;
  if (r.error) return toast('Couldn’t send that. Try again in a moment.', 3500);
  closeSheet(); toast('Sent. We’ll let you know.'); await loadTrainers();
}
Object.assign(NOTE_TEXT, { coach_ok: () => 'You’re approved to coach. You can accept clients now.', coach_no: () => 'We couldn’t approve your coach account yet. Open Clients to add more details.',
  coach_ask: () => 'A coach is waiting for your approval. Open Settings.', report: () => 'Someone sent a report. Open Settings.' });

/* ---------- Settings: privacy and safety, and the admin card ---------- */
function adminHtml() {
  const b = SF.box || {}, rep = b.reports || [], co = b.coaches || [], su = b.suspended || [];
  return `<div class="card" id="sfAdmin"><h3>Spott admin</h3>${!rep.length && !co.length ? '<div class="muted">Nothing waiting.</div>' : ''}
    ${co.map(c => `<div class="pv"><div class="pv-h"><b>@${esc(c.name)} wants to coach</b><span>${esc(frAgo(c.asked_at))}</span></div><div class="muted">${[c.gym, c.cert, c.about].filter(Boolean).map(esc).join('<br>')}</div>
      <div class="row" style="margin-top:8px"><button class="chip acc" data-sfcoach="yes:${esc(c.user_id)}">Approve</button><button class="chip" data-sfcoach="no:${esc(c.user_id)}">Decline</button></div></div>`).join('')}
    ${rep.map(r => `<div class="pv"><div class="pv-h"><b>@${esc(r.name)}</b><span>${esc((SF_WHY.find(w => w[0] === r.why) || ['', ''])[1])} · ${esc(frAgo(r.created_at))}</span></div>${r.said ? `<p style="margin:4px 0">“${esc(r.said)}”</p>` : ''}
      <div class="muted">${r.note ? esc(r.note) + '<br>' : ''}Reported by ${r.by_name ? '@' + esc(r.by_name) : 'a deleted account'}</div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:8px"><button class="chip" data-sfact="none:${+r.id}">Nothing wrong</button>${r.msg_id ? `<button class="chip" data-sfact="delete:${+r.id}">Delete message</button>` : ''}<button class="chip" data-sfact="photo:${+r.id}">Remove photo</button><button class="chip" data-sfact="suspend:${+r.id}" style="color:var(--bad)">Suspend</button></div></div>`).join('')}
    ${su.length ? `<h3 style="margin-top:14px">Suspended</h3>${su.map(p => `<div class="hrow"><span>@${esc(p.name)}</span><button class="chip" data-sflift="${esc(p.id)}">Lift</button></div>`).join('')}` : ''}${proTryHtml()}</div>`;
}
async function sfAdmin(fn, args, msg) {
  if (SF.busy || chOffline()) return; SF.busy = true; const r = await chRpc(fn, args); SF.busy = false;
  if (r.error) return toast('Couldn’t do that. Try again in a moment.', 3500);
  closeSheet(); toast(msg); await loadBox(); if (tab === 'more') renderMore();
}
const _sfRenderMore = renderMore;
renderMore = function () {
  _sfRenderMore(); if (appOff() || !SF.ready) return;
  const foot = [...document.querySelectorAll('#more > .foot')].pop(); if (!foot) return;
  foot.insertAdjacentHTML('beforebegin', `${SF.admin ? adminHtml() : ''}<div class="card" id="sfCard"><h3>Privacy and safety</h3>
    <div class="hrow"><span>Blocked people</span><button class="chip" data-sfblocks>${SF.blocks.length || 'None'}</button></div>
    <div class="hrow"><span>Delete my account and everything in it</span><button class="chip" data-sfdel style="color:var(--bad)">Delete</button></div></div>`);
};

document.addEventListener('click', e => {
  if (appOff()) return;
  const t = e.target.closest('[data-sfperson],[data-sfreport],[data-sfreportmsg],[data-sfblock],[data-sfblockyes],[data-sfunblock],[data-sfblocks],[data-sfwhy],[data-sfsend],[data-sfdel],[data-sfdelyes],[data-trapply],[data-trapplysend],[data-sfcoach],[data-sfact],[data-sflift]'); if (!t) return; const d = t.dataset;
  if (d.sfperson) { const b = e.target.closest('button'); if (!SF.ready || (b && b !== t && t.contains(b))) return; return sfPersonSheet(d.sfperson); } // a button inside the row does its own thing
  if (d.sfreport) return sfReportSheet(d.sfreport);
  if (d.sfreportmsg) { const m = CH.msgs.find(x => String(x.id) === d.sfreportmsg); return m && sfReportSheet(m.sender, m); }
  if (d.sfblock) return sfBlockSheet(d.sfblock);
  if (d.sfblockyes) return sfBlock(d.sfblockyes, true);
  if (d.sfunblock) return sfBlock(d.sfunblock, false);
  if (d.sfblocks !== undefined) return sfBlocksSheet();
  if (d.sfwhy) { SF.why = d.sfwhy; document.querySelectorAll('[data-sfwhy]').forEach(b => b.classList.toggle('on', b === t)); return; }
  if (d.sfsend !== undefined) return sfSend();
  if (d.sfdel !== undefined) return sfDeleteSheet();
  if (d.sfdelyes !== undefined) return sfDelete();
  if (d.trapply !== undefined) return coachApplySheet();
  if (d.trapplysend !== undefined) return coachApplySend();
  if (d.sfcoach) { const [a, id] = d.sfcoach.split(':'); return sfAdmin('app_admin_coach', { p: id, ok: a === 'yes' }, a === 'yes' ? 'Coach approved' : 'Coach declined'); }
  if (d.sfact) { const [a, id] = d.sfact.split(':');
    if (a === 'suspend' && !t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Tap again to suspend'; return; }
    return sfAdmin('app_admin_report', { r: +id, act: a }, a === 'none' ? 'Report closed' : a === 'suspend' ? 'Account suspended' : 'Done'); }
  if (d.sflift) return sfAdmin('app_admin_suspend', { p: d.sflift, stop: false }, 'Suspension lifted');
});

/* called by startFriends / stopFriends in friends.js */
function startSafety() { Object.assign(SF, { ready: false, blocks: cacheGet('gymp.blocks.' + uid()) || [], admin: false, box: null, busy: false, for: null }); loadSafety(); }
function stopSafety() { Object.assign(SF, { ready: false, blocks: [], admin: false, box: null, busy: false, for: null }); }

/* ---------- Spott has moved (config.js movedTo): people on the old address save everything, then open the new one and sign in there ---------- */
const movedTo = () => { if (window.SpottApp) return null; try { const u = new URL((window.GYM_PUBLIC_CONFIG || {}).movedTo || ''); return u.protocol === 'https:' && u.origin !== location.origin ? u : null; } catch (e) { return null; } };
function movedSheet() {
  const u = movedTo(); if (!u) return; const t = localStorage.getItem(GL_KEY) || '', g = GL_RE.test(t) ? '?g=' + t : ''; // an unused group invite goes along (people.js keeps it there)
  openSheet(`<h3>Spott has moved</h3><div class="sub">It now lives at <b>${esc(u.host)}</b>. Open it there, sign in with the same details, and add it to your Home Screen. Your workouts and plan come with you.</div>
    <div class="muted" style="margin-bottom:12px">${session ? (lastSync ? 'Everything on this phone is saved to your account.' : 'Not saved to your account yet. Get online and tap Sync now in Settings before you move.') : ''}</div>
    <a class="btn acc" style="display:block;text-align:center;text-decoration:none" href="${esc(u.href + g)}">Open ${esc(u.host)}</a><button class="btn ghost" data-sheetclose>Not now</button>`);
}
if (movedTo()) setTimeout(movedSheet, 4000); // after the first sync has had time to finish
