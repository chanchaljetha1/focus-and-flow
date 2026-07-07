import { openDB, DBSchema, IDBPDatabase } from "idb";

// --- Types ---

export interface Interruption {
  leftAt: number;
  returnedAt: number;
}

export interface Session {
  id: string;
  taskName: string;
  taskId: string;
  startTime: number;
  endTime: number;
  plannedDuration: number;
  actualFocusTime: number;
  interruptions: Interruption[];
  soundUsed: string;
  completed: boolean;
}

export interface DayTask {
  id: string;
  name: string;
  sessionCount: number;
  completed?: boolean;
}

export interface ClosingReflection {
  whatWorked: string;
  carryForward: string;
}

export interface Day {
  date: string; // YYYY-MM-DD
  tasks: DayTask[];
  closingReflection: ClosingReflection;
  sessionCount: number;
}

export interface GardenState {
  totalSessions: number;
  allThreeTaskDaySessionIndices: number[];
  weeksWith1PlusSession: number;
  firstSessionDate: Date | null;
}

// --- Schema ---

interface FocusFlowDB extends DBSchema {
  sessions: {
    key: string;
    value: Session;
  };
  days: {
    key: string;
    value: Day;
  };
}

// --- DB singleton ---

let dbPromise: Promise<IDBPDatabase<FocusFlowDB>> | null = null;
let _idbUnavailable = false;

export function isIdbUnavailable(): boolean {
  return _idbUnavailable;
}

export function getDB(): Promise<IDBPDatabase<FocusFlowDB>> {
  if (!dbPromise) {
    dbPromise = openDB<FocusFlowDB>("focus-flow", 1, {
      upgrade(db) {
        db.createObjectStore("sessions", { keyPath: "id" });
        db.createObjectStore("days", { keyPath: "date" });
      },
    }).catch((err) => {
      _idbUnavailable = true;
      throw err;
    });
  }
  return dbPromise;
}

// --- Session CRUD ---

export async function addSession(
  data: Omit<Session, "id">
): Promise<Session> {
  const db = await getDB();
  const session: Session = { id: crypto.randomUUID(), ...data };
  await db.put("sessions", session);
  return session;
}

export async function getSession(id: string): Promise<Session | undefined> {
  const db = await getDB();
  return db.get("sessions", id);
}

export async function getAllSessions(): Promise<Session[]> {
  const db = await getDB();
  return db.getAll("sessions");
}

export async function updateSession(session: Session): Promise<void> {
  const db = await getDB();
  await db.put("sessions", session);
}

// Session dots are computed from the Session records themselves (one source of
// truth) rather than a stored per-task counter. This lets a task continued from
// a previous day surface its prior sessions immediately: its dots reflect all
// Session records sharing that task id, across every day.
export async function getSessionCountsByTaskId(): Promise<Record<string, number>> {
  const sessions = await getAllSessions();
  const counts: Record<string, number> = {};
  for (const s of sessions) {
    if (!s.completed) continue;
    counts[s.taskId] = (counts[s.taskId] ?? 0) + 1;
  }
  return counts;
}

// --- Day CRUD ---

function todayKey(): string {
  return new Date().toISOString().split("T")[0];
}

function emptyDay(date: string): Day {
  return {
    date,
    tasks: [],
    closingReflection: { whatWorked: "", carryForward: "" },
    sessionCount: 0,
  };
}

export async function saveDay(day: Day): Promise<void> {
  const db = await getDB();
  await db.put("days", day);
}

export async function getDay(date: string): Promise<Day | undefined> {
  const db = await getDB();
  return db.get("days", date);
}

export async function getTodayDay(): Promise<Day> {
  const date = todayKey();
  return (await getDay(date)) ?? emptyDay(date);
}

// --- Garden State ---

function getWeekMonday(date: Date): string {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().split("T")[0];
}

// Days on which all three tasks were touched (Addendum §4.4) — drives the
// bloom vase's stem count in the Café Corner. Same rule as the garden's
// all-three-day map below.
export async function getBloomDayCount(): Promise<number> {
  const db = await getDB();
  const allDays = await db.getAll("days");
  return allDays.filter(
    (d) => d.tasks.length === 3 && d.tasks.every((t) => t.sessionCount >= 1)
  ).length;
}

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
    totalSessions: completed.reduce((acc, s) => acc + (s.plannedDuration >= 50 ? 2 : 1), 0),
    allThreeTaskDaySessionIndices,
    weeksWith1PlusSession: weekSet.size,
    firstSessionDate,
  };
}

/*
 * Usage example (round-trip):
 *
 * const session = await addSession({
 *   taskName: 'Write report', taskId: 'task-abc',
 *   startTime: Date.now(), endTime: Date.now() + 25 * 60 * 1000,
 *   plannedDuration: 25, actualFocusTime: 25,
 *   interruptions: [], soundUsed: 'rain', completed: true,
 * });
 * const retrieved = await getSession(session.id);
 * // retrieved.taskName === 'Write report'  => true
 */
