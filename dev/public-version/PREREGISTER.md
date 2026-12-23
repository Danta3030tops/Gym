# Preregister codes and referrals: how to switch it on

Everything is built and tested on this computer. Do the steps in this order; each one takes effect only when you do it. So far: the domain is bought (spottfitness.com, DNS at Cloudflare) and the site key is in `pre.js`.

## 1. Buy a domain

The page and the emails both need one. The examples use `your-domain`.

## 2. Resend (sends the emails)

1. Make an account at resend.com, then Domains → Add Domain → `your-domain`.
2. Resend shows a few DNS records (SPF and DKIM, as TXT, MX or CNAME). Copy each one exactly into the DNS page of whoever sold you the domain. If the DNS is at Cloudflare, set CNAME records to "DNS only".
3. Press Verify. It often takes 15 minutes, sometimes up to 3 days.
4. API Keys → Create API Key, permission "Sending access", for this domain only. Keep it for step 5.

The free plan sends 100 emails a day. Each signup uses two (the confirm link and the code), plus one when a friend raises somebody's discount. That is roughly 40 signups a day. Move to a paid plan before a big push, or people will see "We couldn't send the email just now".

## 3. Cloudflare Turnstile (checks that a person is filling in the form)

1. dash.cloudflare.com → Turnstile → Add widget. Hostname: `your-domain`. Mode: Managed.
2. It gives two keys. The **site key** is in `public/preregister/pre.js`, in the line that starts with `turnstile:` (safe to be public). It is used only on the domain in that line; anywhere else the page says "Opening soon". If the domain changes, change it there too. The **secret key** goes in step 5.

## 4. The database (Supabase, Gym Public project)

Update 5 has to be in already (it is, since 22 Dec 2026).

1. SQL editor → paste `supabase-public-update-6.sql`.
2. In the editor, not in the file, fill in the four lines marked with an arrow: your three monthly prices and the discount steps. The repository is public, so keep them out of it.
3. Run. It refuses to run if a line isn't filled in, and changes nothing if anything fails.

## 5. The signup function (Supabase, Gym Public project)

1. Edge Functions → Deploy a new function → Via Editor → name it `preregister` → paste `edge-preregister/index.ts` → Deploy.
2. In its settings turn **off** "Verify JWT" (people use it before they have an account).
3. Edge Functions → Secrets, add four:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | the key from step 2 |
| `MAIL_FROM` | `Spott <hello@your-domain>` |
| `MAIL_REPLY_TO` | an inbox you read. People reply there to have their details deleted |
| `TURNSTILE_SECRET_KEY` | the secret key from step 3 |

## 6. Put the page on your domain

`python3 dev/public-version/build-site.py ~/spott-site your-domain --preregister` makes a folder with only the preregister pages. Nothing in it shows where the app is. Put it in a new GitHub repository, turn on Pages, set the domain and "Enforce HTTPS" (`OWN-ADDRESS.md`, steps 3 and 4). At launch, build again without `--preregister`: that has the app and the same pages, so every link in an email keeps working.

## 7. Open it

In the SQL editor (no slash at the end):

```sql
update app_prereg_config set site = 'https://your-domain/preregister';
```

Until then the page says "Opening soon" and nobody can register. Try it with your own email first, on a phone.

## 8. Spott itself

The code box and the preregister list are in Spott v22. They stay hidden until step 4 is done.

## On launch day

```sql
update app_prereg_config set launch_date = '2027-01-31';
```

Codes then have to be entered in the app within 30 days. Registering closes at the same time. A discount already saved on an account doesn't run out.

## Later

- **Change a price, the steps or the days:** they are all in the one row of `app_prereg_config`. For example `update app_prereg_config set expire_days = 45;`. A percent that is locked for a payment, or already used, doesn't change.
- **The list:** Spott → Settings → Spott admin → Preregister list. Only people in `app_admins` can open it.
- **Launch news:** nothing sends it yet. The spreadsheet has everyone, with an `unsubscribe` link for each person who ticked the box. Send only to those people, and put each person's own link in their email.
- **Somebody asks to be deleted:** `delete from app_prereg where email_key = app_prereg_key('their@email.com');` Their code stops working, a discount saved on an account goes too, and they stop counting for the friend who referred them.
- **Checkout:** when there is a payment company, its server code calls `app_checkout(user, 'start')`, then `'paid'` or `'failed'` with the payment id. The notes are in part 6 of the SQL file. Never call it from the app.

## Tests

`npm i @electric-sql/pglite` in any empty folder, then from the repo root with `python3 -m http.server 8765` running:

| Test | Checks |
|---|---|
| `node dev/tests/db-prereg.mjs <folder>` | codes, referrals, redeeming, checkout, who may read what |
| `python3 dev/tests/smoke-prereg.py <folder>` | the pages and emails, with the real function and database |
| `python3 dev/tests/smoke-prereg-app.py <folder>` | the code box and the list in Spott |
| `python3 dev/tests/db-prereg-race.py <Postgres bin folder>` | several people at the same moment. Needs a full Postgres |
