# Session 13 — Nine-Item Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement 9 product changes across Focus & Flow: welcome screen, landing audio fix, new audio tracks, session task prominence, break screen improvements, today screen image, pomodoro strikethrough, and a complete garden v2 rebuild.

**Architecture:** All changes are isolated to individual files — no new dependencies, no schema migrations, no breaking changes to existing IDB stores. Garden is the only full rewrite; all others are surgical edits to single files.

**Tech Stack:** Next.js 14 App Router, React 19, TypeScript 5, Tailwind 4 (CSS vars in JSX only — never Tailwind classes), IndexedDB via `idb`, Web Audio API, inline SVG, `localStorage` for flags.

---

## Pre-Flight Manual Steps (do these BEFORE starting tasks)

These require file system operations outside the code:

**1. Copy today-header image:**
Copy `C:\Users\malan\OneDrive\Desktop\Chanchal's Vault\Projects\Focus and Flow\ChatGPT Image Jun 14, 2026, 03_51_03 PM.png`
→ `public/images/today-header.png` (create `public/images/` folder if needed)

**2. Process audio files with ffmpeg** (run from the vault Audio folder):
```bash
cd "C:\Users\malan\OneDrive\Desktop\Chanchal's Vault\Projects\Focus and Flow\Audio"
ffmpeg -i "Rain.mp3"           -t 90 -af "loudnorm=I=-14:TP=-1:LRA=7" -c:a libvorbis -q:a 4 rain.ogg
ffmpeg -i "Forest.mp3"         -t 90 -af "loudnorm=I=-14:TP=-1:LRA=7" -c:a libvorbis -q:a 4 forest.ogg
ffmpeg -i "Jazz.mp3"           -t 90 -af "loudnorm=I=-14:TP=-1:LRA=7" -c:a libvorbis -q:a 4 still-jazz.ogg
ffmpeg -i "Lofi.mp3"           -t 90 -af "loudnorm=I=-14:TP=-1:LRA=7" -c:a libvorbis -q:a 6 lofi.ogg
ffmpeg -i "Soothing Peppy.mp3" -t 90 -af "loudnorm=I=-14:TP=-1:LRA=7" -c:a libvorbis -q:a 4 quiet-momentum.ogg
```
Then copy the 5 `.ogg` files to `public/audio/` in the project.
Delete `public/audio/brown-noise.ogg` and `public/audio/cafe.ogg` if they exist.

---

## File Map

| File | Action | Task |
|---|---|---|
| `src/app/welcome/page.tsx` | Create | 1 |
| `src/app/page.tsx` | Modify | 1, 2 |
| `src/lib/audio.ts` | Modify | 3 |
| `src/app/session/[taskId]/page.tsx` | Modify | 3, 4 |
| `src/app/break/page.tsx` | Modify | 5 |
| `src/app/today/page.tsx` | Modify | 6, 7 |
| `src/lib/db.ts` | Modify | 7, 8 |
| `src/app/globals.css` | Modify | 8 |
| `src/lib/garden.ts` | Rewrite | 8 |
| `src/app/garden/page.tsx` | Rewrite | 8 |
| `public/images/today-header.png` | Manual copy | pre-flight |
| `public/audio/*.ogg` | Manual copy | pre-flight |

---

## Task 1: Welcome Screen + Routing Gate

**Files:**
- Create: `src/app/welcome/page.tsx`
- Modify: `src/app/page.tsx` (lines 47-50 — routing gate)

- [ ] **Step 1: Create welcome page**

Create `src/app/welcome/page.tsx` with this complete content:

```tsx
"use client";

import { useRouter } from "next/navigation";

export default function WelcomePage() {
  const router = useRouter();

  function handleStart() {
    localStorage.setItem("ff_welcomed", "1");
    router.push("/onboarding");
  }

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--ff-padding-screen)",
        background: [
          "radial-gradient(ellipse at 30% 20%, rgba(108, 184, 166, 0.13), transparent 55%)",
          "radial-gradient(ellipse at 72% 78%, rgba(91, 170, 180, 0.09), transparent 50%)",
          "var(--ff-bg)",
        ].join(", "),
      }}
    >
      <div
        style={{
          maxWidth: "340px",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--ff-space-12)",
        }}
      >
        <h1
          style={{
            fontFamily: "var(--ff-font-display)",
            fontSize: "48px",
            fontWeight: 300,
            letterSpacing: "-0.03em",
            lineHeight: 1.15,
            color: "var(--ff-ink)",
            margin: 0,
            textAlign: "center",
          }}
        >
          Focus & Flow
        </h1>

        <button
          onClick={handleStart}
          style={{
            width: "100%",
            maxWidth: "280px",
            padding: "13px 0",
            background: "var(--ff-ocean-600)",
            color: "var(--ff-white)",
            border: "none",
            borderRadius: "var(--ff-radius-pill)",
            fontFamily: "var(--ff-font-body)",
            fontSize: "14px",
            fontWeight: 500,
            letterSpacing: "0.01em",
            cursor: "pointer",
          }}
        >
          Get Started
        </button>
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Update routing gate in `src/app/page.tsx`**

Find the existing gate (around line 47):
```tsx
    if (!localStorage.getItem("ff_onboarded")) {
      router.replace("/onboarding");
      return;
    }
```

Replace with:
```tsx
    if (!localStorage.getItem("ff_onboarded")) {
      if (!localStorage.getItem("ff_welcomed")) {
        router.replace("/welcome");
      } else {
        router.replace("/onboarding");
      }
      return;
    }
```

- [ ] **Step 3: Verify**

1. Clear localStorage in DevTools (Application → Local Storage → Clear All)
2. Navigate to `/` — should land on `/welcome` showing "Focus & Flow" heading + Get Started button
3. Click Get Started — should land on `/onboarding`
4. Complete onboarding and verify flow continues normally to `/today`
5. Return to `/` — should skip welcome and go straight to `/today`

- [ ] **Step 4: Commit**
```bash
git add src/app/welcome/page.tsx src/app/page.tsx
git commit -m "feat: add welcome screen before onboarding"
```

---

## Task 2: Landing Page Typing Sound on First Visit

**Files:**
- Modify: `src/app/page.tsx`

**Root cause:** `AudioContext` starts `suspended` on first page load (browser policy). The typing animation starts 250ms after mount — before any user gesture — so `playKeyClick` hits `if (ctx.state !== "running") return` and all sounds are silently dropped. On return visits, the ctx is already `running` from prior navigation, so sound plays immediately.

**Fix:** Check ctx state on mount. If already running (return visit) → start typing immediately. If suspended (first visit) → show a subtle "Tap to begin" prompt; resume + start typing on first gesture.

- [ ] **Step 1: Rewrite the `useEffect` in `src/app/page.tsx`**

Replace the entire `useEffect` (lines 46-102) with:

```tsx
  useEffect(() => {
    if (!localStorage.getItem("ff_onboarded")) {
      router.replace(
        localStorage.getItem("ff_welcomed") ? "/onboarding" : "/welcome"
      );
      return;
    }

    try {
      audioCtxRef.current = getSharedAudioCtx();
    } catch { /* no audio — animation continues silently */ }

    function startTyping() {
      getOpeningMessage().then((msg) => {
        setShowCursor(true);
        let i = 0;

        const typeNext = () => {
          if (i >= msg.length) {
            setTimeout(() => {
              setShowCursor(false);
              setTimeout(() => setShowButton(true), 150);
            }, 500);
            return;
          }

          const char = msg[i];
          i++;
          setDisplayedText(msg.slice(0, i));

          if (audioCtxRef.current) {
            playKeyClick(audioCtxRef.current, char === " ");
          }

          const isPunct = ".,:;!?".includes(char);
          const delay = isPunct ? 140 : char === " " ? 65 : 38 + Math.random() * 22;
          setTimeout(typeNext, delay);
        };

        setTimeout(typeNext, 250);
      });
    }

    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state === "running") {
      // Return visit or no audio — start immediately
      startTyping();
    } else {
      // First visit — ctx is suspended, show tap gate
      setShowTapGate(true);

      const resume = () => {
        ctx.resume().then(() => {
          setShowTapGate(false);
          startTyping();
        }).catch(() => {
          setShowTapGate(false);
          startTyping();
        });
        document.removeEventListener("pointerdown", resume);
        document.removeEventListener("keydown", resume);
      };
      document.addEventListener("pointerdown", resume);
      document.addEventListener("keydown", resume);

      return () => {
        document.removeEventListener("pointerdown", resume);
        document.removeEventListener("keydown", resume);
      };
    }
  }, [router]);
```

- [ ] **Step 2: Add `showTapGate` state and update the routing guard**

Add to the state declarations (after `showButton`):
```tsx
  const [showTapGate, setShowTapGate] = useState(false);
```

Remove the routing guard from the old `useEffect` — it's now inside the new one above. (The gate from Task 1 is already handled at the top of the new effect.)

- [ ] **Step 3: Add tap gate UI to the JSX**

Inside the `<div>` that wraps the message and button, add below the cursor `<span>`:

```tsx
        {/* Tap gate — first visit only, disappears after first touch */}
        {showTapGate && (
          <p
            style={{
              fontFamily: "var(--ff-font-body)",
              fontSize: "11px",
              color: "var(--ff-ink-muted)",
              margin: "var(--ff-space-4) 0 0",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              animation: "ff-cursor-blink 1.4s step-end infinite",
            }}
          >
            Tap to begin
          </p>
        )}
```

- [ ] **Step 4: Verify**

1. Clear localStorage completely
2. Complete onboarding (so `ff_onboarded` is set, `ff_welcomed` is set)
3. Navigate to `/` — "Tap to begin" prompt should appear, no typing yet, no sound yet
4. Tap/click anywhere — typing starts WITH sound from character 1
5. Navigate away and return to `/` — typing starts immediately WITH sound, no tap gate

- [ ] **Step 5: Commit**
```bash
git add src/app/page.tsx
git commit -m "fix: landing page typing sound on first visit via AudioContext tap gate"
```

---

## Task 3: Audio Tracks Update (Still Jazz + Quiet Momentum)

**Files:**
- Modify: `src/lib/audio.ts`
- Modify: `src/app/session/[taskId]/page.tsx`

Assumes pre-flight audio processing is done and `public/audio/` contains: `rain.ogg`, `forest.ogg`, `lofi.ogg`, `still-jazz.ogg`, `quiet-momentum.ogg`. Brown noise and café OGGs are removed.

- [ ] **Step 1: Update `src/lib/audio.ts`**

Replace line 1:
```ts
const SOUNDS = ["rain", "lofi", "brown-noise", "cafe", "forest"] as const;
```
With:
```ts
const SOUNDS = ["rain", "lofi", "forest", "still-jazz", "quiet-momentum"] as const;
```

The `SoundName` type and `getLastSound` validator automatically update because they derive from `SOUNDS`.

- [ ] **Step 2: Update sound picker in `src/app/session/[taskId]/page.tsx`**

Replace the `SOUND_OPTIONS` array (lines 18-25):
```tsx
const SOUND_OPTIONS: { id: SoundName; label: string }[] = [
  { id: "rain",             label: "Rain" },
  { id: "forest",           label: "Forest" },
  { id: "lofi",             label: "Lo-Fi" },
  { id: "still-jazz",       label: "Still Jazz" },
  { id: "quiet-momentum",   label: "Quiet Momentum" },
  { id: "silence",          label: "Silence" },
];
```

- [ ] **Step 3: Verify**

1. Run `npm run dev`
2. Start a focus session
3. Click each sound pill — Rain, Forest, Lo-Fi, Still Jazz, Quiet Momentum, Silence
4. Each should load and loop without errors (check console)
5. Silence should stop audio gracefully
6. Confirm "Brown noise" and "Café" no longer appear

- [ ] **Step 4: Commit**
```bash
git add src/lib/audio.ts src/app/session/[taskId]/page.tsx
git commit -m "feat: add Still Jazz and Quiet Momentum sounds, remove brown noise and cafe"
```

---

## Task 4: Session Screen — Task Name Prominence

**Files:**
- Modify: `src/app/session/[taskId]/page.tsx`

- [ ] **Step 1: Update task name styles**

Find the task name `<p>` element (around line 246-257):
```tsx
      <p
        style={{
          fontFamily: "var(--ff-font-body)",
          fontSize: "14px",
          color: "var(--ff-ink-soft)",
          margin: "var(--ff-space-6) 0 0",
          textAlign: "center",
          maxWidth: "320px",
        }}
      >
        {taskName || "Free focus"}
      </p>
```

Replace with:
```tsx
      <p
        style={{
          fontFamily: "var(--ff-font-display)",
          fontSize: "22px",
          fontWeight: 300,
          letterSpacing: "-0.02em",
          lineHeight: 1.3,
          color: "var(--ff-ink)",
          margin: "var(--ff-space-6) 0 0",
          textAlign: "center",
          maxWidth: "320px",
        }}
      >
        {taskName || "Free focus"}
      </p>
```

- [ ] **Step 2: Verify**

Start a focus session with a task name. The task name at the top should be in Fraunces (serif), 22px, full ink — clearly the dominant text above the timer arc.

- [ ] **Step 3: Commit**
```bash
git add src/app/session/[taskId]/page.tsx
git commit -m "feat: make task name prominent on session screen"
```

---

## Task 5: Break Screen Improvements

**Files:**
- Modify: `src/app/break/page.tsx`

Three changes: (a) suggestion pills become selectable, (b) 5-minute in-app alert, (c) skip break text link.

- [ ] **Step 1: Add `selectedActivity` state and 5-min alert state**

After the existing state declarations (around line 33-37), add:
```tsx
  const [selectedActivity, setSelectedActivity] = useState<string | null>(null);
  const [showBreakAlert, setShowBreakAlert] = useState(false);
```

- [ ] **Step 2: Trigger alert at 5 minutes**

Add a new `useEffect` after the existing break timer effect:
```tsx
  useEffect(() => {
    if (breakSeconds === 300) {
      setShowBreakAlert(true);
    }
  }, [breakSeconds]);
```

- [ ] **Step 3: Replace suggestion pills with selectable buttons**

Find the suggestions grid (around lines 174-196):
```tsx
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "var(--ff-space-2)",
            width: "100%",
            maxWidth: "320px",
          }}
        >
          {SUGGESTIONS.map((s) => (
            <div
              key={s}
              style={{
                padding: "8px 12px",
                borderRadius: "var(--ff-radius-pill)",
                background: "var(--ff-stone-100)",
                color: "var(--ff-ink-muted)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "12px",
                textAlign: "center",
              }}
            >
              {s}
            </div>
          ))}
        </div>
```

Replace with:
```tsx
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "var(--ff-space-2)",
            width: "100%",
            maxWidth: "320px",
          }}
        >
          {SUGGESTIONS.map((s) => {
            const isSelected = selectedActivity === s;
            return (
              <button
                key={s}
                onClick={() => setSelectedActivity(isSelected ? null : s)}
                style={{
                  padding: "8px 12px",
                  borderRadius: "var(--ff-radius-pill)",
                  background: isSelected ? "var(--ff-ocean-100)" : "var(--ff-stone-100)",
                  color: isSelected ? "var(--ff-ocean-600)" : "var(--ff-ink-muted)",
                  border: `1px solid ${isSelected ? "var(--ff-ocean-400)" : "transparent"}`,
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "12px",
                  textAlign: "center",
                  cursor: "pointer",
                  minHeight: "44px",
                  transition: "background var(--ff-ease-micro), color var(--ff-ease-micro), border-color var(--ff-ease-micro)",
                }}
              >
                {s}
              </button>
            );
          })}
        </div>
```

- [ ] **Step 4: Update break timer display with alert state**

Find the break timer `<p>` (around line 199-208):
```tsx
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "32px",
            fontWeight: 300,
            color: "var(--ff-ink)",
            margin: 0,
            letterSpacing: "-0.02em",
          }}
        >
          {formatBreakTime(breakSeconds)}
        </p>
```

Replace with:
```tsx
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ff-space-2)" }}>
          <p
            style={{
              fontFamily: "var(--ff-font-body)",
              fontSize: "32px",
              fontWeight: 300,
              color: showBreakAlert ? "var(--ff-ocean-600)" : "var(--ff-ink)",
              margin: 0,
              letterSpacing: "-0.02em",
              transition: "color 400ms ease",
            }}
          >
            {formatBreakTime(breakSeconds)}
          </p>
          {showBreakAlert && (
            <p
              style={{
                fontFamily: "var(--ff-font-body)",
                fontSize: "13px",
                color: "var(--ff-ocean-600)",
                margin: 0,
                textAlign: "center",
                animation: "ff-fade-in 400ms ease both",
              }}
            >
              5 minutes. Time to go back.
            </p>
          )}
        </div>
```

- [ ] **Step 5: Add skip break link and update button label**

Find the bottom buttons section. Add a "Skip break" text link ABOVE the primary button, and rename "Back to focus" to "Another session":

```tsx
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--ff-space-3)",
          width: "100%",
          maxWidth: "320px",
          paddingBottom: "var(--ff-space-6)",
          opacity: isFirstSession ? (showFirstMsg ? 0 : 1) : 1,
          transition: isFirstSession ? "opacity 600ms ease" : "none",
        }}
      >
        {/* Skip break — subtle text link */}
        <button
          onClick={handleBackToFocus}
          style={{
            background: "none",
            border: "none",
            fontFamily: "var(--ff-font-body)",
            fontSize: "12px",
            color: "var(--ff-ink-muted)",
            cursor: "pointer",
            padding: "var(--ff-space-2) 0",
            minHeight: "44px",
            letterSpacing: "0.01em",
          }}
        >
          Skip break and start another session →
        </button>

        <button
          onClick={handleDoneForNow}
          style={{
            width: "100%",
            padding: "14px 0",
            background: "transparent",
            color: "var(--ff-ink-muted)",
            border: "1px solid var(--ff-ocean-100)",
            borderRadius: "var(--ff-radius-pill)",
            fontFamily: "var(--ff-font-body)",
            fontSize: "15px",
            cursor: "pointer",
            minHeight: "48px",
          }}
        >
          Done for now
        </button>
      </div>
```

Also add the `ff-fade-in` keyframe to the existing `<style>` block at the bottom of `BreakContent` if it isn't there:
```tsx
      <style>{`
        @keyframes breathe {
          0%, 100% { transform: scale(1); opacity: 0.8; }
          50%       { transform: scale(1.33); opacity: 1; }
        }
        @keyframes ff-fade-in {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
```

- [ ] **Step 6: Verify**

1. Complete a focus session to reach the break screen
2. Tap suggestion pills — they should highlight with ocean-100 bg and ocean-600 text; tap again to deselect
3. Wait 5 minutes (or temporarily set `breakSeconds === 5` in the effect for testing) — timer turns ocean-600, "5 minutes. Time to go back." fades in
4. "Skip break and start another session →" text link starts a new session immediately
5. "Done for now" goes to today screen

- [ ] **Step 7: Commit**
```bash
git add src/app/break/page.tsx
git commit -m "feat: break screen — selectable activities, 5-min alert, skip link"
```

---

## Task 6: Screen 1 — Header + Image Below Task List

**Files:**
- Modify: `src/app/today/page.tsx`
- Pre-flight: `public/images/today-header.png` must exist

- [ ] **Step 1: Add heading above date label**

Find the date label `<p>` (around line 142):
```tsx
      <p
        style={{
          fontFamily: "var(--ff-font-body)",
          fontSize: "11px",
          fontWeight: 500,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--ff-ink-muted)",
          margin: "0 0 var(--ff-space-6) 0",
        }}
      >
        {todayLabel}
      </p>
```

Replace with:
```tsx
      {/* Heading */}
      <h1
        style={{
          fontFamily: "var(--ff-font-display)",
          fontSize: "22px",
          fontWeight: 300,
          letterSpacing: "-0.02em",
          color: "var(--ff-ink)",
          margin: "0 0 var(--ff-space-2) 0",
        }}
      >
        Top three tasks for the day
      </h1>

      {/* Date label */}
      <p
        style={{
          fontFamily: "var(--ff-font-body)",
          fontSize: "11px",
          fontWeight: 500,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--ff-ink-muted)",
          margin: "0 0 var(--ff-space-6) 0",
        }}
      >
        {todayLabel}
      </p>
```

- [ ] **Step 2: Remove `flex: 1` from task cards container and add image below it**

Find the task cards `<div>` (around line 157):
```tsx
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--ff-gap-tasks)", flex: 1 }}>
```

Remove `flex: 1`:
```tsx
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--ff-gap-tasks)" }}>
```

Then find the spacer `<div>` below the task cards (around line 237):
```tsx
      <div style={{ height: "var(--ff-space-8)" }} />
```

Replace it with the image block:
```tsx
      {/* Today image — fills space between tasks and Start button */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "160px",
          borderRadius: "var(--ff-radius-md)",
          overflow: "hidden",
          margin: "var(--ff-space-6) 0",
        }}
      >
        <img
          src="/images/today-header.png"
          alt=""
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            display: "block",
          }}
        />
        {/* Light-mode fade — hidden in dark mode via CSS */}
        <div
          className="ff-today-image-fade"
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(to bottom, var(--ff-bg) 0%, transparent 45%)",
            pointerEvents: "none",
          }}
        />
      </div>
```

- [ ] **Step 3: Add dark mode CSS rule to `TodayStyles`**

Find the `TodayStyles` function at the bottom of `today/page.tsx`:
```tsx
function TodayStyles() {
  return (
    <style>{`
      .ff-primary-task::placeholder {
        font-size: 11px;
        font-style: italic;
        color: var(--ff-ink-muted);
        opacity: 0.7;
      }
    `}</style>
  );
}
```

Replace with:
```tsx
function TodayStyles() {
  return (
    <style>{`
      .ff-primary-task::placeholder {
        font-size: 11px;
        font-style: italic;
        color: var(--ff-ink-muted);
        opacity: 0.7;
      }
      @media (prefers-color-scheme: dark) {
        .ff-today-image-fade { opacity: 0; }
      }
      [data-theme="dark"] .ff-today-image-fade { opacity: 0; }
    `}</style>
  );
}
```

- [ ] **Step 4: Verify**

1. Open Screen 1 in light mode — image appears below the 3 task cards with a soft top fade blending into the background
2. Switch to dark mode (OS preference) — image shows raw with no fade overlay
3. Heading "Top three tasks for the day" appears above the date

- [ ] **Step 5: Commit**
```bash
git add src/app/today/page.tsx
git commit -m "feat: today screen — heading and mood image below task list"
```

---

## Task 7: Pomodoro Count Display + Task Strikethrough

**Files:**
- Modify: `src/lib/db.ts`
- Modify: `src/app/today/page.tsx`

- [ ] **Step 1: Add `completed` field to `DayTask` in `src/lib/db.ts`**

Find the `DayTask` interface (around line 23):
```ts
export interface DayTask {
  id: string;
  name: string;
  sessionCount: number;
}
```

Replace with:
```ts
export interface DayTask {
  id: string;
  name: string;
  sessionCount: number;
  completed?: boolean;
}
```

No IDB version bump needed — IDB stores full objects, adding an optional field just means older records return `undefined` for `completed` (which is falsy, correct default).

- [ ] **Step 2: Add `completed` to `TaskSlot` interface in `src/app/today/page.tsx`**

Find:
```tsx
interface TaskSlot {
  id: string;
  name: string;
  sessionCount: number;
}

function emptySlot(index: number): TaskSlot {
  return { id: `task-${index}-${Date.now()}`, name: "", sessionCount: 0 };
}
```

Replace with:
```tsx
interface TaskSlot {
  id: string;
  name: string;
  sessionCount: number;
  completed: boolean;
}

function emptySlot(index: number): TaskSlot {
  return { id: `task-${index}-${Date.now()}`, name: "", sessionCount: 0, completed: false };
}
```

- [ ] **Step 3: Update slot loading to read `completed` field**

Find the `merged` mapping inside the `load()` function (around line 61):
```tsx
      const merged: TaskSlot[] = [0, 1, 2].map((i) => {
        const todayTask = todayDay.tasks[i];
        const yesterdayTask = yesterdayDay?.tasks[i];

        if (todayTask) {
          return { id: todayTask.id, name: todayTask.name, sessionCount: todayTask.sessionCount };
        }
        if (yesterdayTask?.name) {
          return { id: `task-${i}-${Date.now() + i}`, name: yesterdayTask.name, sessionCount: 0 };
        }
        return emptySlot(i);
      });
```

Replace with:
```tsx
      const merged: TaskSlot[] = [0, 1, 2].map((i) => {
        const todayTask = todayDay.tasks[i];
        const yesterdayTask = yesterdayDay?.tasks[i];

        if (todayTask) {
          return {
            id: todayTask.id,
            name: todayTask.name,
            sessionCount: todayTask.sessionCount,
            completed: todayTask.completed ?? false,
          };
        }
        if (yesterdayTask?.name) {
          return { id: `task-${i}-${Date.now() + i}`, name: yesterdayTask.name, sessionCount: 0, completed: false };
        }
        return emptySlot(i);
      });
```

- [ ] **Step 4: Update IDB write to persist `completed`**

Find the `saveDay` call in the write-through effect (around line 91):
```tsx
      const updated: Day = {
        ...todayDay,
        tasks: slots.map((s): DayTask => ({ id: s.id, name: s.name, sessionCount: s.sessionCount })),
      };
```

Replace with:
```tsx
      const updated: Day = {
        ...todayDay,
        tasks: slots.map((s): DayTask => ({
          id: s.id,
          name: s.name,
          sessionCount: s.sessionCount,
          completed: s.completed,
        })),
      };
```

- [ ] **Step 5: Add `toggleComplete` function**

After the existing `handleCardClick` function, add:
```tsx
  function toggleComplete(index: number, e: React.MouseEvent) {
    e.stopPropagation(); // don't activate the card click
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, completed: !s.completed } : s))
    );
  }
```

- [ ] **Step 6: Update task card render — checkmark, strikethrough, session count label**

Replace the entire task card `<div>` (the one with `onClick={() => handleCardClick(i)}`) with:

```tsx
            <div
              onClick={() => handleCardClick(i)}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "var(--ff-padding-card)",
                background: isSelected ? "var(--ff-ocean-100)" : "var(--ff-surface)",
                border: `0.5px solid ${isSelected ? "var(--ff-ocean-400)" : "var(--ff-ocean-100)"}`,
                borderRadius: "var(--ff-radius-md)",
                gap: "var(--ff-space-3)",
                cursor: "text",
                transition: "border-color var(--ff-ease-micro), background var(--ff-ease-micro)",
                minHeight: "52px",
              }}
            >
              {/* Checkmark circle */}
              <button
                onClick={(e) => toggleComplete(i, e)}
                aria-label={slot.completed ? "Mark incomplete" : "Mark complete"}
                style={{
                  flexShrink: 0,
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  border: `1.5px solid ${slot.completed ? "var(--ff-ocean-400)" : "var(--ff-stone-200)"}`,
                  background: slot.completed ? "var(--ff-ocean-400)" : "transparent",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                  transition: "background var(--ff-ease-micro), border-color var(--ff-ease-micro)",
                  minWidth: "20px",
                }}
              >
                {slot.completed && (
                  <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                    <path
                      d="M1 4L3.5 6.5L9 1"
                      stroke="white"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>

              <input
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                value={slot.name}
                onChange={(e) => updateSlotName(i, e.target.value)}
                onFocus={() => setSelectedIndex(i)}
                placeholder={i === 0 ? "What's the most important thing today?" : ""}
                className={i === 0 ? "ff-primary-task" : undefined}
                style={{
                  flex: 1,
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "14px",
                  color: slot.completed ? "var(--ff-ink-muted)" : "var(--ff-ink)",
                  textDecoration: slot.completed ? "line-through" : "none",
                  minWidth: 0,
                  caretColor: "var(--ff-ocean-400)",
                  transition: "color var(--ff-ease-micro)",
                }}
              />

              {/* Session count + dots */}
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                {slot.sessionCount > 0 && (
                  <span
                    style={{
                      fontFamily: "var(--ff-font-body)",
                      fontSize: "10px",
                      color: "var(--ff-ink-muted)",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {slot.sessionCount}×
                  </span>
                )}
                <div style={{ display: "flex", gap: "4px" }}>
                  {Array.from({ length: Math.min(slot.sessionCount, MAX_DOTS) || MAX_DOTS }).map((_, d) => (
                    <div
                      key={d}
                      style={{
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        background:
                          d < slot.sessionCount
                            ? "var(--ff-ocean-400)"
                            : "var(--ff-ocean-100)",
                        transition: "background var(--ff-ease-micro)",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
```

- [ ] **Step 7: Verify**

1. Open Screen 1
2. Tap the circle button on the left of a task — circle fills ocean-400, checkmark appears, task name gets line-through and muted color
3. Tap again — reverts to incomplete
4. Complete a focus session — session count number `1×` appears, first dot fills
5. Count label shows real count even beyond 4 dots

- [ ] **Step 8: Commit**
```bash
git add src/lib/db.ts src/app/today/page.tsx
git commit -m "feat: task strikethrough and pomodoro session count display"
```

---

## Task 8: Garden v2 — Full Rebuild

This is the largest task. Three sub-steps: update db.ts, add CSS tokens, rewrite garden.ts, rewrite garden/page.tsx.

**Files:**
- Modify: `src/lib/db.ts`
- Modify: `src/app/globals.css`
- Rewrite: `src/lib/garden.ts`
- Rewrite: `src/app/garden/page.tsx`

### 8a: Update `db.ts` — GardenState returns session indices

- [ ] **Step 1: Update `GardenState` interface in `src/lib/db.ts`**

Find:
```ts
export interface GardenState {
  totalSessions: number;
  allThreeTaskDays: number;
  weeksWith1PlusSession: number;
  firstSessionDate: Date | null;
}
```

Replace with:
```ts
export interface GardenState {
  totalSessions: number;
  allThreeTaskDaySessionIndices: number[];
  weeksWith1PlusSession: number;
  firstSessionDate: Date | null;
}
```

- [ ] **Step 2: Update `getGardenState()` to compute session indices**

Find the `getGardenState` function and replace the entire body:

```ts
export async function getGardenState(): Promise<GardenState> {
  const [sessions, db] = await Promise.all([getAllSessions(), getDB()]);

  const completed = sessions.filter((s) => s.completed);

  if (completed.length === 0) {
    return {
      totalSessions: 0,
      allThreeTaskDaySessionIndices: [],
      weeksWith1PlusSession: 0,
      firstSessionDate: null,
    };
  }

  const firstSessionDate = new Date(
    Math.min(...completed.map((s) => s.startTime))
  );

  const weekSet = new Set(
    completed.map((s) => getWeekMonday(new Date(s.startTime)))
  );

  // Build map: dateStr → whether all 3 tasks were touched that day
  const allDays = await db.getAll("days");
  const allThreeDayMap = new Map<string, boolean>();
  allDays.forEach((d) => {
    allThreeDayMap.set(
      d.date,
      d.tasks.length === 3 && d.tasks.every((t) => t.sessionCount >= 1)
    );
  });

  // Sort sessions by startTime, assign 1-based indices
  const sorted = [...completed].sort((a, b) => a.startTime - b.startTime);
  const allThreeTaskDaySessionIndices = sorted
    .map((s, i) => {
      const dateStr = new Date(s.startTime).toISOString().split("T")[0];
      return allThreeDayMap.get(dateStr) ? i + 1 : null;
    })
    .filter((v): v is number => v !== null);

  return {
    totalSessions: completed.length,
    allThreeTaskDaySessionIndices,
    weeksWith1PlusSession: weekSet.size,
    firstSessionDate,
  };
}
```

- [ ] **Step 3: Commit db.ts**
```bash
git add src/lib/db.ts
git commit -m "refactor: getGardenState returns allThreeTaskDaySessionIndices for garden v2"
```

### 8b: Add Bloom CSS tokens

- [ ] **Step 4: Add Bloom ramp to `src/app/globals.css`**

Add after the Stone ramp section (after line ~31, before the light mode tokens):
```css
  /* Bloom — Garden flower variety only (not used in app UI) */
  --ff-bloom-blush-100:    #F6E4E6;
  --ff-bloom-blush-400:    #D98FA0;
  --ff-bloom-blush-600:    #B85F73;

  --ff-bloom-cream-100:    #FBF6EC;
  --ff-bloom-cream-400:    #E8D9B8;
  --ff-bloom-cream-600:    #C9B383;

  --ff-bloom-lavender-100: #ECE6F4;
  --ff-bloom-lavender-400: #B6A4D1;
  --ff-bloom-lavender-600: #8B76AD;
```

- [ ] **Step 5: Commit globals.css**
```bash
git add src/app/globals.css
git commit -m "feat: add Bloom colour tokens for garden v2"
```

### 8c: Rewrite `src/lib/garden.ts`

- [ ] **Step 6: Replace entire `src/lib/garden.ts` with:**

```ts
// src/lib/garden.ts

export type Species = "daisy" | "tulip" | "pompom" | "spike";

export interface ToneConfig {
  name: string;
  gradTop: string;
  gradBottom: string;
  outline: string;
  outline400: string;
}

export const FLOWER_TONES: ToneConfig[] = [
  { name: "ocean",    gradTop: "#D6ECEF", gradBottom: "#5BAAB4", outline: "#2E7D8A",  outline400: "#5BAAB4" },
  { name: "mist",     gradTop: "#F4F8F6", gradBottom: "#B0D9CC", outline: "#3A8B7A",  outline400: "#6BB8A6" },
  { name: "sage",     gradTop: "#EAECE8", gradBottom: "#9BA59A", outline: "#6B8280",  outline400: "#9BA59A" },
  { name: "blush",    gradTop: "#F6E4E6", gradBottom: "#D98FA0", outline: "#B85F73",  outline400: "#D98FA0" },
  { name: "cream",    gradTop: "#FBF6EC", gradBottom: "#E8D9B8", outline: "#C9B383",  outline400: "#E8D9B8" },
  { name: "lavender", gradTop: "#ECE6F4", gradBottom: "#B6A4D1", outline: "#8B76AD",  outline400: "#B6A4D1" },
];

export interface FlowerSlot {
  x: number;
  y: number;
  scale: number;
}

export interface GrassSlot {
  x: number;
  y: number;
  height: number;
  tone: string;
}

export interface FlowerRenderData {
  x: number;
  y: number;
  scale: number;
  species: Species;
  tone: ToneConfig;
}

export interface CompanionRenderData {
  x: number;
  y: number;
  scale: number;
  species: Species;
  tone: ToneConfig;
}

export interface TreeConfig {
  x: number;
  trunkH: number;
  canopyRx: number;
}

export interface GardenRenderData {
  flowers: FlowerRenderData[];
  grass: GrassSlot[];
  companions: CompanionRenderData[];
  trees: TreeConfig[];
  showGhostPreview: boolean;
}

// Mulberry32 — fast, seeded, deterministic PRNG
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dateToSeed(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

function generateFlowerSlots(seed: number): FlowerSlot[] {
  const rnd = mulberry32(seed);
  const rows = [
    { y0: 172, y1: 194, s0: 0.42, s1: 0.55, count: 16 },
    { y0: 206, y1: 232, s0: 0.58, s1: 0.75, count: 16 },
    { y0: 242, y1: 276, s0: 0.80, s1: 1.00, count: 16 },
    { y0: 284, y1: 332, s0: 1.05, s1: 1.35, count: 16 },
  ];
  const slots: FlowerSlot[] = [];
  rows.forEach((row) => {
    for (let i = 0; i < row.count; i++) {
      slots.push({
        x: 12 + 656 * ((i + rnd() * 0.7) / row.count),
        y: row.y0 + rnd() * (row.y1 - row.y0),
        scale: row.s0 + rnd() * (row.s1 - row.s0),
      });
    }
  });
  return slots;
}

function generateGrassSlots(seed: number): GrassSlot[] {
  const rnd = mulberry32(seed + 1);
  const tones = ["#3A8B7A", "#5BAAB4", "#6B8280"];
  return Array.from({ length: 60 }, (_, i) => ({
    x: 8 + 664 * ((i + rnd() * 0.8) / 60),
    y: 270 + rnd() * 70,
    height: 15 + rnd() * 20,
    tone: tones[Math.floor(rnd() * 3)],
  }));
}

function visibleFlowerCount(n: number): number {
  return Math.min(Math.ceil(Math.sqrt(4.096 * n)), 64);
}

function visibleGrassCount(n: number): number {
  return Math.min(Math.floor(n / 16), 60);
}

function visibleCompanionCount(n: number): number {
  if (n <= 1000) return 0;
  return Math.min(Math.floor((n - 1000) / 10), 64);
}

function getSpecies(
  slotIndex: number,
  allThreeIndices: number[]
): Species {
  if (slotIndex === 0) return "daisy";
  if (allThreeIndices.includes(slotIndex + 1)) return "daisy";
  const cycle: Species[] = ["tulip", "pompom", "spike"];
  return cycle[slotIndex % 3];
}

function getTreeConfigs(weeks: number, total: number): TreeConfig[] {
  const trees: TreeConfig[] = [];
  if (weeks >= 1) {
    let trunkH = 70, canopyRx = 18;
    if (total >= 30)   { trunkH = 100; canopyRx = 26; }
    if (total >= 1000) { trunkH = 120; canopyRx = 32; }
    trees.push({ x: 45, trunkH, canopyRx });
  }
  if (total >= 30) {
    let trunkH = 70, canopyRx = 18;
    if (total >= 100)  { trunkH = 90; canopyRx = 22; }
    if (total >= 1000) { trunkH = 100; canopyRx = 26; }
    trees.push({ x: 630, trunkH, canopyRx });
  }
  return trees;
}

export function buildGardenRenderData(
  totalSessions: number,
  firstSessionDate: Date | null,
  allThreeTaskDaySessionIndices: number[],
  weeksWith1PlusSession: number
): GardenRenderData {
  if (!firstSessionDate || totalSessions === 0) {
    return { flowers: [], grass: [], companions: [], trees: [], showGhostPreview: true };
  }

  const seed = dateToSeed(firstSessionDate);

  const allFlowerSlots = generateFlowerSlots(seed);
  const allGrassSlots  = generateGrassSlots(seed);

  // Pre-generate colour indices for flowers (seed+3) and companions (seed+2)
  const flowerColorRnd    = mulberry32(seed + 3);
  const flowerColorValues = Array.from({ length: 64 }, () => flowerColorRnd());
  const compColorRnd      = mulberry32(seed + 2);
  const compColorValues   = Array.from({ length: 64 }, () => compColorRnd());
  const compSpecies: Species[] = ["tulip", "pompom", "daisy", "spike"];

  const fCount = visibleFlowerCount(totalSessions);
  const gCount = visibleGrassCount(totalSessions);
  const cCount = visibleCompanionCount(totalSessions);

  // Origin flower override (slot 0): fixed position + scale, always daisy
  const ORIGIN: FlowerSlot = { x: 340, y: 345, scale: 1.6 };

  const flowers: FlowerRenderData[] = allFlowerSlots.slice(0, fCount).map((slot, i) => ({
    x:       i === 0 ? ORIGIN.x : slot.x,
    y:       i === 0 ? ORIGIN.y : slot.y,
    scale:   i === 0 ? ORIGIN.scale : slot.scale,
    species: getSpecies(i, allThreeTaskDaySessionIndices),
    tone:    FLOWER_TONES[Math.floor(flowerColorValues[i] * FLOWER_TONES.length)],
  }));

  const grass = allGrassSlots.slice(0, gCount);

  const companions: CompanionRenderData[] = allFlowerSlots
    .slice(0, cCount)
    .map((f, i) => ({
      x:       f.x + 12,
      y:       f.y + 6,
      scale:   f.scale * 0.5,
      species: compSpecies[i % 4],
      tone:    FLOWER_TONES[Math.floor(compColorValues[i] * FLOWER_TONES.length)],
    }));

  const trees = getTreeConfigs(weeksWith1PlusSession, totalSessions);

  return { flowers, grass, companions, trees, showGhostPreview: false };
}

export function hasSeenGardenPreview(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("ff_garden_preview_seen") === "1";
}

export function markGardenPreviewSeen(): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("ff_garden_preview_seen", "1");
  }
}
```

- [ ] **Step 7: Commit garden.ts**
```bash
git add src/lib/garden.ts
git commit -m "feat: garden.ts v2 — PRNG slot generator, 6 tones, species logic, tree milestones"
```

### 8d: Rewrite `src/app/garden/page.tsx`

- [ ] **Step 8: Replace entire `src/app/garden/page.tsx` with:**

```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGardenState } from "@/lib/db";
import {
  buildGardenRenderData,
  hasSeenGardenPreview,
  markGardenPreviewSeen,
  GardenRenderData,
  FlowerRenderData,
  CompanionRenderData,
  ToneConfig,
  TreeConfig,
  GrassSlot,
  Species,
} from "@/lib/garden";

export default function GardenPage() {
  const router = useRouter();
  const [data, setData] = useState<GardenRenderData | null>(null);
  const [ghostVisible, setGhostVisible] = useState(false);

  useEffect(() => {
    getGardenState().then((state) => {
      const seen = hasSeenGardenPreview();
      const renderData = buildGardenRenderData(
        state.totalSessions,
        state.firstSessionDate,
        state.allThreeTaskDaySessionIndices,
        state.weeksWith1PlusSession
      );
      setData(renderData);

      if (!seen) {
        setGhostVisible(true);
        markGardenPreviewSeen();
      }
    });
  }, []);

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: "var(--ff-bg)",
        padding: "var(--ff-padding-screen)",
        maxWidth: "480px",
        margin: "0 auto",
        width: "100%",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--ff-space-3)",
          marginBottom: "var(--ff-space-6)",
        }}
      >
        <button
          onClick={() => router.back()}
          aria-label="Back"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "8px",
            minHeight: "44px",
            minWidth: "44px",
            display: "flex",
            alignItems: "center",
            color: "var(--ff-ink-muted)",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M12 4L6 10L12 16" />
          </svg>
        </button>
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "14px",
            color: "var(--ff-ink-soft)",
            margin: 0,
          }}
        >
          Focus Garden
        </p>
      </div>

      {/* Garden SVG */}
      <div style={{ width: "100%", flex: 1, display: "flex", alignItems: "flex-start" }}>
        <svg
          viewBox="0 0 680 380"
          style={{ width: "100%", height: "auto", borderRadius: "var(--ff-radius-md)", overflow: "hidden" }}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Gradient: sky */}
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F0F7F8" />
              <stop offset="100%" stopColor="#D6ECEF" />
            </linearGradient>
            {/* Gradient: field/ground */}
            <linearGradient id="fieldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCF0EA" />
              <stop offset="100%" stopColor="#6BB8A6" />
            </linearGradient>
            {/* Gradient: leaf */}
            <linearGradient id="leafGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCF0EA" />
              <stop offset="100%" stopColor="#6BB8A6" />
            </linearGradient>
            {/* Gradient: tree canopy */}
            <linearGradient id="canopyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCF0EA" />
              <stop offset="100%" stopColor="#B0D9CC" />
            </linearGradient>
            {/* Flower tone gradients */}
            {["ocean","mist","sage","blush","cream","lavender"].map((name, i) => {
              const tops    = ["#D6ECEF","#F4F8F6","#EAECE8","#F6E4E6","#FBF6EC","#ECE6F4"];
              const bottoms = ["#5BAAB4","#B0D9CC","#9BA59A","#D98FA0","#E8D9B8","#B6A4D1"];
              return (
                <linearGradient key={name} id={`petal-${name}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tops[i]} />
                  <stop offset="100%" stopColor={bottoms[i]} />
                </linearGradient>
              );
            })}
            {/* Grain noise filter */}
            <filter id="grain" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
              <feColorMatrix in="noise" type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.05 0" />
            </filter>
          </defs>

          {/* 1. Sky wash */}
          <rect x="0" y="0" width="680" height="171" fill="url(#skyGrad)" />

          {/* 2. Field/ground — wavy top edge */}
          <path
            d="M0,165 C80,155 160,175 240,162 C320,149 400,170 480,160 C560,150 640,168 680,158 L680,380 L0,380 Z"
            fill="url(#fieldGrad)"
          />

          {/* 3. Trees (behind flowers) */}
          {data?.trees.map((tree, i) => (
            <TreeSVG key={i} tree={tree} />
          ))}

          {/* 4. Grass tufts */}
          {data?.grass.map((g, i) => (
            <GrassTuft key={i} slot={g} />
          ))}

          {/* 5. Flowers — back to front (already sorted by y in slot generator) */}
          {data?.flowers.map((f, i) => (
            <FlowerSVG key={i} flower={f} />
          ))}

          {/* 5b. Companion blooms */}
          {data?.companions.map((c, i) => (
            <CompanionSVG key={i} companion={c} />
          ))}

          {/* Ghost preview — first visit, no sessions yet */}
          {ghostVisible && (
            <GhostDaisy />
          )}

          {/* 6. Grain overlay — must be last */}
          <rect x="0" y="0" width="680" height="380" filter="url(#grain)" />
        </svg>
      </div>

      {/* Ghost caption */}
      {ghostVisible && (
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "13px",
            color: "var(--ff-ink-muted)",
            textAlign: "center",
            marginTop: "var(--ff-space-4)",
            fontStyle: "italic",
          }}
        >
          This is where things grow.
        </p>
      )}

      {/* Session count caption */}
      {data && data.flowers.length > 0 && (
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "11px",
            color: "var(--ff-ink-muted)",
            textAlign: "center",
            marginTop: "var(--ff-space-4)",
            letterSpacing: "0.04em",
          }}
        >
          {data.flowers.length} {data.flowers.length === 1 ? "session" : "sessions"} grown
        </p>
      )}
    </main>
  );
}

// ─── Tree ───────────────────────────────────────────────────────────────────

function TreeSVG({ tree }: { tree: TreeConfig }) {
  const { x, trunkH, canopyRx } = tree;
  const groundY = 170;
  const trunkTop = groundY - trunkH;
  const trunkW = Math.round(canopyRx * 0.22);

  return (
    <g>
      {/* Trunk */}
      <rect
        x={x - trunkW / 2}
        y={trunkTop}
        width={trunkW}
        height={trunkH}
        rx="3"
        fill="#9BA59A"
        stroke="#6B8280"
        strokeWidth="1"
      />
      {/* Three overlapping canopy ellipses */}
      {[0, -canopyRx * 0.5, canopyRx * 0.5].map((dx, i) => (
        <ellipse
          key={i}
          cx={x + dx * 0.4}
          cy={trunkTop + canopyRx * 0.3 - i * canopyRx * 0.15}
          rx={canopyRx - i * 3}
          ry={Math.round((canopyRx - i * 3) * 0.8)}
          fill="url(#canopyGrad)"
          stroke="#3A8B7A"
          strokeWidth="1"
        />
      ))}
    </g>
  );
}

// ─── Grass tuft ─────────────────────────────────────────────────────────────

function GrassTuft({ slot }: { slot: GrassSlot }) {
  const { x, y, height: h, tone } = slot;
  return (
    <g>
      <path
        d={`M${x},${y} C${x - 3},${y - h * 0.6} ${x + 2},${y - h * 0.4} ${x},${y - h}`}
        fill="none"
        stroke={tone}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d={`M${x + 4},${y + 2} C${x + 1},${y - h * 0.5 + 2} ${x + 6},${y - h * 0.3 + 2} ${x + 5},${y - h * 0.85 + 2}`}
        fill="none"
        stroke={tone}
        strokeWidth="1"
        strokeLinecap="round"
      />
    </g>
  );
}

// ─── Flower dispatcher ───────────────────────────────────────────────────────

function FlowerSVG({ flower }: { flower: FlowerRenderData }) {
  const { x, y, scale, species, tone } = flower;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${scale})`}>
        <Stem groundOffset={0} />
        <Leaves />
        <FlowerHead species={species} tone={tone} />
      </g>
    </g>
  );
}

function CompanionSVG({ companion }: { companion: CompanionRenderData }) {
  const { x, y, scale, species, tone } = companion;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${scale})`}>
        <Stem groundOffset={0} />
        <FlowerHead species={species} tone={tone} />
      </g>
    </g>
  );
}

function Stem({ groundOffset }: { groundOffset: number }) {
  return (
    <line
      x1="0" y1={groundOffset}
      x2="0" y2="-30"
      stroke="#3A8B7A"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  );
}

function Leaves() {
  return (
    <g>
      <path
        d="M0,0 C-22,-16 -44,-10 -40,12 C-30,24 -10,22 -18,8 C-8,18 6,10 0,0 Z"
        fill="url(#leafGrad)"
        stroke="#3A8B7A"
        strokeWidth="1"
        transform="translate(0,-10) scale(0.5)"
      />
      <path
        d="M0,0 C-22,-16 -44,-10 -40,12 C-30,24 -10,22 -18,8 C-8,18 6,10 0,0 Z"
        fill="url(#leafGrad)"
        stroke="#3A8B7A"
        strokeWidth="1"
        transform="translate(0,-10) scale(-0.5,0.5)"
      />
    </g>
  );
}

function FlowerHead({ species, tone }: { species: Species; tone: ToneConfig }) {
  const gradId = `petal-${tone.name}`;
  switch (species) {
    case "daisy":   return <Daisy gradId={gradId} tone={tone} />;
    case "tulip":   return <Tulip gradId={gradId} tone={tone} />;
    case "pompom":  return <Pompom gradId={gradId} tone={tone} />;
    case "spike":   return <Spike gradId={gradId} tone={tone} />;
  }
}

// ─── Tulip ───────────────────────────────────────────────────────────────────

function Tulip({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  return (
    <path
      d="M -8,0 C -10,-9 -8,-20 0,-22 C 8,-20 10,-9 8,0 C 5,-3 -5,-3 -8,0 Z"
      fill={`url(#${gradId})`}
      stroke={tone.outline}
      strokeWidth="1"
      transform="translate(0,-30)"
    />
  );
}

// ─── Daisy ───────────────────────────────────────────────────────────────────

function Daisy({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g transform="translate(0,-47)">
      {angles.map((a) => (
        <ellipse
          key={a}
          transform={`rotate(${a})`}
          cx="0" cy="-17" rx="4" ry="16"
          fill={`url(#${gradId})`}
          stroke={tone.outline}
          strokeWidth="1"
        />
      ))}
      <circle r="8" fill={tone.outline400} stroke={tone.outline} strokeWidth="1" />
    </g>
  );
}

// ─── Pom-pom ─────────────────────────────────────────────────────────────────

function Pompom({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  return (
    <g transform="translate(0,-52)">
      <circle cx="0"   cy="-12" r="9" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="-10" cy="-5"  r="8" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="10"  cy="-5"  r="8" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="-7"  cy="-18" r="7" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="7"   cy="-18" r="7" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="0"   cy="-22" r="6" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="0"   cy="-8"  r="6" fill={tone.outline400}   stroke={tone.outline} strokeWidth="1" />
    </g>
  );
}

// ─── Spike cluster ───────────────────────────────────────────────────────────

function Spike({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  return (
    <g transform="translate(0,-30)">
      <ellipse cx="2"  cy="-22" rx="7"   ry="9"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="-2" cy="-38" rx="6.5" ry="8.5" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="2"  cy="-53" rx="6"   ry="8"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="-1" cy="-66" rx="5"   ry="7"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="1"  cy="-77" rx="4"   ry="6"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
    </g>
  );
}

// ─── Ghost preview (first visit, no sessions) ────────────────────────────────

function GhostDaisy() {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g transform="translate(340, 345)" opacity="0.2">
      <g transform="scale(1.6)">
        <line x1="0" y1="0" x2="0" y2="-30" stroke="#3A8B7A" strokeWidth="1.8" strokeLinecap="round" />
        <g transform="translate(0,-47)">
          {angles.map((a) => (
            <ellipse
              key={a}
              transform={`rotate(${a})`}
              cx="0" cy="-17" rx="4" ry="16"
              fill="none"
              stroke="#D98FA0"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}
          <circle r="8" fill="none" stroke="#D98FA0" strokeWidth="1" strokeDasharray="3 3" />
        </g>
      </g>
    </g>
  );
}
```

- [ ] **Step 9: Commit garden/page.tsx**
```bash
git add src/app/garden/page.tsx
git commit -m "feat: garden page v2 — SVG wildflower field, procedural generation, grain overlay"
```

### 8e: Verify Garden

- [ ] **Step 10: Full garden verification**

1. Clear localStorage (`ff_garden_preview_seen` key)
2. Navigate to `/garden` — ghost daisy outline at center-bottom, caption "This is where things grow."
3. Navigate away and back — ghost is gone (flag set), just empty ground
4. Complete 1 session — navigate to garden — 3 flowers appear (from `visibleFlowerCount(1) = ceil(sqrt(4.096)) = 3`)
5. Slot 0 flower should be a Daisy at x=340, y=345, visibly larger than others
6. Check that flowers appear in front-to-back order (front row overlaps back row)
7. After 7+ unique weeks with sessions, T1 tree appears at far left
8. After 30 sessions, T2 tree appears at far right

- [ ] **Step 11: Final commit**
```bash
git add -A
git commit -m "feat: garden v2 complete — all 9 session-13 changes implemented"
```

---

## Post-Implementation Vercel Deploy

1. Push to GitHub: `git push origin main`
2. Vercel will auto-deploy
3. Verify build is clean (no prerender errors)
4. Test full loop on phone: Welcome → Onboarding → Today → Session → Break → Today → Garden
5. Confirm audio plays on iOS Safari (requires user gesture — tap gate handles this)
6. Confirm dark mode image on Screen 1 shows no fade overlay
