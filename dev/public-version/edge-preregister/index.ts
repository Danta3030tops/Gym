// Supabase Edge Function "preregister": the server side of Spott's preregister pages (public/preregister/), and the only thing that sends its emails.
// Every rule (who counts, the percent, the code, the limits) is in the database: supabase-public-update-6.sql. This checks people are human, calls it, and sends the mail.
// Deploy in the GYM PUBLIC project: Edge Functions → Deploy a new function → Via Editor → name it "preregister" → paste this file.
// In the function's settings turn OFF "Verify JWT" (people use it before they have an account). Keep only ONE copy deployed.
// Edge Functions → Secrets, entered by the owner and never saved in the code:
//   RESEND_API_KEY        from resend.com, after your sending domain is verified there
//   MAIL_FROM             for example  Spott <hello@your-domain>  (an address on that domain)
//   MAIL_REPLY_TO         an inbox you read: replies go here, and people use it to ask for their details to be deleted
//   TURNSTILE_SECRET_KEY  from Cloudflare Turnstile (the matching site key goes in public/preregister/pre.js)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically. Full steps: dev/public-version/PREREGISTER.md.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const env = (k: string) => (Deno.env.get(k) ?? '').trim();
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const s = (v: unknown, n: number) => typeof v === 'string' ? v.slice(0, n) : '';

/* ---------- emails ---------- */
type Mail = { subject: string; head: string; text: string[]; code?: string; button?: [string, string]; small?: string[] };
const html = (m: Mail, site: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(m.subject)}</title></head>
<body style="margin:0;background:#f5f2ee;color:#1d1916;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px"><tr><td style="padding:28px 26px">
<img src="${esc(site)}/logo.png" width="116" height="40" alt="spott" style="display:block;border:0;color:#d85400;font-size:28px;font-weight:800">
<h1 style="margin:24px 0 10px;font-size:26px;line-height:1.15;letter-spacing:-.02em">${esc(m.head)}</h1>
${m.text.map(t => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${esc(t)}</p>`).join('')}
${m.code ? `<p style="margin:18px 0;padding:18px 10px;background:#f5f2ee;border-radius:14px;text-align:center;font-size:25px;font-weight:800;letter-spacing:.04em;white-space:nowrap">${esc(m.code)}</p>` : ''}
${m.button ? `<p style="margin:20px 0 8px"><a href="${esc(m.button[1])}" style="display:block;background:#1d1916;color:#ffffff;text-decoration:none;text-align:center;font-size:17px;font-weight:700;padding:15px 18px;border-radius:14px">${esc(m.button[0])}</a></p>` : ''}
${(m.small ?? []).map(t => `<p style="margin:14px 0 0;font-size:14px;line-height:1.5;color:#625b55">${esc(t)}</p>`).join('')}
</td></tr></table></td></tr></table></body></html>`;
const plain = (m: Mail) => [m.head, ...m.text, m.code, m.button && `${m.button[0]}: ${m.button[1]}`, ...(m.small ?? [])].filter(Boolean).join('\n\n');
async function send(to: string, m: Mail, site: string): Promise<boolean> {
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env('MAIL_FROM'), to: [to], reply_to: env('MAIL_REPLY_TO'), subject: m.subject, html: html(m, site), text: plain(m) }), signal: AbortSignal.timeout(10000) });
    if (!r.ok) console.error('resend', r.status, (await r.text()).slice(0, 200)); // never the address or the code
    return r.ok;
  } catch (e) { console.error('resend', String(e)); return false; }
}
// deno-lint-ignore no-explicit-any
type Row = any;
const stepLine = (d: Row) => d.need ? `${d.need === 1 ? 'One more friend' : d.need + ' more friends'} takes you to ${d.next}%.` : 'That’s the most you can get.';
const confirmMail = (d: Row): Mail => ({ subject: 'Confirm your email for Spott', head: 'One tap and your code is on its way', text: ['Someone, hopefully you, put this address on the Spott list. Confirm it’s yours and we’ll email your discount code.'],
  button: ['Confirm my email', d.site + '/confirm/#t=' + d.t], small: ['If it wasn’t you, ignore this. Nothing happens unless you confirm.'] });
const codeMail = (d: Row): Mail => ({ subject: 'Your Spott code', head: d.used ? 'Your Spott code' : `Your code: ${d.pct}% off your first month`,
  text: d.used ? ['You’ve already used this code.'] : d.redeemed ? ['This code is already saved to a Spott account.'] : ['Keep this email. When Spott opens, enter this code in the app with the email address we sent it to.'], code: d.code,
  button: d.used ? undefined : ['Get a bigger discount', d.site + '/status/#t=' + d.status], small: d.used ? [] : [`Your own page has a link to share. ${stepLine(d)} Each friend gets a code too. That page is private, so share the link on it and not this email.`, 'The discount is for the first month of a monthly plan, once.'] });
const upMail = (d: Row, site: string): Mail => ({ subject: `You’re up to ${d.pct}% off`, head: `A friend joined. You’re at ${d.pct}%.`, text: [stepLine(d) + ' Your code stays the same.'], button: ['See your page', site + '/status/#t=' + d.status] });

/* ---------- requests ---------- */
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
async function db(fn: string, args: Record<string, unknown> = {}): Promise<Row> { const { data, error } = await admin.rpc(fn, args); if (error) throw new Error(fn + ': ' + error.message); return data; }
async function human(token: string, ip: string): Promise<boolean> {
  if (!token) return false;
  const f = new FormData(); f.append('secret', env('TURNSTILE_SECRET_KEY')); f.append('response', token); if (ip) f.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f, signal: AbortSignal.timeout(8000) });
  return (await r.json()).success === true;
}
const ready = () => ['RESEND_API_KEY', 'MAIL_FROM', 'MAIL_REPLY_TO', 'TURNSTILE_SECRET_KEY'].every(k => env(k));

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let b: Row; try { const t = await req.text(); if (t.length > 6000) throw 0; b = JSON.parse(t); if (!b || typeof b !== 'object') throw 0; } catch { return json({ error: 'bad request' }, 400); }
  const ip = (req.headers.get('cf-connecting-ip') ?? (req.headers.get('x-forwarded-for') ?? '').split(',')[0]).trim(), dev = s(b.dev, 80), t = s(b.t, 64);
  try {
    if (b.act === 'info') { const i = await db('app_prereg_info'); return json({ ...i, open: i.open && ready() }); }
    if (b.act === 'status') return json(await db('app_prereg_status', { p_t: t }));
    if (b.act === 'unsub') return json(await db('app_prereg_unsub', { p_t: t }));
    if (!ready()) return json({ error: 'soon' });
    if (b.act === 'start') {
      if (s(b.website, 100)) return json({ ok: true }); // the hidden box: only a bot fills it in, and it's told all is well
      if (!await human(s(b.human, 3000), ip)) return json({ error: 'human' });
      const d = await db('app_prereg_start', { p_email: s(b.email, 300), p_role: s(b.role, 10), p_news: b.news === true, p_ref: s(b.ref, 40), p_ip: ip, p_dev: dev });
      if (d.error) return json({ error: d.error });
      if (d.send !== 'none' && !await send(d.to, d.send === 'code' ? codeMail(d) : confirmMail(d), d.site)) return json({ error: 'mail' });
      return json({ ok: true }); // the same answer whether or not the email was already on the list
    }
    if (b.act === 'confirm') { // only from the button on the confirm page, so an email scanner opening the link can't do it
      const d = await db('app_prereg_confirm', { p_t: t, p_ip: ip, p_dev: dev, p_again: b.again === true });
      if (d.error) return json({ error: d.error });
      const [mailed] = await Promise.all([d.send ? send(d.to, codeMail(d), d.site) : b.again !== true, d.up ? send(d.up.to, upMail(d.up, d.site), d.site) : true]);
      return json({ ok: true, mailed, status: d.status });
    }
    return json({ error: 'bad request' }, 400);
  } catch (e) { console.error(String(e)); return json({ error: 'server' }, 500); }
});
