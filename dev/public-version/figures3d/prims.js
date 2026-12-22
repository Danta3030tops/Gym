// my muscle layout, placed on the MakeHuman joints: node prims.js joints.json a|b  → list of muscles (from, to, belly, ends, where, id)
const fs = require('fs'), src = fs.readFileSync(__dirname + '/../figs/body3d.js', 'utf8').split('const VS = ')[0].replace("function build(P, bk = 'a') {\n  const B = BUILD[bk], J = solve(P, B),", "function build(P, bk = 'a', JJ) {\n  const B = BUILD[bk], J = JJ || solve(P, B),").replace(/const restLen[^\n]*\n/, '');
const M = {}; new Function('M', src + ';Object.assign(M,{V,perp,build,BUILD,MUS});')(M); const { V, perp } = M;
const Q = JSON.parse(fs.readFileSync(process.argv[2])), sex = process.argv[3], j = Q.j, mid = (a, b, t = .5) => V.mix(a, b, t);
const H = [j.thigh_r, j.thigh_l], pel0 = mid(H[0], H[1]), S = [j.upperarm_r, j.upperarm_l], sh = mid(S[0], S[1]), ku = (sh[1] - pel0[1]) / 28.6, dx = Q.dx;
const at = (F, u, f, r) => [F.o[0] + F.u[0] * u * F.k + f * F.kf, F.o[1] + u * F.k, F.o[2] + r * F.kr];
const up = [0, 1, 0], fw = [1, 0, 0], rt = [0, 0, 1], pel = { o: [dx.pel, pel0[1], 0], u: up, f: fw, r: rt, k: ku, kf: dx.pf, kr: Math.abs(H[0][2]) / M.BUILD[sex].hip }, ch = { o: [dx.ch, pel0[1] + 9 * ku, 0], u: up, f: fw, r: rt, k: ku, kf: dx.cf, kr: Math.abs(S[0][2]) / M.BUILD[sex].sh }, hd = { o: j.head, u: up, f: fw, r: rt, k: 1, kf: 1, kr: 1 };
const J = { at, pel, ch, hd, side: [] };
['r', 'l'].forEach((s, i) => {
  const d = i ? -1 : 1, q = { sd: d }, g = n => j[n + '_' + s]; q.S = g('upperarm'); q.E = g('lowerarm'); q.Wr = g('hand'); q.fd = V.n(V.s(q.Wr, q.E)); q.G = V.a(q.Wr, V.m(q.fd, 4)); q.ua = V.n(V.s(q.E, q.S));
  const el = V.n(V.s(q.E, mid(q.S, q.Wr))); q.af = V.m(perp(el, q.ua), -1); q.al = V.m(V.n(V.c(q.ua, q.af)), d); q.ff = perp(V.m(q.ua, -1), q.fd); q.bar = [1, 0, 0];
  q.H = g('thigh'); q.K = g('calf'); q.A = g('foot'); q.td = V.n(V.s(q.K, q.H)); q.sd2 = V.n(V.s(q.A, q.K)); q.tf = perp(fw, q.td); q.tl = V.m(V.n(V.c(q.td, q.tf)), d); q.sf = perp(fw, q.sd2); q.sl = V.m(V.n(V.c(q.sd2, q.sf)), d); q.toe = V.n([1, -.1, .1 * d]); J.side.push(q);
});
const { L } = M.build(null, sex, J), out = []; L.forEach((g, gi) => g.forEach(p => out.push([...p.A, ...p.B, p.r, p.re, p.b, p.id, gi, ...p.N, p.s])));
process.stdout.write(JSON.stringify({ mus: M.MUS, p: out }));
