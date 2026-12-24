/* Mock Supabase for the PUBLIC app (public/). Injected before the page loads; nothing touches a real database.
   Data lives in localStorage ("mockp.db") so it survives reloads and is shared by pages in one browser context.
   Covers: auth (sign up / in / out, reset, update), rpc app_username_free, and a generic table API
   (select / insert / upsert / update / delete with eq, neq, in, order, limit, single, maybeSingle).
   plus the chat rpcs (app_open_chat, app_new_group, app_group_add, app_group_rename) and the message trigger.
   smoke-pro.py adds a mock_pro row to switch on free and Pro.
   It does NOT enforce row level security and has no realtime: extend it as later milestones need. */
(function () {
  window.GYM_PUBLIC_CONFIG = { supabaseUrl: 'https://mock.supabase.co', supabaseAnonKey: 'mock-publishable-key-0123456789' };
  const KEY = 'mockp.db', PK = { app_profiles: 'id', app_state: 'user_id', app_routines: 'user_id', app_public: 'user_id', app_coaches: 'user_id' };
  const load = () => { const d = JSON.parse(localStorage.getItem(KEY) || '{"users":[],"t":{},"seq":1}'); if (window.__proAll && !d.t.mock_pro) d.t.mock_pro = [{ on: true, all: true, price: { lifter: 1000, coached: 650, trainer: 4000, currency: 'JMD' } }]; return d; }, save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const uuid = () => crypto.randomUUID(), now = () => new Date().toISOString();
  const USER_RE = /^[a-z0-9_.]{3,20}$/;
  /* supabase-public-update-7.sql (free and Pro): only there when the test puts a row in the mock_pro table: { on, price, u: { userId: { paid, trial } }, view: { userId: 'free' }, sent: { userId: n }, tok: { userId: token } } */
  const proRow = d => (d.t.mock_pro || [])[0], proOnFor = (d, u) => { const c = proRow(d); return !!c && (c.on || !!(c.view || {})[u]); };
  const proU = (c, u) => (c.u || {})[u] || { [c.all ? 'paid' : 'trial']: new Date(Date.now() + 7 * 864e5).toISOString() }; // all: everyone has paid (smoke-public.py with PRO=1). Otherwise someone new is in their free days
  const proHas = (d, u) => { const c = proRow(d); if (!proOnFor(d, u)) return true; const v = (c.view || {})[u], x = proU(c, u); return v ? v !== 'free' : Math.max(Date.parse(x.paid || 0) || 0, Date.parse(x.trial || 0) || 0) > Date.now(); };
  const proNote = (d, to, from, kind) => (d.t.app_notes = d.t.app_notes || []).push({ id: d.seq++, user_id: to, from_id: from, kind, body: '', data: {}, read: false, created_at: new Date().toISOString() });
  window.supabase = { createClient(url, key, opts) {
    const sk = (opts && opts.auth && opts.auth.storageKey) || 'mock-auth', subs = [];
    const getS = () => JSON.parse(localStorage.getItem(sk) || 'null');
    const setS = (s, ev) => { if (s) localStorage.setItem(sk, JSON.stringify(s)); else localStorage.removeItem(sk); subs.forEach(f => f(ev, s)); };
    const mk = u => ({ access_token: 't-' + u.id, user: { id: u.id, email: u.email, user_metadata: u.meta } });
    const auth = {
      async signUp({ email, password, options }) {
        const d = load(), meta = (options && options.data) || {}, un = String(meta.username || email.split('@')[0]).toLowerCase();
        if (d.users.some(u => u.email === email)) return { data: {}, error: { message: 'User already registered' } };
        const profs = d.t.app_profiles = d.t.app_profiles || [];
        if (!USER_RE.test(un) || profs.some(p => p.username === un)) return { data: {}, error: { message: 'Database error saving new user' } };
        const u = { id: uuid(), email, password, meta }; if (window.__mockConfirmEmail) u.unconfirmed = true; d.users.push(u); window.__mailTo = options && options.emailRedirectTo;
        profs.push({ id: u.id, username: un, display_name: meta.display_name || un, role: meta.role === 'trainer' ? 'trainer' : 'user', color: meta.color || '#ff9f0a', bio: '', avatar: '', created_at: now() });
        save(d);
        if (window.__mockConfirmEmail) return { data: { user: mk(u).user, session: null }, error: null };
        const s = mk(u); setS(s, 'SIGNED_IN'); return { data: { user: s.user, session: s }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const u = load().users.find(x => x.email === email && x.password === password);
        if (!u) return { data: {}, error: { message: 'Invalid login credentials' } };
        if (u.unconfirmed) return { data: {}, error: { message: 'Email not confirmed' } };
        const s = mk(u); setS(s, 'SIGNED_IN'); return { data: { user: s.user, session: s }, error: null };
      },
      async setSession({ access_token }) { const u = load().users.find(x => 't-' + x.id === access_token); if (!u) return { data: {}, error: { message: 'bad token' } }; const s = mk(u); setS(s, 'SIGNED_IN'); return { data: { user: s.user, session: s }, error: null }; },
      async signOut(o) { if (o && o.scope === 'others') { window.__othersOut = true; return { error: null }; } setS(null, 'SIGNED_OUT'); return { error: null }; },
      async getSession() { return { data: { session: getS() } }; },
      onAuthStateChange(cb) { subs.push(cb); return { data: { subscription: { unsubscribe() { } } } }; },
      async resetPasswordForEmail(e, o) { window.__mailTo = o && o.redirectTo; return { data: {}, error: null }; },
      async updateUser({ password }) { const d = load(), s = getS(), u = s && d.users.find(x => x.id === s.user.id); if (!u) return { error: { message: 'Not signed in' } }; if (password) u.password = password; save(d); return { data: { user: s.user }, error: null }; }
    };
    async function rpc(name, args) {
      if (/^app_(admin_)?prereg/.test(name) && window.__preRpc) return JSON.parse(await window.__preRpc(name, JSON.stringify(args || {}), getS().user.id)); // smoke-prereg-app.py: the real database functions
      if (name === 'app_username_free') { const u = String(args.u || '').toLowerCase(); return { data: USER_RE.test(u) && !(load().t.app_profiles || []).some(p => p.username === u), error: null }; }
      /* chats: the same rules as the database functions in supabase-public-schema.sql */
      const d = load(), s = getS(), me = s && s.user.id, T = t => (d.t[t] = d.t[t] || []), ok = v => { save(d); return { data: v, error: null }; }, no = msg => ({ data: null, error: { message: msg } });
      const pals = (a, b) => T('app_friends').some(r => r.status === 'accepted' && ((r.requester === a && r.addressee === b) || (r.requester === b && r.addressee === a)));
      const member = (c, u) => T('app_members').some(x => x.conv_id === c && x.user_id === u), join = (c, u) => { if (!member(c, u)) T('app_members').push({ id: d.seq++, conv_id: c, user_id: u, last_read: now() }); };
      const conv = (kind, title) => { const c = { id: uuid(), kind, title, created_by: me, created_at: now(), last_at: now(), last_text: '', invite: null }; T('app_convs').push(c); return c.id; };
      if (name === 'app_find_user') return ok(me ? T('app_profiles').filter(p => p.username === String(args.u || '').trim().toLowerCase()) : []);
      if (name === 'app_client_state') { const r = T('app_trainers').find(x => x.trainer === me && x.client === args.c && x.status === 'accepted'), st = r && T('app_state').find(x => x.user_id === args.c); return ok(st ? { logs: st.data.logs || {}, photos: r.photos === 'yes' ? st.data.photos || {} : {} } : null); }
      if (name === 'app_photos_ask') { const r = T('app_trainers').find(x => x.trainer === me && x.client === args.c && x.status === 'accepted'); if (r && (r.photos || 'no') === 'no') r.photos = 'asked'; return ok(null); }
      if (name === 'app_photos_answer') { const r = T('app_trainers').find(x => x.client === me && x.trainer === args.t && x.status === 'accepted'); if (r) r.photos = args.ok ? 'yes' : 'no'; return ok(null); }
      if (name === 'app_open_chat') {
        const o = args.other; if (!me || !o || o === me) return no('bad user');
        const trains = T('app_trainers').some(r => r.status === 'accepted' && ((r.trainer === me && r.client === o) || (r.trainer === o && r.client === me)));
        const k = trains ? 'coach' : pals(me, o) ? 'dm' : null; if (!k) return no('not connected'); // a coach / client pair gets a 'coach' chat, like the SQL function
        const c = T('app_convs').find(v => v.kind === k && member(v.id, me) && member(v.id, o)); if (c) return ok(c.id);
        const id = conv(k, ''); join(id, me); join(id, o); return ok(id);
      }
      if (name === 'app_new_group') {
        if (!me) return no('sign in'); const id = conv('group', String(args.title || '').slice(0, 40)); join(id, me);
        (args.people || []).forEach(p => { if (p !== me && pals(me, p)) join(id, p); }); return ok(id);
      }
      if (name === 'app_group_add') {
        if (!member(args.c, me) || !pals(me, args.p)) return no('not allowed'); if ((T('app_convs').find(v => v.id === args.c) || {}).kind !== 'group') return no('not a group');
        join(args.c, args.p); return ok(null);
      }
      if (name === 'app_group_rename') {
        if (!member(args.c, me)) return no('not allowed'); const c = T('app_convs').find(v => v.id === args.c && v.kind === 'group'); if (c) c.title = String(args.t || '').slice(0, 40); return ok(null);
      }
      if (name === 'app_group_link' || name === 'app_group_link_off') {
        if (!member(args.c, me)) return no('not allowed'); const c = T('app_convs').find(v => v.id === args.c && v.kind === 'group'); if (!c) return no('not a group');
        if (name === 'app_group_link_off') { c.invite = null; return ok(null); }
        if (!c.invite || args.fresh) c.invite = uuid().replace(/-/g, ''); return ok(c.invite);
      }
      if (name === 'app_group_peek') { const c = me && T('app_convs').find(v => v.invite && v.invite === args.tok && v.kind === 'group'); return ok(c ? [{ id: c.id, title: c.title, members: T('app_members').filter(m => m.conv_id === c.id).length, joined: member(c.id, me) }] : []); }
      if (name === 'app_group_join') {
        if (!me) return no('sign in'); const c = T('app_convs').find(v => v.invite && v.invite === args.tok && v.kind === 'group'); if (!c) return no('bad link');
        if (!member(c.id, me)) join(c.id, me); return ok(c.id);
      }
      /* supabase-public-update-5.sql: window.__no5 pretends it hasn't been run */
      if (!window.__no5) {
        const prof = id => T('app_profiles').find(p => p.id === id) || {}, admin = !!me && T('app_admins').some(a => a.user_id === me), cut = (t, f) => { d.t[t] = T(t).filter(x => !f(x)); };
        const pair = (x, a, b) => (x === a && 1) || (x === b && 1), tell = (to, kind) => T('app_notes').push({ id: d.seq++, user_id: to, from_id: to, kind, body: '', data: {}, read: false, created_at: now() });
        if (name === 'app_my_blocks') return ok(T('app_blocks').filter(b => b.blocker === me).map(b => prof(b.blocked)));
        if (name === 'app_is_admin') return ok(admin);
        if (name === 'app_block') { T('app_blocks').push({ blocker: me, blocked: args.p }); cut('app_friends', x => pair(x.requester, me, args.p) && pair(x.addressee, me, args.p)); cut('app_trainers', x => pair(x.client, me, args.p) && pair(x.trainer, me, args.p)); return ok(null); }
        if (name === 'app_unblock') { cut('app_blocks', b => b.blocker === me && b.blocked === args.p); return ok(null); }
        if (name === 'app_report') { const m = args.msg && T('app_messages').find(x => x.id === args.msg); T('app_reports').push({ id: d.seq++, reporter: me, about: args.p, msg_id: args.msg, said: m ? m.body : '', why: args.why, note: args.note, status: 'open', created_at: now() }); T('app_admins').forEach(a => tell(a.user_id, 'report')); return ok(null); }
        if (name === 'app_coach_apply') { cut('app_coaches', c => c.user_id === me); T('app_coaches').push({ user_id: me, status: 'pending', gym: args.gym, cert: args.cert, about: args.about, asked_at: now() }); T('app_admins').forEach(a => tell(a.user_id, 'coach_ask')); return ok(null); }
        if (/^app_admin_/.test(name) && !admin) return no('not allowed');
        if (name === 'app_admin_inbox') return ok({ reports: T('app_reports').filter(x => x.status === 'open').map(x => ({ ...x, name: prof(x.about).username, by_name: prof(x.reporter).username })), coaches: T('app_coaches').filter(c => c.status === 'pending').map(c => ({ ...c, name: prof(c.user_id).username })), suspended: T('mock_banned').map(b => ({ id: b.id, name: prof(b.id).username })) });
        if (name === 'app_admin_coach') { const c = T('app_coaches').find(x => x.user_id === args.p); c.status = args.ok ? 'approved' : 'declined'; tell(args.p, args.ok ? 'coach_ok' : 'coach_no'); return ok(null); }
        if (name === 'app_admin_report') { const x = T('app_reports').find(q => q.id === args.r); x.status = 'done'; x.outcome = args.act; if (args.act === 'delete') cut('app_messages', m => m.id === x.msg_id); if (args.act === 'suspend') T('mock_banned').push({ id: x.about }); return ok(null); }
        if (name === 'app_admin_suspend') { cut('mock_banned', b => b.id === args.p); return ok(null); }
        if (name === 'app_delete_me') { if (window.__mockFiles && window.__mockFiles.length) return no('files left'); d.users = d.users.filter(u => u.id !== me); for (const t of Object.keys(d.t)) cut(t, x => [x.id, x.user_id, x.sender, x.requester, x.addressee, x.client, x.trainer, x.from_id].includes(me)); return ok(null); }
      }
      if (proRow(d) && /^app_(pro_|my_links|coach_(invite|link|open|yes|unwant))/.test(name)) {
        const c = proRow(d), v = (c.view || {})[me] || '', x = proU(c, me), admin = T('app_admins').some(a => a.user_id === me), ok7 = u => { const k = T('app_coaches').find(q => q.user_id === u); return !!k && k.status === 'approved'; };
        const link = (a, b) => T('app_trainers').find(r => r.client === a && r.trainer === b), who = u => T('app_profiles').find(p => p.id === u) || {}, add = r => { T('app_trainers').push({ id: d.seq++, photos: 'no', wanted: false, created_at: now(), ...r }); return T('app_trainers')[T('app_trainers').length - 1]; };
        if (name === 'app_pro_mine') return ok(!proOnFor(d, me) ? { on: false, admin } : { on: true, admin, live: c.on, view: v || null, pro: proHas(d, me), paid_until: v === 'pro' ? new Date(Date.now() + 30 * 864e5).toISOString() : v ? null : x.paid || null, plan: '', trial_end: v === 'trial' ? new Date(Date.now() + 5 * 864e5).toISOString() : v ? new Date(Date.now() - 864e5).toISOString() : x.trial || null, days: 7, now: now(), msgs: 20, weeks: 4, photos: 1, sent: (c.sent || {})[me] || 0, price: c.price });
        if (name === 'app_pro_try') { if (!admin) return no('not allowed'); c.view = c.view || {}; if (args.v) c.view[me] = args.v; else delete c.view[me]; return ok(null); }
        if (name === 'app_my_links') return ok(T('app_trainers').filter(r => r.status === 'accepted' && (r.client === me || r.trainer === me)).map(r => ({ id: r.id, live: proHas(d, r.client) && proHas(d, r.trainer) })));
        if (name === 'app_coach_invite') {
          if (!ok7(me)) return ok({ error: 'approve' }); if (!proHas(d, me)) return ok({ error: 'pro' }); const p = T('app_profiles').find(q => q.username === args.u); if (!p) return ok({ error: 'none' }); if (p.role === 'trainer') return ok({ error: 'coach' });
          const r = link(p.id, me); if (r && r.status === 'accepted') return ok({ error: 'have' }); if (r && r.status === 'invited') return ok({ error: 'sent' }); if (!r) { add({ client: p.id, trainer: me, status: 'invited' }); proNote(d, p.id, me, 'coach_inv'); }
          return ok({ ok: 'invited', name: p.display_name });
        }
        if (name === 'app_coach_link') { if (!ok7(me)) return ok({ error: 'approve' }); if (!proHas(d, me)) return ok({ error: 'pro' }); c.tok = c.tok || {}; if (args.fresh || !c.tok[me]) c.tok[me] = uuid().replace(/-/g, ''); return ok({ tok: c.tok[me] }); }
        if (name === 'app_coach_open') {
          const t = Object.keys(c.tok || {}).find(u => c.tok[u] === args.tok); if (!t) return ok({ error: 'bad' }); if (t === me) return ok({ error: 'self' }); if (who(me).role === 'trainer') return ok({ error: 'coach' });
          let r = link(me, t); if (r && r.status === 'accepted') return ok({ error: 'have' }); if (!r) r = add({ client: me, trainer: t, status: 'invited' }); r.status = 'invited'; return ok({ ok: r.id, coach: t });
        }
        if (name === 'app_coach_yes') {
          const r = T('app_trainers').find(q => q.id === args.link && q.client === me && q.status === 'invited'); if (!r) return ok({ error: 'gone' }); if (T('app_trainers').some(q => q.client === me && q.status === 'accepted')) return ok({ error: 'have' }); if (!proHas(d, r.trainer)) return ok({ error: 'coach' });
          T('app_trainers').forEach(q => { if (q.client === me) q.wanted = q === r; }); if (!proHas(d, me)) return ok({ error: 'pro' }); r.status = 'accepted'; r.wanted = false; proNote(d, r.trainer, me, 'client_new'); return ok({ ok: true });
        }
        if (name === 'app_coach_unwant') { T('app_trainers').forEach(q => { if (q.client === me) q.wanted = false; }); return ok(null); }
      }
      return { data: null, error: { message: 'mock: unknown rpc ' + name } };
    }
    function from(t) {
      const q = { op: 'select', fl: [], ord: null, lim: null, one: null, payload: null };
      const match = r => q.fl.every(([k, c, v]) => k === 'eq' ? r[c] === v : k === 'neq' ? r[c] !== v : k === 'in' ? v.includes(r[c]) : true);
      const exec = () => {
        const d = load(), rows = d.t[t] = d.t[t] || [], pk = PK[t] || 'id'; let out;
        if (q.op === 'select') out = rows.filter(match);
        else if (q.op === 'insert' || q.op === 'upsert') {
          if (t === 'app_messages' && proRow(d)) [].concat(q.payload).forEach(r => { const c = proRow(d), k = ((d.t.app_convs || []).find(v => v.id === r.conv_id) || {}).kind; if (proHas(d, r.sender)) return; if (k !== 'dm') throw { message: 'needs pro' }; c.sent = c.sent || {}; if ((c.sent[r.sender] || 0) >= 20) throw { message: 'daily limit' }; c.sent[r.sender] = (c.sent[r.sender] || 0) + 1; });
          out = [].concat(q.payload).map(r => {
            r = { ...r }; if (r[pk] == null) r[pk] = d.seq++; if (!r.created_at) r.created_at = now();
            const i = rows.findIndex(x => x[pk] === r[pk]);
            if (i >= 0) { if (q.op === 'insert') throw { message: 'duplicate key value violates unique constraint' }; rows[i] = { ...rows[i], ...r }; return rows[i]; }
            rows.push(r); return r;
          });
          if (t === 'app_messages' && q.op === 'insert') out.forEach(r => { // what the app_msg_bump trigger does
            const c = (d.t.app_convs || []).find(v => v.id === r.conv_id); if (c) { c.last_at = r.created_at; c.last_text = String(r.body || (r.photo ? '📷 Photo' : '')).slice(0, 120); }
            const mb = (d.t.app_members || []).find(x => x.conv_id === r.conv_id && x.user_id === r.sender); if (mb) mb.last_read = r.created_at;
          });
        } else if (q.op === 'update') { out = rows.filter(match); out.forEach(r => { Object.assign(r, q.payload); if (t === 'app_trainers' && r.status === 'accepted' && proRow(d) && !proHas(d, r.client)) { r.status = 'invited'; r.wanted = true; proNote(d, r.client, r.trainer, 'coach_inv'); } }); }
        else if (q.op === 'delete') { out = rows.filter(match); d.t[t] = rows.filter(r => !match(r)); }
        if (q.op !== 'select') save(d);
        out = JSON.parse(JSON.stringify(out));
        if (q.ord) out.sort((a, b) => (a[q.ord[0]] > b[q.ord[0]] ? 1 : a[q.ord[0]] < b[q.ord[0]] ? -1 : 0) * (q.ord[1] ? 1 : -1));
        if (q.lim != null) out = out.slice(0, q.lim);
        if (q.one) { if (!out.length && q.one === 'single') return { data: null, error: { message: 'no rows' } }; return { data: out[0] || null, error: null }; }
        return { data: out, error: null };
      };
      const b = {
        select() { return b; }, eq(c, v) { q.fl.push(['eq', c, v]); return b; }, neq(c, v) { q.fl.push(['neq', c, v]); return b; }, in(c, v) { q.fl.push(['in', c, v]); return b; },
        order(c, o) { q.ord = [c, !o || o.ascending !== false]; return b; }, limit(n) { q.lim = n; return b; },
        single() { q.one = 'single'; return b; }, maybeSingle() { q.one = 'maybe'; return b; },
        insert(p) { q.op = 'insert'; q.payload = p; return b; }, upsert(p) { q.op = 'upsert'; q.payload = p; return b; },
        update(p) { q.op = 'update'; q.payload = p; return b; }, delete() { q.op = 'delete'; return b; },
        then(res, rej) { let r; try { r = exec(); } catch (e) { r = { data: null, error: e }; } return Promise.resolve(r).then(res, rej); }
      };
      return b;
    }
    // the "login" edge function: username or email + password → tokens (see dev/public-version/edge-login/index.ts)
    const functions = { async invoke(name, o) {
      if (name === 'food-search' && window.__mockFoods) return { data: { items: window.__mockFoods }, error: null };
      if (name !== 'login' || window.__mockNoLogin) return { data: null, error: { message: 'Function not found' } };
      const b = { ...((o && o.body) || {}) }; b.login = String(b.login || '').trim().toLowerCase(); const d = load(), p = (d.t.app_profiles || []).find(x => x.username === b.login);
      const u = d.users.find(x => (p ? x.id === p.id : x.email === b.login) && x.password === b.password);
      return u ? { data: { access_token: 't-' + u.id, refresh_token: 'r-' + u.id }, error: null } : { data: { error: 'Invalid login credentials' }, error: { message: 'non-2xx' } };
    } };
    return { auth, rpc, from, functions, channel() { const ch = { on() { return ch; }, subscribe() { return ch; }, send() { return Promise.resolve('ok'); } }; return ch; }, removeChannel() { },
      storage: { from: () => ({ upload: async () => ({ error: null }), download: async () => ({ data: null, error: 'x' }), list: async () => ({ data: (window.__mockFiles || []).map(name => ({ name })), error: null }), remove: async ps => { window.__mockFiles = (window.__mockFiles || []).filter(f => !ps.some(p => p.endsWith('/' + f))); return { error: null }; } }) } };
  } };
})();
