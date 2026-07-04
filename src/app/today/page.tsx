"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { getTodayDay, saveDay, addSession, Day, DayTask } from "@/lib/db";
import { getSessionCount } from "@/lib/progressive";
import { getTheme, setTheme, isSoundOn, setSoundOn, Theme } from "@/lib/settings";

const SUSPENDED_KEY = "ff_suspended";
const DURATION_KEY = "ff_duration";
const VALID_DURATIONS = [15, 25, 50];

function readPreferredDuration(): number {
  if (typeof window === "undefined") return 25;
  const stored = parseInt(localStorage.getItem(DURATION_KEY) ?? "", 10);
  return VALID_DURATIONS.includes(stored) ? stored : 25;
}

interface SuspendedSession {
  taskId: string;
  taskName: string;
  slot: number;
  durationMin: number;
  elapsedMs: number;
  interruptions: { leftAt: number; returnedAt: number }[];
  sound: string;
  date: string;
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

function getTimeOfDayImage(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "/images/Morning.png";
  if (h >= 12 && h < 17) return "/images/afternoon.png";
  if (h >= 17 && h < 21) return "/images/Evening.png";
  return "/images/Night.png";
}

function dateKey(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

interface TaskSlot {
  id: string;
  name: string;
  sessionCount: number;
  completed: boolean;
}

function emptySlot(index: number): TaskSlot {
  return { id: `task-${index}-${Date.now()}`, name: "", sessionCount: 0, completed: false };
}

const MAX_DOTS = 4;

const DURATIONS: { label: string; value: number }[] = [
  { label: "Light · 15", value: 15 },
  { label: "Standard · 25", value: 25 },
  { label: "Deep · 50", value: 50 },
];

const THEME_OPTIONS: { label: string; value: "light" | "dark" | "system" }[] = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "System", value: "system" },
];

export default function TodayPage() {
  const router = useRouter();
  const [slots, setSlots] = useState<TaskSlot[]>([
    emptySlot(0),
    emptySlot(1),
    emptySlot(2),
  ]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [sessionCount, setSessionCount] = useState(0);
  const [todayDate, setTodayDate] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [durationMin, setDurationMin] = useState(25);
  const [suspended, setSuspended] = useState<SuspendedSession | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setThemeState] = useState<Theme>("system");
  const [soundOn, setSoundOnState] = useState(true);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([null, null, null]);
  const persistRef = useRef(false);

  useEffect(() => {
    const today = dateKey(0);
    setTodayDate(today);
    setThemeState(getTheme());
    setSoundOnState(isSoundOn());
    setDurationMin(readPreferredDuration());

    async function load() {
      const todayDay = await getTodayDay();

      setSessionCount(getSessionCount());

      const susp = readSuspended();
      if (susp) {
        if (susp.date === today) {
          const task = todayDay.tasks[susp.slot];
          if (!task?.completed) {
            setSuspended(susp);
          }
        } else {
          if (susp.elapsedMs >= 60000) {
            await addSession({
              taskId: susp.taskId,
              taskName: susp.taskName,
              startTime: Date.now() - susp.elapsedMs,
              endTime: Date.now(),
              plannedDuration: susp.durationMin,
              actualFocusTime: Math.round(susp.elapsedMs / 1000 / 60),
              interruptions: susp.interruptions,
              soundUsed: susp.sound,
              completed: true,
            });
          }
          localStorage.removeItem(SUSPENDED_KEY);
        }
      }

      // Fresh start each day: load today's own slots as-is (a mid-day reload
      // must never wipe in-progress work), but never carry tasks forward from a
      // previous day. A new day has no Day record yet, so slots come up empty.
      const merged: TaskSlot[] = [0, 1, 2].map((i) => {
        const todayTask = todayDay.tasks[i];

        if (todayTask) {
          return {
            id: todayTask.id,
            name: todayTask.name,
            sessionCount: todayTask.sessionCount,
            completed: todayTask.completed ?? false,
          };
        }
        return emptySlot(i);
      });

      setSlots(merged);
      setLoaded(true);
    }

    load();
  }, []);

  // Write-through to IDB on name changes, after initial load
  useEffect(() => {
    if (!loaded) return;
    if (!persistRef.current) {
      persistRef.current = true;
      return;
    }

    const today = dateKey(0);
    getTodayDay().then((todayDay) => {
      const updated: Day = {
        ...todayDay,
        tasks: slots.map((s): DayTask => ({
          id: s.id,
          name: s.name,
          sessionCount: s.sessionCount,
          completed: s.completed,
        })),
      };
      saveDay(updated);
    });
  }, [slots, loaded]);

  function updateSlotName(index: number, name: string) {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, name } : s)));
  }

  function handleCardClick(index: number) {
    if (slots[index]?.completed) return;
    setSelectedIndex(index);
    inputRefs.current[index]?.focus();
  }

  function toggleComplete(index: number, e: React.MouseEvent) {
    e.stopPropagation();
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, completed: !s.completed } : s))
    );
  }

  function handleStartFocusing() {
    let target = selectedIndex;
    if (target === null || !slots[target]?.name.trim() || slots[target]?.completed) {
      const firstFilled = slots.findIndex((s) => s.name.trim() && !s.completed);
      target = firstFilled >= 0 ? firstFilled : null;
    }

    if (target !== null && slots[target]?.name.trim()) {
      const task = slots[target];

      // If this slot has a parked session waiting, resume it instead of starting
      // fresh — otherwise the timer would restart from full duration and the
      // parked progress would be silently discarded. Route every resume entry
      // point (this button + the "session is waiting" link) through resume=1.
      if (
        suspended &&
        suspended.slot === target &&
        suspended.taskId === task.id &&
        suspended.date === dateKey(0)
      ) {
        router.push(
          `/session/${encodeURIComponent(suspended.taskId)}?resume=1&name=${encodeURIComponent(suspended.taskName)}&slot=${suspended.slot}&dur=${suspended.durationMin}`
        );
        return;
      }

      router.push(
        `/session/${encodeURIComponent(task.id)}?name=${encodeURIComponent(task.name)}&slot=${target}&dur=${durationMin}`
      );
    } else {
      // Free focus must still honour the chosen session length — without the
      // dur param the session screen falls back to the 25-minute default.
      router.push(`/session/free?dur=${durationMin}`);
    }
  }

  const showGoodPrompt = sessionCount >= 5 && selectedIndex !== null;
  const todayLabel = todayDate ? formatDate(todayDate) : "";

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        padding: "var(--ff-padding-screen)",
        maxWidth: "480px",
        margin: "0 auto",
        width: "100%",
      }}
    >
      <TodayStyles />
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

      {/* Task cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--ff-gap-tasks)" }}>
        {slots.map((slot, i) => {
          const isSelected = selectedIndex === i;
          return (
            <div key={slot.id}>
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
                  aria-label={slot.completed ? "Mark as not done" : "Mark complete"}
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
                  onFocus={() => {
                    if (!slot.completed) setSelectedIndex(i);
                  }}
                  readOnly={slot.completed}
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

              {/* Progressive disclosure: "What would make finishing this feel good?" */}
              {showGoodPrompt && isSelected && (
                <p
                  style={{
                    fontFamily: "var(--ff-font-body)",
                    fontSize: "11px",
                    color: "var(--ff-ink-muted)",
                    margin: "6px 4px 0",
                    fontStyle: "italic",
                  }}
                >
                  What would make finishing this feel good?
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Suspended session resume line */}
      {suspended && (
        <button
          onClick={() =>
            router.push(
              `/session/${encodeURIComponent(suspended.taskId)}?resume=1&name=${encodeURIComponent(suspended.taskName)}&slot=${suspended.slot}&dur=${suspended.durationMin}`
            )
          }
          style={{
            background: "none",
            border: "none",
            fontFamily: "var(--ff-font-body)",
            fontSize: "12px",
            color: "var(--ff-ocean-600)",
            cursor: "pointer",
            padding: "var(--ff-space-2) 4px 0",
            minHeight: "44px",
            textAlign: "left",
          }}
        >
          A session is waiting — pick up where you left off
        </button>
      )}

      {/* Today image — flex: 1 fills space between tasks and Start button */}
      <div
        style={{
          position: "relative",
          flex: 1,
          width: "100%",
          minHeight: "120px",
          borderRadius: "var(--ff-radius-md)",
          overflow: "hidden",
          margin: "var(--ff-space-6) 0",
        }}
      >
        <img
          src={getTimeOfDayImage()}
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

      {/* Duration selector */}
      <div
        style={{
          display: "flex",
          gap: "var(--ff-space-2)",
          marginBottom: "var(--ff-space-3)",
        }}
      >
        {DURATIONS.map((d) => {
          const active = durationMin === d.value;
          return (
            <button
              key={d.value}
              onClick={() => {
                setDurationMin(d.value);
                localStorage.setItem(DURATION_KEY, String(d.value));
              }}
              style={{
                flex: 1,
                padding: "10px 0",
                background: active ? "var(--ff-ocean-100)" : "transparent",
                border: `1px solid ${active ? "var(--ff-ocean-400)" : "var(--ff-ocean-100)"}`,
                borderRadius: "var(--ff-radius-pill)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "12px",
                fontWeight: active ? 500 : 400,
                color: active ? "var(--ff-ocean-600)" : "var(--ff-ink-muted)",
                cursor: "pointer",
                minHeight: "44px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "background var(--ff-ease-micro), border-color var(--ff-ease-micro)",
              }}
            >
              {d.label}
            </button>
          );
        })}
      </div>

      {/* Start Focusing button */}
      <button
        onClick={handleStartFocusing}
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
        Start Focusing
      </button>

      {/* Footer row: close the day + rhythm link + settings + garden icon */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "var(--ff-space-4)",
          paddingBottom: "var(--ff-space-2)",
        }}
      >
        <button
          onClick={() => router.push("/close")}
          style={{
            background: "none",
            border: "none",
            fontFamily: "var(--ff-font-body)",
            fontSize: "12px",
            color: "var(--ff-ink-muted)",
            cursor: "pointer",
            padding: "8px 0",
            minHeight: "44px",
          }}
        >
          Close the day
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--ff-space-1)" }}>
          {/* Rhythm link - progressive disclosure at 1+ sessions */}
          {sessionCount >= 1 && (
            <button
              onClick={() => router.push("/rhythm")}
              style={{
                background: "none",
                border: "none",
                fontFamily: "var(--ff-font-body)",
                fontSize: "12px",
                color: "var(--ff-ink-muted)",
                cursor: "pointer",
                padding: "8px",
                minHeight: "44px",
              }}
            >
              Your rhythm
            </button>
          )}

          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowSettings((v) => !v)}
              aria-label="Settings"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "8px",
                minHeight: "44px",
                minWidth: "44px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <GearIcon />
            </button>

            {showSettings && (
              <>
                <div
                  onClick={() => setShowSettings(false)}
                  style={{ position: "fixed", inset: 0, zIndex: 9 }}
                />
                <div
                  style={{
                    position: "absolute",
                    bottom: "calc(100% + 8px)",
                    right: 0,
                    background: "var(--ff-surface)",
                    border: "1px solid var(--ff-ocean-100)",
                    borderRadius: "var(--ff-radius-md)",
                    padding: "var(--ff-space-4)",
                    width: "220px",
                    zIndex: 10,
                    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.12)",
                  }}
                >
                  <p
                    style={{
                      fontFamily: "var(--ff-font-body)",
                      fontSize: "10px",
                      fontWeight: 500,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--ff-ink-muted)",
                      margin: "0 0 var(--ff-space-2) 0",
                    }}
                  >
                    Theme
                  </p>
                  <div style={{ display: "flex", gap: "var(--ff-space-1)", marginBottom: "var(--ff-space-4)" }}>
                    {THEME_OPTIONS.map((opt) => {
                      const active = theme === opt.value;
                      return (
                        <button
                          key={opt.value}
                          onClick={() => {
                            setTheme(opt.value);
                            setThemeState(opt.value);
                          }}
                          style={{
                            flex: 1,
                            padding: "8px 0",
                            background: active ? "var(--ff-ocean-100)" : "transparent",
                            border: `1px solid ${active ? "var(--ff-ocean-400)" : "var(--ff-ocean-100)"}`,
                            borderRadius: "var(--ff-radius-pill)",
                            fontFamily: "var(--ff-font-body)",
                            fontSize: "11px",
                            color: active ? "var(--ff-ocean-600)" : "var(--ff-ink-muted)",
                            cursor: "pointer",
                            minHeight: "44px",
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <p
                    style={{
                      fontFamily: "var(--ff-font-body)",
                      fontSize: "10px",
                      fontWeight: 500,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--ff-ink-muted)",
                      margin: "0 0 var(--ff-space-2) 0",
                    }}
                  >
                    Sound
                  </p>
                  <div style={{ display: "flex", gap: "var(--ff-space-1)" }}>
                    {[true, false].map((val) => {
                      const active = soundOn === val;
                      return (
                        <button
                          key={String(val)}
                          onClick={() => {
                            setSoundOn(val);
                            setSoundOnState(val);
                          }}
                          style={{
                            flex: 1,
                            padding: "8px 0",
                            background: active ? "var(--ff-ocean-100)" : "transparent",
                            border: `1px solid ${active ? "var(--ff-ocean-400)" : "var(--ff-ocean-100)"}`,
                            borderRadius: "var(--ff-radius-pill)",
                            fontFamily: "var(--ff-font-body)",
                            fontSize: "11px",
                            color: active ? "var(--ff-ocean-600)" : "var(--ff-ink-muted)",
                            cursor: "pointer",
                            minHeight: "44px",
                          }}
                        >
                          {val ? "On" : "Off"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => router.push("/garden")}
            aria-label="Focus Garden"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "8px",
              minHeight: "44px",
              minWidth: "44px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <GardenIcon />
          </button>
        </div>
      </div>
    </main>
  );
}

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

function GearIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ color: "var(--ff-ink-muted)" }}
    >
      <circle cx="10" cy="10" r="2.75" />
      <path d="M10 2.5v2M10 15.5v2M17.5 10h-2M4.5 10h-2M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4M15.3 15.3l-1.4-1.4M6.1 6.1L4.7 4.7" />
    </svg>
  );
}

function GardenIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ color: "var(--ff-ink-muted)" }}
    >
      <line x1="10" y1="16" x2="10" y2="9" />
      <path d="M10 13 C8 11 5 11 5 8 C5 8 8 7 10 10" />
      <path d="M10 11 C12 9 15 9 15 6 C15 6 12 5 10 8" />
      <line x1="6" y1="16" x2="14" y2="16" />
    </svg>
  );
}
