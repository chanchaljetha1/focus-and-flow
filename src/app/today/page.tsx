"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
<<<<<<< HEAD
import { getTimeOfDayImage } from "@/lib/atmosphere";
import { getTodayDay, getDay, saveDay, addSession, getSessionCountsByTaskId, Day, DayTask } from "@/lib/db";
=======
import { getTodayDay, getDay, saveDay, addSession, getSessionCountsByTaskId, Day, DayTask } from "@/lib/db";
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
import { getSessionCount } from "@/lib/progressive";
import { getTheme, setTheme, isSoundOn, setSoundOn, Theme } from "@/lib/settings";


const SUSPENDED_KEY = "ff_suspended";
const DURATION_KEY = "ff_duration";
const VALID_DURATIONS = [15, 25, 50];

function readPreferredDuration(): number {
  if (typeof window === "undefined") return 25;
  try {
    const stored = parseInt(localStorage.getItem(DURATION_KEY) ?? "", 10);
    return VALID_DURATIONS.includes(stored) ? stored : 25;
  } catch {
    return 25;
  }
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

function emptySlot(index: number, date = "pending"): TaskSlot {
  return { id: `task-${date}-${index}`, name: "", sessionCount: 0, completed: false };
}

const MAX_DOTS = 4;

// The Focus Garden entry point is hidden from the UI (the Café Corner is the
// living record now), but all garden code — route, renderer, icon — stays in
// the codebase. Flip this to bring the icon back.
const SHOW_GARDEN_ENTRY = false;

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

interface CarryOffer {
  id: string;
  name: string;
}

// Shown when every filled task is complete. No achievement or hustle framing —
// the day is simply met; anything more is offered freely. Rotated by date so it
// doesn't repeat back-to-back.
const ALL_COMPLETE_MESSAGES = [
  "Today is complete. Anything from here is yours, freely.",
  "You've already shown up fully today. Whatever comes next asks nothing of you.",
  "Three tasks met. This time is simply extra light.",
  "Nothing left to prove today. Stay only if it feels good.",
  "You did what you came to do. The rest of today belongs to you.",
  "Today's version of enough has been met. Everything after this is a gift, not a task.",
  "All three tasks done for the day. From here, focus is just something you enjoy.",
];

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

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
<<<<<<< HEAD
  const [todayImage, setTodayImage] = useState("/images/Night.png");
=======
  const [todayImage, setTodayImage] = useState("/images/today-header.png");
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
  const [loaded, setLoaded] = useState(false);
  const [durationMin, setDurationMin] = useState(25);
  const [suspended, setSuspended] = useState<SuspendedSession | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setThemeState] = useState<Theme>("system");
  const [soundOn, setSoundOnState] = useState(true);
  // Session dots come from the Session history (one source of truth), so a task
  // carried over from yesterday shows its prior sessions immediately.
  const [sessionCounts, setSessionCounts] = useState<Record<string, number>>({});
  // Yesterday's uncompleted tasks, offered once in today's empty slots.
  const [ghostAssign, setGhostAssign] = useState<Record<number, CarryOffer>>({});
  // Task ids that carried over from a prior day — get the continued-task glyph.
  const [continuedIds, setContinuedIds] = useState<Set<string>>(new Set());
  const inputRefs = useRef<(HTMLInputElement | null)[]>([null, null, null]);
  const persistRef = useRef(false);

  useEffect(() => {
    const today = dateKey(0);

    async function load() {
      const todayDay = await getTodayDay();

      setTodayDate(today);
      setTodayImage(getTimeOfDayImage());
      setThemeState(getTheme());
      setSoundOnState(isSoundOn());
      setDurationMin(readPreferredDuration());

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
        return emptySlot(i, today);
      });

      setSlots(merged);

      // Session dots from history (one source of truth).
      const counts = await getSessionCountsByTaskId();
      setSessionCounts(counts);

      // Yesterday Continuation Prompt: offer each of yesterday's uncompleted
      // tasks once, in an empty slot, in original order. A task marked complete
      // is never offered; session count is irrelevant to whether it qualifies.
      const yesterday = await getDay(dateKey(1));
      const priorIds = new Set<string>((yesterday?.tasks ?? []).map((t) => t.id));
      setContinuedIds(priorIds);

      const offers: CarryOffer[] = (yesterday?.tasks ?? [])
        .filter((t) => t.name.trim() && !t.completed)
        .map((t) => ({ id: t.id, name: t.name }));

      const emptyIdx = merged
        .map((s, i) => (s.name.trim() ? -1 : i))
        .filter((i) => i >= 0);
      const assign: Record<number, CarryOffer> = {};
      offers.forEach((o, k) => {
        // Don't re-offer a task that's already sitting in today's slots
        // (e.g. it was accepted earlier today, before a reload).
        const alreadyHere = merged.some((s) => s.id === o.id);
        if (!alreadyHere && emptyIdx[k] !== undefined) assign[emptyIdx[k]] = o;
      });
      setGhostAssign(assign);

      setLoaded(true);
    }

    load().catch(() => {
      setTodayDate(today);
      setTodayImage(getTimeOfDayImage());
      setThemeState(getTheme());
      setSoundOnState(isSoundOn());
      setDurationMin(readPreferredDuration());
      setLoaded(true);
    });
  }, []);

  // Write-through to IDB on name changes, after initial load
  useEffect(() => {
    if (!loaded) return;
    if (!persistRef.current) {
      persistRef.current = true;
      return;
    }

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
    // Completion is a soft layer — completed tasks stay tappable and can still
    // be edited or run against; nothing is blocked.
    setSelectedIndex(index);
    inputRefs.current[index]?.focus();
  }

  // Accepting a yesterday-continuation offer: the tap is the "yes." The slot
  // reopens the *same task identity* (same id), so its prior sessions surface
  // immediately as filled dots, and it picks up the continued-task glyph.
  function handleAcceptGhost(index: number, offer: CarryOffer) {
    setSlots((prev) =>
      prev.map((s, i) =>
        i === index
          ? { id: offer.id, name: offer.name, sessionCount: 0, completed: false }
          : s
      )
    );
    setContinuedIds((prev) => new Set(prev).add(offer.id));
    setGhostAssign((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    setSelectedIndex(index);
    setTimeout(() => inputRefs.current[index]?.focus(), 0);
  }

  function toggleComplete(index: number, e: React.MouseEvent) {
    e.stopPropagation();
    // A task needs a name before it can be done — an unnamed slot's circle
    // simply invites naming instead.
    if (!slots[index]?.name.trim()) {
      setSelectedIndex(index);
      inputRefs.current[index]?.focus();
      return;
    }
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, completed: !s.completed } : s))
    );
  }

  function handleStartFocusing() {
    // When every filled task is complete, the primary action is Free Focus —
    // an untracked-target session (still logged, still feeds the garden).
    if (allTasksComplete) {
      router.push(`/session/free?dur=${durationMin}`);
      return;
    }

    let target = selectedIndex;
    // Default to the first unfinished task, but honour an explicit selection of
    // a completed one (running a session against it is allowed, just not the
    // default).
    if (target === null || !slots[target]?.name.trim()) {
      const firstOpen = slots.findIndex((s) => s.name.trim() && !s.completed);
      target = firstOpen >= 0 ? firstOpen : slots.findIndex((s) => s.name.trim());
      if (target < 0) target = null;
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

  const filledSlots = slots.filter((s) => s.name.trim());
  // "All done" means the full ritual: three tasks named AND all three checked.
  // With one or two tasks the normal Start Focusing flow stays — the message
  // (and Free Focus) never claims "all three" when three don't exist.
  const allTasksComplete =
    loaded && filledSlots.length === 3 && filledSlots.every((s) => s.completed);
  const allCompleteMessage =
    ALL_COMPLETE_MESSAGES[dayOfYear(new Date()) % ALL_COMPLETE_MESSAGES.length];

  // Dots reflect the Session history for this task id (falls back to the
  // slot's own counter), so continued tasks show prior sessions right away.
  const dotCount = (s: TaskSlot) =>
    Math.max(s.sessionCount, sessionCounts[s.id] ?? 0);

<<<<<<< HEAD
  return (
    <main
      className="ff-screen-enter ff-ritual-screen ff-today-shell"
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        padding: "var(--ff-padding-screen)",
        maxWidth: "480px",
        margin: "0 auto",
        width: "100%",
        background: "var(--ff-bg)",
      }}
    >
      <TodayStyles />
      <header className="ff-today-hero">
        <Image
          src={todayImage}
          alt=""
          fill
          priority
          sizes="(max-width: 480px) 100vw, 480px"
          className="ff-cinematic-image"
        />
        <div className="ff-editorial-rail" aria-hidden="true">
          <span>Focus / Flow</span>
          <span>Today&apos;s quiet work</span>
        </div>
        <div className="ff-today-hero-copy">
          <p className="ff-today-kicker">Begin with what matters</p>
          <h1 className="ff-today-title">
            Make room for
            <br />
            <i>what matters.</i>
          </h1>
          <p className="ff-today-date">{todayLabel}</p>
        </div>
      </header>

      <div className="ff-section-rail">Your three</div>
      <h2 className="ff-today-plan-title">What would feel meaningful today?</h2>
=======
  return (
    <main
      className="ff-screen-enter"
      style={{
        // Framed screen: a hairline border + soft layered shadow lift the
        // whole surface off the page for a gentle 3D card effect.
        minHeight: "calc(100dvh - 2 * var(--ff-space-3))",
        display: "flex",
        flexDirection: "column",
        padding: "var(--ff-padding-screen)",
        maxWidth: "480px",
        margin: "var(--ff-space-3) auto",
        width: "calc(100% - 2 * var(--ff-space-3))",
        background: "var(--ff-bg)",
        border: "1px solid var(--ff-ocean-100)",
        borderRadius: "var(--ff-radius-lg)",
        boxShadow:
          "0 1px 2px var(--ff-shadow-soft), 0 8px 20px var(--ff-shadow-soft), 0 20px 44px var(--ff-shadow-soft)",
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
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5

      {/* Task cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--ff-gap-tasks)" }}>
        {slots.map((slot, i) => {
          const isSelected = selectedIndex === i;
          const completed = slot.completed;
          const ghost = ghostAssign[i];
          const showGhost = !!ghost && !slot.name.trim();
          const isContinued = !!slot.name.trim() && continuedIds.has(slot.id);
          const count = dotCount(slot);

          const cardBg = completed
            ? "var(--ff-mist-50)"
            : isSelected
            ? "var(--ff-ocean-100)"
            : "var(--ff-surface)";
          const cardBorder = completed
            ? "var(--ff-mist-100)"
            : isSelected
            ? "var(--ff-ocean-400)"
            : "var(--ff-ocean-100)";

          return (
            <div key={slot.id}>
              <div
                className="ff-task-card"
                onClick={() =>
                  showGhost ? handleAcceptGhost(i, ghost!) : handleCardClick(i)
                }
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "var(--ff-padding-card)",
                  background: cardBg,
                  border: `0.5px solid ${cardBorder}`,
                  borderRadius: "var(--ff-radius-md)",
                  gap: "var(--ff-space-3)",
                  cursor: showGhost ? "pointer" : "text",
                  transition: "border-color var(--ff-ease-micro), background var(--ff-ease-micro)",
<<<<<<< HEAD
                  minHeight: "var(--ff-space-16)",
=======
                  minHeight: "62px",
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
                  animationDelay: `${80 + i * 80}ms`,
                }}
              >
                {/* Completion toggle — soft, reversible. Needs a named task;
                    on an empty slot it hands focus to the input instead. */}
                <button
                  onClick={(e) => toggleComplete(i, e)}
                  aria-label={completed ? "Mark as not done" : "Mark complete"}
                  aria-disabled={!slot.name.trim()}
                  style={{
                    flexShrink: 0,
                    width: "44px",
                    height: "44px",
                    border: "none",
                    background: "transparent",
                    cursor: slot.name.trim() ? "pointer" : "text",
                    opacity: slot.name.trim() || completed ? 1 : 0.55,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                    transition: "opacity var(--ff-ease-micro)",
                    minWidth: "44px",
                  }}
                >
                  <span
                    className={completed ? "ff-check-circle ff-check-pop" : "ff-check-circle"}
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "50%",
                      border: `1.5px solid ${completed ? "var(--ff-mist-600)" : "var(--ff-stone-200)"}`,
                      background: completed ? "var(--ff-mist-600)" : "transparent",
                      display: "grid",
                      placeItems: "center",
                      transition: "background var(--ff-ease-micro), border-color var(--ff-ease-micro)",
                    }}
                  >
                    {completed && (
                      <svg width="12" height="10" viewBox="0 0 10 8" fill="none">
                        <path
                          d="M1 4L3.5 6.5L9 1"
                          stroke="var(--ff-white)"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                </button>

                {/* Continued-task glyph — ambient marker on a carried task. */}
                {isContinued && !completed && <SprigGlyph />}

                {showGhost ? (
                  <span
                    style={{
                      flex: 1,
                      fontFamily: "var(--ff-font-body)",
                      fontSize: "13px",
                      fontStyle: "italic",
                      color: "var(--ff-ink-muted)",
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Yesterday you were working on {ghost!.name} — want to continue?
                  </span>
                ) : (
                  <div style={{ flex: 1, minWidth: 0, position: "relative" }}>
                    <input
                      ref={(el) => { inputRefs.current[i] = el; }}
                      type="text"
                      value={slot.name}
                      onChange={(e) => updateSlotName(i, e.target.value)}
                      onFocus={() => setSelectedIndex(i)}
                      aria-label={`Task ${i + 1}`}
                      placeholder={i === 0 ? "What's the most important thing today?" : ""}
                      className={i === 0 ? "ff-primary-task" : undefined}
                      style={{
                        width: "100%",
                        border: "none",
                        outline: "none",
                        padding: 0,
                        background: "transparent",
                        fontFamily: "var(--ff-font-body)",
                        fontSize: "15px",
                        minHeight: "44px",
                        lineHeight: 1.45,
                        color: completed ? "var(--ff-ink-muted)" : "var(--ff-ink)",
                        minWidth: 0,
                        caretColor: "var(--ff-ocean-400)",
                        transition: "color var(--ff-ease-complete)",
                      }}
                    />
                    {/* Strikethrough mirror — an invisible copy of the text so
                        the line is exactly as long as the words, sweeping
                        left-to-right when the task is marked done. */}
                    <span
                      aria-hidden="true"
                      className={`ff-strike${completed && slot.name.trim() ? " ff-strike-on" : ""}`}
                    >
                      {slot.name}
                    </span>
                  </div>
                )}

                {/* Session dots (hidden on a ghost offer row). One empty dot
                    to begin; each session adds a filled dot up to four; from
                    the fifth the dots give way to "5×", "6×", "7×"… */}
                {!showGhost && (
                  <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                    {count > MAX_DOTS ? (
                      <span
                        style={{
                          fontFamily: "var(--ff-font-body)",
                          fontSize: "11px",
                          fontWeight: 500,
                          color: "var(--ff-ocean-400)",
                          letterSpacing: "0.02em",
                        }}
                      >
                        {count}×
                      </span>
                    ) : (
                      <div style={{ display: "flex", gap: "4px" }}>
                        {Array.from({ length: Math.max(count, 1) }).map((_, d) => (
                          <div
                            key={d}
                            style={{
                              width: "7px",
                              height: "7px",
                              borderRadius: "50%",
                              background:
                                d < count
                                  ? "var(--ff-ocean-400)"
                                  : "var(--ff-ocean-100)",
                              transition: "background var(--ff-ease-micro)",
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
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

<<<<<<< HEAD
      {/* All-tasks-complete message — a single rotating line where a nudge
=======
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
        <Image
          src={todayImage}
          alt=""
          fill
          priority
          sizes="(max-width: 480px) calc(100vw - 64px), 432px"
          className="ff-today-visual"
          style={{
            objectFit: "cover",
            objectPosition: "center",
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

      {/* All-tasks-complete message — a single rotating line where a nudge
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
          would sit. Completed cards stay visible above; nothing collapses. */}
      {allTasksComplete && (
        <p
          style={{
            fontFamily: "var(--ff-font-display)",
            fontSize: "16px",
            fontWeight: 300,
            lineHeight: 1.4,
            letterSpacing: "-0.01em",
            color: "var(--ff-ink-soft)",
            textAlign: "center",
            margin: "0 0 var(--ff-space-4) 0",
          }}
        >
          {allCompleteMessage}
        </p>
      )}

      {/* Duration selector */}
      <div
        className="ff-today-actions"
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
        className="ff-primary-action"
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
        {allTasksComplete ? "Free Focus" : "Start Focusing"}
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
                    boxShadow: "0 4px 16px var(--ff-shadow-popover)",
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

          {SHOW_GARDEN_ENTRY && (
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
          )}

          {/* The Café Corner (Screen 6, replacing the garden — kept alongside
              during the incremental build, Addendum §0). */}
          <button
            onClick={() => router.push("/cafe")}
            aria-label="The Corner"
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
            <CafeIcon />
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
      /* Strikethrough mirror: invisible text copy overlaying the input, so its
         width equals the text width; the line sweeps in via scaleX. */
      .ff-strike {
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        max-width: 100%;
        overflow: hidden;
        white-space: nowrap;
        pointer-events: none;
        color: transparent;
        font-family: var(--ff-font-body);
        font-size: 15px;
      }
      .ff-strike::after {
        content: "";
        position: absolute;
        left: 0;
        top: 50%;
        width: 100%;
        height: 1.5px;
        border-radius: 1px;
        background: var(--ff-ink-muted);
        transform: scaleX(0);
        transform-origin: left center;
        transition: transform var(--ff-ease-complete);
      }
      .ff-strike-on::after {
        transform: scaleX(1);
      }
      .ff-task-card {
        animation: ffTaskCardIn var(--ff-ease-lift) both;
      }
<<<<<<< HEAD
      /* A small settle when the circle fills. */
=======
      .ff-today-visual {
        animation: ffTodayImageBreathe 10s ease-in-out infinite alternate;
        transform-origin: center;
        will-change: transform;
      }
      /* A small settle when the circle fills. */
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
      @keyframes ffCheckPop {
        0%   { transform: scale(0.85); }
        60%  { transform: scale(1.12); }
        100% { transform: scale(1); }
      }
      @keyframes ffTaskCardIn {
        from { opacity: 0; transform: translateY(10px); }
        to   { opacity: 1; transform: translateY(0); }
      }
<<<<<<< HEAD
      .ff-check-pop {
        animation: ffCheckPop 300ms ease-out;
      }
=======
      @keyframes ffTodayImageBreathe {
        from { transform: scale(1); }
        to   { transform: scale(1.025); }
      }
      .ff-check-pop {
        animation: ffCheckPop 300ms ease-out;
      }
      @media (prefers-color-scheme: dark) {
        .ff-today-image-fade { opacity: 0; }
      }
      [data-theme="dark"] .ff-today-image-fade { opacity: 0; }
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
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

// Continued-task glyph — a small open sprig/leaf outline reusing the Focus
// Garden's organic-curve language. Deliberately binary and subtle; never reads
// as urgent or overdue.
function SprigGlyph() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, color: "var(--ff-ocean-200)" }}
    >
      <path
        d="M6 11 L6 5"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M6 6 C3.5 5.5 2.5 3.5 3 1.5 C5 1.5 6.2 3 6 5.5"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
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

// A small coffee cup — the entrance to The Corner.
function CafeIcon() {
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
      <path d="M4 8 H14 V12 A3 3 0 0 1 11 15 H7 A3 3 0 0 1 4 12 Z" />
      <path d="M14 9 H16 A2 2 0 0 1 16 13 H14" />
      <line x1="7" y1="3.5" x2="7" y2="5.5" />
      <line x1="10.5" y1="3.5" x2="10.5" y2="5.5" />
    </svg>
  );
}
