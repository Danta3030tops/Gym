# Gym tracker (Dantá & Desrica)

A self-hosted PWA gym tracker for two people. Plain HTML/CSS/JS, no build step, no framework, no package.json.

- **Live:** https://danta3030tops.github.io/Gym/ (capital G matters)
- **Repo:** `Danta3030tops/Gym`, branch `main`, served by GitHub Pages from the repo root
- **Backend:** Supabase project `xszyjrrrqpcciofrrfiu` (URL and publishable key are in `config.js`; the key is meant to be public, Row Level Security protects the data)
- **Current version:** `gym-v23` (see `sw.js`). **On hold:** the owner said on 22 Dec 2026 to leave the couple app alone until they say otherwise. Its unpublished v24 (`coach.js`, `extras.js`, `sw.js`: form tips) is on the local branch `couple-app-v24-on-hold`

## Deploying

Push to `main`. Pages redeploys in about a minute.

**Always bump `VERSION` in `sw.js` when any app file changes**, otherwise phones keep the cached copy. If you add a new file, add it to `SHELL` in `sw.js` too. After a deploy, users close and reopen the app twice (first open downloads, second loads).

Verify a deploy: `curl -s https://danta3030tops.github.io/Gym/sw.js | grep VERSION`

## Profiles

Two fixed profiles, picked on a split screen at launch:

| Key | Person | Accent | Routine file |
|---|---|---|---|
| `king` | Dantá | amber | `data.js` (`DAYS_KING`) |
| `qxeen` | Desrica | violet | `data-qxeen.js` (`DAYS_QXEEN`) |

The keys `king`/`qxeen` are internal only. Show "Dantá" and "Desrica" in the UI.

## Files (load order matters, see the bottom of index.html)

`config.js` → supabase-js (CDN) → `data.js` → `data-qxeen.js` → `figures.js` → `library.js` → `app.js` → `extras.js` → `chat.js` → `coach.js` → `motion.js`

| File | What's in it |
|---|---|
| `index.html` | All markup and all CSS (theme variables, iOS-style glass UI) |
| `data.js` | Movement patterns `P` (stick-figure poses) and Dantá's routine |
| `data-qxeen.js` | Desrica's routine |
| `figures.js` | `S()` pose builder, extra patterns, `window.FIG_NAMES` (exercise name → pattern) |
| `library.js` | Exercise library, `libFind`, `figFor`, fills `PAT_CATS`. `TIP_FIX` / `fixTips(name, cues)` swap old form tips that are saved in people's routines for the checked ones (Spott only until the couple app's v24 goes out) |
| `app.js` | Core: state, workout screen, set logging, rest timer, rep pacer (with voice), body/photos, More tab, cloud sync, merge, profile picker |
| `extras.js` | Exercise-count picker and remove/add, auto weight suggestions, PRs, plates, streaks, scoreboard, partner mode, fuel, routine editor, swap sheet, live activity, session timer |
| `chat.js` | Chat tab, bubble, photo messages (table `gym_messages`, bucket `chat-photos`) |
| `coach.js` | Muscle map, effort rating, workout summary card, couple challenges, strength trends (e1RM), warm-up player |
| `motion.js` | Nav pill, swipe-to-dismiss sheets, entry stagger |
| `sw.js` | Service worker: cache-first app shell, keyed by `VERSION` |
| `supabase-*.sql` | Database setup scripts (all already run on the live project) |
| `.github/workflows/keepalive.yml` | Pings Supabase every 3 days so the free project doesn't pause |

Later files wrap functions from earlier ones (for example `coach.js` wraps `afterLog`, `renderScore`, `renderPRs`, `excountHtml`, `renderWorkout`). Check for wrappers before changing a function's signature.

## Data model

Local-first. Each profile's whole state is one JSON blob in `localStorage` (`gym.v2.king`, `gym.v2.qxeen`), synced to Supabase when signed in.

```
S = { v, settings, logs, body, photos, fuel, routine, routineU, updated }
S.logs[weekKey][dayIndex][exerciseId] = { n, sets: [{ w, r, t, rir?, w2?, r2? }], u, note }
```

- `weekKey` is the Monday date `YYYY-MM-DD`. `dayIndex` is 0–4 (Mon–Fri).
- `exerciseId` is the slugged exercise name, so history follows the exercise, not the slot.
- Supersets: name contains `" + "`; the second half uses `w2`/`r2`.
- `merge()` in `app.js` resolves sync conflicts per entry using the `u` timestamps. Anything new you store needs a `u` or it won't merge correctly.
- Swaps are keyed `dayIndex-slotKey`, where `slotKey` (`sl.k`) is the slot's index in the full routine, so removing an exercise doesn't shift the others.
- Per-day plan: `settings.exCount` / `exCountDef` (how many) and `settings.exSkip` / `exSkipDef` (which slot keys are removed). `buildDays()` in `extras.js` produces the day's slots. Minimum 4, maximum 10.
- Progress photos live in IndexedDB (`gym-photos`), uploaded to bucket `progress-photos` at `{uid}/...`.

## Supabase

One client per profile (`clients[prof] = { cl, session }`, auth storage key `gym-auth-{prof}`), so both people can be signed in on one phone.

| Table | Purpose |
|---|---|
| `gym_state` | Full state blob per user (private) |
| `gym_public` | Shareable summary for the scoreboard and live activity (realtime) |
| `gym_messages` | Chat (realtime) |

Buckets: `progress-photos`, `chat-photos` (both private).

## Stick figures

SVG figures animate between two poses per pattern: `P[key] = { A, B, props, tempo, ph, cats, lin? }`. Joints interpolate along arcs from planted joints (`rig`/`poseAt` in `app.js`); set `lin: true` for moves where arcs look wrong (horizontal-plane flyes). In `figures.js`, `S()` builds poses from angles (0 = right, 90 = down) with segment lengths torso 32, neck 12, upper arm 16, forearm 16, thigh 24, shin 24.

## Testing

No test framework. `dev/tests/smoke.py` (Playwright) loads the app with seeded data and a mock Supabase. See the docstring in that file. Serve with `python3 -m http.server 8765` from the repo root.

`dev/tests/security.py` feeds both apps hostile data (a shared summary, a backup file, notifications) and checks nothing turns into markup or code. Run it after touching anything that shows other people's data.

Things that bit before:
- Both `index.html` files carry a Content-Security-Policy. No inline `on…=""` handlers and no new outside hosts without adding them there. The inline script in `public/index.html` is allowed by its sha256: recompute it after an edit (`security.py` checks). `page.wait_for_function` doesn't work under it; poll with `evaluate`.
- Data written by another phone goes through `scrub()` (couple: `onLive`, `chClean`) or the `clean…` helpers (Spott) before it is kept or shown.
- The profile picker needs about 500 ms before it's clickable in tests.
- A variable used before its definition in `renderWorkout` blanks the whole screen; check the console for page errors after every change.

## Conventions

- Keep it dependency-free and build-free. No frameworks, no bundler.
- Compact code style, 2-space indent, template-string rendering, event delegation via `data-*` attributes on `document`.
- Escape user text with `esc()`.
- Don't crowd the UI. New features go behind a chip, a sheet, or an existing tab.
- UI copy is plain and short. Units default to lb, with a kg toggle.
- Design language: iOS-style translucent glass, dark by default, light and auto modes; per-profile accent via CSS variables set in `applyTheme()`.

## Public version (`public/`): "Spott"

A second app for anyone to sign up, built from this one, lives in `public/`. It has its own backend tables (`app_*`), service worker (`public/sw.js`, cache `gymp-v*`, live `gymp-v24`) and tests (`dev/tests/smoke-public.py`, `smoke-safety.py` and `smoke-pro.py`, all with `dev/tests/mock-public.js`). It loads `data.js`, `data-qxeen.js`, `figures.js`, `library.js` from the repo root read-only, so changes to those four files affect both apps. Read `dev/public-version/PROGRESS.md` before working on it. The meal plan is stored as a trailing `{ meals }` element of the `routine` array in `app_routines`: always write that row through `packRoutine()` or the meal plan is lost.

| File in `public/` | What's in it |
|---|---|
| `core.js`, `auth.js`, `onboard.js`, `templates.js` | helpers and theme, sign-in / sign-up, first-time setup, routine builder |
| `app.js`, `extras.js`, `coach.js`, `motion.js` | the couple app's files adapted to one signed-in person |
| `friends.js` | friends, leaderboard, nudges, notifications |
| `chat.js` | 1-on-1 and group chats |
| `challenges.js` | weekly challenge with a friend |
| `trainer.js` | coach and client link, Clients tab, editing a client's plan |
| `meals.js` | meal planner on the Fuel tab: macro tracking, meal plan, coach edits a client's meal plan |
| `bigz.js` | Coach Bigz, the recorded voice coach (clips in `public/voice/bigz/`, phrases in its `manifest.json`); loaded last, wraps the pacer voice, rest timer, `logSet`, `afterLog`, `renderMore` |
| `people.js` | profile pictures (public bucket `app-avatars`, `avUrl()` in `core.js`, `frAv()` in `friends.js`) and group invite links (`?g=<code>`); both stay hidden until `supabase-public-update-3.sql` has been run |
| `safety.js` | blocking, reporting, delete my account, coach approval and the owner's review card in Settings (people in `app_admins`), and the "Spott has moved" notice (`movedTo` in `public/config.js`). Needs `supabase-public-update-5.sql` (run 22 Dec 2026) |
| `pro.js` | free and Pro: `hasPro()`, the upgrade screen (`proSheet(why)`), lock cards, `PRO_GATES` (buttons that open the upgrade screen for free people), the Settings row and the owner's "See Spott as" row. Who has Pro, prices and limits come from the database (`app_pro_mine`, `supabase-public-update-7.sql`); until that is run and switched on with `app_pro_switch(true)`, `hasPro()` is true for everyone and nothing shows. Never write a price in the repo. Rules: `PROGRESS.md`, v24. Tests: `db-pro.mjs`, `smoke-pro.py` (add 1 or 2 for half of it), `PRO=1 smoke-public.py` |
| `prereg.js`, `preregister/` | preregister codes and referrals: the code box in onboarding and Settings and the owner's list (`prereg.js`), and the public pages with their own css and js (`preregister/`; never link them to the app, the service worker skips them). All rules, prices and discount steps are in `supabase-public-update-6.sql`; emails go out from edge function `preregister` (`dev/public-version/edge-preregister/`). **Live since 23 Dec 2026 at spottfitness.com** (Cloudflare Pages, uploaded by hand: pushing this repo does not update it). Steps in `dev/public-version/PREREGISTER.md`. The real prices and steps stay out of this repo. Tests: `db-prereg.mjs`, `smoke-prereg.py`, `smoke-prereg-app.py`, `db-prereg-race.py` |
| `foodsearch.js`, `foods.json` | food search in Log food / Add a food: 5,300 USDA foods (rebuilt by `dev/public-version/foods/build_foods.py`), recent foods, Jamaican names; "search online" uses edge function `food-search` (`dev/public-version/edge-food-search/`) |
| `exlib.js`, `plan.js`, `autoplan.js` | "Generate a plan for me": exercise library with movement, equipment, difficulty, stress areas and swaps (`exlib.js`); the generator (every day keeps to its own muscles, split style in `settings.plan.split`) and progression rules as pure functions (`plan.js`, tested by `dev/tests/unit-plan.py`); wiring into the workout card, set logging and Settings (`autoplan.js`). Answers live in `settings.plan` (`gen: 3`, `auto`); a coach's plan edit sets `auto: false` (sync in `app.js`) |
| `look.css`, `look.js` | Spott's look (Dec 2026, chosen as final by the owner) and its movement. `look.css` loads after the styles in `index.html` and has the last word; colours come from `themeFor()` in `core.js`. `look.js` loads last: the shared orange header every tab fills with `hero(tab, { left, title, more, sub, bar, prog, tabs })`, the barbell that fills a slice per set (`BAR`), one exercise on screen at a time (`focSi`, `goEx`; every card is still in `#list`, only `.foc` shows), the "All exercises" sheet, and the finish-the-day moment (`finMoment`). Movement is skipped when `RM()` (reduced motion). The look before it is branch `spott-design-v17` |
| `fig3d.js`, `body.js`, `fig-a.bin`, `fig-b.bin` | the 3D man and woman who show every exercise, and the muscle map. `fig3d.js` and the `.bin` files are made by `dev/public-version/figures3d/build.py`: edit the parts there (`pack.js` = 152 movements, `variants.js` = 74 more versions picked by exercise name, `kits.js` = equipment). People copy the figures, so every movement must match the published form guides listed in `FORM.md` there: read its entry before changing one, and check both people for clipping and for joints no human has. Elbows and knees are hinges and no limb may roll on its own; `one: 'r'` / `'l'` lights up only the working side. `body.js` puts them in the app through `showFig()` / `figAttr()` in `app.js`; without WebGL 2 the stick figures show instead. Man or woman: `settings.fig`. He wears slim joggers, she wears leggings; the bodies are baked by `bake2.py`, `stills/appbody.py` and `lite.py` (order in `PROGRESS.md`, v23), and `stills/` also draws the preregister page's pictures |
| `mymeals.js` | build your own meals on the Fuel tab, saved in `settings.myMeals`, shown first in food search |

### Spott for iPhone (`ios/`, on the local branch `spott-ios`, not pushed)

A small Swift app (no packages, iOS 17+) that shows Spott's own files in a web view and adds what a website can't: the rest timer on the Lock Screen and in the Dynamic Island, a "Rest is up" notification, haptics, the share sheet, keep awake. `copy-web.sh` copies `public/` and the four shared root files in at build time, so there is one codebase. In the pages, `window.SpottApp` is set only inside the app; links people share or get by email use `WEB()` in `core.js`. Email links asked for in the app end in `?app=1` (`MAILTO()` / `FROMAPP` in `auth.js`): the app finishes sign-up itself, the website only points back to it. Test: `dev/tests/smoke-mail.py`. Details and how to test with made-up people: `ios/README.md`. Not in the App Store yet.

Spott's rules live in the database, not in the app: who may message, coach or see whom is enforced by policies and triggers (`supabase-public-update-*.sql`, newest last). The word filter is in update 5. Edge functions `login`, `food-search` and `preregister` are pasted by hand into the Gym Public project from `dev/public-version/edge-*/`; keep one copy of each.

The logo is in `dev/public-version/logo/` (`spott-icon.svg`, `spott-wordmark.svg`): orange `#FF6A00`, black `#141414`. `dev/public-version/OWN-ADDRESS.md` has the steps for moving Spott to its own domain, and `build-site.py` next to it builds that site.

## Don't

- Don't rename or drop the Supabase tables or change the `S` shape without a migration; both phones hold live data.
- Don't change the routines in `data.js` / `data-qxeen.js` without bumping `ROUTINE_V` and updating `ROUTINE_CHG` in `extras.js` (it clears stale swaps on changed slots).
- Don't disable signups or change Supabase account settings without asking the owner.
