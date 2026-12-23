/* The 3D people who show every exercise and the muscle map (engine and movements: fig3d.js, bodies: fig-a.bin, fig-b.bin).
   One hidden WebGL canvas draws them all; each picture on screen is a plain canvas that gets a copy.
   Phones without WebGL 2, or without the files yet, keep the drawn stick figures from app.js. */
const BODY = (() => {
  const F = window.FIG3D, now = () => performance.now(), files = {}, cams = new Map(); let stage = null, bad = !F, tries = 0, cost = 0, runs = 0, tick = 0, fresh = 0; const t0 = now(); // cost: milliseconds a picture takes on this phone; a slow one gets coarser pictures
  const who = () => { const s = typeof S !== 'undefined' && S && S.settings || {}; return s.fig === 'a' || s.fig === 'b' ? s.fig : (s.calc || {}).sex === 'f' ? 'b' : 'a'; };
  /* the file: header length, header (JSON), then the mesh */
  function load(w) {
    if (files[w]) return; files[w] = { wait: true };
    fetch(`fig-${w}.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(buf => { const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); H.at = 4 + n; files[w] = { H, buf }; if (typeof moveNow === 'function') moveNow(); })
      .catch(() => { files[w] = { fail: true }; setTimeout(() => { delete files[w]; }, 30000); });
  }
  function ready(w) {
    if (bad) return false; load(w); const f = files[w]; if (!f || !f.buf) return false;
    try {
      if (!stage) { const cv = document.createElement('canvas'); stage = new F.Stage(cv, { shadow: 1024 }); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stage = null; if (++tries > 5) bad = true; }, { once: true }); }
      if (!stage.people[w]) stage.person(w, f.H, f.buf); return true;
    } catch (e) { stage = null; bad = true; return false; }
  }
  const waiting = w => !bad && !(files[w] && files[w].fail) && now() - t0 < 6000; // just opened: leave the space empty for a moment rather than flash the stick figure
  function look() {
    const dark = document.documentElement.dataset.mode !== 'light', acc = TH.acc;
    // the studio: sky and gnd are the soft light all round, rim the two strips behind the person; jog is the man's joggers
    return dark ? { skin: '#94623f', acc, cloth: '#332e2b', top: '#332e2b', jog: '#3d3835', cloth2: '#4a433e', shoe: '#f4efe9', sole: '#fbf8f4', hair: '#120e0d', frame: '#332d2a', pad: '#403833', mask: '#2e2825', print: '#f8f1e8', shadow: '#000000', shy: 1.350, sky: [.52, .51, .53], gnd: [.44, .40, .36], rim: 1.35 }
      : { skin: '#8a5a3c', acc, cloth: '#1d1a18', top: '#1d1a18', jog: '#2c2a29', cloth2: '#4a433e', shoe: '#f4efe9', sole: '#fbf8f4', hair: '#0f0c0b', frame: '#1d1a18', pad: '#2f2a27', print: '#f8f1e8' };
  }
  const sheetOf = el => { let c = el.firstElementChild; if (!c || c.tagName !== 'CANVAS' || el.childElementCount > 1) { el.textContent = ''; c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); el.append(c); } return c; };
  const sizeOf = el => { const d = Math.min(cost > 26 ? 1.5 : 3, devicePixelRatio || 1); return [Math.round((el.__w || el.clientWidth) * d), Math.round((el.__h || el.clientHeight) * d)]; };
  function put(el, o, W, H) { const c = sheetOf(el); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } stage.render({ look: look(), grow: true, ...o }, W, H); const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(stage.cv, 0, stage.cv.height - H, W, H, 0, 0, W, H); }
  const keyOf = (pat, name) => { const k = F.figPick(pat, String(name || '').split(' + ')[0]); return F.PACK[k] ? k : F.PACK[pat] ? pat : null; };
  function camOf(key, w, asp, turn, tilt) { const M = F.PACK[key], id = [key, w, asp.toFixed(1), Math.round(turn), tilt].join(); let c = cams.get(id); if (!c) { if (cams.size > 400) cams.clear(); c = F.frameFor(key, stage.people[w].rig, M.cam[0] + turn, M.cam[1] + tilt, asp); cams.set(id, c); } return c; }
  /* one picture of an exercise. t: 0 to 1 through the movement · up: on the way there or back · ms: a running clock, for walking, cycling and the like */
  function exercise(el, pat, t, name, up, ms, still) {
    if (bad) return false; const key = keyOf(pat, name); if (!key) return false; const w = who(); if (!ready(w)) { if (waiting(w)) { if (el.innerHTML) el.textContent = ''; return true; } return false; }
    const [W, H] = sizeOf(el); if (W < 8 || H < 8) return true; const M = F.PACK[key]; let k = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    if (M.cyc) { if (ms != null) { const T = P[pat].tempo, f = ms / 1000 / (M.sec || T[0] + T[1] + T[2]) % 1; up = f < .5; t = up ? f * 2 : 2 - f * 2; } k = t; }
    if (still) { const sig = [key, w, W, H, TH.acc, document.documentElement.dataset.mode].join(); if (el.__still === sig && el.firstElementChild) return true; if (tick !== ms) { tick = ms; fresh = 0; } if (++fresh > 3) return true; /* a long list fills in a few at a time */ el.__still = sig; k = M.cyc ? .15 : .55; up = true; } else el.__still = null;
    const s0 = now(); try { const cam = camOf(key, w, W / H, el.__turn || 0, el.__tilt || 0), R = stage.people[w].rig; put(el, { who: w, pose: F.poseOf(M, k, R, up !== false), act: M.act, one: M.one, gear: M.gear, cam, focus: cam.at }, W, H); if (++runs > 4) cost += (now() - s0 - cost) * .1; return true; } catch (e) { if (!stage) return false; console.error('figure', key, e); bad = true; return false; }
  }
  /* the muscle map: the same person from the front and the back, coloured by how much each muscle has done */
  const POSE = { p: [0, .99], lean: 0, pt: 2, neck: 0, ua: [0, -1, .46], fa: [.10, -1, .34], ax: [-1, 0, .1], ep: [-1, 0, .3], curl: .35, foot: [0, 0, 8.500], kp: [1, 0, .12], toe: [1, 0, .30] }, FILL = [0, .34, .60, .95, 1.300];
  const mapShot = (el, act, extra) => { const [W, H] = sizeOf(el), w = who(), asp = W / H; put(el, { who: w, pose: POSE, act, cam: { az: el.dataset.side === 'back' ? 268 : 88, el: 3, zoom: Math.max(107, 66 / asp), at: [0, 49.500, 0] }, ...extra }, W, H); };
  function map(root) {
    const box = (root || document).querySelector('[data-map]'); if (!box) return; const lv = JSON.parse(box.dataset.map), views = [...box.querySelectorAll('[data-side]')], full = {}; for (const m in lv) full[m] = FILL[lv[m]] || 0;
    const s0 = now(), slow = !(typeof RM === 'function' && RM()); let n = 0; (function step() {
      if (!box.isConnected) return; if (!ready(who())) { if (bad || ++n > 400) { box.outerHTML = box.__svg || ''; return; } return requestAnimationFrame(step); }
      if (box.__t0 == null) box.__t0 = now(); const e = slow ? Math.min(1, (now() - box.__t0) / 700) : 1, q = 1 - (1 - e) ** 3, act = {}; for (const m in full) act[m] = full[m] * q; for (const v of views) mapShot(v, act); if (e < 1) requestAnimationFrame(step);
    })();
  }
  /* which muscle is under the finger */
  function pick(el, ev) {
    const w = who(); if (!ready(w)) return null; const [W, H] = sizeOf(el), r = el.getBoundingClientRect(), x = Math.round((ev.clientX - r.left) / r.width * W), y = Math.round((1 - (ev.clientY - r.top) / r.height) * H), gl = stage.gl, asp = W / H;
    stage.render({ look: look(), grow: true, pick: true, who: w, pose: POSE, cam: { az: el.dataset.side === 'back' ? 268 : 88, el: 3, zoom: Math.max(107, 66 / asp), at: [0, 49.500, 0] } }, W, H);
    const N = 9, st = Math.max(2, Math.round(W / 90)), px = new Uint8Array(4), cnt = {}; let best = null; const mus = stage.people[w].H.mus;
    for (let i = 0; i < N * N; i++) { const dx = (i % N - 4) * st, dy = (Math.floor(i / N) - 4) * st, d = Math.hypot(dx, dy); if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue; gl.readPixels(x + dx, y + dy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const m = px[3] ? mus[px[0]] : ''; if (m) { cnt[m] = (cnt[m] || 0) + 1 / (1 + d); if (!best || cnt[m] > cnt[best]) best = m; } }
    return best;
  }
  return { who, ready, exercise, map, pick, off: () => bad, get stage() { return stage; }, get cost() { return cost; } };
})();
{ const flat = showFig; showFig = (el, pat, t, name, up, ms, still) => { let ok = false; try { ok = BODY.exercise(el, pat, t, name, up, ms, still); } catch (e) { console.error('figure', e); } if (!ok) flat(el, pat, t); }; }
{ const drawn = bodySVG, lvl = (tot, m) => { const v = tot[m] || 0, t = MTGT[m]; return v <= 0 ? 0 : v < t * .4 ? 1 : v < t * .8 ? 2 : v < t * 1.2 ? 3 : 4; };
  bodySVG = tot => BODY.off() ? drawn(tot) : `<div class="body3" data-map='${JSON.stringify(Object.fromEntries(MUSCLES.map(([m]) => [m, lvl(tot, m)])))}'>${['front', 'back'].map(s => `<figure><div data-side="${s}" role="img" aria-label="Muscle map, ${s}"></div><figcaption>${s === 'front' ? 'Front' : 'Back'}</figcaption></figure>`).join('')}</div>`;
  const rm = renderMuscles; renderMuscles = function () { rm.apply(this, arguments); const b = document.querySelector('[data-map]'); if (b) { b.__svg = drawn(muscleSets(() => false).tot); BODY.map(); } }; }
/* a tap on the map names the muscle, then the usual muscle sheet opens (coach.js) */
document.addEventListener('click', e => { const v = e.target.closest && e.target.closest('[data-side]'); if (!v) return; const m = BODY.pick(v, e); if (m) v.dataset.mus = m; else delete v.dataset.mus; }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-figw]'); if (!b) return; S.settings.fig = b.dataset.figw; touchSettings(); renderMore(); });
/* drag the big figure to see it from any side */
{ let d = null; const big = e => e.target.closest && e.target.closest('.bigfig,.pfig,.wufig');
  document.addEventListener('pointerdown', e => { const el = big(e); if (el && !BODY.off()) d = { el, x: e.clientX, a: el.__turn || 0 }; });
  addEventListener('pointermove', e => { if (d) d.el.__turn = Math.round((d.a - (e.clientX - d.x) * .7) / 3) * 3 % 360; });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { d = null; }); }
