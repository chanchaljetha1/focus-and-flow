# Addendum Specs Batch — Implementation Plan (2026-07-04)

Sources (in Vault): `FocusFlow_TimerBreak_Fixes_Spec_v1.md` + `FocusFlow_Screen2_FocusGlass_Spec_v1.md`.
Verified against source at CODE_MAP snapshot `e1064ce`.

## Tasks

### 1. Fix 1 — Daily task reset — `src/app/today/page.tsx`
- [ ] Remove the yesterday pre-fill merge (drop `getDay(dateKey(1))` + `yesterdayTask?.name` branch). New day = empty slots. Today's own record still loads as-is (mid-day reload safe). Historical Sessions untouched.

### 2. Fix 4 — Resume via Start Focusing — `src/app/today/page.tsx`
- [ ] `handleStartFocusing`: if a same-day, not-completed suspended session matches the target slot+taskId, route through `?resume=1` instead of a fresh start. (The "session is waiting" link already resumes correctly; this closes the other entry point per spec's audit clause.)

### 3. Fix 2 — Pause / Task-complete button colors — `src/app/session/[taskId]/page.tsx`
- [ ] Task complete: filled `--ff-mist-600` (#3A8B7A), white text, pill, inline check icon (left, 7px gap).
- [ ] Pause: transparent, `--ff-ocean-600` text, 1.5px `--ff-ocean-600` border, pill, inline pause icon. Dark mode handled by existing ocean-600 override (#4A9BA6).

### 4. FocusGlass redesign — `src/app/session/[taskId]/page.tsx`
- [ ] Replace circular arc SVG with a filling glass (`FocusGlass` component). Fill rises with elapsed/total (98% buffer = full). Digits still count down (remaining).
- [ ] Drink by duration: 15=espresso (dark body, thin crema line), 25=cappuccino (foam cap band), 50=cold coffee (marbled streaks + ice + condensation). Shared tapered/footed silhouette scaled to height.
- [ ] Steam wisps (espresso/cappuccino) / condensation (cold coffee) fade in at 80% fill, gentle 4-6s sway.
- [ ] Seeded per session (startWallTime) so marbling/ice never identical. Remove `CIRCUMFERENCE`/`dashOffset`.

### 5. Fix 3 — Break screen layout + break-length buttons — `src/app/break/page.tsx`
- [ ] 5/15-minute buttons placed directly under "Take a real break.", above the breathing animation, in all variants. 5-min: `--ff-ocean-200` bg / `--ff-ocean-800` text. 15-min: `--ff-ocean-600` bg / white text. Both pills.
- [ ] Behavior: tap sets a soft target + timer keeps counting up; chime fires once at chosen length (5→quick, 15→long); no selection = no chime. Remove fixed 300/900 auto-chime and the "Time to go back" message/color change (new spec: no message, no color change, no failure state).
- [ ] Breathing animation design/timing unchanged — only repositioned below the buttons.

## Verification
- [ ] `npm run build` passes (typecheck).
- [ ] Dev + Chrome: new-day empty slots; resume from Start Focusing keeps remaining; glass fills per drink; break buttons styled + chime at chosen mark only.
