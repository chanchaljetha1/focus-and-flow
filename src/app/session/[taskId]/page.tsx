"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { addSession, getTodayDay, saveDay, Interruption } from "@/lib/db";
import { incrementSessionCount, getSessionCount } from "@/lib/progressive";
import {
  playLoop,
  stopLoop,
  playCompletionSound,
  initAudio,
  getLastSound,
  SoundName,
} from "@/lib/audio";

const SUSPENDED_KEY = "ff_suspended";

interface SuspendedSession {
  taskId: string;
  taskName: string;
  slot: number;
  durationMin: number;
  elapsedMs: number;
  interruptions: { leftAt: number; returnedAt: number }[];
  sound: string;
  date: string; // YYYY-MM-DD
}

function readSuspended(): SuspendedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SUSPENDED_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SuspendedSession;
  } catch {
    return null;
  }
}

const VALID_DURATIONS = [15, 25, 50];

const SOUND_OPTIONS: { id: SoundName; label: string }[] = [
  { id: "rain",             label: "Rain" },
  { id: "forest",           label: "Forest" },
  { id: "lofi",             label: "Lo-Fi" },
  { id: "still-jazz",       label: "Still Jazz" },
  { id: "quiet-momentum",   label: "Quiet Momentum" },
  { id: "silence",          label: "Silence" },
];

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}


function SessionContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const taskId = typeof params.taskId === "string" ? params.taskId : "free";
  const taskName = searchParams.get("name") ?? "";
  const slotIndex = parseInt(searchParams.get("slot") ?? "-1", 10);
  const resumeFlag = searchParams.get("resume") === "1";

  // Lazily read any suspended session once, on first render only.
  const [suspendedInit] = useState<SuspendedSession | null>(() =>
    resumeFlag ? readSuspended() : null
  );

  const durParam = parseInt(searchParams.get("dur") ?? "25", 10);
  const validDur = VALID_DURATIONS.includes(durParam) ? durParam : 25;
  // A resumed session's localStorage record is the more specific/authoritative
  // source if it ever disagrees with the URL's dur param.
  const totalDuration = suspendedInit?.durationMin ?? validDur;
  const totalDurationMs = totalDuration * 60 * 1000;
  const elapsedOffsetMs = suspendedInit?.elapsedMs ?? 0;

  const workerRef = useRef<Worker | null>(null);
  const startWallTime = useRef<number>(Date.now());
  const interruptionsRef = useRef<Interruption[]>(suspendedInit?.interruptions ?? []);
  const leftAtRef = useRef<number | null>(null);
  const sessionSavedRef = useRef(false);

  const [remaining, setRemaining] = useState(totalDurationMs - elapsedOffsetMs);
  const [elapsed, setElapsed] = useState(elapsedOffsetMs);
  const [isPaused, setIsPaused] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [showGarden, setShowGarden] = useState(false);
  const [sound, setSound] = useState<SoundName>(
    (suspendedInit?.sound as SoundName) ?? "quiet-momentum"
  );
  const [sessionNumber, setSessionNumber] = useState<number | null>(null);

  // The glass fills as the session progresses — it tells the *feeling* story
  // (accumulation) while the digits tell the *fact* story (time remaining).
  // Reads "full" a beat before the timer hits zero (98% buffer) so it never
  // clips awkwardly at completion. On a resumed session, `elapsed` already
  // carries the offset, so the glass picks up partially full rather than empty.
  const fillRatio = isComplete
    ? 1
    : Math.min(elapsed / (totalDurationMs * 0.98), 1);

  const drink = drinkForDuration(totalDuration);
  // Seed marbling/ice so no two sessions render identically (stable per mount).
  const [glassSeed] = useState<number>(() =>
    Math.floor((suspendedInit?.elapsedMs ?? 0) + Date.now())
  );

  const saveSessionAndAdvance = useCallback(
    async (finalElapsed: number, markTaskComplete = false) => {
      if (sessionSavedRef.current) return;
      sessionSavedRef.current = true;

      const interruptions = interruptionsRef.current;
      const interruptedMs = interruptions.reduce(
        (acc, i) => acc + (i.returnedAt - i.leftAt),
        0
      );
      const actualFocusTime = Math.round((finalElapsed - interruptedMs) / 1000 / 60);

      await addSession({
        taskName,
        taskId,
        startTime: startWallTime.current,
        endTime: Date.now(),
        plannedDuration: totalDuration,
        actualFocusTime,
        interruptions,
        soundUsed: sound,
        completed: true,
      });

      incrementSessionCount();

      // Update today's session dot for this task slot
      if (slotIndex >= 0) {
        const today = await getTodayDay();
        const updatedTasks = today.tasks.map((t, i) =>
          i === slotIndex
            ? {
                ...t,
                sessionCount: t.sessionCount + 1,
                ...(markTaskComplete ? { completed: true } : {}),
              }
            : t
        );
        await saveDay({ ...today, tasks: updatedTasks, sessionCount: today.sessionCount + 1 });
      }
    },
    [taskId, taskName, totalDuration, slotIndex, sound]
  );

  // Session counter: load today's Day on mount to compute "Session {n} today."
  useEffect(() => {
    let cancelled = false;
    getTodayDay().then((day) => {
      if (cancelled) return;
      setSessionNumber(day.sessionCount + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Boot: init worker + audio
  useEffect(() => {
    initAudio(); // ensure AudioContext exists for completion chime even if Silence selected

    const initialSound = (suspendedInit?.sound as SoundName) ?? getLastSound();
    setSound(initialSound);
    playLoop(initialSound); // autoplay — sound already started from an explicit "Start Focusing" tap upstream

    startWallTime.current = Date.now() - elapsedOffsetMs;

    function handleTimerMessage(msg: { type: string; remaining?: number; elapsed?: number }) {
      if (msg.type === "TICK") {
        setRemaining(msg.remaining!);
        setElapsed(msg.elapsed!);
      }
      if (msg.type === "COMPLETE") {
        if (resumeFlag) localStorage.removeItem(SUSPENDED_KEY);

        setIsComplete(true);
        setElapsed(totalDurationMs);
        setRemaining(0);
        stopLoop();
        playCompletionSound();

        setTimeout(async () => {
          await saveSessionAndAdvance(totalDurationMs);
          setShowGarden(true);
          const isFirstSession = getSessionCount() === 1;
          const gardenDelay = isFirstSession ? 2000 : 1500;

          let breakUrl = `/break?taskId=${encodeURIComponent(taskId)}&name=${encodeURIComponent(taskName)}&slot=${slotIndex}&dur=${totalDuration}`;
          if (isFirstSession) breakUrl += "&firstSession=1";

          setTimeout(() => router.push(breakUrl), gardenDelay);
        }, 600);
      }
    }

    let fallbackInterval: ReturnType<typeof setInterval> | null = null;
    // Mirrors the worker's elapsedMs offset: back-date the wall-clock start
    // point so a resumed session's elapsed time picks up where it left off.
    const fallbackStart = performance.now() - elapsedOffsetMs;
    let fallbackPausedMs = 0;
    let fallbackPausedAt: number | null = null;

    if (typeof Worker !== "undefined") {
      const worker = new Worker(
        new URL("../../../workers/timer.worker.ts", import.meta.url)
      );
      workerRef.current = worker;
      worker.onmessage = (e: MessageEvent) => handleTimerMessage(e.data);
      worker.postMessage({ type: "START", duration: totalDuration, elapsedMs: elapsedOffsetMs });
    } else {
      // Fallback: setInterval with wall-clock tracking
      fallbackInterval = setInterval(() => {
        const now = performance.now();
        const elapsed = now - fallbackStart - fallbackPausedMs;
        const remaining = totalDurationMs - elapsed;
        if (remaining <= 0) {
          if (fallbackInterval) { clearInterval(fallbackInterval); fallbackInterval = null; }
          handleTimerMessage({ type: "COMPLETE" });
        } else {
          handleTimerMessage({ type: "TICK", elapsed, remaining });
        }
      }, 1000);

      workerRef.current = {
        postMessage: (msg: { type: string }) => {
          if (msg.type === "PAUSE") { fallbackPausedAt = performance.now(); if (fallbackInterval) { clearInterval(fallbackInterval); fallbackInterval = null; } }
          if (msg.type === "RESUME") { if (fallbackPausedAt !== null) { fallbackPausedMs += performance.now() - fallbackPausedAt; fallbackPausedAt = null; } fallbackInterval = setInterval(() => { const now = performance.now(); const elapsed = now - fallbackStart - fallbackPausedMs; const remaining = totalDurationMs - elapsed; if (remaining <= 0) { if (fallbackInterval) { clearInterval(fallbackInterval); fallbackInterval = null; } handleTimerMessage({ type: "COMPLETE" }); } else { handleTimerMessage({ type: "TICK", elapsed, remaining }); } }, 1000); }
        },
        terminate: () => { if (fallbackInterval) { clearInterval(fallbackInterval); fallbackInterval = null; } },
      } as unknown as Worker;
    }

    return () => {
      workerRef.current?.terminate();
      if (fallbackInterval) clearInterval(fallbackInterval);
      stopLoop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Focus integrity: passively log tab-switch times (no pause, no overlay)
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden) {
        leftAtRef.current = Date.now();
      } else if (leftAtRef.current !== null && !isComplete) {
        interruptionsRef.current = [
          ...interruptionsRef.current,
          { leftAt: leftAtRef.current, returnedAt: Date.now() },
        ];
        leftAtRef.current = null;
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isComplete]);

  function handlePauseClick() {
    workerRef.current?.postMessage({ type: "PAUSE" });
    stopLoop();
    setIsPaused(true);
  }

  function handleKeepGoing() {
    workerRef.current?.postMessage({ type: "RESUME" });
    playLoop(sound);
    setIsPaused(false);
  }

  function handleComeBackLater() {
    stopLoop();
    workerRef.current?.terminate();

    const suspended: SuspendedSession = {
      taskId,
      taskName,
      slot: slotIndex,
      durationMin: totalDuration,
      elapsedMs: elapsed,
      interruptions: interruptionsRef.current,
      sound,
      date: new Date().toISOString().split("T")[0],
    };
    localStorage.setItem(SUSPENDED_KEY, JSON.stringify(suspended));

    router.push("/today");
  }

  async function handleTaskComplete() {
    stopLoop();
    workerRef.current?.terminate();

    await saveSessionAndAdvance(elapsed, true);

    if (resumeFlag) localStorage.removeItem(SUSPENDED_KEY);

    const breakUrl = `/break?taskComplete=1&taskId=${encodeURIComponent(taskId)}&name=${encodeURIComponent(taskName)}&slot=${slotIndex}&dur=${totalDuration}`;
    router.push(breakUrl);
  }

  function handleSoundChange(newSound: SoundName) {
    setSound(newSound);
    playLoop(newSound);
  }

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "var(--ff-padding-screen)",
        background: "var(--ff-bg)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Task name + session counter */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "6px",
          marginTop: "var(--ff-space-6)",
        }}
      >
        <p
          style={{
            fontFamily: "var(--ff-font-display)",
            fontSize: "22px",
            fontWeight: 300,
            letterSpacing: "-0.02em",
            lineHeight: 1.3,
            color: "var(--ff-ink)",
            margin: 0,
            textAlign: "center",
            maxWidth: "320px",
          }}
        >
          {taskName || "Free focus"}
        </p>

        {sessionNumber !== null && (
          <p
            style={{
              fontFamily: "var(--ff-font-body)",
              fontSize: "12px",
              color: "var(--ff-ink-muted)",
              textAlign: "center",
              margin: 0,
            }}
          >
            Session {sessionNumber} today.
          </p>
        )}

        {sessionNumber !== null && sessionNumber >= 4 && (
          <p
            style={{
              fontFamily: "var(--ff-font-body)",
              fontSize: "12px",
              color: "var(--ff-ink-muted)",
              textAlign: "center",
              margin: 0,
              animation: "ff-strong-day-fade 4s ease forwards",
            }}
          >
            A strong day.
          </p>
        )}
      </div>

      {/* Focus glass + timer */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--ff-space-2)",
        }}
      >
        <FocusBrew
          kind={drink}
          fill={fillRatio}
          seed={glassSeed}
          isComplete={isComplete}
          isPaused={isPaused}
        />

        <span
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "32px",
            fontWeight: 300,
            color: "var(--ff-ink)",
            letterSpacing: "-0.02em",
          }}
        >
          {isComplete ? "Done" : formatTime(remaining)}
        </span>

        <span
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "11px",
            color: "var(--ff-ink-muted)",
            letterSpacing: "0.02em",
          }}
        >
          counting up in feeling, down in fact
        </span>
      </div>

      {/* Bottom controls */}
      <div
        style={{
          width: "100%",
          maxWidth: "440px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--ff-space-4)",
          paddingBottom: "var(--ff-space-6)",
        }}
      >
        {/* Sound pills */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--ff-space-2)",
            justifyContent: "center",
          }}
        >
          {SOUND_OPTIONS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => handleSoundChange(id)}
              style={{
                padding: "10px 14px",
                borderRadius: "var(--ff-radius-pill)",
                border: "1px solid var(--ff-ocean-100)",
                background: sound === id ? "var(--ff-ocean-100)" : "transparent",
                color: sound === id ? "var(--ff-ocean-600)" : "var(--ff-ink-muted)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "13px",
                cursor: "pointer",
                minHeight: "44px",
                transition: "background var(--ff-ease-micro), color var(--ff-ease-micro)",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Session controls. Each action is colored by meaning: Complete uses
            the sage/mist growth tone (finishing feeds the garden); Pause stays
            visually subordinate (outlined, not filled) but clearly legible. */}
        {!isComplete && !isPaused && (
          <div
            style={{
              display: "flex",
              gap: "var(--ff-space-3)",
              justifyContent: "center",
            }}
          >
            <button
              onClick={handlePauseClick}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "7px",
                background: "transparent",
                color: "var(--ff-ocean-600)",
                border: "1.5px solid var(--ff-ocean-600)",
                borderRadius: "var(--ff-radius-pill)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
                padding: "8px 20px",
                minHeight: "44px",
              }}
            >
              <PauseIcon />
              Pause
            </button>
            <button
              onClick={handleTaskComplete}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "7px",
                background: "var(--ff-mist-600)",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "var(--ff-radius-pill)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
                padding: "8px 20px",
                minHeight: "44px",
              }}
            >
              <CheckIcon />
              Complete
            </button>
          </div>
        )}

        {!isComplete && isPaused && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "var(--ff-space-3)",
              width: "100%",
            }}
          >
            <button
              onClick={handleKeepGoing}
              style={{
                width: "100%",
                padding: "14px 0",
                background: "var(--ff-ocean-600)",
                color: "var(--ff-white)",
                border: "none",
                borderRadius: "var(--ff-radius-pill)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "15px",
                fontWeight: 500,
                letterSpacing: "0.01em",
                cursor: "pointer",
                minHeight: "48px",
              }}
            >
              Keep going
            </button>
            <button
              onClick={handleComeBackLater}
              style={{
                background: "none",
                border: "none",
                fontFamily: "var(--ff-font-body)",
                fontSize: "14px",
                color: "var(--ff-ink-muted)",
                cursor: "pointer",
                padding: "8px 16px",
                minHeight: "44px",
              }}
            >
              Come back later
            </button>
          </div>
        )}
      </div>

      {/* Garden growth moment */}
      {showGarden && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              animation: "gardenGrow 1.5s var(--ff-ease-garden) forwards",
            }}
          >
            <LeafSVG />
          </div>
        </div>
      )}

      <style>{`
        @keyframes gardenGrow {
          0%   { opacity: 0; transform: scale(0.3) translateY(20px); }
          60%  { opacity: 1; transform: scale(1.1) translateY(-4px); }
          100% { opacity: 0; transform: scale(1) translateY(-12px); }
        }
        @keyframes ff-strong-day-fade {
          0%   { opacity: 0; }
          10%  { opacity: 1; }
          75%  { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes ff-steam-sway {
          0%, 100% { transform: translateX(-1.5px) translateY(0); }
          50%      { transform: translateX(1.5px) translateY(-2px); }
        }
        @keyframes ff-drip {
          0%   { transform: translateY(0) scaleY(0.6); opacity: 0; }
          12%  { transform: translateY(6px) scaleY(1); opacity: 0.95; }
          78%  { opacity: 0.95; }
          100% { transform: translateY(88px) scaleY(1.2); opacity: 0; }
        }
        @keyframes ff-stream-shimmer {
          0%, 100% { opacity: 0.18; }
          50%      { opacity: 0.45; }
        }
        @keyframes ff-splash {
          0%, 100% { transform: scaleX(1); opacity: 0.4; }
          50%      { transform: scaleX(1.5); opacity: 0.65; }
        }
        @keyframes ff-ice-bob {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50%      { transform: translateY(-2.5px) rotate(3deg); }
        }
        @keyframes ff-milk-drift {
          0%, 100% { transform: translateX(0); }
          50%      { transform: translateX(4px); }
        }
        @keyframes ff-cond-slide {
          0%   { transform: translateY(0); opacity: 0; }
          15%  { opacity: 0.5; }
          70%  { opacity: 0.5; }
          100% { transform: translateY(24px); opacity: 0; }
        }
      `}</style>
    </main>
  );
}

export default function SessionPage() {
  return (
    <Suspense>
      <SessionContent />
    </Suspense>
  );
}

// --- Focus brew scene --------------------------------------------------------
// The timer's visual center: each session length is its own small coffee
// ritual, rendered in the app's flat watercolor-wash SVG style.
//   Light 15    → an espresso machine slowly dripping into a glass demitasse.
//   Standard 25 → the machine pouring a steady stream into a cappuccino cup,
//                 the foam cap growing, steam rising.
//   Deep 50     → a tall iced coffee — bobbing ice, milk marbling, condensation.
//                 No machine; cold brew is patient.
// The drink always fills as the session progresses (it never depletes), and
// the pour/drip quietly rests whenever the session is paused.

type DrinkKind = "espresso" | "cappuccino" | "cold-coffee";

function drinkForDuration(min: number): DrinkKind {
  if (min <= 15) return "espresso"; // Light — machine dripping, small glass
  if (min >= 50) return "cold-coffee"; // Deep — tall iced glass, no machine
  return "cappuccino"; // Standard — machine pouring, foam cap
}

// Small deterministic PRNG (same family the garden uses) so marbling/ice
// positions are seeded per session — no two sessions render identically.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CupGeom {
  rimY: number;
  baseY: number;
  rimHalf: number;
  baseHalf: number;
  strokeW: number;
  body: string;
}

// Each drink gets its own vessel: a glass demitasse, a glass cappuccino cup
// (clear walls keep the fill-as-progress story visible), and a tall iced glass.
const CUP_GEOM: Record<DrinkKind, CupGeom> = {
  espresso: { rimY: 148, baseY: 190, rimHalf: 26, baseHalf: 18, strokeW: 2.5, body: "#3D2618" },
  cappuccino: { rimY: 136, baseY: 192, rimHalf: 34, baseHalf: 24, strokeW: 3, body: "#4A3221" },
  "cold-coffee": { rimY: 34, baseY: 192, rimHalf: 29, baseHalf: 22, strokeW: 3, body: "#4A3221" },
};

const CX = 100;

// Espresso drips fall from the twin portafilter spouts in a staggered rhythm.
const ESPRESSO_DRIPS = [
  { dx: -10, delay: 0 },
  { dx: -10, delay: 0.9 },
  { dx: 10, delay: 0.45 },
  { dx: 10, delay: 1.25 },
];

// The espresso machine that tops the two hot scenes: body, dial, indicator
// light, group head, portafilter handle, and duration-specific spouts.
function BrewMachine({ variant }: { variant: "espresso" | "cappuccino" }) {
  return (
    <g>
      <rect
        x={CX - 44}
        y={6}
        width={88}
        height={36}
        rx={9}
        fill="var(--ff-surface)"
        stroke="var(--ff-ocean-600)"
        strokeWidth={2.5}
      />
      <circle cx={CX - 27} cy={24} r={3} fill="var(--ff-ocean-400)" />
      <circle cx={CX + 25} cy={24} r={6.5} fill="none" stroke="var(--ff-ocean-600)" strokeWidth={2} />
      <line
        x1={CX + 25}
        y1={24}
        x2={CX + 25}
        y2={19}
        stroke="var(--ff-ocean-600)"
        strokeWidth={2}
        strokeLinecap="round"
      />
      {/* Group head + portafilter handle */}
      <rect
        x={CX - 16}
        y={42}
        width={32}
        height={10}
        rx={3.5}
        fill="var(--ff-surface)"
        stroke="var(--ff-ocean-600)"
        strokeWidth={2.5}
      />
      <line
        x1={CX + 18}
        y1={47}
        x2={CX + 46}
        y2={47}
        stroke="var(--ff-ocean-600)"
        strokeWidth={5}
        strokeLinecap="round"
      />
      {variant === "espresso" ? (
        <>
          <line x1={CX - 7} y1={52} x2={CX - 10} y2={58} stroke="var(--ff-ocean-600)" strokeWidth={2.5} strokeLinecap="round" />
          <line x1={CX + 7} y1={52} x2={CX + 10} y2={58} stroke="var(--ff-ocean-600)" strokeWidth={2.5} strokeLinecap="round" />
        </>
      ) : (
        <path
          d={`M ${CX - 4} 52 L ${CX - 4} 57 M ${CX + 4} 52 L ${CX + 4} 57`}
          stroke="var(--ff-ocean-600)"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );
}

function FocusBrew({
  kind,
  fill,
  seed,
  isComplete,
  isPaused,
}: {
  kind: DrinkKind;
  fill: number;
  seed: number;
  isComplete: boolean;
  isPaused: boolean;
}) {
  const g = CUP_GEOM[kind];
  const span = g.baseY - g.rimY;
  // Liquid + everything suspended in it lives in one group that slides up as
  // the cup fills. transform transitions are rock-solid across browsers, so
  // the rise reads as continuous interpolation rather than a discrete step.
  const dy = (1 - fill) * span;
  const surfaceY = g.rimY + dy;

  const brewing = !isComplete && !isPaused;
  const steamOn = fill > 0.15 || isComplete; // steam once there's coffee to steam
  const reveal = fill >= 0.8; // the quiet "almost there" reward layer

  const clipId = `ff-cup-clip-${kind}`;
  const blurId = `ff-cup-blur-${kind}`;

  const interior = `M ${CX - g.rimHalf + 2} ${g.rimY} L ${CX - g.baseHalf + 2} ${g.baseY} Q ${CX} ${g.baseY + 4} ${CX + g.baseHalf - 2} ${g.baseY} L ${CX + g.rimHalf - 2} ${g.rimY} Z`;

  // Cold-coffee marbling streaks + ice cubes, seeded so they never repeat.
  const details = useMemo(() => {
    const rnd = mulberry32(seed);
    const streaks: { d: string; color: string }[] = [];
    const ice: { x: number; y: number; s: number; rot: number; dur: number; delay: number }[] = [];
    if (kind === "cold-coffee") {
      for (let i = 0; i < 3; i++) {
        const y = g.rimY + span * (0.3 + rnd() * 0.55);
        const ctrlX = CX + (-14 + rnd() * 28);
        const ctrlY = y + (-10 + rnd() * 20);
        const endY = y + (-8 + rnd() * 16);
        streaks.push({
          d: `M ${CX - g.baseHalf} ${y} Q ${ctrlX} ${ctrlY} ${CX + g.baseHalf} ${endY}`,
          color: i % 2 === 0 ? "#E8D4B0" : "#C9A876",
        });
      }
      for (let i = 0; i < 3; i++) {
        ice.push({
          x: CX - 16 + rnd() * 32,
          y: g.rimY + 10 + rnd() * 18,
          s: 11 + rnd() * 5,
          rot: -18 + rnd() * 36,
          dur: 4.5 + rnd() * 2.5,
          delay: rnd() * 2,
        });
      }
    }
    return { streaks, ice };
  }, [kind, seed, g.rimY, g.baseHalf, span]);

  const riseTransition = isComplete
    ? "transform var(--ff-ease-complete)"
    : "transform 1s linear";
  const revealTransition = "opacity 1500ms ease";

  return (
    <svg width="160" height="170" viewBox="0 0 200 212" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d={interior} />
        </clipPath>
        <filter id={blurId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
      </defs>

      {kind !== "cold-coffee" && <BrewMachine variant={kind} />}

      {/* Saucer under the hot cups */}
      {kind !== "cold-coffee" && (
        <ellipse
          cx={CX}
          cy={g.baseY + 9}
          rx={g.baseHalf + 20}
          ry={4.5}
          fill="var(--ff-surface)"
          stroke="var(--ff-ocean-600)"
          strokeWidth={g.strokeW}
        />
      )}

      {/* Iced: soft ground shadow + the straw's submerged half (behind liquid) */}
      {kind === "cold-coffee" && (
        <>
          <ellipse cx={CX} cy={g.baseY + 7} rx={g.baseHalf + 7} ry={3} fill="var(--ff-ocean-100)" opacity={0.5} />
          <line
            x1={CX + 14}
            y1={g.rimY + 2}
            x2={CX + 5}
            y2={g.baseY - 10}
            stroke="var(--ff-ocean-400)"
            strokeWidth={5}
            strokeLinecap="round"
            opacity={0.45}
          />
        </>
      )}

      {/* Steam — hot drinks only, once there's coffee to steam */}
      {kind !== "cold-coffee" && (
        <g
          style={{
            opacity: steamOn ? (kind === "cappuccino" ? 0.45 : 0.32) : 0,
            transition: revealTransition,
          }}
        >
          {(kind === "cappuccino" ? [-16, 16] : [-11, 11]).map((dx, i) => (
            <path
              key={i}
              d={`M ${CX + dx} ${g.rimY - 8} q ${i === 0 ? -5 : 5} -11 0 -21 q ${i === 0 ? 5 : -5} -8 0 -16`}
              fill="none"
              stroke="var(--ff-ocean-100)"
              strokeWidth="3"
              strokeLinecap="round"
              style={{
                transformOrigin: `${CX + dx}px ${g.rimY}px`,
                animation: `ff-steam-sway ${5 + i}s ease-in-out infinite`,
                animationPlayState: isPaused ? "paused" : "running",
              }}
            />
          ))}
        </g>
      )}

      {/* Liquid + suspended detail — one group that rises as the session fills */}
      <g clipPath={`url(#${clipId})`}>
        <g style={{ transform: `translateY(${dy}px)`, transition: riseTransition }}>
          {/* Body */}
          <rect
            x={CX - g.rimHalf - 6}
            y={g.rimY}
            width={(g.rimHalf + 6) * 2}
            height={span + 44}
            fill={g.body}
          />

          {/* Espresso: thin pale crema line at the surface */}
          {kind === "espresso" && (
            <rect
              x={CX - g.rimHalf - 6}
              y={g.rimY - 1}
              width={(g.rimHalf + 6) * 2}
              height={3}
              fill="#E8D4B0"
              opacity={0.75}
            />
          )}

          {/* Cappuccino: thick foam cap + a soft ripple where the pour lands */}
          {kind === "cappuccino" && (
            <>
              <rect
                x={CX - g.rimHalf - 6}
                y={g.rimY - 2}
                width={(g.rimHalf + 6) * 2}
                height={Math.min(8 + fill * 16, 24)}
                fill="#EDE0C8"
                opacity={0.82}
                filter={`url(#${blurId})`}
                style={{ transition: "height 1s linear" }}
              />
              <g style={{ opacity: brewing ? 1 : 0, transition: "opacity 600ms ease" }}>
                <ellipse
                  cx={CX}
                  cy={g.rimY + 2}
                  rx={6.5}
                  ry={2}
                  fill="#E8D4B0"
                  style={{
                    animation: "ff-splash 1.4s ease-in-out infinite",
                    animationPlayState: brewing ? "running" : "paused",
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                />
              </g>
            </>
          )}

          {/* Cold coffee: milky top layer, drifting marbling, bobbing ice */}
          {kind === "cold-coffee" && (
            <>
              <rect
                x={CX - g.rimHalf - 6}
                y={g.rimY - 2}
                width={(g.rimHalf + 6) * 2}
                height={26}
                fill="#E8D4B0"
                opacity={0.32}
                filter={`url(#${blurId})`}
              />
              {details.streaks.map((s, i) => (
                <path
                  key={`streak-${i}`}
                  d={s.d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity={0.5}
                  filter={`url(#${blurId})`}
                  style={{
                    animation: `ff-milk-drift ${9 + i * 2}s ease-in-out infinite`,
                    animationPlayState: isPaused ? "paused" : "running",
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                />
              ))}
              {details.ice.map((c, i) => (
                <g key={`ice-${i}`} transform={`rotate(${c.rot} ${c.x} ${c.y})`}>
                  <rect
                    x={c.x - c.s / 2}
                    y={c.y - c.s / 2}
                    width={c.s}
                    height={c.s}
                    rx={3}
                    fill="var(--ff-ocean-50)"
                    opacity={0.6}
                    stroke="var(--ff-ocean-100)"
                    strokeWidth={1.5}
                    style={{
                      animation: `ff-ice-bob ${c.dur}s ease-in-out ${c.delay}s infinite`,
                      animationPlayState: isPaused ? "paused" : "running",
                      transformBox: "fill-box",
                      transformOrigin: "center",
                    }}
                  />
                </g>
              ))}
            </>
          )}
        </g>
      </g>

      {/* Espresso: slow drips falling from the twin spouts */}
      {kind === "espresso" && (
        <g style={{ opacity: brewing ? 1 : 0, transition: "opacity 500ms ease" }}>
          {ESPRESSO_DRIPS.map((d, i) => (
            <ellipse
              key={i}
              cx={CX + d.dx}
              cy={62}
              rx={2.2}
              ry={3.4}
              fill={g.body}
              style={{
                animation: `ff-drip 1.6s cubic-bezier(0.45, 0.05, 0.85, 0.4) ${d.delay}s infinite`,
                animationPlayState: brewing ? "running" : "paused",
              }}
            />
          ))}
        </g>
      )}

      {/* Cappuccino: steady pour that shortens as the cup fills */}
      {kind === "cappuccino" && (
        <g style={{ opacity: brewing ? 1 : 0, transition: "opacity 700ms ease" }}>
          <rect
            x={CX - 2.5}
            y={56}
            width={5}
            rx={2.5}
            fill={g.body}
            style={{ height: `${Math.max(surfaceY - 54, 0)}px`, transition: "height 1s linear" }}
          />
          <rect
            x={CX - 0.8}
            y={56}
            width={1.6}
            rx={0.8}
            fill="#E8D4B0"
            style={{
              height: `${Math.max(surfaceY - 54, 0)}px`,
              transition: "height 1s linear",
              animation: "ff-stream-shimmer 1.6s ease-in-out infinite",
              animationPlayState: brewing ? "running" : "paused",
            }}
          />
        </g>
      )}

      {/* Iced: condensation on the outer wall at 80% fill */}
      {kind === "cold-coffee" && (
        <g style={{ opacity: reveal ? 0.45 : 0, transition: revealTransition }}>
          {[
            { cx: CX + g.baseHalf * 0.7, cy: g.rimY + span * 0.4, r: 2.6 },
            { cx: CX + g.baseHalf * 0.55, cy: g.rimY + span * 0.62, r: 2 },
            { cx: CX - g.baseHalf * 0.6, cy: g.rimY + span * 0.55, r: 2.3 },
          ].map((d, i) => (
            <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="var(--ff-ocean-200)" />
          ))}
          <circle
            cx={CX - g.baseHalf * 0.45}
            cy={g.rimY + span * 0.3}
            r={2}
            fill="var(--ff-ocean-200)"
            style={{
              animation: "ff-cond-slide 7s ease-in 1s infinite",
              animationPlayState: isPaused ? "paused" : "running",
            }}
          />
        </g>
      )}

      {/* Cup / glass outline, drawn over the liquid */}
      <path
        d={`M ${CX - g.rimHalf} ${g.rimY} L ${CX - g.baseHalf} ${g.baseY} Q ${CX} ${g.baseY + 6} ${CX + g.baseHalf} ${g.baseY} L ${CX + g.rimHalf} ${g.rimY}`}
        fill="none"
        stroke="var(--ff-ocean-600)"
        strokeWidth={g.strokeW}
        strokeLinejoin="round"
      />
      <ellipse
        cx={CX}
        cy={g.rimY}
        rx={g.rimHalf}
        ry={kind === "cold-coffee" ? 6 : 5}
        fill="none"
        stroke="var(--ff-ocean-600)"
        strokeWidth={g.strokeW}
      />

      {/* Handles for the hot cups */}
      {kind === "espresso" && (
        <path
          d={`M ${CX + 24} 156 Q ${CX + 40} 158 ${CX + 37} 166 Q ${CX + 34} 178 ${CX + 20} 178`}
          fill="none"
          stroke="var(--ff-ocean-600)"
          strokeWidth={g.strokeW}
          strokeLinecap="round"
        />
      )}
      {kind === "cappuccino" && (
        <path
          d={`M ${CX + 32} 146 Q ${CX + 50} 150 ${CX + 46} 163 Q ${CX + 42} 180 ${CX + 26} 180`}
          fill="none"
          stroke="var(--ff-ocean-600)"
          strokeWidth={g.strokeW}
          strokeLinecap="round"
        />
      )}

      {/* Straw above the rim (iced) */}
      {kind === "cold-coffee" && (
        <line
          x1={CX + 20}
          y1={14}
          x2={CX + 14}
          y2={g.rimY + 2}
          stroke="var(--ff-ocean-400)"
          strokeWidth={5}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

// Tabler-style outline icons (matches the codebase's inline-SVG idiom).
// Both inherit their button's text color via currentColor.
function PauseIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}

function LeafSVG() {
  return (
    <svg
      width="80"
      height="80"
      viewBox="0 0 80 80"
      fill="none"
      style={{ color: "var(--ff-mist-400)" }}
    >
      <path
        d="M40 70 C40 70 15 55 15 35 C15 20 27 10 40 10 C53 10 65 20 65 35 C65 55 40 70 40 70Z"
        fill="currentColor"
        opacity="0.6"
      />
      <line
        x1="40"
        y1="70"
        x2="40"
        y2="20"
        stroke="var(--ff-mist-600)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
