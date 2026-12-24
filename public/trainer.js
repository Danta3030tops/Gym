/* Public Gym app: trainer portal (table app_trainers { client, trainer, status }).
   Client side: "Your coach" card in Friends → People (add a coach by username, message them, remove them).
   Coach side (ME.role === 'trainer'): a Clients tab with two segments, Clients (requests, client list, a client's
   training and plan, plan editing) and Inbox (the 'coach' conversations with clients).
   A coach edits a client's plan with the normal routine editor in extras.js, pointed at the client through ED_FOR. */
'use strict';
const TR = { rows: [], profs: {}, live: {}, loaded: false, busy: false, at: 0, seg: 'clients', view: null, vr: null };
const trOther = r => (r.client === uid() ? r.trainer : r.client);
const trWith = f => TR.rows.filter(f).map(r => ({ r, p: TR.profs[trOther(r)] })).filter(x => x.p).sort((a, b) => frName(a.p).localeCompare(frName(b.p)));
/* a link counts while both sides have Pro (app_my_links says which); 'invited' = the coach said yes, the client hasn't answered or still needs Pro */
const trLive = r => r.status === 'accepted' && hasPro() && !(proOn() && TR.live[r.id] === false);
const trInvites = () => trWith(r => r.client === uid() && r.status === 'invited').sort((a, b) => !!b.r.wanted - !!a.r.wanted || new Date(b.r.created_at) - new Date(a.r.created_at));
const trCoach = () => { const l = trWith(r => r.client === uid() && r.status !== 'invited'); return l.find(x => x.r.status === 'accepted') || l[0] || null; }; // one coach at a time in the UI
const trClients = () => trWith(r => r.trainer === uid() && r.status === 'accepted');
const trReqs = () => trWith(r => r.trainer === uid() && r.status === 'pending');
const trIsClient = id => TR.rows.some(r => r.trainer === uid() && r.client === id && r.status === 'accepted');
const trOpen = id => TR.rows.some(r => r.trainer === uid() && r.client === id && trLive(r));
const trIsCoach = id => TR.rows.some(r => r.client === uid() && r.trainer === id && r.status === 'accepted');
const trLinked = id => trIsClient(id) || trIsCoach(id);
const trBadgeN = () => (session && ME && ME.role === 'trainer' ? trReqs().length + chInbox().filter(chUnread).length : 0);

/* a coach has to be approved before taking on clients (supabase-public-update-5.sql, screens in safety.js). TR.coach is null while we don't know: the database has the last word. */
const trApproved = () => !TR.coach || TR.coach.status === 'approved';
async function loadTrainers() {
  if (appOff() || !sb || !navigator.onLine) return;
  const id = uid(); TR.at = Date.now();
  try {
    const [a, b] = await Promise.all([sb.from('app_trainers').select('*').eq('client', id), sb.from('app_trainers').select('*').eq('trainer', id)]);
    if (a.error || b.error) throw a.error || b.error;
    const rows = [...a.data, ...b.data], ids = [...new Set(rows.map(r => (r.client === id ? r.trainer : r.client)))], profs = {};
    if (ids.length) { const p = await sb.from('app_profiles').select(PROF_COLS()).in('id', ids); if (p.error) throw p.error; p.data.forEach(x => { profs[x.id] = x; }); }
    const live = {}; if (proOn()) { const l = await sb.rpc('app_my_links'); if (l.error) throw l.error; (l.data || []).forEach(x => { live[x.id] = x.live; }); }
    if (!session || uid() !== id) return;
    Object.assign(TR, { rows, profs, live, loaded: true }); cacheSet('gymp.trainers.' + id, { rows, profs, live });
    if (TR.view && !trOpen(TR.view)) { TR.view = null; TR.vr = null; }
    if (ME.role === 'trainer') { const c = await sb.from('app_coaches').select('*').eq('user_id', id).maybeSingle(); if (!session || uid() !== id) return; if (!c.error) TR.coach = c.data || { status: 'new' }; }
  } catch (e) { }
  trPaint();
}
function trPaint() {
  const b = $('trBadge'), n = trBadgeN(); if (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }
  if (appOff()) return;
  if (tab === 'clients') renderClients(); else if (tab === 'coach') renderCoachTab(); else if (tab === 'friends' && FR.seg === 'people' && !CH.open) renderFriends();
}

/* ---------- client side: the "Your coach" card (called by renderFriends) ---------- */
/* the Coach tab: everyone who is not a coach themselves */
function renderCoachTab() {
  const el = $('coach'); if (!el) return;
  const tc = trCoach(), inv = trInvites(); hero('coach', { left: 'Coach', title: tc && tc.r.status === 'accepted' ? frName(tc.p) : 'Your coach', sub: tc ? (tc.r.status !== 'accepted' ? 'Waiting for them to accept' : trLive(tc.r) ? 'Follows your training and your plan' : 'Paused for now') : inv.length ? `${inv.length} invite${inv.length === 1 ? '' : 's'} waiting for you` : 'Nobody yet, and that’s fine' });
  el.innerHTML = (tc && tc.r.status === 'accepted' ? '' : inv.map(trInviteCard).join('')) + coachCardHtml() + `<div class="foot">${trCoach() ? 'Plan changes from your coach show up under Friends, in New for you.' : 'No coach? You can still build and edit your own plan from the menu.'}</div>`;
  if (Date.now() - TR.at > 5000 && typeof loadTrainers === 'function') loadTrainers();
}
function coachCardHtml() {
  const c = trCoach();
  if (!c) return `<div class="card" id="trCard"><h3>${trInvites().length ? 'Someone else?' : 'Your coach'}</h3><div class="muted">Working with a trainer? Add them and they can follow your training, edit your plan and message you.${proOn() && !hasPro() && ME.role !== 'trainer' ? ` With a coach, Pro is ${proMoney(PRO.s.price.coached)} a month instead of ${proMoney(PRO.s.price.lifter)}.` : ''}</div><button class="btn" data-tradd>Add your coach</button></div>`;
  if (c.r.status === 'accepted' && !trLive(c.r)) return `<div class="card" id="trCard"><h3>Your coach</h3><div class="edrow frow" data-sfperson="${esc(c.p.id)}">${frAv(c.p)}${frWho(c.p)}<button class="chip" data-trrm="${c.r.id}">Remove</button></div>
    <div class="muted" style="margin-top:8px">${hasPro() ? `${esc(frName(c.p))} isn’t on Pro right now, so coaching is paused.` : `Coaching is paused until you’re back on Pro. ${esc(frName(c.p))} can’t see your training for now.`} The last plan they wrote stays yours.</div>${hasPro() ? '' : '<button class="btn acc" data-pro="coach">Unlock with Pro</button>'}</div>`;
  return `<div class="card" id="trCard"><h3>Your coach</h3><div class="edrow frow" data-sfperson="${esc(c.p.id)}">${frAv(c.p)}${frWho(c.p)}${c.r.status === 'accepted'
    ? `<button class="chip acc" data-chdm="${esc(c.p.id)}">Message</button><button class="chip" data-trrm="${c.r.id}">Remove</button>` : `<button class="chip" data-trcancel="${c.r.id}">Cancel</button>`}</div>
    <div class="muted" style="margin-top:8px">${c.r.status === 'accepted' ? 'Your coach can see your workouts, workout plan and meal plan, and can edit both plans. Your weight, measurements and food log stay private. Removing them ends that straight away.' : 'Waiting for them to accept.'}</div>
    ${c.r.status !== 'accepted' ? '' : c.r.photos === 'asked' ? `<div class="nud" id="trPhAsk"><b>${esc(frName(c.p).split(' ')[0])}</b> asked to see your progress photos. You can change this at any time.<div class="row" style="margin-top:8px"><button class="chip acc" data-trphotos="yes">Allow</button><button class="chip" data-trphotos="no">Not now</button></div></div>`
      : c.r.photos === 'yes' ? `<div class="hrow" id="trPhOn" style="margin-top:6px"><span>Your coach can see your progress photos</span><button class="chip" data-trphotos="no">Stop sharing</button></div>` : ''}</div>`;
}
function trAddSheet() {
  openSheet(`<h3>Add your coach</h3><div class="sub">Type your trainer’s username. Once they accept, they can see your workouts and edit your workout and meal plans. Your weight, measurements and food log stay private.</div>
    <label class="fld">Coach’s username<input id="trUser" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" maxlength="21" placeholder="coach_username" enterkeyhint="send"></label>
    <div class="muted" id="trMsg" style="min-height:18px;margin:8px 0"></div><button class="btn acc" data-trsend>Send request</button>`);
  setTimeout(() => { const el = $('trUser'); if (el) el.focus(); }, 350);
}
async function trAdd() {
  const el = $('trUser'), msg = $('trMsg'); if (!el || TR.busy) return;
  const u = el.value.trim().toLowerCase().replace(/^@/, ''), say = t => { if (msg.isConnected) msg.textContent = t; };
  if (!USER_RE.test(u)) return say('Usernames are 3 to 20 letters, numbers, dots or underscores.');
  if (u === ME.username) return say('That’s your own username.');
  if (!sb || !navigator.onLine) return say('You’re offline. Try again when you’re connected.');
  if (trCoach()) return say('You already have a coach. Remove them first to add another.');
  TR.busy = true; say('Looking…');
  try {
    const p = await findUser(u); if (p.error) throw p.error;
    if (SF.blocks.some(b => b.username === u)) say(`You blocked @${u}. Unblock them in Settings first.`);
    else if (!p.data) say(`No one here is called @${u}.`);
    else if (p.data.role !== 'trainer') say(`@${u} isn’t signed up as a coach.`);
    else if (trInvites().some(x => x.p.id === p.data.id)) trInviteSheet(trInvites().find(x => x.p.id === p.data.id).r.id); // they invited you already: answer that
    else {
      const r = await sb.from('app_trainers').insert({ client: uid(), trainer: p.data.id, status: 'pending' }); if (r.error) throw r.error;
      closeSheet(); toast(`Request sent to ${frName(p.data)}`); await loadTrainers();
    }
  } catch (e) { say('Couldn’t send that. Check your connection and try again.'); }
  TR.busy = false;
}
/* accept (the coach), or decline / cancel / remove (either side): the last three delete the row */
async function trAnswer(rid, ok, doneMsg) {
  const row = TR.rows.find(r => String(r.id) === String(rid)); if (!row || TR.busy) return;
  if (ok && !trApproved()) return toast('You can accept clients once you’re approved.', 3500);
  if (!sb || !navigator.onLine) return toast('You’re offline. Try again when you’re connected.');
  TR.busy = true; const p = TR.profs[trOther(row)];
  const q = ok ? sb.from('app_trainers').update({ status: 'accepted' }).eq('id', row.id).eq('trainer', uid()).select('status') : sb.from('app_trainers').delete().eq('id', row.id);
  const { error, data } = await q.then(r => r, e => ({ error: e })), wait = ok && data && data[0] && data[0].status === 'invited'; // a free lifter: the database keeps your yes until they have Pro, and tells them
  TR.busy = false; if (error && /needs pro/.test(error.message || '')) return proSheet('clients');
  if (error) return toast('Couldn’t do that. Check your connection and try again.', 3500);
  if (ok && !wait) sb.from('app_notes').insert({ user_id: row.client, from_id: uid(), kind: 'trainer_ok', body: '', data: {}, read: false }).then(() => { }, () => { });
  toast(wait ? `${frName(p)} needs Pro first. We’ve told them, and you’re connected as soon as they have it.` : ok ? `${frName(p)} is now your client` : doneMsg || 'Done', wait ? 5000 : undefined);
  await loadTrainers(); loadChats();
}
function trRemoveSheet(rid) {
  const row = TR.rows.find(r => String(r.id) === String(rid)), p = row && TR.profs[trOther(row)]; if (!p) return; const mine = row.client === uid();
  openSheet(`<h3>Remove ${esc(frName(p))}${mine ? ' as your coach' : ' as a client'}?</h3><div class="sub">${mine ? 'They stop seeing your training and can no longer edit your plan, straight away. Your plan stays as it is.' : 'You stop seeing their training and can no longer edit their plan.'}</div>
    <button class="btn acc" data-trrmyes="${row.id}">Yes, remove</button><button class="btn ghost" data-sheetclose>Keep</button>`);
}

/* ---------- a coach's invite, on the lifter's side ---------- */
const trOffer = () => proOn() && !hasPro(); // no Pro: the invite comes with the lower price
function trInviteCard({ r, p }) {
  return `<div class="card trinv" data-inv="${r.id}"><div class="edrow frow" data-sfperson="${esc(p.id)}">${frAv(p)}<div class="edn"><b>${esc(coachName(p))} ${r.wanted ? 'is ready to train you' : 'wants to train you'}</b><span>@${esc(p.username)}</span></div></div>
    ${trOffer() ? `<p class="trdeal">Get Pro for <b>${proMoney(PRO.s.price.coached)}</b> a month instead of ${proMoney(PRO.s.price.lifter)}.</p>` : ''}
    <div class="grid2"><button class="btn acc" data-proinv="${r.id}">${trOffer() ? 'See the offer' : 'Accept'}</button><button class="btn" data-trdecline="${r.id}">Decline</button></div></div>`;
}
function trInviteSheet(rid) {
  const x = trInvites().find(x => String(x.r.id) === String(rid)); if (!x) return; const P = (PRO.s && PRO.s.price) || {}, n = esc(frName(x.p).replace(/^coach\s+/i, '').split(' ')[0]);
  openSheet(`<div class="hello" style="margin:0 0 12px">${frAv(x.p)}<div><b>${esc(coachName(x.p))}</b><span>@${esc(x.p.username)}</span></div></div><h3>${x.r.wanted ? 'Ready to train you' : 'Wants to train you'}</h3>
    <div class="sub">They can see your workouts, workout plan and meal plan, and edit both plans. Your weight, measurements and food log stay private. You can end it at any time.</div>
    ${trOffer() ? `<div class="propr"><div><b>${proMoney(P.coached)}</b> a month</div><div class="muted">instead of ${proMoney(P.lifter)}, because you train with a coach. All of Pro is included.</div></div><button class="btn acc" data-tryes="${x.r.id}">Get Pro for ${proMoney(P.coached)}</button>`
      : `<button class="btn acc" data-tryes="${x.r.id}">Train with ${n}</button>`}
    <button class="btn ghost" data-sheetclose>Not now</button>${trOffer() || !proOn() ? '' : `<div class="muted" style="text-align:center">${proPaid() ? `From your next payment, Pro is ${proMoney(P.coached)} a month instead of ${proMoney(P.lifter)}.` : `When your free days end, Pro with a coach is ${proMoney(P.coached)} a month instead of ${proMoney(P.lifter)}.`}</div>`}`);
}
async function trYes(rid) {
  if (TR.busy || chOffline()) return; TR.busy = true; const r = await chRpc('app_coach_yes', { link: +rid }); TR.busy = false; const e = r.error ? 'fail' : r.data && r.data.error;
  if (e === 'pro') { await loadTrainers(); return proPay(); } // the coach is remembered, and they're connected as soon as it's paid
  if (e) return toast({ have: 'You already have a coach. Remove them first.', gone: 'That invite isn’t there any more.', coach: 'They can’t take new clients right now.' }[e] || 'Couldn’t do that. Try again in a moment.', 3500);
  const x = trInvites().find(x => String(x.r.id) === String(rid)); closeSheet(); toast(x ? `${frName(x.p)} is now your coach` : 'You’re connected'); await loadTrainers(); loadChats(); showTab('coach');
}

/* ---------- coach side: inviting ---------- */
function trInvSheet() {
  openSheet(`<h3>Invite a client</h3><div class="sub">They get your invite in Spott. If they’re on the free version, they get Pro for ${proMoney(PRO.s.price.coached)} a month instead of ${proMoney(PRO.s.price.lifter)}.</div>
    <label class="fld">Their username<input id="tiUser" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" maxlength="21" placeholder="their_username" enterkeyhint="send"></label>
    <div class="muted" id="tiMsg" role="alert" style="min-height:18px;margin:8px 0"></div><button class="btn acc" data-trinvsend>Send invite</button><button class="btn" data-trlink>Share my link instead</button>
    <div class="muted" style="text-align:center">Your link works for people who aren’t on Spott yet.</div>`);
}
async function trInvSend() {
  const el = $('tiUser'); if (!el || TR.busy) return; const u = el.value.trim().toLowerCase().replace(/^@/, ''), say = t => { const m = $('tiMsg'); if (m) m.textContent = t; };
  if (!USER_RE.test(u)) return say('Usernames are 3 to 20 letters, numbers, dots or underscores.');
  if (!sb || !navigator.onLine) return say('You’re offline. Try again when you’re connected.');
  TR.busy = true; say('Sending…'); const r = await chRpc('app_coach_invite', { u }); TR.busy = false; if (r.error || !r.data) return say('Couldn’t send that. Try again in a moment.');
  if (r.data.error === 'pro') return proSheet('clients');
  if (r.data.error) return say({ none: `No one here is called @${u}. If they’re new, share your link instead.`, coach: `@${u} is a coach too, so they can’t be your client.`, have: `@${u} is already your client.`, sent: `You’ve already invited @${u}.`, approve: 'You can invite clients once you’re approved.', slow: 'That’s a lot of invites for one day. Try again tomorrow.' }[r.data.error] || 'Couldn’t send that.');
  closeSheet(); toast(r.data.ok === 'accepted' ? `${r.data.name} is now your client` : `Invite sent to ${r.data.name}`); await loadTrainers(); loadChats();
}
async function trLinkShare() {
  if (TR.busy || chOffline()) return; TR.busy = true; const r = await chRpc('app_coach_link', { fresh: false }); TR.busy = false; if (r.error || !r.data || !r.data.tok) return r.data && r.data.error === 'pro' ? proSheet('clients') : toast('Couldn’t get your link. Try again in a moment.', 3500);
  const url = WEB() + '?c=' + r.data.tok, text = `Train with me on Spott`;
  try { if (navigator.share) { await navigator.share({ title: text, text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { openSheet(`<h3>Your invite link</h3><div class="sub">Copy it and send it to your client.</div><input class="glink" readonly value="${esc(url)}" aria-label="Your invite link">`); }
}
/* opening a coach's link: kept until the person is signed in and set up, like a group link (people.js) */
const TL_KEY = 'gymp.coach'; let tlTok = null, tlAsked = false;
const tlForget = () => { tlTok = null; try { localStorage.removeItem(TL_KEY); } catch (e) { } };
try {
  const q = new URLSearchParams(location.search), c = q.get('c'); if (c !== null) { if (/^[0-9a-f]{32}$/.test(c)) localStorage.setItem(TL_KEY, c); q.delete('c'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  const s = localStorage.getItem(TL_KEY); if (s && /^[0-9a-f]{32}$/.test(s)) tlTok = s; else if (s) localStorage.removeItem(TL_KEY);
} catch (e) { }
async function tlOpen() {
  if (!tlTok || tlAsked || TR.busy || appOff() || !PRO.at || !sb || !navigator.onLine || $('sheet').classList.contains('show')) return;
  TR.busy = true; const r = await chRpc('app_coach_open', { tok: tlTok }); TR.busy = false; tlAsked = true; if (r.error || !r.data) return; // a hiccup: ask again next launch
  tlForget(); if (r.data.error) return r.data.error === 'self' ? undefined : toast({ have: 'That’s already your coach.', coach: 'Coach accounts can’t join another coach.' }[r.data.error] || 'That coach’s link no longer works.', 4000);
  await loadTrainers(); showTab('coach'); trInviteSheet(r.data.ok);
}
if (tlTok) { const iv = setInterval(() => { if (!tlTok || tlAsked) return clearInterval(iv); tlOpen(); }, 900); }

/* ---------- coach side: the Clients tab ---------- */
function renderClients() {
  if (ME.role !== 'trainer') { $('clients').innerHTML = ''; return; }
  if (TR.view && trOpen(TR.view)) { $('clients').innerHTML = clientViewHtml(); return; }
  const reqs = trReqs(), cl = trClients(), inbox = chInbox(), unread = inbox.filter(chUnread).length;
  hero('clients', { left: 'Coaching', title: TR.seg === 'inbox' ? 'Inbox' : 'Clients', sub: cl.length ? cl.length + (cl.length === 1 ? ' client' : ' clients') : 'People you coach', tabs: segHtml([['clients', 'Clients' + (reqs.length ? ' ' + reqs.length : '')], ['inbox', 'Inbox' + (unread ? ' ' + unread : '')]], TR.seg, 'trseg') });
  let h = '';
  if (!hasPro()) { // someone who isn't approved yet can still apply: being approved starts their free days again
    const n = cl.length, w = reqs.length; $('clients').innerHTML = coachApplyHtml() + (trApproved() ? lockCard('clients', n ? (n === 1 ? 'Your client is waiting' : `Your ${n} clients are waiting`) : 'Coach your clients on Spott', `${w ? `${w} ${w === 1 ? 'person has' : 'people have'} asked you to coach them. ` : ''}${n ? 'Your clients keep the last plan you wrote. With Pro you can see their training and change it again.' : 'Send invites, write plans, follow every workout and message your clients.'}`) : '');
    if (Date.now() - TR.at > 5000) loadTrainers(); return;
  }
  if (TR.seg === 'inbox') h += `<div class="card" id="trInbox"><h3>Messages from clients</h3>${inbox.length ? inbox.map(chRowHtml).join('') : '<div class="muted">No messages yet. Open a client and tap Message to start.</div>'}</div>`;
  else {
    h += coachApplyHtml();
    if (reqs.length) h += `<div class="card" id="trReqs"><h3>Requests</h3>${reqs.map(({ r, p }) => `<div class="edrow frow" data-sfperson="${esc(p.id)}">${frAv(p)}${frWho(p)}<button class="chip acc" data-trok="${r.id}">Accept</button><button class="chip" data-trno="${r.id}">Decline</button></div>`).join('')}</div>`;
    h += `<div class="card" id="trClients"><h3>Your clients</h3>${cl.length ? cl.map(({ r, p }) => { const st = lbStats(LB.sums[p.id]);
      if (!trLive(r)) return `<div class="edrow frow">${frAv(p)}<div class="edn"><b>${esc(frName(p))}</b><span>Paused: not on Pro right now</span></div><button class="chip" data-trrm="${r.id}">Remove</button></div>`;
      return `<div class="edrow frow" data-trview="${esc(p.id)}">${frAv(p)}<div class="edn"><b>${esc(frName(p))}</b><span>${st.today ? 'Trained today' : st.lastT ? 'Last trained ' + frAgo(st.lastT) : '@' + esc(p.username)} · ${st.week} this week</span></div><span class="frchev">›</span></div>`; }).join('')
      : proOn() ? `<div class="muted">No clients yet. Invite someone by their username or send them your link. They can add you too, you’re <b>@${esc(ME.username)}</b>.</div>` : `<div class="muted">No clients yet. Give people your username, <b>@${esc(ME.username)}</b>. They add you from Friends → People → Add your coach, and the request shows up here.</div>`}
      ${proOn() && trApproved() ? '<button class="btn acc" data-trinvite>Invite a client</button>' : ''}</div>`;
    const wait = trWith(r => r.trainer === uid() && r.status === 'invited');
    if (wait.length) h += `<div class="card" id="trWait"><h3>Invited</h3>${wait.map(({ r, p }) => `<div class="edrow frow">${frAv(p)}<div class="edn"><b>${esc(frName(p))}</b><span>${r.wanted ? 'Said yes, needs Pro first' : 'Hasn’t answered yet'}</span></div><button class="chip" data-trcancel="${r.id}">Cancel</button></div>`).join('')}</div>`;
  }
  $('clients').innerHTML = h;
  if (Date.now() - TR.at > 5000) loadTrainers();
  if (cl.length && Date.now() - (TR.sumAt || 0) > 5000) trLoadSums();
}
/* clients' published summaries, into the same store the leaderboard uses */
async function trLoadSums() {
  const ids = trClients().map(x => x.p.id); if (!ids.length || !sb || !navigator.onLine) return; TR.sumAt = Date.now(); const id = uid();
  const r = await sb.from('app_public').select('*').in('user_id', ids).then(r => r, e => ({ error: e }));
  if (r.error || !session || uid() !== id) return;
  r.data.forEach(x => { LB.sums[x.user_id] = x.data || {}; }); if (!appOff() && tab === 'clients') renderClients();
}
/* a client's workouts, plus the list of progress photos while they allow it: the server leaves everything else out */
async function trClientState(cid) {
  const r = await sb.rpc('app_client_state', { c: cid }).then(r => r, e => ({ error: e })); if (!r.error) return r;
  const o = await sb.from('app_state').select('data').eq('user_id', cid).maybeSingle(); // supabase-public-update-4.sql hasn't been run yet
  const d = o.data && o.data.data; return { data: d ? { logs: d.logs, photos: d.photos } : null, error: o.error };
}
async function trOpenClient(cid) {
  if (!trOpen(cid)) return; TR.view = cid; TR.vr = { routine: null, st: null, loaded: false, err: false }; renderClients(); window.scrollTo(0, 0);
  if (!sb || !navigator.onLine) { TR.vr.err = true; return renderClients(); }
  const [rt, st, pb] = await Promise.all([sb.from('app_routines').select('*').eq('user_id', cid).maybeSingle(), trClientState(cid), sb.from('app_public').select('*').eq('user_id', cid).maybeSingle()].map(q => q.then(r => r, e => ({ error: e }))));
  if (TR.view !== cid || appOff()) return;
  if (rt.error) TR.vr.err = true; else Object.assign(TR.vr, { routine: cleanRoutine(rt.data && rt.data.routine) || [], meals: mealsOf(rt.data && rt.data.routine), at: (rt.data && rt.data.updated_at) || null, st: st.data || null, loaded: true });
  if (pb.data) LB.sums[cid] = pb.data.data || {};
  renderClients();
}
/* the client's last few sessions, from the workouts app_client_state returns (written by the client's phone, so every level is checked) */
function trSessions(st, routine) {
  const out = [], ob = o => (o && typeof o === 'object' ? o : {}), logs = ob(ob(st).logs);
  for (const wk in logs) for (const di in ob(logs[wk])) {
    let sets = 0, last = 0; const day = ob(logs[wk][di]); for (const id in day) for (const s of Array.isArray(ob(day[id]).sets) ? day[id].sets : []) if (s && +s.t > 0 && +s.t < 8.64e15) { sets++; last = Math.max(last, +s.t); }
    if (sets) out.push({ t: last, sets, title: (Object.hasOwn(routine, di) && routine[di].title) || 'Workout' });
  }
  return out.sort((a, b) => b.t - a.t).slice(0, 6);
}
function clientViewHtml() {
  const p = TR.profs[TR.view], v = TR.vr || {}, st = lbStats(LB.sums[p.id]), row = TR.rows.find(r => r.client === p.id && r.trainer === uid());
  hero('clients', { raw: `<div class="chead"><button class="cbtn" data-trback aria-label="Back to clients">${CHEV}</button><div class="chttl"><h2>${esc(frName(p))}</h2><div class="sub">@${esc(p.username)}</div></div></div>` });
  let h = `<div class="card" id="trSum"><div class="tstats"><div><b>${st.week}</b><span>days this week</span></div><div><b>${st.streak}</b><span>day streak</span></div><div><b>${st.prs}</b><span>PRs this month</span></div></div>
    <div class="muted" style="margin-top:8px">${st.today ? 'Trained today' : st.lastT ? 'Last trained ' + frAgo(st.lastT) : 'No workouts logged yet'}</div>
    <button class="btn acc" data-chdm="${esc(p.id)}">Message</button></div>`;
  if (v.err) h += `<div class="card muted">Couldn’t load their plan. Check your connection and open them again.</div>`;
  else if (!v.loaded) h += `<div class="card muted">Loading their plan…</div>`;
  else {
    const ses = trSessions(v.st, v.routine);
    h += `<div class="card" id="trPlan"><h3>Plan</h3>${v.routine.length ? v.routine.map(d => `<div class="pv"><div class="pv-h"><b>${esc(d.title)}</b><span>${esc(d.d || '')} · ${d.slots.length} exercises</span></div>${d.slots.map(sl => `<div class="pv-x"><b>${esc(sl.opts[0].n)}</b><span>${esc(String(sl.sets))} × ${esc(sl.reps)}</span></div>`).join('')}</div>`).join('') + `<button class="btn acc" data-tredit>Edit their plan</button><div class="muted" style="margin-top:8px">Changes apply straight away and ${esc(frName(p).split(' ')[0])} gets a notification.</div>`
      : `<div class="muted">${esc(frName(p).split(' ')[0])} hasn’t got a plan yet. They can build one from their Workout tab, or you can write it for them.</div><button class="btn acc" data-tredit>Start their plan</button>`}</div>
      <div class="card" id="trLog"><h3>Recent sessions</h3>${ses.length ? ses.map(s => `<div class="hrow"><span>${fmtD(new Date(s.t), { weekday: 'short', month: 'short', day: 'numeric' })}</span><b style="flex:1">${esc(s.title)}</b><b class="acc2">${s.sets} set${s.sets === 1 ? '' : 's'}</b></div>`).join('') : '<div class="muted">Nothing logged yet.</div>'}</div>`;
  }
  return h + (v.loaded ? clientPhotosHtml(p, row, v) : '') + (row ? `<div class="foot"><button class="chip" data-trrm="${row.id}" style="color:var(--bad)">Remove client</button>${SF.ready ? ` <button class="chip" data-sfperson="${esc(p.id)}">Block or report</button>` : ''}</div>` : '');
}
/* edit a client's plan with the routine editor (extras.js reads ED_FOR) */
function trEdit() {
  const p = TR.profs[TR.view]; if (!p || !TR.vr || !TR.vr.loaded) return;
  ED_FOR = { id: p.id, name: frName(p).split(' ')[0], routine: clone(TR.vr.routine), meals: TR.vr.meals, at: TR.vr.at, noted: false }; edDay = 0; editRoutine();
}
/* called by mutRoutine in extras.js after every change a coach makes */
async function trSaveRoutine() {
  const e = ED_FOR; if (!e) return; if (TR.vr && TR.view === e.id) TR.vr.routine = e.routine;
  if (!sb || !navigator.onLine) return toast('You’re offline. That change wasn’t saved.', 3500);
  // don't save over a change the client made while this coach had the plan open
  const cur = await sb.from('app_routines').select('updated_at').eq('user_id', e.id).maybeSingle().then(r => r, x => ({ error: x }));
  if (!cur.error && cur.data && e.at && !sameAt(cur.data.updated_at, e.at)) { ED_FOR = null; closeSheet(); toast(`${e.name} changed their plan while you were editing. Here is the latest: make your change again.`, 5000); return trOpenClient(e.id); }
  const at = new Date().toISOString();
  const { error } = await sb.from('app_routines').upsert({ user_id: e.id, routine: packRoutine(e.routine, TR.vr && TR.view === e.id ? TR.vr.meals : e.meals), updated_by: uid(), updated_at: at, note: '' }).then(r => r, x => ({ error: x }));
  if (error) return toast('Couldn’t save that change. Check your connection.', 3500);
  e.at = at; if (TR.vr && TR.view === e.id) TR.vr.at = at;
  if (!e.noted) { e.noted = true; sb.from('app_notes').insert({ user_id: e.id, from_id: uid(), kind: 'routine', body: '', data: {}, read: false }).then(() => { }, () => { }); } // one notification per editing session
  if (!appOff() && tab === 'clients') renderClients();
}

document.addEventListener('click', e => {
  if (appOff()) return; const t = e.target.closest('[data-tradd],[data-trsend],[data-trcancel],[data-trrm],[data-trrmyes],[data-trok],[data-trno],[data-trseg],[data-trview],[data-trback],[data-tredit],[data-trphotos],[data-trphotoask],[data-trinvite],[data-trinvsend],[data-trlink],[data-tryes],[data-trdecline]'); if (!t) return; const d = t.dataset;
  if (d.trinvite !== undefined) return trInvSheet();
  if (d.trinvsend !== undefined) return trInvSend();
  if (d.trlink !== undefined) return trLinkShare();
  if (d.tryes) return trYes(d.tryes);
  if (d.trdecline) return trAnswer(d.trdecline, false, 'Invite declined');
  if (d.trphotos) return trPhotosAnswer(d.trphotos === 'yes');
  if (d.trphotoask !== undefined) return trPhotosAsk();
  if (d.tradd !== undefined) return trAddSheet();
  if (d.trsend !== undefined) return trAdd();
  if (d.trcancel) return trAnswer(d.trcancel, false, 'Request cancelled');
  if (d.trrm) return trRemoveSheet(d.trrm);
  if (d.trrmyes) { closeSheet(); return trAnswer(d.trrmyes, false, 'Removed'); }
  if (d.trok) return trAnswer(d.trok, true);
  if (d.trno) return trAnswer(d.trno, false, 'Request declined');
  if (d.trseg) { TR.seg = d.trseg; return renderClients(); }
  if (d.trview) return trOpenClient(d.trview);
  if (d.trback !== undefined) { TR.view = null; TR.vr = null; renderClients(); return window.scrollTo(0, 0); }
  if (d.tredit !== undefined) return trEdit();
});
document.addEventListener('keydown', e => { if (!appOff() && e.key === 'Enter' && e.target.id === 'trUser') { e.preventDefault(); trAdd(); } });

/* ---------- progress photos: the coach asks, the client decides (app_trainers.photos: no / asked / yes) ----------
   Until the client says yes the storage rules give the coach nothing; the client can withdraw it at any time. */
async function trPhotosAnswer(ok) {
  const c = trCoach(); if (!c || !sb || !navigator.onLine) return toast('You’re offline. Try again when you’re connected.');
  const { error } = await sb.rpc('app_photos_answer', { t: c.p.id, ok }).then(r => r, e => ({ error: e }));
  if (error) return toast('Couldn’t save that. Try again.');
  c.r.photos = ok ? 'yes' : 'no'; toast(ok ? 'Your coach can now see your progress photos' : 'Your progress photos are private', 3000); trPaint();
}
async function trPhotosAsk() {
  const cid = TR.view, row = TR.rows.find(r => r.client === cid && r.trainer === uid()); if (!row) return;
  if (!sb || !navigator.onLine) return toast('You’re offline. Try again when you’re connected.');
  const { error } = await sb.rpc('app_photos_ask', { c: cid }).then(r => r, e => ({ error: e }));
  if (error) return toast('Couldn’t send that. Try again.');
  row.photos = 'asked'; sb.from('app_notes').insert({ user_id: cid, from_id: uid(), kind: 'photos', body: '', data: {}, read: false }).then(() => { }, () => { });
  toast('Request sent'); renderClients();
}
function clientPhotosHtml(p, row, v) {
  const ph = (row && row.photos) || 'no', first = esc(frName(p).split(' ')[0]);
  if (ph !== 'yes') return `<div class="card" id="trPhotos"><h3>Progress photos</h3><div class="muted">${ph === 'asked' ? `Waiting for ${first} to answer your request.` : `Private. ${first} decides whether you can see them.`}</div>${ph === 'no' ? '<button class="btn" data-trphotoask>Ask to see them</button>' : ''}</div>`;
  const all = (v.st && v.st.photos && typeof v.st.photos === 'object') ? v.st.photos : {}, ok = x => x && !x.del && typeof x.path === 'string' && x.path.startsWith(p.id + '/'); // only files in this client's own folder
  const months = Object.keys(all).filter(m => /^\d{4}-\d{2}$/.test(m) && all[m] && POSES.some(q => ok(all[m][q]))).sort().reverse().slice(0, 6);
  return `<div class="card" id="trPhotos"><h3>Progress photos</h3>${months.length ? months.map(m => `<div class="month"><div class="mh">${fmtMonth(m)}</div><div class="poses">${POSES.map(q => ok(all[m][q]) ? `<div class="pslot has"><img data-cph="${esc(all[m][q].path)}" alt=""><span class="pl">${q[0].toUpperCase() + q.slice(1)}</span></div>` : `<div class="pslot"><span>${q[0].toUpperCase() + q.slice(1)}</span><span style="font-size:10px">—</span></div>`).join('')}</div></div>`).join('')
    : `<div class="muted">${first} hasn’t uploaded any photos yet.</div>`}<div class="muted" style="font-size:12px;margin-top:8px">Shared with you by ${first}, who can stop sharing at any time.</div></div>`;
}
const trPhotoUrls = {};
async function trHydratePhotos() {
  for (const img of document.querySelectorAll('#clients img[data-cph]')) {
    const path = img.dataset.cph; if (img.getAttribute('src')) continue;
    if (!trPhotoUrls[path]) { const r = await sb.storage.from('app-photos').download(path).then(x => x, e => ({ error: e })); if (r.error || !r.data) continue; trPhotoUrls[path] = URL.createObjectURL(r.data); }
    if (img.isConnected) img.src = trPhotoUrls[path];
  }
}
const _renderClients = renderClients;
renderClients = function () { _renderClients(); if (!appOff() && sb) trHydratePhotos(); };

/* called by startFriends / stopFriends in friends.js */
function startTrainer() {
  const c = cacheGet('gymp.trainers.' + uid()) || {};
  Object.assign(TR, { rows: c.rows || [], profs: c.profs || {}, live: c.live || {}, coach: null, loaded: !!c.rows, busy: false, at: 0, sumAt: 0, seg: 'clients', view: null, vr: null });
  $('navClients').hidden = ME.role !== 'trainer'; $('navCoach').hidden = ME.role === 'trainer'; if (tab === 'coach' && ME.role === 'trainer') showTab('workout'); if (typeof movePill === 'function') movePill();
  trPaint();
}
function stopTrainer() {
  Object.assign(TR, { rows: [], profs: {}, live: {}, loaded: false, busy: false, at: 0, sumAt: 0, seg: 'clients', view: null, vr: null });
  for (const k in trPhotoUrls) { URL.revokeObjectURL(trPhotoUrls[k]); delete trPhotoUrls[k]; }
  ED_FOR = null; $('navClients').hidden = true; $('navCoach').hidden = false; const b = $('trBadge'); if (b) b.hidden = true; const el = $('clients'); if (el) el.innerHTML = ''; const co = $('coach'); if (co) co.innerHTML = '';
}
