"use client";

import { Suspense, useEffect, useRef, useState, useCallback } from "react";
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

const CIRCUMFERENCE = 2 * Math.PI * 90; // 565.49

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

  // Derived arc value
  const dashOffset = isComplete ? 0 : CIRCUMFERENCE * (remaining / totalDurationMs);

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

      {/* SVG Arc + Timer */}
      <div style={{ position: "relative", width: 200, height: 200 }}>
        <svg width="200" height="200" viewBox="0 0 200 200">
          <g transform="rotate(-90 100 100)">
            {/* Track */}
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke="var(--ff-ocean-100)"
              strokeWidth="5"
            />
            {/* Progress arc */}
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke="var(--ff-ocean-600)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              style={{
                transition: isComplete
                  ? "stroke-dashoffset var(--ff-ease-complete)"
                  : "stroke-dashoffset 1s linear",
              }}
            />
          </g>
        </svg>

        {/* Timer text centred inside arc */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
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
        </div>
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

        {/* Session controls */}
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
              Pause
            </button>
            <button
              onClick={handleTaskComplete}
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
              Task complete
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
