// src/lib/cafe-arrival.test.ts
//
// Arrival Card copy + selection tests (§5.1). Same runner situation as
// cafe.test.ts: Node's built-in `node:test` + `node:assert`, extensionless
// imports — run with a TypeScript-aware runner, e.g.:
//
//   npx tsx --test src/lib/cafe-arrival.test.ts

import test from "node:test";
import assert from "node:assert/strict";
import type { Session } from "./db";
import type { PlacedItem } from "./cafe";
import { CAFE_COLORWAYS } from "./cafe";
import {
  arrivalLine,
  latestArrival,
  RECENT_ARRIVAL_WINDOW_MS,
} from "./cafe-arrival";

// ─── Fixtures ────────────────────────────────────────────────────────────────

let uid = 0;
function makeSession(over: Partial<Session> = {}): Session {
  uid += 1;
  const start = over.startTime ?? 1_700_000_000_000 + uid * 3_600_000;
  const planned = over.plannedDuration ?? 25;
  return {
    id: over.id ?? `s-${uid}`,
    taskName: over.taskName ?? "Deep work",
    taskId: over.taskId ?? "task-1",
    startTime: start,
    endTime: over.endTime ?? start + planned * 60_000,
    plannedDuration: planned,
    actualFocusTime: over.actualFocusTime ?? planned,
    interruptions: over.interruptions ?? [],
    soundUsed: over.soundUsed ?? "rain",
    completed: over.completed ?? true,
  };
}

function makeItem(over: Partial<PlacedItem> = {}): PlacedItem {
  return {
    sessionId: "s-fixture",
    itemId: "ceramic-mug",
    symbolId: "it-ceramic-mug",
    built: true,
    name: "a ceramic mug",
    drink: "cappuccino",
    zone: "mugRail",
    slotIndex: 0,
    x: 100,
    y: 100,
    colorway: CAFE_COLORWAYS.cream,
    variantIndex: 0,
    earnedAt: 1_700_000_000_000,
    taskName: "Deep work",
    ...over,
  };
}

// §9 voice guard: things arrive, the user never "earns" or "unlocks" them.
// No numerals, no exclamation marks, no achievement vocabulary — ever.
const FORBIDDEN = /\bunlocked?\b|\bearned?\b|\breward\b|\brare\b|\bcomplete\b|\bprogress\b|\blevel\b|\bstreak\b|[0-9!]/i;

// ─── arrivalLine ─────────────────────────────────────────────────────────────

test("arrivalLine: item + placement verb + location, capitalized, one sentence", () => {
  const line = arrivalLine(makeItem());
  assert.match(line, /^A ceramic mug .+ on the rail\.$/);
});

test("arrivalLine is deterministic — same item, same story", () => {
  const item = makeItem();
  assert.equal(arrivalLine(item), arrivalLine(item));
});

test("arrivalLine varies across sessions but stays in format", () => {
  const zones: Array<[PlacedItem["zone"], string]> = [
    ["shelfA", "on the shelf"],
    ["shelfB", "on the shelf"],
    ["counter", "on the counter"],
    ["drawer", "in the drawer"],
    ["wall", "on the wall"],
    ["floor", "by the counter"],
    ["mugRail", "on the rail"],
  ];
  for (const [zone, place] of zones) {
    for (let i = 0; i < 8; i++) {
      const line = arrivalLine(makeItem({ sessionId: `s-${zone}-${i}`, zone }));
      assert.ok(line.endsWith(`${place}.`), `${line} should end with "${place}."`);
    }
  }
});

test("arrivalLine handles plural item names without agreement errors", () => {
  // "espresso spoons in a glass" is a bare plural — the line must not pair it
  // with "has" or "its".
  for (let i = 0; i < 8; i++) {
    const line = arrivalLine(
      makeItem({
        sessionId: `s-plural-${i}`,
        itemId: "espresso-spoons",
        name: "espresso spoons in a glass",
        zone: "counter",
      })
    );
    assert.doesNotMatch(line, /\bhas\b|\bits\b/);
  }
});

test("arrivalLine for a depth-detail session speaks of the room, not an object", () => {
  const line = arrivalLine(
    makeItem({ slotIndex: -1, depthDetail: "jar-beans-rise", x: 0, y: 0 })
  );
  assert.ok(line.length > 0);
  assert.ok(!line.includes("ceramic mug"), "no object is placed, so no object is named");
  assert.match(line, /\.$/);
});

test("arrivalLine never uses forbidden vocabulary, numerals, or exclamation", () => {
  for (let i = 0; i < 40; i++) {
    const item = makeItem({
      sessionId: `s-guard-${i}`,
      zone: (["shelfA", "counter", "drawer", "wall", "floor", "mugRail", "shelfB"] as const)[i % 7],
      depthDetail: i % 5 === 0 ? "wood-patina" : undefined,
      slotIndex: i % 5 === 0 ? -1 : 0,
    });
    const line = arrivalLine(item);
    assert.doesNotMatch(line, FORBIDDEN, `forbidden copy in: ${line}`);
  }
});

// ─── latestArrival ───────────────────────────────────────────────────────────

test("latestArrival returns the item earned by the newest completed session", () => {
  const sessions = [
    makeSession({ id: "old", startTime: 1_700_000_000_000 }),
    makeSession({ id: "new", startTime: 1_700_010_000_000 }),
  ];
  const newestEnd = sessions[1].endTime;
  const item = latestArrival(sessions, newestEnd + 60_000);
  assert.ok(item, "expected an item");
  assert.equal(item!.sessionId, "new");
});

test("latestArrival ignores incomplete sessions", () => {
  const sessions = [
    makeSession({ id: "done", startTime: 1_700_000_000_000 }),
    makeSession({ id: "abandoned", startTime: 1_700_010_000_000, completed: false }),
  ];
  const item = latestArrival(sessions, sessions[0].endTime + 60_000);
  assert.ok(item);
  assert.equal(item!.sessionId, "done");
});

test("latestArrival returns null when the newest session ended too long ago", () => {
  const sessions = [makeSession({ id: "stale" })];
  const now = sessions[0].endTime + RECENT_ARRIVAL_WINDOW_MS + 1;
  assert.equal(latestArrival(sessions, now), null);
});

test("latestArrival returns null with no sessions", () => {
  assert.equal(latestArrival([], Date.now()), null);
});
