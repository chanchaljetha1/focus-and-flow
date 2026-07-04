# Focus & Flow — Code Map

As-built reference for AI models working on this repo, so a fresh session can orient without
reading every file. Snapshot taken 2026-07-03 at commit `e1064ce`. **This is a one-time
snapshot, not a maintained doc** — re-derive from source if it's been a while, especially the
route table and file list.

For product intent, tone rules, design tokens, and the "Do Not" list, read `CLAUDE.md` at repo
root first — this doc only covers *what the code does*, not *why* or *what's forbidden*.

## Stack

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4, `idb` for IndexedDB, no backend,
no auth. Deployed as a PWA (manifest + service worker in `public/`).

## Route → file map

| Route | File | Purpose |
|---|---|---|
| `/welcome` | `src/app/welcome/page.tsx` | First-ever screen (before onboarding exists). Sets `ff_welcomed`, routes to `/onboarding`. |
| `/onboarding` | `src/app/onboarding/page.tsx` | 3-step flow (`Step1`/`Step2`/`Step3` internal components). Saves first task into today's `Day`, sets `ff_onboarded`, `ff_preferred_time`. |
| `/` | `src/app/page.tsx` | Opening screen. Redirects to `/welcome` or `/onboarding` if those flags aren't set. Otherwise: typewriter-animated contextual message (from `lib/messages.ts`) with synthesized keyclick sound, then a CTA button to `/today`. |
| `/today` | `src/app/today/page.tsx` (486 lines) | Task list (up to 3 slots), session dots, time-of-day header image, garden icon (gated by `progressive.ts` milestone 1). Loads/saves `Day` via `lib/db.ts`. |
| `/session/[taskId]` | `src/app/session/[taskId]/page.tsx` (466 lines) | Full-screen focus timer. Spawns `timer.worker.ts`, handles pause/resume, ambient sound via `lib/audio.ts`, writes a `Session` record + updates today's `Day` on completion. |
| `/break` | `src/app/break/page.tsx` (366 lines) | Post-session breathing/break screen with count-up timer, reset-note field (milestone 3+), focus-integrity summary. |
| `/close` | `src/app/close/page.tsx` | End-of-day summary + reflection (`whatWorked`, `carryForward`), saved onto today's `Day`. |
| `/close/done` | `src/app/close/done/page.tsx` | Terminal "Rest well." screen, 62 lines. |
| `/rhythm` | `src/app/rhythm/page.tsx` (271 lines) | 30-day heatmap built from `getAllSessions()`, plus a "best focus day" and time-of-day insight (gated by milestones 10/20). |
| `/garden` | `src/app/garden/page.tsx` (438 lines) | Renders `GardenRenderData` from `lib/garden.ts` as inline SVG (flowers, grass, trees, companions). |

`layout.tsx` loads Fraunces + DM Sans via `next/font/google`, mounts `PwaInit` (registers
`/sw.js`, shows an offline banner) and `IdbBanner` (warns if IndexedDB is unavailable, e.g.
private browsing) globally.

## Data layer — `src/lib/db.ts`

IndexedDB database `focus-flow` (v1), two object stores, no indexes beyond keyPath:

- `sessions` (keyPath `id`) — one row per completed/attempted Focus Session.
- `days` (keyPath `date`, `YYYY-MM-DD`) — one row per calendar day.

Types:
```ts
Session { id, taskName, taskId, startTime, endTime, plannedDuration, actualFocusTime,
          interruptions: {leftAt, returnedAt}[], soundUsed, completed }
Day     { date, tasks: DayTask[], closingReflection: {whatWorked, carryForward}, sessionCount }
DayTask { id, name, sessionCount, completed? }
GardenState { totalSessions, allThreeTaskDaySessionIndices, weeksWith1PlusSession, firstSessionDate }
```

Key functions: `addSession`, `getSession`, `getAllSessions`, `updateSession`, `saveDay`,
`getDay`, `getTodayDay` (creates an empty `Day` if none exists), `getGardenState` (derives
garden stats by scanning all sessions/days — no separate garden table).

`isIdbUnavailable()` is a module-level flag set if `openDB` throws (surfaced by `IdbBanner`).

## Audio — `src/lib/audio.ts`

Web Audio API, not `<audio>` tags — avoids HTML5 loop gaps. Sounds:
`rain`, `lofi`, `forest`, `still-jazz`, `quiet-momentum` (+ `"silence"`).

- `loadSound(name)` fetches `/audio/{name}.ogg`, decodes to `AudioBuffer`, caches in memory.
- `playLoop(name)` crossfades: stops current loop (200ms linear ramp to 0 gain), starts new
  `AudioBufferSourceNode` with `loop = true`. Uses a `playGeneration` counter to guard against
  race conditions from rapid sound switches during async load.
- `playCompletionSound()` synthesizes a 3-tone ascending chime (E4→G#4→B4) with oscillators —
  no audio file involved.
- `getLastSound()` / localStorage key `ff_last_sound` persists the user's last pick.

**Fixed 2026-07-03**: `public/sw.js`'s `AUDIO_URLS` list (used to match which fetches get the
cache-first strategy, not precached at install) still referenced `brown-noise.ogg`/`cafe.ogg`,
removed in commit `a753298` and replaced by `still-jazz.ogg`/`quiet-momentum.ogg`. Those two
current sounds were silently falling through to network-first instead of cache-first — no
offline playback. Updated the list to match the real files in `public/audio/`.

## Garden — `src/lib/garden.ts`

Pure function `buildGardenRenderData(totalSessions, firstSessionDate, allThreeTaskDaySessionIndices, weeksWith1PlusSession) → GardenRenderData`.

- Deterministic layout: seeded by `firstSessionDate` (mulberry32 PRNG) so the garden looks the
  same across reloads — never `Math.random()` for positioning (per CLAUDE.md constraint).
  `Math.random()` *is* used elsewhere (e.g. keyclick noise on `/`, garden ghost sparkle) where
  determinism doesn't matter.
- Flower/grass/companion counts scale with `totalSessions` via sqrt/linear caps (64 flowers max,
  60 grass max, companions only unlock past 1000 sessions).
- `getSpecies()`: slot 0 and any session that completed an "all 3 tasks" day renders as a daisy;
  otherwise cycles tulip/pompom/spike.
- Trees appear once `weeksWith1PlusSession >= 1`, grow at 30/100/1000 total-session thresholds.
- Actual SVG shapes (`Daisy`, `Tulip`, `Pompom`, `Spike`, `TreeSVG`, `GhostDaisy`, etc.) live as
  components inside `src/app/garden/page.tsx`, not in `lib/garden.ts` — the lib only computes
  render data, the page draws it.

## Contextual messages — `src/lib/messages.ts`

`getOpeningMessage()` reads all sessions and picks a message bucket by simple rules checked in
order: no sessions → `first-open`; ≥3 day gap since last session → `gap-return`; ≥10 completed
sessions → `milestone-10`; today is Monday → `monday`; else → `returning` (23 messages, largest
bucket). Within a bucket, `pickForToday()` picks deterministically by date (not random), so the
message doesn't change on reload within the same day. Falls back to `returning` if IndexedDB
throws (private browsing).

## Progressive disclosure — `src/lib/progressive.ts`

`localStorage["ff_session_count"]`, incremented once per completed session (called from
`session/[taskId]/page.tsx`). `MILESTONES`: `GARDEN_ICON=1, RESET_FIELD=3, FINISHING_PROMPT=5,
RHYTHM_LINK=10, PATTERN_INSIGHT=20` — matches the table in root `CLAUDE.md` exactly.
`hasUnlocked(n)` is the gate check used across pages.

## Timer — `src/workers/timer.worker.ts`

Dedicated Web Worker so the timer keeps ticking when the tab is backgrounded (`setInterval` in
the main thread throttles when hidden; the worker doesn't). Message protocol:

- **In**: `{type: "START", duration}` (minutes), `{type: "PAUSE"}`, `{type: "RESUME"}`
- **Out**: `{type: "TICK", elapsed, remaining}` (every 1s), `{type: "COMPLETE"}`

Tracks elapsed time via `performance.now()` deltas minus accumulated paused time, not a naive
countdown — resilient to `setInterval` drift. Instantiated in
`session/[taskId]/page.tsx` (`new Worker(...)`, `worker.postMessage(...)`), which also listens
for `visibilitychange` to reconcile UI state.

## PWA — `public/manifest.json` + `public/sw.js`

Manifest: standalone/portrait app, theme `#2E7D8A`, SVG icons. Service worker `ff-v1` precaches
the app shell at install (`/`, `/today`, `/break`, `/close`, `/close/done`, `/garden`,
`/rhythm`, `/onboarding` — **not** `/welcome` or `/session/[taskId]`, both likely intentional
since welcome is one-time and session is dynamic). Audio and `_next/static`/`/icons` are
cache-first but lazy — only cached the first time they're actually fetched, matched against the
`AUDIO_URLS` list. Navigation requests are network-first with cache fallback to `/`.

## Components — `src/components/`

- `PwaInit.tsx` — registers the service worker, shows a fixed offline banner via
  `navigator.onLine` + online/offline event listeners.
- `IdbBanner.tsx` — probes `getDB()` on mount; if it rejects, shows a dismissible banner warning
  that sessions won't persist (private browsing case).

## Things not yet built (as of this snapshot)

- No `/rhythm` or `/garden` empty-state beyond what's already coded (garden has a "ghost
  preview" state for zero sessions; rhythm's empty behavior wasn't separately audited here).
  No auth, no backend, no API routes — confirmed absent, matches CLAUDE.md V1 scope.
