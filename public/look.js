/* Spott's look in motion. Loaded last. The colours and shapes are in look.css and core.js (themeFor).
   - the orange header every tab writes into: hero(tab, { left, title, sub, bar, prog, tabs, raw })
   - the bar in that header: a faint plate for each exercise that fills in a slice per set, on a sprung shaft that sags as it loads and bounces when a slice lands
   - one exercise at a time on the workout screen: swipe the card, tap Next, or pick from "All exercises"
   - the finish-the-day moment
   Every movement is skipped when the phone asks for reduced motion (RM()). */
'use strict';
const RMQ = matchMedia('(prefers-reduced-motion:reduce)'), RM = () => RMQ.matches;
const SPR = 'cubic-bezier(.32,.72,0,1)', OVER = 'cubic-bezier(.34,1.56,.64,1)';
const segHtml = (items, on, attr) => `<div class="hb">${items.map(([k, t]) => `<button class="${on === k ? 'on' : ''}" data-${attr}="${k}"${on === k ? ' aria-pressed="true"' : ''}>${t}</button>`).join('')}</div>`;

/* ================= the header ================= */
const HERO = {}; let hTab = '', hTitle = null;
const TAB_NAMES = { workout: 'Workout', history: 'History', body: 'Body', fuel: 'Fuel', friends: 'Friends', coach: 'Coach', clients: 'Clients', more: 'Settings' };
function hero(k, o) { HERO[k] = o; if (tab === k) paintHero(); }
function paintHero() {
  const o = HERO[tab] || { title: TAB_NAMES[tab] || 'Spott' }, top = $('top'), moved = hTab !== tab, h0 = top.offsetHeight; hTab = tab;
  if (moved) { for (const k in GB) delete GB[k]; if (tab === 'friends') freshBoard(); }
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; };
  put($('hleft'), o.left || ''); $('hmain').hidden = !!o.raw; $('hraw').hidden = !o.raw; put($('hraw'), o.raw || ''); top.classList.toggle('slim', !!o.raw);
  $('hbar').toggleAttribute('hidden', !o.bar);
  if (!o.raw) { setTitle(o.title || '', moved); $('hmore').hidden = !o.more; $('hmore').textContent = o.more || ''; roll($('hsub'), o.sub || '', o.bar && tickFresh() ? 620 : 0, moved); }
  const pg = $('hprog'), bar = pg.firstElementChild; pg.hidden = o.prog == null;
  if (o.prog != null) { if (moved && !RM()) { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; } bar.style.width = o.prog * 100 + '%'; }
  const had = !$('htabs').hidden; $('htabs').hidden = !o.tabs; top.classList.toggle('tabs', !!o.tabs);
  if (o.tabs) { put($('hbtns'), o.tabs); moveTab(moved || !had); } else $('hbtns')._h = $('hbtns').innerHTML = '';
  barSet(o.bar || null);
  top.getAnimations().forEach(a => a.cancel()); const h1 = top.offsetHeight;
  if (moved && h0 && Math.abs(h0 - h1) > 2 && !RM()) top.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 440, easing: SPR });
}
/* the folder tab slides to whichever button is on */
function moveTab(jump) {
  const b = $('hbtns').querySelector('button.on'), bg = document.querySelector('.tabbg'); bg.style.opacity = b ? 1 : 0; if (!b) return;
  if (jump) bg.style.transition = 'none';
  bg.style.width = b.offsetWidth + 'px'; bg.style.transform = `translateX(${b.offsetLeft}px)`;
  if (jump) { void bg.offsetWidth; bg.style.transition = ''; }
}
new ResizeObserver(() => { $('top').style.setProperty('--hh', $('top').offsetHeight + 'px'); }).observe($('top'));
addEventListener('resize', () => { if (!appOff()) { fitTitle(); moveTab(true); } });

/* "Push: Chest, Shoulders & Triceps" is a big "Push" with the muscles on their own line */
const dayName = t => { const m = /^(.{2,16}?):\s+(.+)$/.exec(String(t)); return m ? { title: m[1], more: m[2] } : { title: String(t) }; };
/* biggest size that fits on one line next to the bar; very long day names wrap onto two */
function fitTitle() {
  const h = $('htitle'), w = $('hmain').clientWidth - ($('hbar').hasAttribute('hidden') ? 0 : 154); h.classList.remove('two'); if (w <= 0) return;
  for (const s of [60, 54, 48, 42, 37, 32]) { h.style.fontSize = s + 'px'; if (h.scrollWidth <= w + 1 && h.getBoundingClientRect().width <= w + 1) return; }
  h.style.fontSize = '30px'; h.classList.add('two');
}
let tiT;
function setTitle(txt, moved) {
  const h = $('htitle'), old = hTitle; if (old === txt && !moved) return; hTitle = txt; clearTimeout(tiT);
  const parts = t => String(t).split(/(\d[\d,.]*)/), a = parts(old || ''), b = parts(txt);
  if (!moved && !RM() && a.length === 3 && b.length === 3 && a[0] === b[0] && a[2] === b[2]) { // same words, new number: count to it
    h.textContent = txt; fitTitle(); const n0 = +a[1].replace(/,/g, ''), n1 = +b[1].replace(/,/g, ''), dec = (b[1].split('.')[1] || '').length;
    return countUp(n0, n1, 650, v => { if (hTitle === txt) h.textContent = b[0] + v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + b[2]; });
  }
  h.textContent = txt; fitTitle(); if (RM() || !txt || document.hidden) return;
  h.innerHTML = txt.split(' ').map(w => `<span class="w">${[...w].map(c => `<i>${esc(c)}</i>`).join('')}</span>`).join(' ');
  const L = [...h.querySelectorAll('i')], gap = Math.min(24, 260 / L.length);
  L.forEach((el, i) => el.animate([{ transform: 'translateY(55%) rotate(7deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: i * gap, easing: OVER, fill: 'backwards' }));
  tiT = setTimeout(() => { if (hTitle === txt) h.textContent = txt; }, 520 + L.length * gap);
}
/* a line of text where only the numbers that changed roll over, like a counter */
function roll(el, txt, delay = 0, moved = false) {
  const old = el._t; if (old === txt) return; el._t = txt; clearTimeout(el._to);
  const go = () => {
    const re = /(\d[\d,.]*)/, a = String(old || '').split(re), b = txt.split(re);
    if (RM() || moved || !old || a.length !== b.length || a.length < 2) { el.textContent = txt; if (!RM() && !moved && old) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); return; }
    el.innerHTML = b.map((p, i) => i % 2 && a[i] !== p ? `<span class="rl"><span class="ro" aria-hidden="true">${esc(a[i])}</span><span class="rn">${esc(p)}</span></span>` : esc(p)).join('');
    el._to = setTimeout(() => { if (el._t === txt) el.textContent = txt; }, 560);
  };
  if (delay && !RM()) el._to = setTimeout(go, delay); else go();
}
function countUp(a, b, ms, set) {
  if (RM()) return set(b); const t0 = performance.now();
  const f = now => { const k = Math.min(1, Math.max(0, (now - t0) / ms)); set(k >= 1 ? b : a + (b - a) * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}

/* ================= the bar: a plate for every exercise, a slice of it for every set =================
   The shaft is a sprung beam: y is how far its tip hangs, v how fast it is moving. More plates, more sag; a plate landing kicks it. */
const BAR = { key: '', hs: [], sl: [], pl: [], gh: [], y: 0, v: 0, raf: 0, t: 0 };
const barY = x => 42 + BAR.y * (x / 150) ** 2, barA = x => Math.atan(2 * BAR.y * x / 22500) * 57.3;
function barSlots(hs) { // where each slice sits: the sets of one exercise are stacked tight, so together they read as one fat plate
  const T = hs.length, E = new Set(hs).size, w = Math.min(9, Math.max(1.8, (130 - .7 * (T - E) - 4 * (E - 1)) / T)); let x = 9;
  return hs.map((e, i) => { if (i) x += hs[i - 1] === e ? .7 : 4; const s = { x: x + w / 2, w, h: Math.max(34, 80 - e * 9) }; x += w; return s; });
}
function barGhosts() { // the whole workout, faintly, so an empty bar still looks like a barbell
  $('hbGh').innerHTML = ''; BAR.gh = [...new Set(BAR.hs)].map(e => {
    const s = BAR.sl.filter((_, i) => BAR.hs[i] === e), a = s[0], b = s[s.length - 1], w = b.x + b.w / 2 - a.x + a.w / 2, el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    for (const [n, v] of [['x', -w / 2], ['y', -a.h / 2], ['width', w], ['height', a.h], ['rx', Math.min(4, w / 2.6)]]) el.setAttribute(n, v.toFixed(2)); $('hbGh').append(el); return { el, n: s.length, e, x: a.x - a.w / 2 + w / 2 };
  });
}
function barAdd(k, delay, kick) {
  const s = BAR.sl[k], el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [a, v] of [['x', -s.w / 2], ['y', -s.h / 2], ['width', s.w], ['height', s.h], ['rx', Math.min(2.5, s.w / 2.6)]]) el.setAttribute(a, v.toFixed(2));
  $('hbPl').append(el); BAR.pl.push({ el, k: kick ? -delay / .24 : 1, on: !!kick, kick, x: kick ? 170 : s.x, s });
}
function barSet(o) {
  if (!o) { BAR.key = ''; return; }
  const same = BAR.key === o.key, re = String(o.hs) !== String(BAR.hs), first = !BAR.hs.length; if (same && !re && o.n === BAR.pl.length + (BAR.air || 0)) return;
  BAR.hs = o.hs; BAR.sl = barSlots(o.hs);
  if (!same || re) { // another day, or the day's exercises changed: rack it again
    barGhosts(); BAR.air = 0; BAR.pl = []; $('hbPl').innerHTML = ''; const step = Math.min(.06, .7 / Math.max(1, o.n));
    for (let k = 0; k < o.n; k++) barAdd(k, (first ? .45 : .12) + k * step, same || RM() ? 0 : 60);
    if (!same && !RM()) BAR.v += 110; BAR.key = o.key; return barGo();
  }
  let n = BAR.pl.length + (BAR.air || 0);
  while (n > o.n && BAR.pl.length) { // undone: the last plate slides off the end and drops
    const p = BAR.pl.pop(); n--; BAR.v -= 150;
    if (RM()) p.el.remove(); else p.el.animate([{ transform: `translate(${p.x}px,${barY(p.x)}px)` }, { transform: `translate(158px,${barY(150)}px) rotate(12deg)`, offset: .4 }, { transform: 'translate(176px,170px) rotate(80deg)', opacity: 0 }], { duration: 520, easing: 'ease-in' }).onfinish = () => p.el.remove();
  }
  if (n < o.n) {
    const add = o.n - n, key = o.key, from = tickFresh() && add === 1 && !RM() ? TICK.r : null; TICK = null;
    if (from && flyPlate(from, BAR.sl[n], () => { BAR.air = 0; if (BAR.key === key && BAR.pl.length < BAR.hs.length) { barAdd(BAR.pl.length, 0, 250); buzz(14); barGo(); } })) BAR.air = 1;
    else for (let i = 0; i < add; i++) barAdd(n + i, .1 + i * .08, RM() ? 0 : 200);
  }
  barGo();
}
function barGo() { if (!BAR.raf) { BAR.t = performance.now(); BAR.raf = requestAnimationFrame(barTick); } }
function barTick(now) {
  const dt = Math.min(.034, Math.max(.001, (now - BAR.t) / 1000)); BAR.t = now; let busy = false;
  for (const p of BAR.pl) if (p.on) {
    p.k += dt / .24; busy = true; if (p.k < 0) continue; const k = Math.min(1, p.k); p.x = 170 + (p.s.x - 170) * k ** 1.6;
    if (k >= 1) { p.on = false; BAR.v += p.kick; if (p.kick > 150) barDust(p); }
  }
  const rest = 5 + 11 * BAR.pl.length / Math.max(1, BAR.hs.length);
  if (RM()) { BAR.y = rest; BAR.v = 0; } else for (let i = 0; i < 4; i++) { const h = dt / 4; BAR.v += (-430 * (BAR.y - rest) - 6.5 * BAR.v) * h; BAR.y += BAR.v * h; }
  const landed = {}; BAR.pl.forEach((p, i) => { if (!p.on || p.k >= 1) landed[BAR.hs[i]] = (landed[BAR.hs[i]] || 0) + 1; });
  for (const g of BAR.gh) { g.el.classList.toggle('full', landed[g.e] === g.n); g.el.setAttribute('transform', `translate(${g.x.toFixed(2)},${barY(g.x).toFixed(2)}) rotate(${barA(g.x).toFixed(2)})`); } // every set done: the slices close up into one solid plate
  $('hbShaft').setAttribute('d', `M0 42Q75 42 151 ${barY(151).toFixed(2)}`); $('hbCol').setAttribute('transform', 'translate(2,42)');
  for (const p of BAR.pl) { p.el.setAttribute('transform', `translate(${p.x.toFixed(2)},${barY(p.x).toFixed(2)}) rotate(${barA(p.x).toFixed(2)})`); p.el.style.opacity = p.on && p.k < 0 ? 0 : 1; }
  BAR.raf = busy || Math.abs(BAR.v) > .8 || Math.abs(BAR.y - rest) > .1 ? requestAnimationFrame(barTick) : 0;
}
function barDust(p) { // chalk off the plate
  for (let i = 0; i < 9; i++) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), up = i % 2 ? 1 : -1, dx = (Math.random() - .3) * 34, dy = up * (10 + Math.random() * 22), y = barY(p.x) + up * p.s.h / 2;
    c.setAttribute('r', (1.6 + Math.random() * 3).toFixed(1)); $('hbDust').append(c);
    c.animate([{ transform: `translate(${p.x}px,${y}px) scale(.4)`, opacity: .95 }, { transform: `translate(${p.x + dx}px,${y + dy}px) scale(1.5)`, opacity: 0 }], { duration: 420 + Math.random() * 320, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => c.remove();
  }
}
/* the tick you pressed peels off, turns into a plate and arcs up to the end of the bar */
let TICK = null; const tickFresh = () => TICK && performance.now() - TICK.t < 500;
document.addEventListener('click', e => { const b = e.target.closest('[data-chk]'); if (b && !appOff()) TICK = { r: b.getBoundingClientRect(), t: performance.now() }; }, true);
function flyPlate(from, s, done) {
  const box = $('hbar').getBoundingClientRect(); if (!box.width || box.bottom < 40) return false;
  const q = box.width / 150, w1 = Math.max(12, s.w) * q, h1 = s.h * q, x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, x1 = box.left + 160 * q, y1 = box.top + barY(160) * q;
  const cx = Math.min(innerWidth - 26, Math.max(x0, x1) + 30), cy = Math.min(y0, y1) - 34, el = document.createElement('div'); el.className = 'flyp'; document.body.append(el);
  const fr = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1, m = Math.min(1, t * 1.7), w = from.width + (w1 - from.width) * m, h = from.height + (h1 - from.height) * m;
    return { offset: t, width: w + 'px', height: h + 'px', transform: `translate(${x - w / 2}px,${y - h / 2}px) rotate(${(1 - t) * -200 * (t > 0 ? 1 : 0) + barA(150) * t}deg)`, background: t > .62 ? TH.onacc : TH.btn };
  });
  const a = el.animate(fr, { duration: 560, easing: 'cubic-bezier(.35,.05,.45,1)' }), end = () => { if (!el.isConnected) return; el.remove(); done(); };
  a.onfinish = end; setTimeout(end, 700); return true; // the timeout covers a phone that pauses animations mid-flight
}

/* ================= one exercise at a time ================= */
let FOC = { k: '', si: 0, id: '' };
function focSi() {
  const D = DAYS[cur], k = curWeek + ':' + cur, idAt = i => exId(exOf(cur, i));
  if (FOC.k === k) { const at = D.slots.findIndex((_, i) => idAt(i) === FOC.id); if (at >= 0) FOC.si = at; }
  if (FOC.k !== k || FOC.si >= D.slots.length) { // the one you're in the middle of, else the first with sets left
    let si = D.slots.findIndex((_, i) => nextSetIdx(i) >= 0 && doneToday(exOf(cur, i))); if (si < 0) si = D.slots.findIndex((_, i) => nextSetIdx(i) >= 0);
    FOC = { k, si: Math.max(0, si) };
  }
  FOC.id = idAt(FOC.si); return FOC.si;
}
function nextEx(si) { const n = DAYS[cur].slots.length; for (let k = 1; k < n; k++) { const i = (si + k) % n; if (nextSetIdx(i) >= 0) return i; } return null; }
function nextHtml(si) {
  const D = DAYS[cur], n = D.slots.length, nx = nextEx(si), any = D.slots.some((_, i) => doneToday(exOf(cur, i)));
  return (nx != null ? `<button class="nextrow" data-goex="${nx}"><span>Next: ${esc(exOf(cur, nx).n)}</span>${CHEV}</button>` : dayDone(curWeek, cur) ? `<button class="nextrow" data-summary><span>See today’s summary</span>${CHEV}</button>` : '')
    + `<div class="quiet"><button data-daysheet>${n === 1 ? 'Today’s exercise' : `All ${n} exercises`}</button>${!any && !wuDone() ? '<button data-wuopen>5-minute warm-up</button>' : ''}</div>`;
}
function goEx(si, dir, dx = 0) {
  const from = focSi(), L = $('list'); if (si === from || !DAYS[cur].slots[si]) return; dir = dir || (si > from ? 1 : -1);
  const old = L.querySelector('.card.foc'), row = L.querySelector('.nextrow'), viaRow = !dx && row && +row.dataset.goex === si ? row.getBoundingClientRect() : null; let ghost = null;
  if (old && !RM()) { // the old card leaves as a picture of itself, so the real one can change underneath
    old.style.transform = ''; const r = old.getBoundingClientRect(); ghost = old.cloneNode(true); ghost.classList.add('exgone'); const a = old.querySelectorAll('input'), b = ghost.querySelectorAll('input');
    a.forEach((el, i) => { b[i].value = el.value; }); ghost.querySelectorAll('*').forEach(el => { for (const k of Object.keys(el.dataset)) delete el.dataset[k]; });
    ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  }
  FOC = { k: curWeek + ':' + cur, si, id: exId(exOf(cur, si)) }; renderWorkout();
  if (ghost) {
    document.body.append(ghost);
    ghost.animate([{ transform: `translateX(${dx}px) rotate(${dx * .012}deg)`, opacity: 1 }, { transform: `translateX(${-dir * 108}%) rotate(${-dir * 7}deg)`, opacity: .2 }], { duration: 340, easing: 'cubic-bezier(.4,0,.7,.4)' }).onfinish = () => ghost.remove(); setTimeout(() => ghost.remove(), 500);
    const c = L.querySelector('.card.foc'), r = c.getBoundingClientRect(), nr = L.querySelector('.nextrow'), opt = { duration: 520, easing: SPR };
    if (viaRow) c.animate([{ transform: `translateY(${viaRow.top - r.top}px)`, clipPath: `inset(0 0 ${Math.max(0, r.height - viaRow.height)}px 0 round 20px)` }, { transform: 'none', clipPath: 'inset(0 0 0 0 round 20px)' }], opt); // the Next row opens up into the card
    else c.animate([{ transform: `translateX(${dir * 46}%) scale(.94)`, opacity: 0 }, { transform: 'none', opacity: 1 }], opt);
    c.querySelectorAll('.set').forEach((el, i) => el.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 140 + i * 50, easing: SPR, fill: 'backwards' }));
    if (nr) nr.animate([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 180, easing: SPR, fill: 'backwards' });
  }
  if (scrollY > 120) window.scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
}
/* swipe the card sideways for the next or previous exercise */
let SW = null;
$('list').addEventListener('touchstart', e => { const c = e.target.closest('.card.foc'); SW = c && e.touches.length === 1 && !e.target.matches('textarea') ? { c, x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, dx: 0, to: null } : null; }, { passive: true });
$('list').addEventListener('touchmove', e => {
  if (!SW) return; const dx = e.touches[0].clientX - SW.x, dy = e.touches[0].clientY - SW.y;
  if (!SW.on) { if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { SW = null; return; } if (Math.abs(dx) < 12) return; SW.on = true; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  const to = focSi() + (dx < 0 ? 1 : -1); SW.to = DAYS[cur].slots[to] ? to : null; SW.dx = SW.to == null ? dx * .22 : dx; SW.c.style.transform = `translateX(${SW.dx}px) rotate(${SW.dx * .012}deg)`;
}, { passive: true });
const swEnd = () => {
  const s = SW; SW = null; if (!s || !s.on) return; if (s.to != null && Math.abs(s.dx) > 72) return goEx(s.to, s.dx < 0 ? 1 : -1, s.dx);
  const t = s.c.style.transform; s.c.style.transform = ''; if (!RM()) s.c.animate([{ transform: t }, { transform: 'none' }], { duration: 420, easing: OVER });
};
$('list').addEventListener('touchend', swEnd); $('list').addEventListener('touchcancel', swEnd);
/* last set of an exercise: give the plate time to land, then bring in the next one */
const _lkAfterLog = afterLog;
afterLog = function (si) {
  _lkAfterLog(si); if (nextSetIdx(si) >= 0) return; const key = curWeek + ':' + cur;
  setTimeout(() => {
    if (appOff() || tab !== 'workout' || key !== curWeek + ':' + cur || focSi() !== si || nextSetIdx(si) >= 0 || (document.activeElement && document.activeElement.matches('input,textarea'))) return;
    const nx = nextEx(si); if (nx != null) goEx(nx, 1);
  }, 1500);
};
/* everything about today that isn't the set in front of you */
function daySheetHtml() {
  const D = DAYS[cur], f = focSi(), any = D.slots.some((_, i) => doneToday(exOf(cur, i)));
  return `<h3>${esc(D.title)}</h3><div class="sub">${esc(fmtD(dayDate(curWeek, cur), { weekday: 'long', month: 'short', day: 'numeric' }))}. ${esc($('weekline').textContent)}</div>
    <div class="dlist">${D.slots.map((sl, i) => { const ex = exOf(cur, i), n = Math.min(sl.sets, setsOf(curWeek, cur, exId(ex)).filter(Boolean).length), ss = !sl.time && ssParts(ex.n); return `<button class="drow ${i === f ? 'on' : ''}" data-goex="${i}"><div class="thumb"><div ${figAttr(ss ? ssPat(ss[0], ex.pat) : ex.pat, ss ? ss[0] : ex.n)}></div></div><div class="ot"><b>${esc(ex.n)}</b><span>${n ? `${n} of ${safeN(sl.sets)} sets done` : `${safeN(sl.sets)} set${sl.sets === 1 ? '' : 's'} of ${esc(sl.reps)}`}</span></div><i class="pips">${Array.from({ length: sl.sets }, (_, k) => `<u class="${k < n ? 'on' : ''}"></u>`).join('')}</i></button>`; }).join('')}</div>
    ${excountHtml()}${any ? `<button class="btn" data-summary>${dayDone(curWeek, cur) ? 'See today’s summary' : 'Finish early and see the summary'}</button>` : ''}${streaksHtml()}
    <div class="foot">Swipe an exercise sideways to move between them. Tap its figure for form tips. The rest timer starts when you tick off a set.</div>`;
}
document.addEventListener('click', e => {
  if (appOff()) return; const t = e.target.closest('[data-goex],[data-daysheet],[data-noteopen]'); if (!t) return; const d = t.dataset;
  if (d.daysheet !== undefined) return openSheet(`<div id="daySheet">${daySheetHtml()}</div>`);
  if (d.goex !== undefined) { const wait = $('sheet').classList.contains('show'); if (wait) closeSheet(); setTimeout(() => goEx(+d.goex), wait && !RM() ? 180 : 0); return; }
  const n = t.closest('.card').querySelector('textarea.note'); n.classList.remove('shut'); n.focus();
});

/* ================= plates and growing bars on the other tabs ================= */
function plateRow(v) {
  const N = Math.min(31, safeN(v)), p = Math.min(25, 296 / Math.max(1, N)), w = p * .8;
  return `<svg class="lbp" viewBox="0 0 326 48" aria-hidden="true"><rect class="pb" y="20" width="326" height="8" rx="2"/><rect class="pb" x="14" y="12" width="8" height="24" rx="2"/>${Array.from({ length: N }, (_, i) => { const h = i < 2 ? 46 : Math.max(18, 46 - (i - 1) * 5); return `<rect class="pp" style="--i:${i}" x="${(27 + i * p).toFixed(1)}" y="${24 - h / 2}" width="${w.toFixed(1)}" height="${h}" rx="${Math.min(4, w / 3).toFixed(1)}"/>`; }).join('')}</svg>`;
}
let fbT; function freshBoard() { const el = $('friends'); el.classList.add('fresh'); clearTimeout(fbT); fbT = setTimeout(() => el.classList.remove('fresh'), 1600); }
const GB = {}; // last width of each [data-gb] bar, so it grows from where it was
for (const id of ['fuel', 'hist', 'friends']) new MutationObserver(() => {
  $(id).querySelectorAll('[data-gb]').forEach(el => { if (el._gb) return; el._gb = 1; const k = el.dataset.gb, to = el.style.width, was = GB[k] || '0%'; GB[k] = to; if (was !== to && !RM()) el.animate([{ width: was }, { width: to }], { duration: 750, easing: SPR }); });
}).observe($(id), { childList: true, subtree: true });

/* ================= the wordmark, in pieces ================= */
const WM = (() => { const d = document.querySelector('.au-word path').getAttribute('d').split(/(?=M)/); return { s: d[1], p: d[0] + d[4], o: d[2] + d[5], tt: d[3] }; })();
const wordSvg = cls => `<svg class="${cls}" viewBox="0 0 956 330" role="img" aria-label="Spott">${['s', 'p', 'o', 'tt'].map(k => `<path data-l="${k}" fill-rule="evenodd" d="${WM[k]}"/>`).join('')}</svg>`;
/* s, p, o drop in; then the loaded "tt" slams into them. hit() runs on impact. */
function wordIn(svg, wait, hit) {
  if (RM()) return hit && hit(); const L = k => svg.querySelector(`[data-l="${k}"]`);
  ['s', 'p', 'o'].forEach((k, i) => {
    L(k).animate([{ transform: 'translateY(-520px) rotate(-14deg)', opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'none', opacity: 1, offset: .5, easing: 'cubic-bezier(.2,.6,.4,1)' }, { transform: 'translateY(-46px)', offset: .7, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: 'none' }], { duration: 620, delay: wait + i * 85, fill: 'backwards' });
    L(k).animate([{ transform: 'none' }, { transform: `translateX(${-34 + i * -9}px) rotate(-5deg)`, offset: .25 }, { transform: 'translateX(9px) rotate(1.5deg)', offset: .6 }, { transform: 'none' }], { duration: 460, delay: wait + 980 - i * 12, easing: 'ease-out' });
  });
  L('tt').animate([{ transform: 'translateX(1100px) rotate(30deg)', easing: 'cubic-bezier(.55,0,.95,.5)' }, { transform: 'none', offset: .56, easing: 'ease-out' }, { transform: 'translateX(26px) rotate(-6deg)', offset: .7 }, { transform: 'translateX(-5px) rotate(2deg)', offset: .86 }, { transform: 'none' }], { duration: 740, delay: wait + 560, fill: 'backwards' });
  if (hit) setTimeout(hit, wait + 975);
}
{ const old = document.querySelector('.au-word'); old.outerHTML = wordSvg('au-word'); let ran = false; const a = $('auth'), go = () => { if (ran || !a.classList.contains('show')) return; ran = true; wordIn(document.querySelector('.au-word'), 120); }; new MutationObserver(go).observe(a, { attributes: true, attributeFilter: ['class'] }); go(); }

/* ================= the day is done ================= */
function finMoment(wk, di) {
  const s = daySummary(wk, di); if (!s.sets) return; finClose(true); hideEffort();
  const N = DAYS.length, done = DAYS.filter((_, i) => dayDone(wk, i)).length, b = $('hbar').getBoundingClientRect(), x = b.width ? b.left + b.width / 2 : innerWidth / 2, y = b.width ? Math.max(0, b.top + b.height / 2) : 0;
  const st = [[s.dur, s.dur === 1 ? 'minute' : 'minutes'], [s.vol, unit() + ' lifted'], [s.sets, s.sets === 1 ? 'set' : 'sets'], [s.prs.length, s.prs.length === 1 ? 'record' : 'records']].filter(([v], i) => i !== 1 && i !== 3 || v);
  document.body.insertAdjacentHTML('beforeend', `<div id="fin" role="dialog" aria-label="Workout done" style="--x:${x}px;--y:${y}px"><div class="fin-in">
    <div class="finword">${wordSvg('finwm')}</div>
    <h2>${esc(dayName(s.title).title)} is done</h2>
    <div class="finst">${st.map(([v, l]) => `<div><b data-v="${safeN(v)}">${safeN(v).toLocaleString()}</b><span>${l}</span></div>`).join('')}</div>
    <div class="finwk fresh">${plateRow(done)}<span>${done >= N ? `All ${N} days this week. That’s the whole week.` : `Day ${done} of ${N} this week`}</span></div>
    <div class="finbt"><button class="btn acc" data-finsum="${wk}:${di}">See the details</button><button class="btn" data-finshare="${wk}:${di}">Share</button><button class="fintx" data-finx>Done</button></div></div></div>`);
  const el = $('fin'), up = (q, d) => el.querySelectorAll(q).forEach((n, i) => n.animate([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: d + i * 70, easing: SPR, fill: 'backwards' }));
  el.querySelector('[data-finsum]').focus({ preventScroll: true }); if (RM()) return;
  el.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(150vmax at ${x}px ${y}px)` }], { duration: 640, easing: 'cubic-bezier(.65,0,.2,1)' });
  wordIn(el.querySelector('.finwm'), 420, () => {
    if (!el.isConnected) return; buzz([40, 30, 90]); const w = el.querySelector('.finword');
    el.querySelector('.fin-in').animate([{ transform: 'none' }, { transform: 'translate(-7px,5px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], { duration: 260 });
    for (let i = 0; i < 26; i++) { const c = document.createElement('i'), a = Math.random() * 6.28, r = 40 + Math.random() * 110, z = 5 + Math.random() * 13; c.style.cssText = `width:${z}px;height:${z}px`; w.append(c); c.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r * .7 - 16}px) scale(1.5)`, opacity: 0 }], { duration: 560 + Math.random() * 460, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => c.remove(); }
  });
  up('h2', 1450); up('.finst>div', 1540); up('.finwk', 1780); up('.finbt>*', 1920); el.querySelector('.finwk').style.setProperty('--d', '1.9s');
  el.querySelectorAll('[data-v]').forEach((n, i) => { const v = +n.dataset.v; n.textContent = '0'; setTimeout(() => countUp(0, v, 900, k => { n.textContent = Math.round(k).toLocaleString(); }), 1540 + i * 70); });
}
function finClose(now) {
  const el = $('fin'); if (!el) return; el.removeAttribute('id'); if (now || RM()) return el.remove(); el.style.pointerEvents = 'none'; const x = el.style.getPropertyValue('--x'), y = el.style.getPropertyValue('--y');
  el.animate([{ clipPath: `circle(150vmax at ${x} ${y})` }, { clipPath: `circle(0px at ${x} ${y})` }], { duration: 460, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).onfinish = () => el.remove(); setTimeout(() => el.remove(), 600);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-finx],[data-finsum],[data-finshare]'); if (!t) return; const d = t.dataset;
  if (d.finx !== undefined) return finClose();
  const [wk, di] = (d.finsum || d.finshare).split(':'); if (d.finshare) return shareSummary(wk, +di);
  finClose(); setTimeout(() => summarySheet(wk, +di), RM() ? 0 : 260);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('fin')) finClose(); });
const _lkStop = stopApp; stopApp = function () { finClose(true); hideEffort(); for (const k in HERO) delete HERO[k]; hTab = ''; BAR.key = ''; BAR.hs = []; FOC = { k: '', si: 0, id: '' }; _lkStop(); };
