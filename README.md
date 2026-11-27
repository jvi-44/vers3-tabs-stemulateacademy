# STEMulate Academy

React + Vite + Tailwind frontend, with a Node/Express backend for real accounts
and progress tracking. Students' data is stored in Postgres: a Supabase project on
the host, and PGlite (a copy of Postgres inside the server) on your own computer.
How the database works: [SQL_EXPLAINED.md](SQL_EXPLAINED.md). Putting it online:
[DEPLOY.md](DEPLOY.md).

## Setup

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and fill in what you need:

```bash
cp .env.example .env
```

The server loads `.env` automatically (via `dotenv`, imported at the top of
`server/app.js`). `.env` is gitignored, and none of these values ever go into
the frontend.

| Variable | Needed for | Default |
|---|---|---|
| `GEMINI_API_KEY` (or `GEMINI_API`) | The in-lesson "Ask STEMbots" chat and the website's "Ask us" assistant (read DEPLOY.md "AI chat: decide first") | none (both say they're switched off) |
| `GEMINI_SITE_API_KEY` | Optional own key for the website's assistant (its button also needs `ASSISTANT_ON` in `website/script.js`) | `GEMINI_API_KEY` |
| `ASSISTANT_DAILY_LIMIT` | Website assistant questions a day for everyone together (a UTC day; `0` keeps it off) | `300` |
| `GEMINI_MODEL` | Chat model | `gemini-2.5-flash` |
| `GEMINI_FALLBACK_MODEL` | Model tried when the main one is out of quota or overloaded (`off` to skip) | `gemini-2.5-flash-lite` |
| `RESEND_API_KEY` | Emailing the team about each website sign-up (volunteer, partner, chapter) through Resend | none (no email; sign-ups still on the admin page) |
| `SIGNUP_NOTIFY_EMAIL` | Who gets that email (several, comma-separated) | none |
| `SIGNUP_FROM_EMAIL` | The sender; `onboarding@resend.dev` only delivers to the Resend account's own address until projstemulate.com is verified in Resend | `Project STEMulate <onboarding@resend.dev>` |
| `SIGNUP_NOTIFY_KINDS` | Which forms send that email | `volunteer,partner,chapter` |
| `SESSION_SECRET` | Signing the login cookie (32+ random bytes) | random per start (everyone is signed out on restart) |
| `APP_ORIGIN` | The Academy's own address: the only origin allowed to call the API with the login cookie (CORS), staff sign-in included, and the start of every staff set-up link | `http://localhost:5173` |
| `SUPABASE_URL` | The Supabase project to save students' data in (on the host) | none (the local database is used) |
| `SUPABASE_SECRET_KEY` | That project's secret key (`sb_secret_...`), server-only. Never the publishable key | none |
| `DB_PATH` | Folder for the local database when Supabase isn't set (`memory://` keeps it in memory) | `server/.pglite` |
| `PORT` | API port | `4000` |
| `ADMIN_PASSKEY` | The admin page at `/#/admin` (use something long) | none (the admin page stays locked) |
| `AUTH_RATE_LIMIT_PER_MIN` | Per address: sign-in, sign-up, Forgot PIN, admin passkey and staff sign-in requests per minute | `20` |
| `WEBSITE_URL` | On the host: where old `/site` links redirect, and the only site whose pages may send the website's forms and assistant | none (`/site` serves `website/`) |
| `SITE_ORIGINS` | Instead of `WEBSITE_URL`'s two addresses (with and without `www`): the website addresses allowed, comma-separated | from `WEBSITE_URL` |
| `SIGNUPS_PER_15_MIN` | Website sign-ups per address per 15 minutes (a class after a school talk shares one) | `30` |
| `SIGNUPS_PER_HOUR` | Website sign-ups an hour for everyone together, counted in the database | `200` |

### Gemini (STEMbot chat and the website's assistant)

Read DEPLOY.md "AI chat: decide first" before adding a key anywhere: Google's
Gemini API terms don't allow services likely to be used by under-18s, and
unpaid keys let Google use what's sent. To try it on your own computer:

1. Create a key at https://aistudio.google.com/apikey, restrict it to the
   Generative Language API and give it a low daily quota. Type only made-up
   questions into it, never real children's.
2. Put it in `.env` as `GEMINI_API_KEY=...` and restart the server.

The key is only ever used by the server (`POST /api/chat` for the lesson chat
and `POST /api/site/assistant` for the website, sent in the `x-goog-api-key`
header). The system prompt and child-safety rules live in
`server/app.js`; the browser only sends which lesson beat the student is on
and the last few messages. Chat requires a signed-in student and is limited
to 30 questions per student per hour. When the main model is out of quota or
overloaded, `GEMINI_FALLBACK_MODEL` answers instead (a used-up model is
skipped for a minute). When both are out, or a student passes 30 an hour, the
STEMbot replies with a hint from the lesson and asks them to try again later.
If the key is missing or the network fails, the student sees "STEMbots are
resting right now — try again soon!".

## Running it

You need **both** the frontend and the backend running.

**Option A — one command (recommended):**
```bash
npm run dev:all
```

**Option B — two terminals:**
```bash
npm run server   # starts the API on http://localhost:4000
npm run dev      # starts Vite on http://localhost:5173
```

Vite proxies `/api/*` requests to the Express server (see `vite.config.ts`),
so the frontend just calls fetch("/api/...") without needing to know the port.

Without Supabase settings the server keeps its data in a local Postgres
(PGlite) in `server/.pglite/`, created on the first start with every table from
`supabase/schema.sql`. Nothing to install. Delete that folder to reset all
accounts and progress during testing. With `SUPABASE_URL` and
`SUPABASE_SECRET_KEY` in your `.env`, it uses that Supabase project instead;
`npm run db:check` shows which database it reaches.

## Lesson games

Each lesson has a game (`src/games/`, one file per game, listed in
`src/games/registry.ts`). They share a kit in `src/games/kit/`: 3D voxel
blocks, chiptune music and sound effects made in code, a score out of 100
with saved high scores, and rival STEMbots for solo play.

- **In a lesson** the game is always single player.
- **In the Games tab** you can replay it solo, or press **Live** to host a
  2 to 4 player match and share its 4-letter code. Live rooms run on the
  Express server (`server/gameRooms.js`, Server-Sent Events), so the API must
  be running.
- **Testing live play alone:** host a Live game, then in another terminal run
  `npm run simulate:game -- ABCD 2` (the room code, and 1 to 3 pretend
  players). They join, get ready, and play along when you press Start.

## What changed from the original mock version

- **`server/`** — Express API (`server/app.js`): `/api/signup`, `/api/login`,
  `/api/logout`, `/api/recover/verify`, `/api/recover/reset`, `/api/user/me`,
  `/api/progress`, `/api/cards`, `/api/packs/open`, `/api/reflections`,
  `/api/leaderboard`, `/api/chat`. Every table and query lives in
  `supabase/schema.sql` (as `stem_*` functions the server calls by name); PINs
  are bcrypt-hashed, never stored in plaintext.
- **`src/components/LoginScreen.tsx`** — replaces the old mock login with
  Sign In / Create Account / Forgot PIN, wired to the API above.
- **`src/components/StembotPattern.tsx`** — the tiled STEMbot background.
- **`src/app/App.tsx`** — login state comes from the server session cookie, so
  it survives a refresh without storing anything about the student in
  `localStorage`.

## Tests

```bash
npm test             # both suites
npm run test:server  # node:test against a throwaway Postgres (PGlite), then again
                     # through supabase-js and a stand-in for Supabase's API
npm run test:client  # vitest + Testing Library (src/__tests__/)
npm run typecheck
```

## How accounts and data are protected

- **Sessions** — signing in or up sets an httpOnly, signed `stem_session`
  cookie (30 days). Every per-student route (`/api/user/me`, `/api/progress`,
  `/api/cards`, `/api/packs/open`, `/api/reflections`, `/api/leaderboard`,
  `/api/chat`, ...) works out who you are from that cookie; user ids sent by
  the browser are ignored. `POST /api/logout` ends the session.
- **PIN guessing** — 5 wrong PINs or Forgot-PIN answers lock that username
  for 15 minutes; 3 wrong Forgot-PIN answers close Forgot PIN for it until
  the student signs in or a new PIN is set; and sign-in/sign-up/recovery are
  rate-limited per IP.
- **Rewards** — XP, levels, atoms, card packs and game replays are worked out
  on the server (`server/lessons.js`, `server/cards.js`); the browser can't
  set them.
- **Privacy** — sign-up asks for a first name only, shows what is saved, and
  needs the "My parent or teacher said I can join" box ticked.
  `DELETE /api/user/me` deletes a student and everything stored about them.

## Deploy

The website (`website/`) and the Academy go on Render, with students' data in
Supabase: step-by-step in [DEPLOY.md](DEPLOY.md), including the
projstemulate.com and academy.projstemulate.com domains. In short:

1. Run `supabase/schema.sql` in the Supabase project's SQL Editor.
2. Create the Render Blueprint from `render.yaml` and give it `SUPABASE_URL`,
   `SUPABASE_SECRET_KEY` and `ADMIN_PASSKEY`.
3. Point the domains at Render.

`npm start` serves the built app and the API on one port (`npm run build` first).
In production the server refuses to start without a database setting, so
accounts can't silently land on a temporary disk.

## Admin page

Set `ADMIN_PASSKEY` in `.env`, start the app, and open
`http://localhost:5173/#/admin`. Enter the passkey to see every student and
their progress, fix accounts, and manage the tabs: **Centres & passkeys**
(add a centre, and set, change or turn off each centre's passkey for the staff
page), **Website sign-ups** (the forms on the website) and **Activity** (who
opened the student list, looked at or changed a student, or changed a
centre's passkey).

## Staff page

Centre staff sign in at `/#/staff` by picking their centre and typing its
passkey. Each centre has one passkey, shared by its staff: an admin sets it on
the admin page (Centres & passkeys), typed or made at random, and sees it once
(only a hash is kept). Setting a new one, or turning it off, signs everyone out.
Signed in, staff see their centre's numbers (students, active this week,
activities done, average progress) and its students' progress, and can reset a
forgotten PIN. Five wrong passkeys in 15 minutes from one address make sign-in
wait for that address; wrong tries from other addresses never lock a centre out,
and each refused passkey answers after about a second. Sessions end after an hour unused or 12
hours after signing in (centre tablets are shared); the staff and admin pages
also clear themselves after an hour without use, and going back to the Academy
signs out. The Activity tab keeps, for 12 months, who opened the student list,
looked at a student's progress or changed something: "CDAC passkey", for
example, or "Admin passkey".

## School levels

Quizzes and lesson and story games ask questions for the school level on the
student's account (or the level a guest picks): Primary 1–2, 3–4 or 5–6. The
P5–6 questions are the workshops' own (in `src/data/lessonContent.ts` and each
game); the P1–2 and P3–4 sets are in `src/content/`. See `src/data/levels.ts`.

## Testing friends and live chat with two players

With the server running:

```bash
npm run simulate                       # two bot players befriend each other and chat
npm run simulate -- --with your_name   # the bots also friend-request you and chat with you live
```

The bots are real accounts (PIN 1111), so you can also sign in as one in a
second browser window. The script prints the command to delete them afterwards.

## Privacy

See [docs/DATA_PRIVACY.md](docs/DATA_PRIVACY.md) for what is stored, the
Singapore PDPA rules for children's data, and how account deletion works.

## Build

```bash
npm run build
npm start      # serves the built site and the API together on one port
```

## Intro episodes and their voices

Each lesson opens with an interactive episode (`src/episodes/`): a first-person
animated story where the player makes choices and plays mini-games with the
STEMbots. Stories live in `src/episodes/stories/`, mini-games in
`src/episodes/minigames/`. Every spoken line is pre-recorded in its STEMbot's
voice (`public/story-audio/`), using the same Kokoro voices as the lesson
videos. After editing a story line, re-record:

```bash
npm run story:lines --silent | python3 scripts/story-voices/generate.py --models ~/kokoro
```

Setup steps are at the top of `scripts/story-voices/generate.py`. Until a line
is re-recorded, the episode reads it with the browser's built-in voice.
