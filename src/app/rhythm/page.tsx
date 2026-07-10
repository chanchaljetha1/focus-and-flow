"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAllSessions } from "@/lib/db";
import type { Session } from "@/lib/db";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Monday-start column headers, matching the week convention below.
const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

// Local-calendar date key (YYYY-MM-DD). The old code keyed sessions by
// toISOString(), which is UTC — an evening session could land on the *next*
// day's cell (or fall outside the window entirely), so the heatmap disagreed
// with the local-time week/month counts. Every date in this file must go
// through this helper so the heatmap and the counts share one calendar.
function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getLastNDates(n: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(localDateKey(d));
  }
  return dates;
}

interface HeatmapCell {
  key: string;
  inWindow: boolean; // padding days (before the 30-day window / after today) render empty
}

// Week-aligned calendar covering the last 30 days: rows are Monday-start
// weeks, columns are weekdays, so a cell's position actually means something.
function buildHeatmapWeeks(): { weeks: HeatmapCell[][]; monthLabel: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const windowStart = new Date(today);
  windowStart.setDate(windowStart.getDate() - 29);

  // Back up to the Monday of the window's first week.
  const gridStart = new Date(windowStart);
  const dow = gridStart.getDay();
  gridStart.setDate(gridStart.getDate() - (dow === 0 ? 6 : dow - 1));

  const weeks: HeatmapCell[][] = [];
  const cursor = new Date(gridStart);
  while (cursor <= today) {
    const week: HeatmapCell[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({
        key: localDateKey(cursor),
        inWindow: cursor >= windowStart && cursor <= today,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }

  const startMonth = windowStart.toLocaleDateString("en-US", { month: "long" });
  const endMonth = today.toLocaleDateString("en-US", { month: "long" });
  const monthLabel =
    startMonth === endMonth ? startMonth : `${startMonth} – ${endMonth}`;

  return { weeks, monthLabel };
}

// Each intensity level gets a distinct hue, not just a lighter/darker shade of
// the same colour — a green → teal → deep-blue progression reads as "more"
// clearly in both light and dark mode, where a single-hue ramp collapsed. The
// filled levels are fixed hexes (not theme tokens) so the ramp stays monotonic
// regardless of theme; only the empty cell adapts to the background.
function sessionCountToColor(count: number): string {
  if (count <= 0) return "var(--ff-stone-100)";
  if (count === 1) return "#BFE3A8"; // soft green
  if (count === 2) return "#6BC7B0"; // mint-teal
  if (count === 3) return "#3A9AAE"; // teal
  return "#2E6E8E"; // deep blue
}

function getTimeOfDayInsight(sessions: Session[]): string | null {
  const completed = sessions.filter((s) => s.completed);

  // Gate: sessions must span at least 3 distinct days
  const distinctDays = new Set(
    completed.map((s) => localDateKey(new Date(s.startTime)))
  );
  if (distinctDays.size < 3) return null;

  // Group by time of day: morning (5-12), afternoon (12-17), evening (17-24/0-5)
  const buckets: Record<string, { count: number }> = {
    morning: { count: 0 },
    afternoon: { count: 0 },
    evening: { count: 0 },
  };

  for (const s of completed) {
    const hour = new Date(s.startTime).getHours();
    const bucket = hour >= 5 && hour < 12 ? "morning"
      : hour >= 12 && hour < 17 ? "afternoon"
      : "evening";
    buckets[bucket].count++;
  }

  // Find the bucket with the most sessions
  let bestBucket: string | null = null;
  let bestCount = 0;
  for (const [name, { count }] of Object.entries(buckets)) {
    if (count > bestCount) {
      bestCount = count;
      bestBucket = name;
    }
  }

  return bestBucket;
}

// Monday-start week boundary, matching src/lib/db.ts's getWeekMonday() convention
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getMonthStart(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d;
}

function getSessionCounts(sessions: Session[]): {
  thisWeek: number;
  thisMonth: number;
  allTime: number;
} {
  const completed = sessions.filter((s) => s.completed);
  const now = new Date();
  const weekStart = getWeekStart(now).getTime();
  const monthStart = getMonthStart(now).getTime();

  let thisWeek = 0;
  let thisMonth = 0;
  for (const s of completed) {
    if (s.startTime >= weekStart) thisWeek++;
    if (s.startTime >= monthStart) thisMonth++;
  }

  return { thisWeek, thisMonth, allTime: completed.length };
}

function getBestFocusDay(sessions: Session[]): string | null {
  const completed = sessions.filter((s) => s.completed);
  if (completed.length === 0) return null;

  // Only use sessions from the last 30 days for recency
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recent = completed.filter((s) => s.startTime >= cutoff);

  // Need at least 14 days of data (heuristic: 14+ sessions spread across days)
  const uniqueDays = new Set(
    recent.map((s) => localDateKey(new Date(s.startTime)))
  );
  if (uniqueDays.size < 14) return null;

  // Sum sessions per day-of-week
  const dayCounts: number[] = Array(7).fill(0);
  const dayOccurrences: number[] = Array(7).fill(0);

  for (const s of recent) {
    const dow = new Date(s.startTime).getDay();
    dayCounts[dow]++;
  }

  // Count how many times each weekday appeared in the 30-day window.
  // "T00:00:00" forces local-time parsing — a bare YYYY-MM-DD parses as UTC
  // midnight, which shifts the weekday for anyone west of UTC.
  const dates = getLastNDates(30);
  for (const d of dates) {
    const dow = new Date(d + "T00:00:00").getDay();
    dayOccurrences[dow]++;
  }

  const avgByDay = dayCounts.map((count, i) =>
    dayOccurrences[i] > 0 ? count / dayOccurrences[i] : 0
  );

  const maxAvg = Math.max(...avgByDay);
  if (maxAvg === 0) return null;

  const bestDow = avgByDay.indexOf(maxAvg);
  return DAY_NAMES[bestDow];
}

export default function RhythmPage() {
  const router = useRouter();
  const [sessionsByDate, setSessionsByDate] = useState<Record<string, number>>({});
  const [bestDay, setBestDay] = useState<string | null>(null);
  const [timeOfDayInsight, setTimeOfDayInsight] = useState<string | null>(null);
  const [sessionCounts, setSessionCounts] = useState({
    thisWeek: 0,
    thisMonth: 0,
    allTime: 0,
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getAllSessions().then((sessions) => {
      const map: Record<string, number> = {};
      for (const s of sessions) {
        if (!s.completed) continue;
        const date = localDateKey(new Date(s.startTime));
        map[date] = (map[date] ?? 0) + 1;
      }
      setSessionsByDate(map);
      setBestDay(getBestFocusDay(sessions));
      setTimeOfDayInsight(getTimeOfDayInsight(sessions));
      setSessionCounts(getSessionCounts(sessions));
      setLoaded(true);
    });
  }, []);

  const { weeks, monthLabel } = buildHeatmapWeeks();

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: "var(--ff-bg)",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "var(--ff-space-4) var(--ff-space-6)",
          maxWidth: "480px",
          margin: "0 auto",
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: "var(--ff-space-3)",
        }}
      >
        <button
          onClick={() => router.push("/today")}
          aria-label="Back to today"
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
            flexShrink: 0,
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="13 4 7 10 13 16" />
          </svg>
        </button>
        <span
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "14px",
            fontWeight: 500,
            color: "var(--ff-ink-soft)",
            letterSpacing: "0.01em",
          }}
        >
          Your focus rhythm
        </span>
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "0 var(--ff-space-6) var(--ff-space-12)",
        }}
      >
        <div style={{ width: "100%", maxWidth: "480px" }}>
          {/* Heatmap — month label, weekday header, then Monday-start weeks.
              One row per week, one column per weekday, most recent week last. */}
          {loaded && (
            <div>
              <p
                style={{
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "11px",
                  fontWeight: 500,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "var(--ff-ink-muted)",
                  textAlign: "center",
                  margin: "0 0 var(--ff-space-3) 0",
                }}
              >
                {monthLabel}
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 24px)",
                  gap: "4px",
                  justifyContent: "center",
                }}
              >
                {WEEKDAY_LABELS.map((label, i) => (
                  <div
                    key={`${label}-${i}`}
                    style={{
                      fontFamily: "var(--ff-font-body)",
                      fontSize: "10px",
                      color: "var(--ff-ink-muted)",
                      textAlign: "center",
                      lineHeight: "16px",
                      userSelect: "none",
                    }}
                  >
                    {label}
                  </div>
                ))}

                {weeks.flat().map((cell) => (
                  <div
                    key={cell.key}
                    title={cell.inWindow ? cell.key : undefined}
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "6px",
                      background: cell.inWindow
                        ? sessionCountToColor(sessionsByDate[cell.key] ?? 0)
                        : "transparent",
                      transition: "background 0.2s ease",
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Day-of-week insight */}
          {loaded && bestDay && (
            <p
              style={{
                marginTop: "var(--ff-space-8)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "14px",
                color: "var(--ff-ink-muted)",
                textAlign: "center",
                lineHeight: 1.6,
              }}
            >
              You tend to focus best on {bestDay}s.
            </p>
          )}

          {/* Time-of-day insight — shown once sessions span 3+ distinct days */}
          {loaded && timeOfDayInsight && (
            <p
              style={{
                marginTop: bestDay ? "var(--ff-space-2)" : "var(--ff-space-8)",
                fontFamily: "var(--ff-font-body)",
                fontSize: "12px",
                color: "var(--ff-ink-muted)",
                textAlign: "center",
                lineHeight: 1.6,
              }}
            >
              You tend to focus in the {timeOfDayInsight}.
            </p>
          )}

          {/* Session count stats — plain counts only, no bars or charts */}
          {loaded && (
            <div
              style={{
                marginTop:
                  bestDay || timeOfDayInsight
                    ? "var(--ff-space-2)"
                    : "var(--ff-space-8)",
              }}
            >
              <p
                style={{
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "12px",
                  color: "var(--ff-ink-muted)",
                  textAlign: "center",
                  lineHeight: 1.6,
                }}
              >
                {sessionCounts.thisWeek} sessions this week.
              </p>
              <p
                style={{
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "12px",
                  color: "var(--ff-ink-muted)",
                  textAlign: "center",
                  lineHeight: 1.6,
                }}
              >
                {sessionCounts.thisMonth} sessions this month.
              </p>
              <p
                style={{
                  fontFamily: "var(--ff-font-body)",
                  fontSize: "12px",
                  color: "var(--ff-ink-muted)",
                  textAlign: "center",
                  lineHeight: 1.6,
                }}
              >
                {sessionCounts.allTime} sessions all time.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
