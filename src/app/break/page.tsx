"use client";

import { Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getSessionCount } from "@/lib/progressive";
import { playBreakChime, playArrivalSound } from "@/lib/audio";
import { getAllSessions } from "@/lib/db";
import { latestArrival, arrivalLine } from "@/lib/cafe-arrival";
import { CafeItemDefs } from "@/lib/cafe-items";
import type { PlacedItem } from "@/lib/cafe";

const INTENT_OPTIONS = ["5 minutes", "15 minutes"];

const SUGGESTIONS = [
  "Stretch",
  "Walk",
  "Water",
  "Breathe",
  "Step outside",
  "Eyes closed",
];

function formatBreakTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function BreakContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const taskId = searchParams.get("taskId") ?? "free";
  const taskName = searchParams.get("name") ?? "";
  const slot = searchParams.get("slot") ?? "-1";
  const dur = searchParams.get("dur") ?? "25";
  const isFirstSession = searchParams.get("firstSession") === "1";
  const isTaskComplete = searchParams.get("taskComplete") === "1";

  const [breakSeconds, setBreakSeconds] = useState(0);
  const [sessionCount, setSessionCount] = useState(0);
  const [resetNote, setResetNote] = useState("");
  const [showFirstMsg, setShowFirstMsg] = useState(isFirstSession);
  const [selectedActivity, setSelectedActivity] = useState<string | null>(null);
  // Default to a 5-minute break so the timer has a soft target from the start;
  // choosing 15 shifts the target. The count-up timer itself never pressures.
  const [selectedIntent, setSelectedIntent] = useState<string | null>("5 minutes");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Fires the gentle chime exactly once, when the chosen break length is reached.
  const chimedRef = useRef(false);

  // Arrival Card (§5.1): the item the just-finished session added to the café.
  // Null when the break wasn't reached right after a completed session — the
  // card is a moment, not a status, so a stale /break shows nothing.
  const [arrival, setArrival] = useState<PlacedItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAllSessions().then((sessions) => {
      if (cancelled) return;
      const item = latestArrival(sessions, Date.now());
      if (!item) return;
      setArrival(item);
      // The cup-set-down beat + one soft haptic tick carry the felt
      // satisfaction (§5.1). Sound obeys the global setting inside the helper.
      playArrivalSound();
      if (typeof navigator !== "undefined") navigator.vibrate?.(15);
    }).catch(() => {
      // No card is a fine card — IndexedDB unavailable (private mode) or a
      // derivation error must never disturb the break itself.
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSessionCount(getSessionCount()));

    intervalRef.current = setInterval(() => {
      setBreakSeconds((s) => s + 1);
    }, 1000);

    return () => {
      cancelAnimationFrame(frame);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isFirstSession) return;
    const t = setTimeout(() => setShowFirstMsg(false), 2000);
    return () => clearTimeout(t);
  }, [isFirstSession]);

  // Reaching the chosen break length triggers the gentle chime — the only
  // consequence. No failure state, no color change, no message if the user
  // goes past it; the count-up timer just keeps going. If no length was picked,
  // nothing chimes.
  useEffect(() => {
    if (!selectedIntent || chimedRef.current) return;
    const targetSec = selectedIntent === "5 minutes" ? 300 : 900;
    if (breakSeconds >= targetSec) {
      chimedRef.current = true;
      playBreakChime(selectedIntent === "5 minutes" ? "quick" : "long");
    }
  }, [breakSeconds, selectedIntent]);

  function handleSelectIntent(option: string) {
    const next = selectedIntent === option ? null : option;
    setSelectedIntent(next);
    // A fresh target re-arms the chime (unless the user just cleared it).
    chimedRef.current = next === null;
  }

  function handleBackToFocus() {
    const params = new URLSearchParams();
    if (taskName) params.set("name", taskName);
    if (slot !== "-1") params.set("slot", slot);
    params.set("dur", dur);
    router.push(`/session/${encodeURIComponent(taskId)}?${params.toString()}`);
  }

  function handleDoneForNow() {
    router.push("/today");
  }

  const showResetField = sessionCount >= 3;

  return (
    <main
<<<<<<< HEAD
      className="ff-screen-enter ff-ritual-screen"
=======
      className="ff-screen-enter"
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "var(--ff-padding-screen)",
        maxWidth: "480px",
        margin: "0 auto",
        width: "100%",
        position: "relative",
      }}
    >
      <div className="ff-editorial-rail ff-ritual-rail" aria-hidden="true">
        <span>A quiet interval</span>
        <span>No need to hurry</span>
      </div>

      {/* First-session special moment — fades out after 2s */}
      {isFirstSession && (
        <p
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            fontFamily: "var(--ff-font-display)",
            fontSize: "16px",
            fontWeight: 300,
            color: "var(--ff-ink-soft)",
            margin: 0,
            textAlign: "center",
            pointerEvents: "none",
            opacity: showFirstMsg ? 1 : 0,
            transition: "opacity 600ms ease",
            zIndex: 10,
            width: "100%",
            padding: "0 var(--ff-space-6)",
          }}
        >
          Your garden just started growing.
        </p>
      )}

      {/* Top section */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--ff-space-6)",
          paddingTop: "var(--ff-space-12)",
          flex: 1,
          width: "100%",
          opacity: isFirstSession ? (showFirstMsg ? 0 : 1) : 1,
          transition: isFirstSession ? "opacity 600ms ease" : "none",
        }}
      >
        {/* Heading */}
        <p
          style={{
            fontFamily: "var(--ff-font-display)",
            fontSize: "20px",
            fontWeight: 300,
            color: "var(--ff-ink)",
            margin: 0,
            textAlign: "center",
          }}
        >
          {isTaskComplete ? "Task complete." : "Session complete."}
        </p>

        {/* Break-length buttons come first — 5 minutes is pre-selected. One
            ocean ramp at two intensities: "same action, two durations," not two
            competing choices. Tapping sets a soft target for the count-up timer;
            it never counts down. */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "var(--ff-space-3)",
            width: "100%",
            maxWidth: "320px",
          }}
        >
          {INTENT_OPTIONS.map((option) => {
            const isSelected = selectedIntent === option;
            const isShort = option === "5 minutes";
            return (
              <button
                key={option}
                onClick={() => handleSelectIntent(option)}
                aria-pressed={isSelected}
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "var(--ff-radius-pill)",
                  background: isSelected
                    ? isShort
                      ? "var(--ff-ocean-200)"
                      : "var(--ff-ocean-600)"
                    : "transparent",
                  color: isSelected
                    ? isShort
                      ? "var(--ff-ocean-800)"
                      : "var(--ff-white)"
                    : "var(--ff-ink-muted)",
                  border: `1px solid ${isSelected ? "var(--ff-ocean-400)" : "var(--ff-ocean-100)"}`,
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "14px",
                  fontWeight: 500,
                  textAlign: "center",
                  cursor: "pointer",
                  minHeight: "48px",
                  boxShadow: isSelected
                    ? "0 0 0 2px var(--ff-bg), 0 0 0 4px var(--ff-ocean-400)"
                    : "none",
                  transition: "background var(--ff-ease-micro), color var(--ff-ease-micro), border-color var(--ff-ease-micro), box-shadow var(--ff-ease-micro), transform var(--ff-ease-micro)",
                }}
              >
                {option}
              </button>
            );
          })}
        </div>

        {/* Take a real break. — sits below the length options, per the flow:
            "Task complete" → choose 5 / 15 → "Take a real break." */}
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "14px",
            color: "var(--ff-ink-soft)",
            margin: 0,
            textAlign: "center",
          }}
        >
          Take a real break.
        </p>

        {/* Breathing animation — design/timing unchanged, only repositioned
            below the break-length buttons. */}
        <div className="ff-breathe-visual" aria-hidden="true">
          <span />
        </div>

        {/* Arrival Card (§5.1) — what this session added to the café. Gentle
            rise + fade over the garden ease; coexists with the breathing
            animation and timer, blocks nothing. Depth-detail sessions (§3.2)
            get the line only — nothing new was placed, the room deepened. */}
        {arrival && (
          <div
            role="status"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--ff-space-3)",
              width: "100%",
              maxWidth: "320px",
              padding: "12px 16px",
              background: "var(--ff-surface)",
              borderRadius: "var(--ff-radius-md)",
              animation: "ffArrivalRise var(--ff-ease-garden) both",
            }}
          >
            {!arrival.depthDetail && (
              <svg
                viewBox="0 0 48 48"
                width="44"
                height="44"
                aria-hidden="true"
                style={
                  {
                    flexShrink: 0,
                    "--it-fill": arrival.colorway.fill,
                    "--it-stroke": arrival.colorway.stroke,
                  } as CSSProperties
                }
              >
                <defs>
                  <CafeItemDefs />
                </defs>
                <use href={`#${arrival.symbolId}`} width="48" height="48" />
              </svg>
            )}
            <p
              style={{
                fontFamily: "var(--ff-font-display)",
                fontStyle: "italic",
                fontSize: "14px",
                lineHeight: 1.45,
                color: "var(--ff-ink)",
                margin: 0,
              }}
            >
              {arrivalLine(arrival)}
            </p>
          </div>
        )}

        {/* Break suggestions */}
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

        {/* Your reset field — progressive disclosure at 3+ sessions */}
        {showResetField && (
          <div style={{ width: "100%", maxWidth: "320px" }}>
            <input
              type="text"
              value={resetNote}
              onChange={(e) => setResetNote(e.target.value)}
              placeholder="a word or two..."
              style={{
                width: "100%",
                padding: "10px 14px",
                background: "var(--ff-surface)",
                border: "0.5px solid var(--ff-ocean-100)",
                borderRadius: "var(--ff-radius-md)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "12px",
                color: "var(--ff-ink)",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            <p
              style={{
                fontFamily: "var(--ff-font-body)",
                fontSize: "11px",
                color: "var(--ff-ink-muted)",
                margin: "4px 0 0 2px",
              }}
            >
              Your reset:
            </p>
          </div>
        )}

        {/* Break timer — always counts up, never down. No pressure to return. */}
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "32px",
            fontWeight: 300,
            color: "var(--ff-ink)",
            margin: 0,
            letterSpacing: "-0.02em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {formatBreakTime(breakSeconds)}
        </p>
      </div>

      {/* Bottom buttons */}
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
        {/* Skip break — subtle text link. Hidden in the taskComplete variant. */}
        {!isTaskComplete && (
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
        )}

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

      <style>{`
        .ff-breathe-visual {
          position: relative;
          width: 80px;
          height: 80px;
          display: grid;
          place-items: center;
        }
        .ff-breathe-visual::before,
        .ff-breathe-visual::after,
        .ff-breathe-visual span {
          content: "";
          position: absolute;
          border-radius: 50%;
        }
        .ff-breathe-visual::before {
          inset: 4px;
          border: 1px solid var(--ff-ocean-200);
          animation: breatheHalo 4s ease-in-out infinite;
        }
        .ff-breathe-visual::after {
          inset: 12px;
          background: color-mix(in srgb, var(--ff-ocean-200) 32%, transparent);
          animation: breatheHalo 4s ease-in-out 300ms infinite;
        }
        .ff-breathe-visual span {
          width: 56px;
          height: 56px;
          background: var(--ff-ocean-200);
          box-shadow: 0 0 24px color-mix(in srgb, var(--ff-ocean-400) 18%, transparent);
          animation: breathe 4s ease-in-out infinite;
        }
        @keyframes breathe {
          0%, 100% { transform: scale(0.9); opacity: 0.78; }
          50%       { transform: scale(1.18); opacity: 1; }
        }
        @keyframes breatheHalo {
          0%, 100% { transform: scale(0.82); opacity: 0.22; }
          50%       { transform: scale(1.08); opacity: 0.72; }
        }
        @keyframes ffArrivalRise {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          [role="status"] { animation: none !important; }
        }
      `}</style>
    </main>
  );
}

export default function BreakPage() {
  return (
    <Suspense>
      <BreakContent />
    </Suspense>
  );
}
