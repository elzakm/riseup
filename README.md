# RiseUp — Interactive Language Lesson Platform

RiseUp is a platform for creating and conducting interactive language lessons and speaking clubs. Hosts build lessons from reusable blocks, start live sessions, and guide participants in real time. Participants join without creating an account.

---

## Quick Start

### Prerequisites

- Node.js 20+
- A Supabase project (free tier works)

### 1. Clone and install

```bash
git clone <repo>
cd riseup
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Dashboard → Settings → API → anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard → Settings → API → service_role key |
| `PARTICIPANT_TOKEN_SECRET` | Generate: `openssl rand -hex 32` |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` for dev |

### 3. Set up Supabase

1. Go to your Supabase project → SQL Editor
2. Run the migrations, in order:

```sql
-- Copy and paste the full contents of, in this order:
-- supabase/migrations/001_initial_schema.sql
-- supabase/migrations/002_block_builder_and_group_assignments.sql
```

3. (Optional) Load demo data:

```sql
-- Copy and paste:
-- supabase/seed.sql
```

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Running Tests

```bash
# Install browsers (first time only)
npx playwright install chromium

# Set test credentials in .env.local:
# TEST_HOST_EMAIL=your-test-host@example.com
# TEST_HOST_PASSWORD=yourpassword
# TEST_HOST2_EMAIL=second-test-host@example.com
# TEST_HOST2_PASSWORD=yourpassword2

# Create both test accounts via /register before running tests

npm run test:e2e

# Visual UI mode
npm run test:e2e:ui
```

---

## Deployment (Vercel)

1. Push to GitHub
2. Import in [Vercel](https://vercel.com)
3. Set all environment variables from `.env.example`
4. Deploy

The app is a standard Next.js project — it deploys to any platform that supports Node.js.

---

## Deployment (Cloudflare Workers)

This app requires Cloudflare **Workers** (via the OpenNext adapter), not Pages —
it has API routes, Server Actions, middleware, and fully dynamic
cookie-based rendering throughout, none of which a static Pages deployment
can serve.

1. `npm run build:cloudflare` to build, `npm run preview:cloudflare` to test
   locally under the real Workers runtime first (reads `.dev.vars`, copy from
   `.dev.vars.example`).
2. Set the same 5 variables from `.env.example` as Worker secrets — via
   `npx wrangler secret put <NAME>` per variable, or in the Cloudflare
   Dashboard under Workers & Pages → your worker → Settings → Variables and
   Secrets. Set `NEXT_PUBLIC_APP_URL` to your real `*.workers.dev` or custom
   domain, not `localhost`.
3. `npm run deploy:cloudflare` to ship.

`@opennextjs/cloudflare` is pinned to an exact version (`1.15.0`, not `^1.15.0`)
in `package.json` because newer adapter releases require Next.js ≥15.5.21;
bumping either independently will break the build — upgrade both together
deliberately if you ever do this.

---

## Architecture Overview

```
src/
├── app/
│   ├── (auth)/           # Login, register
│   ├── (host)/           # All host-facing pages (requires auth)
│   │   ├── dashboard/
│   │   ├── lessons/
│   │   ├── sessions/
│   │   ├── history/
│   │   └── responses/
│   ├── api/              # Server-side endpoints
│   │   ├── sessions/join/   # Participant join (issues httpOnly cookie)
│   │   ├── participant/     # Participant state read/write
│   │   └── sessions/[id]/export/  # CSV export
│   ├── join/[code]/      # Participant join page
│   ├── session/[id]/     # Participant live session view
│   └── actions/          # Server actions (lessons, steps, sessions)
├── components/
│   ├── host/             # Host UI components
│   ├── participant/      # Participant UI components
│   └── ui/               # shadcn-style base components
├── hooks/
│   └── use-participant-session.ts  # Realtime hook for participants
├── lib/
│   ├── supabase/         # Client / server / admin Supabase clients
│   ├── participant-auth.ts  # HMAC-signed participant tokens
│   ├── validations.ts    # Zod schemas
│   └── utils.ts
└── types/
    ├── database.ts       # Generated DB types
    └── index.ts          # Domain types
```

### Auth strategy

| User type | Auth method |
|---|---|
| **Host** | Supabase email/password. RLS enforces isolation between hosts. |
| **Participant** | No Supabase account. Joins via code → server creates `session_participants` record and issues signed httpOnly cookie. All participant data access goes through server-side API routes using the service role key. |

### Realtime strategy

- **Host → Participant updates** (session status, step changes, new words, group assignments): Supabase Realtime broadcast channel `session:{sessionId}`. No auth required to listen. Host server actions broadcast on state changes. Since broadcasts aren't replayed to a channel that wasn't subscribed yet, the participant hook re-fetches full state once its channel reports `SUBSCRIBED`, closing the race where a broadcast fires mid-handshake.
- **Participant → Host updates** (joins, responses, session status): Host subscribes to Postgres Changes on `sessions`, `session_participants` and `session_words` tables using their auth session. The host's own actions (open lobby, start live, etc.) call `router.refresh()`, and the component resyncs its local state from the refreshed props — it does not rely solely on Postgres Changes to reflect its own writes.
- **Fallback**: Participant polls `/api/participant` every 5s as a heartbeat (kept short since this is a live classroom context where longer staleness is disruptive).

---

## Session Status Transitions

```
scheduled ──► lobby ──► live ──► homework ──► completed
                           └──► cancelled
```

| From | To | Trigger |
|---|---|---|
| `scheduled` | `lobby` | Host clicks "Открыть лобби" |
| `lobby` | `live` | Host clicks "Начать живую сессию" |
| `live` | `homework` | Host clicks "Завершить живую сессию" |
| `homework` | `completed` | Host clicks "Завершить сессию" |
| any | `cancelled` | (future: host cancels) |

---

## Database Tables

| Table | Purpose |
|---|---|
| `profiles` | Host accounts (created on auth.users INSERT) |
| `lessons` | Lessons with stable UUIDs |
| `lesson_steps` | Blocks in a lesson (soft-deleted) |
| `lesson_versions` | Snapshots before publish / restore |
| `sessions` | Live events created from lessons |
| `session_lesson_snapshots` | Immutable lesson copy at session creation |
| `session_participants` | Participants (non-auth, token-based) |
| `participant_responses` | Per-step responses (upserted, no duplicates) |
| `participant_progress` | Step completion status |
| `session_words` | Words added by host during live |
| `session_events` | Audit log |
| `session_group_sets` | One row per Pair/Group Work assignment generation; versioned, never deleted — only the latest per (session, step) is `is_active` |
| `session_groups` | Groups/pairs belonging to a `session_group_sets` row |
| `session_group_members` | Participant membership in a `session_groups` row |

---

## QA Checklist

Before shipping any release, verify:

- [ ] Register a new host account → no default lesson created
- [ ] Create Lesson A and Lesson B → both visible, both persist after reload
- [ ] Edit Lesson B → Lesson A unchanged
- [ ] Add prepare, live, homework blocks → all persist after reload
- [ ] Reorder blocks → order preserved after reload
- [ ] Create a session → unique join code generated
- [ ] Participant joins by code → sees lobby
- [ ] Host starts live → participant sees "Сессия идёт сейчас" without refresh
- [ ] Host changes step → participant sees new block without refresh
- [ ] Participant submits response → saved; visible to host; survives reload
- [ ] Host ends live → participant sees homework automatically
- [ ] Participant completes homework → status persists after reload
- [ ] Host marks session completed → session appears in history
- [ ] Edit lesson after session completed → history still shows original snapshot
- [ ] Host forms Pair Work groups → each participant sees only their own pair, host sees all; reshuffle keeps prior assignment in history
- [ ] Host forms Group Work groups at a chosen size → distributed evenly, no participant left alone (except when only 1 joined)
- [ ] Host A cannot access Host B's lessons or sessions
- [ ] Participant cannot access host dashboard
- [ ] CSV export contains correct data
- [ ] Participant leaving clears cookie but does not delete DB record

---

## Known Limitations

1. **No email confirmation** — Supabase email confirmation is disabled by default. Enable it in Supabase Auth settings for production.
2. **Broadcast reliability** — If the Supabase Realtime broadcast fails (e.g. rate limits), participants fall back to the 5s polling heartbeat. For large groups, monitor Realtime usage.
3. **No participant accounts** — Participants cannot view their history across sessions. This is by design for MVP; add account linking later.
4. **Poll results** — Live poll results are not shown to participants in real time in the current MVP (host sees response count; participant just submits). Add result broadcasting to enhance engagement.
5. **No email invitations** — Participants join by code only. Add email invite links later.
6. **Service role key in API routes** — The admin client is used server-side only. Verify you never import `@/lib/supabase/admin` in any client component.
7. **Token expiry** — Participant tokens expire after 7 days. Long-running courses may need to rejoin.
8. **Lesson version history** — `lesson_versions` snapshots are written on publish but there is no UI yet to view or restore them.
