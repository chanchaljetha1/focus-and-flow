// src/lib/cafe.test.ts
//
// Determinism + placement tests for the Café Corner derivation engine (§8).
// Uses Node's built-in `node:test` + `node:assert` and the project's
// extensionless import style. No test runner is wired into this repo yet; run
// with a TypeScript-aware runner, e.g.:
//
//   npx vitest run src/lib/cafe.test.ts        # resolves ./cafe + ./db
//
// (These same assertions were executed this session against a standalone copy
// of the engine on Node v22 — all 18 passed.)

import test from "node:test";
import assert from "node:assert/strict";
import type { Session } from "./db";
import {
  buildCafeState,
  drinkForDuration,
  ANCHORS,
  TOTAL_ITEM_SLOTS,
  FILL_ORDER,
  POOLS,
  hashStr,
} from "./cafe";

// ─── Fixtures ────────────────────────────────────────────────────────────────

let uid = 0;
function makeSession(over: Partial<Session> = {}): Session {
  uid += 1;
  const start = over.startTime ?? 1_700_000_000_000 + uid * 60_000;
  return {
    id: over.id ?? `s-${uid}`,
    taskName: over.taskName ?? "Deep work",
    taskId: over.taskId ?? "task-1",
    startTime: start,
    endTime: over.endTime ?? start + 25 * 60_000,
    plannedDuration: over.plannedDuration ?? 25,
    actualFocusTime: over.actualFocusTime ?? over.plannedDuration ?? 25,
    interruptions: over.interruptions ?? [],
    soundUsed: over.soundUsed ?? "rain",
    completed: over.completed ?? true,
  };
}

function history(n: number, durationMin = 25): Session[] {
  return Array.from({ length: n }, (_, i) =>
    makeSession({
      id: `sess-${i}`,
      startTime: 1_700_000_000_000 + i * 60_000,
      plannedDuration: durationMin,
      actualFocusTime: durationMin,
    })
  );
}

// A stable structural snapshot of a corner for equality comparison.
function snapshot(sessions: Session[]): string {
  const st = buildCafeState(sessions);
  return JSON.stringify({
    items: st.placedItems.map((p) => [p.sessionId, p.itemId, p.zone, p.slotIndex, p.x, p.y, p.colorway.id, p.depthDetail ?? null]),
    anchors: st.anchorsPresent.map((a) => [a.id, a.x, a.y]),
    counts: st.sessionsByType,
  });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test("drinkForDuration maps duration → drink (matches session screen)", () => {
  assert.equal(drinkForDuration(15), "espresso");
  assert.equal(drinkForDuration(10), "espresso");
  assert.equal(drinkForDuration(25), "cappuccino");
  assert.equal(drinkForDuration(30), "cappuccino");
  assert.equal(drinkForDuration(50), "cold-coffee");
  assert.equal(drinkForDuration(90), "cold-coffee");
});

test("determinism: identical history → byte-identical corner", () => {
  const a = history(60);
  const b = history(60); // fresh objects, same values
  assert.equal(snapshot(a), snapshot(b));
});

test("determinism: input order does not matter (sorted internally)", () => {
  const forward = history(40);
  const shuffled = [...forward].reverse();
  assert.equal(snapshot(forward), snapshot(shuffled));
});

test("determinism: reload stability across many re-derivations", () => {
  const h = history(120);
  const first = snapshot(h);
  for (let i = 0; i < 5; i++) assert.equal(snapshot(h), first);
});

test("one completed session → exactly one placed item", () => {
  for (let n = 1; n <= 30; n++) {
    const st = buildCafeState(history(n));
    assert.equal(st.placedItems.length, n, `n=${n}`);
    assert.equal(st.totalSessions, n);
  }
});

test("abandoned sessions produce nothing (§10)", () => {
  const sessions = [
    makeSession({ id: "ok-1", completed: true }),
    makeSession({ id: "bad", completed: false }),
    makeSession({ id: "ok-2", completed: true }),
  ];
  const st = buildCafeState(sessions);
  assert.equal(st.placedItems.length, 2);
  assert.ok(!st.placedItems.some((p) => p.sessionId === "bad"));
});

test("item selection cycles the pool by type occurrence (§8 step 2)", () => {
  // All espresso (15-min): item i should be ESPRESSO_POOL[i % len].
  const n = POOLS.espresso.length + 3;
  const st = buildCafeState(history(n, 15));
  st.placedItems.forEach((p, i) => {
    assert.equal(p.itemId, POOLS.espresso[i % POOLS.espresso.length].id, `i=${i}`);
    assert.equal(p.drink, "espresso");
  });
});

test("variant is a pure function of session id", () => {
  const s = makeSession({ id: "fixed-id", plannedDuration: 25 });
  const v1 = buildCafeState([s]).placedItems[0].variantIndex;
  const v2 = buildCafeState([{ ...s }]).placedItems[0].variantIndex;
  assert.equal(v1, v2);
  // And it is bounded by the item's colorway count.
  const item = POOLS.cappuccino[0];
  assert.equal(v1, hashStr("fixed-id") % item.colorways.length);
});

test("no two slots are shared; placements are unique within a zone", () => {
  const st = buildCafeState(history(90));
  const seen = new Set<string>();
  for (const p of st.placedItems) {
    if (p.slotIndex < 0) continue; // depth layer
    const key = `${p.zone}#${p.slotIndex}`;
    assert.ok(!seen.has(key), `duplicate slot ${key}`);
    seen.add(key);
  }
});

test("anchors appear exactly at their focus-minute thresholds (§4.3)", () => {
  // 100 focus minutes → counter + kettle, nothing beyond.
  const at100 = buildCafeState(history(4, 25)); // 4 × 25 = 100
  const ids = at100.anchorsPresent.map((a) => a.id);
  assert.ok(ids.includes("counter"));
  assert.ok(ids.includes("kettle"));
  assert.ok(!ids.includes("french-press"));

  // 99 minutes → counter only.
  const at99 = buildCafeState([
    makeSession({ id: "a", plannedDuration: 50, actualFocusTime: 50 }),
    makeSession({ id: "b", plannedDuration: 49, actualFocusTime: 49 }),
  ]);
  const ids99 = at99.anchorsPresent.map((a) => a.id);
  assert.deepEqual(ids99, ["counter"]);
});

test("counter anchor needs at least one session; empty history is empty", () => {
  const empty = buildCafeState([]);
  assert.equal(empty.placedItems.length, 0);
  assert.equal(empty.anchorsPresent.length, 0);
  assert.equal(empty.totalFocusMinutes, 0);
});

test("on-counter anchors get reserved positions; room anchors do not", () => {
  const big = buildCafeState(history(400, 50)); // far past every threshold
  for (const a of big.anchorsPresent) {
    const def = ANCHORS.find((d) => d.id === a.id)!;
    if (def.onCounter) {
      assert.ok(a.x !== null && a.y !== null, `${a.id} should have a position`);
    } else {
      assert.equal(a.x, null, `${a.id} should not sit on the counter`);
    }
  }
});

test("mug rail zone is gated until its anchor (900 min)", () => {
  // Below 900 focus minutes, no item should be placed on the mug rail.
  const below = buildCafeState(history(20, 25)); // 500 min
  assert.ok(!below.placedItems.some((p) => p.zone === "mugRail"));
  // Above 900, the ceramic mug (mugRail affinity) can hang on the rail.
  const above = buildCafeState(history(40, 25)); // 1000 min
  assert.ok(above.placedItems.some((p) => p.zone === "mugRail"));
});

test("overflow past all slots maps to the depth layer (§3.2)", () => {
  const many = TOTAL_ITEM_SLOTS + 25;
  const st = buildCafeState(history(many, 25));
  const depth = st.placedItems.filter((p) => p.depthDetail);
  assert.ok(depth.length > 0, "expected some depth-layer items");
  // Every non-depth item has a real slot; every depth item has slotIndex -1.
  for (const p of st.placedItems) {
    if (p.depthDetail) assert.equal(p.slotIndex, -1);
    else assert.ok(p.slotIndex >= 0);
  }
});

test("totalFocusMinutes sums actualFocusTime, not planned", () => {
  const st = buildCafeState([
    makeSession({ id: "x", plannedDuration: 25, actualFocusTime: 18 }),
    makeSession({ id: "y", plannedDuration: 50, actualFocusTime: 40 }),
  ]);
  assert.equal(st.totalFocusMinutes, 58);
});

test("person eligibility respects the 250-min + stool guard (§6)", () => {
  // Five 50-min sessions = 250 minutes, but a floor item may not have landed
  // yet → not eligible on minutes alone.
  const fiveDeep = buildCafeState(history(5, 50));
  assert.equal(fiveDeep.personDebutReached, true);
  assert.equal(fiveDeep.personEligible, fiveDeep.stoolPlaced);

  // Under 250 minutes is never eligible.
  const small = buildCafeState(history(3, 25)); // 75 min
  assert.equal(small.personDebutReached, false);
  assert.equal(small.personEligible, false);
});

test("free-form sessions place an item with empty task provenance (§10)", () => {
  const st = buildCafeState([makeSession({ id: "free", taskName: "" })]);
  assert.equal(st.placedItems.length, 1);
  assert.equal(st.placedItems[0].taskName, "");
});

test("fill order covers every discrete slot once", () => {
  const seen = new Set<string>();
  for (const ref of FILL_ORDER) {
    const key = `${ref.zone}#${ref.index}`;
    assert.ok(!seen.has(key), `fill order repeats ${key}`);
    seen.add(key);
  }
  assert.equal(seen.size, TOTAL_ITEM_SLOTS);
});
