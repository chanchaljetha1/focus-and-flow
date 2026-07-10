// src/lib/cafe-arrival.ts
//
// The Arrival Card (Addendum §5.1) — pure copy + selection for the break
// screen's session-end reward moment: "A ceramic mug settled on the rail."
//
// Same discipline as the derivation engine: no window, no React, no
// Date.now() — `now` is a parameter so selection is unit-testable. Copy is
// deterministic per session (hashStr), so revisiting a break never rewords
// the same arrival.
//
// Voice rules (§5.1/§9): item + gentle placement verb + location. Never a
// number, never "reward"/"unlocked", never an exclamation mark. Verbs are
// simple past with no possessive pronoun, so bare-plural item names
// ("espresso spoons in a glass") need no subject-verb agreement handling.

import type { Session } from "./db";
import type { PlacedItem, CafeZone } from "./cafe";
import { buildCafeState, hashStr } from "./cafe";

// The card only appears on a break reached directly after a completed
// session. Opening /break any other way (deep link, stale tab restored
// hours later) shows no card — arrival is a moment, not a status.
export const RECENT_ARRIVAL_WINDOW_MS = 10 * 60_000;

const ZONE_PLACE: Record<CafeZone, string> = {
  shelfA: "on the shelf",
  shelfB: "on the shelf",
  mugRail: "on the rail",
  counter: "on the counter",
  drawer: "in the drawer",
  wall: "on the wall",
  floor: "by the counter",
};

const PLACEMENT_VERBS = ["settled", "found a home", "came to rest", "arrived"];

// Past ~100 sessions the slots are full and a session deepens the room
// instead of adding an object (§3.2) — the card speaks of the room itself.
const DEPTH_LINES = [
  "The corner grew a little richer.",
  "The room settled a shade deeper.",
  "Something in the corner deepened.",
];

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** One gentle sentence announcing what this session added to the café. */
export function arrivalLine(item: PlacedItem): string {
  const hash = hashStr(item.sessionId);
  if (item.depthDetail) {
    return DEPTH_LINES[hash % DEPTH_LINES.length];
  }
  const verb = PLACEMENT_VERBS[hash % PLACEMENT_VERBS.length];
  return `${capitalize(item.name)} ${verb} ${ZONE_PLACE[item.zone]}.`;
}

/**
 * The item earned by the most recent completed session, or null if there is
 * none or it ended longer than RECENT_ARRIVAL_WINDOW_MS before `now`.
 */
export function latestArrival(sessions: Session[], now: number): PlacedItem | null {
  const completed = sessions.filter((s) => s.completed);
  if (completed.length === 0) return null;

  // Same ordering rule as the engine: startTime, tie-broken on id.
  const newest = completed.reduce((a, b) =>
    b.startTime > a.startTime || (b.startTime === a.startTime && b.id > a.id) ? b : a
  );
  if (now - newest.endTime > RECENT_ARRIVAL_WINDOW_MS) return null;

  const state = buildCafeState(sessions);
  return state.placedItems.find((p) => p.sessionId === newest.id) ?? null;
}
