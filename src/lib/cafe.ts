// src/lib/cafe.ts
//
// The Café Corner — derivation engine (Addendum §8).
//
// This module is a PURE, DETERMINISTIC transform: the same session history
// always renders the identical corner, on any device, after any reinstall.
// There is no stored placement — everything here is recomputed on load, and
// the only persisted café field (`lastCafeVisit`) lives in cafe-storage.ts,
// not here. Keeping this file free of any `window`/IndexedDB/React import is
// deliberate: it lets the engine be unit-tested in plain Node (see
// cafe.test.ts) and guarantees no hidden source of truth.
//
// NOTE: the Session import is TYPE-ONLY. A `import type` is erased at compile
// time, so this file pulls in nothing from db.ts (which imports `idb`, a
// browser dependency). Do not change it to a value import.

import type { Session } from "./db";

// ─── Drink type ──────────────────────────────────────────────────────────────
// Drink type is derived from planned session length — no new data model
// (§8). This mirrors drinkForDuration() in app/session/[taskId]/page.tsx;
// that copy stays put to avoid touching the working timer, and both must
// agree. 15-min → espresso, 50-min → cold coffee, everything else → cappuccino.

export type DrinkKind = "espresso" | "cappuccino" | "cold-coffee";

export function drinkForDuration(min: number): DrinkKind {
  if (min <= 15) return "espresso";
  if (min >= 50) return "cold-coffee";
  return "cappuccino";
}

// ─── Zones ───────────────────────────────────────────────────────────────────
// The seven placement zones (§3.1). `mugRail` is special: it only becomes
// available once the mug-rail anchor is installed (§4.3, 900 focus minutes).

export type CafeZone =
  | "shelfA"
  | "shelfB"
  | "mugRail"
  | "counter"
  | "drawer"
  | "wall"
  | "floor";

// When an item's affinity zone is full, it spills into these zones in order
// (§8 step 4, "overflow follows a defined zone-fallback order"). Lists are kept
// semantically tidy — e.g. nothing spills onto the floor except as the global
// last resort — so a milk pitcher lands on a shelf, never a framed print on the
// rug.
const ZONE_FALLBACK: Record<CafeZone, CafeZone[]> = {
  shelfA: ["shelfB", "counter", "wall"],
  shelfB: ["shelfA", "counter", "drawer"],
  mugRail: ["shelfB", "shelfA", "counter"],
  counter: ["shelfB", "shelfA", "drawer"],
  drawer: ["counter", "shelfB", "shelfA"],
  wall: ["shelfA", "shelfB", "counter"],
  floor: ["counter", "shelfB"],
};

// ─── Colorways ───────────────────────────────────────────────────────────────
// Every item ships in 3–4 colorways (§4.2); the variant is chosen
// deterministically per session so no two mugs in a row look identical.
// Colours are the Roast + Wood ramps (§7.2) plus retained stone/mist/ocean
// roles. `fill` is the wash body, `stroke` the linework on top.

export interface Colorway {
  id: string;
  fill: string;
  stroke: string;
}

// Fills/strokes are design-token references, not literal hex: the scene passes
// them into --it-fill/--it-stroke per instance, so the browser resolves them
// against globals.css — and the whole item population deepens automatically in
// the evening café (§7.4) with zero per-item logic.
export const CAFE_COLORWAYS: Record<string, Colorway> = {
  cream: { id: "cream", fill: "var(--ff-roast-cream)", stroke: "var(--ff-roast-caramel)" },
  caramel: { id: "caramel", fill: "var(--ff-roast-caramel)", stroke: "var(--ff-wood-walnut)" },
  terracotta: { id: "terracotta", fill: "var(--ff-roast-terracotta)", stroke: "var(--ff-roast-espresso)" },
  espresso: { id: "espresso", fill: "var(--ff-roast-espresso)", stroke: "var(--ff-roast-espresso-deep)" },
  oak: { id: "oak", fill: "var(--ff-wood-oak)", stroke: "var(--ff-wood-walnut)" },
  walnut: { id: "walnut", fill: "var(--ff-wood-walnut)", stroke: "var(--ff-roast-espresso)" },
  sage: { id: "sage", fill: "var(--ff-stone-400)", stroke: "var(--ff-stone-600)" },
  mist: { id: "mist", fill: "var(--ff-mist-400)", stroke: "var(--ff-mist-600)" },
  ocean: { id: "ocean", fill: "var(--ff-ocean-400)", stroke: "var(--ff-ocean-600)" },
  glass: { id: "glass", fill: "var(--ff-ocean-100)", stroke: "var(--ff-ocean-400)" },
};

// ─── Item pools ──────────────────────────────────────────────────────────────
// Three flavour-coherent worlds keyed to drink type (§4.2). Pools are NOT
// reward tiers; the app never frames one as better. Order matters: item i of
// a pool is served on the i-th session of that type (mod pool length), so the
// listed order is the cycle order.
//
// `built` marks whether a real SVG <symbol> exists. All 36 are built (Addendum
// build step 2 complete — mockup port). The flag and the placeholder path stay:
// any future pool addition derives and places immediately, rendering as the
// placeholder until its symbol lands.

export interface ItemDef {
  id: string;
  name: string; // human label, used by provenance copy (§5.3)
  pool: DrinkKind;
  zone: CafeZone; // affinity zone
  colorways: string[]; // 3–4 keys into CAFE_COLORWAYS
  built: boolean;
}

// Espresso pool (15-min) — small & charming. Per the v1.1 charm-density rule
// (§4.2), the most characterful, story-carrying objects live here by design.
// Cycle order is tuned so the FIRST loop spreads across the room (shelfB →
// wall → drawer → shelfA → counter → …) rather than stacking the visual
// centre; counter-affinity items sit late and apart in the cycle.
export const ESPRESSO_POOL: ItemDef[] = [
  { id: "demitasse", name: "a demitasse cup", pool: "espresso", zone: "shelfB", colorways: ["cream", "caramel", "terracotta", "ocean"], built: true },
  { id: "note-card", name: "a folded note card", pool: "espresso", zone: "wall", colorways: ["cream", "sage", "ocean"], built: true },
  { id: "matchbox", name: "a matchbox", pool: "espresso", zone: "drawer", colorways: ["terracotta", "cream", "sage"], built: true },
  { id: "saucer-stack", name: "a stack of tiny saucers", pool: "espresso", zone: "shelfA", colorways: ["cream", "sage", "caramel"], built: true },
  { id: "espresso-spoons", name: "espresso spoons in a glass", pool: "espresso", zone: "counter", colorways: ["glass", "ocean", "cream"], built: true },
  { id: "succulent", name: "a small succulent", pool: "espresso", zone: "shelfA", colorways: ["mist", "sage", "ocean"], built: true },
  { id: "honey-dipper", name: "a honey dipper", pool: "espresso", zone: "drawer", colorways: ["oak", "caramel", "cream"], built: true },
  { id: "egg-cup", name: "a salt-glaze egg cup", pool: "espresso", zone: "shelfB", colorways: ["cream", "ocean", "sage"], built: true },
  { id: "sugar-cube-jar", name: "a jar of sugar cubes", pool: "espresso", zone: "shelfA", colorways: ["glass", "cream", "caramel"], built: true },
  { id: "cork-coasters", name: "a set of cork coasters", pool: "espresso", zone: "counter", colorways: ["caramel", "oak", "walnut"], built: true },
  { id: "cocoa-tin", name: "a mini tin of cocoa", pool: "espresso", zone: "shelfA", colorways: ["terracotta", "espresso", "cream"], built: true },
  { id: "biscotti-jar", name: "a small biscotti jar", pool: "espresso", zone: "shelfA", colorways: ["glass", "caramel", "cream"], built: true },
];

// Cappuccino pool (25-min) — everyday warmth. The ceramic mug is the workhorse.
// Cycle order spreads the first loop across the room; its four counter items
// land at positions 5, 8, 10 and 12 so the counter fills gently, not first.
export const CAPPUCCINO_POOL: ItemDef[] = [
  { id: "ceramic-mug", name: "a ceramic mug", pool: "cappuccino", zone: "mugRail", colorways: ["cream", "caramel", "terracotta", "sage"], built: true },
  { id: "framed-postcard", name: "a small framed postcard", pool: "cappuccino", zone: "wall", colorways: ["ocean", "terracotta", "cream"], built: true },
  { id: "beans-jar", name: "a glass jar of beans", pool: "cappuccino", zone: "shelfA", colorways: ["glass", "espresso", "caramel"], built: true },
  { id: "latte-stencil", name: "a latte-art stencil", pool: "cappuccino", zone: "drawer", colorways: ["sage", "ocean", "cream"], built: true },
  { id: "milk-pitcher", name: "a milk pitcher", pool: "cappuccino", zone: "counter", colorways: ["sage", "ocean", "cream"], built: true },
  { id: "pothos-bottle", name: "a pothos sprig in a bottle", pool: "cappuccino", zone: "shelfB", colorways: ["mist", "glass", "ocean"], built: true },
  { id: "canister", name: "a canister with a wooden lid", pool: "cappuccino", zone: "shelfA", colorways: ["cream", "sage", "oak"], built: true },
  { id: "tea-towel", name: "a tea towel on a hook", pool: "cappuccino", zone: "counter", colorways: ["cream", "ocean", "sage", "terracotta"], built: true },
  { id: "book-stack", name: "a small stack of books", pool: "cappuccino", zone: "shelfB", colorways: ["terracotta", "ocean", "sage", "cream"], built: true },
  { id: "recipe-card", name: "a recipe card in a stand", pool: "cappuccino", zone: "counter", colorways: ["cream", "sage", "oak"], built: true },
  { id: "cinnamon-shaker", name: "a cinnamon shaker", pool: "cappuccino", zone: "shelfB", colorways: ["caramel", "cream", "espresso"], built: true },
  { id: "butter-dish", name: "a ceramic butter dish", pool: "cappuccino", zone: "counter", colorways: ["cream", "caramel", "sage"], built: true },
];

// Cold coffee pool (50-min) — presence pieces. Larger, calmer objects.
// The pool is inherently counter-heavy (6 of 12), so the cycle opens with the
// room pieces (wall, floor, shelf) and interleaves the counter items after.
export const COLD_POOL: ItemDef[] = [
  { id: "framed-print", name: "a framed print", pool: "cold-coffee", zone: "wall", colorways: ["ocean", "sage", "terracotta"], built: true },
  { id: "woven-basket", name: "a woven basket", pool: "cold-coffee", zone: "floor", colorways: ["caramel", "walnut", "oak"], built: true },
  { id: "tall-glass", name: "a tall glass", pool: "cold-coffee", zone: "counter", colorways: ["glass", "ocean", "cream"], built: true },
  { id: "brass-kettle", name: "a brass kettle", pool: "cold-coffee", zone: "shelfB", colorways: ["caramel", "espresso", "oak"], built: true },
  { id: "trailing-plant", name: "a trailing plant", pool: "cold-coffee", zone: "floor", colorways: ["mist", "sage", "ocean"], built: true },
  { id: "carafe", name: "a carafe", pool: "cold-coffee", zone: "counter", colorways: ["glass", "ocean", "walnut"], built: true },
  { id: "table-lamp", name: "a small table lamp", pool: "cold-coffee", zone: "floor", colorways: ["cream", "caramel", "ocean"], built: true },
  { id: "serving-tray", name: "a wooden serving tray", pool: "cold-coffee", zone: "counter", colorways: ["oak", "walnut", "caramel"], built: true },
  { id: "stool-cushion", name: "a low stool cushion", pool: "cold-coffee", zone: "floor", colorways: ["terracotta", "ocean", "sage"], built: true },
  { id: "hand-grinder", name: "a hand grinder", pool: "cold-coffee", zone: "counter", colorways: ["walnut", "espresso", "oak"], built: true },
  { id: "dispenser-jar", name: "a glass dispenser jar", pool: "cold-coffee", zone: "counter", colorways: ["glass", "ocean", "cream"], built: true },
  { id: "marble-slab", name: "a marble slab", pool: "cold-coffee", zone: "counter", colorways: ["sage", "cream", "glass"], built: true },
];

export const POOLS: Record<DrinkKind, ItemDef[]> = {
  espresso: ESPRESSO_POOL,
  cappuccino: CAPPUCCINO_POOL,
  "cold-coffee": COLD_POOL,
};

// ─── Slot maps ───────────────────────────────────────────────────────────────
// Every zone has a designed, ordered slot map: fixed coordinates filled in a
// hand-tuned order so the composition reads as intentional at 5 items and at
// 250 (§3.1 — "the single most important craft decision"). Coordinates are in
// the scene viewBox (0 0 400 760, portrait; see app/cafe/page.tsx). These
// grids are the composition-tuning TARGET; the on-device full-screen pass
// (build step 1) refines them. They are deterministic and ordered — never
// random.

export interface Slot {
  x: number;
  y: number;
}

// A row of `n` evenly spaced slots at height `y`, from x0 to x1.
function row(y: number, x0: number, x1: number, n: number): Slot[] {
  if (n === 1) return [{ x: (x0 + x1) / 2, y }];
  const step = (x1 - x0) / (n - 1);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + step * i, y }));
}

// Slot counts follow §3.1's budget. Where a budget exceeds what one plank can
// hold legibly, the zone is split across two tiers/rows.
// Hand-tuned in the composition pass (5 July): items render at per-zone scale
// (see the scene's zone-scale map), so tier spacing below assumes shelf items
// at ~0.8 scale, drawer supplies at ~0.55, counter back row at ~0.8. Rows are
// slightly interleaved rather than stacked grids so density reads as depth.
export const ZONE_SLOTS: Record<CafeZone, Slot[]> = {
  // Shelf A (upper) — 14, two tiers of 7 (boards at y=118 and y=164).
  shelfA: [...row(164, 48, 246, 7), ...row(118, 48, 246, 7)],
  // Shelf B (lower) — 14, two tiers of 7 (boards at y=216 and y=262).
  shelfB: [...row(262, 48, 246, 7), ...row(216, 48, 246, 7)],
  // Mug rail — 10 hooks (gated behind the mug-rail anchor). Mugs hang down
  // from the bar at y=292.
  mugRail: row(308, 60, 344, 10),
  // Counter — 16 small-item slots on TWO shallow baselines that read as depth
  // on the counter top: a back row (rendered smaller, behind the anchors) and
  // a front row, interleaved by half a step. Anchor positions are separate.
  counter: [...row(366, 44, 356, 8), ...row(396, 64, 336, 8)],
  // Drawer (open) — 20 small supplies in two rows of 10, rendered miniature
  // so they read as things lying in the drawer, not objects on a shelf.
  drawer: [
    ...row(496, 68, 332, 10),
    ...row(528, 68, 332, 10),
  ],
  // Wall — 8 framed things in ONE quiet band above Shelf A (a picture ledge),
  // clear of the window (x≈258–384, y≈36–172) and of the upper shelf tier's
  // headroom (items there rise to y≈83).
  wall: [
    { x: 44, y: 70 }, { x: 72, y: 70 }, { x: 100, y: 70 }, { x: 128, y: 70 },
    { x: 156, y: 70 }, { x: 184, y: 70 }, { x: 212, y: 70 }, { x: 240, y: 70 },
  ],
  // Floor / side — 8, clustered left and right of centre (the centre stays
  // open; the rug lands there in a later step).
  floor: [
    { x: 44, y: 690 }, { x: 84, y: 690 }, { x: 124, y: 690 }, { x: 162, y: 690 },
    { x: 238, y: 690 }, { x: 278, y: 690 }, { x: 318, y: 690 }, { x: 356, y: 690 },
  ],
};

// The mug-rail zone is only usable once its anchor is installed (§4.3). Until
// then, mug-rail-affinity items fall back per ZONE_FALLBACK.
const MUG_RAIL_ANCHOR_MINUTES = 900;

// Global fill order (§3.1 / §8 step 4). Rather than hand-type ~98 (zone,index)
// pairs, we weave the zones in a tuned rhythm and, on each visit to a zone,
// consume its next unused slot. The weave front-loads the counter and shelves
// (what the eye lands on first), drops a floor slot early (the stool lands
// "early in the fill order, ~session 8–12", §6), and threads in drawer, wall,
// and mug-rail over time. The result is one flat, ordered list of slot refs.

const WEAVE: CafeZone[] = [
  "counter", "shelfB", "shelfA", "drawer",
  "counter", "shelfB", "floor", "shelfA",
  "drawer", "wall", "counter", "shelfB",
  "shelfA", "drawer", "mugRail", "counter",
  "floor", "shelfB", "shelfA", "drawer",
  "wall", "counter", "mugRail", "shelfB",
  "shelfA", "drawer", "floor", "counter",
  "shelfB", "shelfA", "drawer", "wall",
  "mugRail", "counter", "floor", "shelfB",
];

export interface SlotRef {
  zone: CafeZone;
  index: number; // index within ZONE_SLOTS[zone]
  x: number;
  y: number;
}

// Build the flat global fill order once (module-level constant).
export const FILL_ORDER: SlotRef[] = (() => {
  const used: Record<CafeZone, number> = {
    shelfA: 0, shelfB: 0, mugRail: 0, counter: 0, drawer: 0, wall: 0, floor: 0,
  };
  const order: SlotRef[] = [];
  const totalSlots = Object.values(ZONE_SLOTS).reduce((n, s) => n + s.length, 0);
  let guard = 0;
  while (order.length < totalSlots && guard < totalSlots * 4) {
    for (const zone of WEAVE) {
      const i = used[zone];
      if (i < ZONE_SLOTS[zone].length) {
        const s = ZONE_SLOTS[zone][i];
        order.push({ zone, index: i, x: s.x, y: s.y });
        used[zone] = i + 1;
      }
    }
    guard++;
  }
  return order;
})();

export const TOTAL_ITEM_SLOTS = FILL_ORDER.length;

// ─── Depth Layer ─────────────────────────────────────────────────────────────
// When discrete slots run out (~100 sessions), sessions stop adding objects
// and start adding depth details from an ordered list (§3.2). Additive
// transformations only. This is what makes the corner infinitely accumulating
// with a fixed footprint. Full staging is build step 8; here we expose the
// ordered ids so the engine can map overflow sessions to them deterministically.

export const DEPTH_ORDER: string[] = [
  "jar-beans-rise", "plant-leaf-1", "mug-pattern-1", "window-suncatcher",
  "recent-brew-steam", "wood-patina", "second-rug", "fairy-lights-shelfA",
  "plant-leaf-2", "mug-pattern-2", "jar-beans-rise-2", "cat-on-stool",
];

// ─── Anchors ─────────────────────────────────────────────────────────────────
// Anchor equipment arrives at total-focus-minute thresholds (§4.3), computed
// from actualFocusTime across all sessions. They appear silently in reserved
// counter positions. Thresholds are config constants — expect tuning.

export interface AnchorDef {
  id: string;
  minutes: number; // total focus-minute threshold
  label: string; // for the "…and the kettle has arrived" line + provenance
  onCounter: boolean; // occupies a reserved counter position vs. changing the room
}

export const ANCHORS: AnchorDef[] = [
  { id: "counter", minutes: 0, label: "the counter", onCounter: false },
  { id: "kettle", minutes: 100, label: "the kettle", onCounter: true },
  { id: "french-press", minutes: 250, label: "the French press", onCounter: true },
  { id: "pour-over", minutes: 500, label: "the pour-over set", onCounter: true },
  { id: "mug-rail", minutes: MUG_RAIL_ANCHOR_MINUTES, label: "the mug rail", onCounter: false },
  { id: "aeropress", minutes: 1500, label: "the AeroPress", onCounter: true },
  { id: "drip-machine", minutes: 2500, label: "the drip machine", onCounter: true },
  { id: "espresso-machine", minutes: 4000, label: "the espresso machine", onCounter: true },
  { id: "steam-pitcher", minutes: 6000, label: "the steaming pitcher", onCounter: true },
  { id: "seasonal", minutes: 9000, label: "a window herb box", onCounter: false },
];

// Reserved counter positions for on-counter anchors (§3.1, "8 anchor positions
// reserved"). Filled in anchor order. Sits between the counter's back and
// front item baselines so the equipment reads as the counter's middle depth.
export const ANCHOR_SLOTS: Slot[] = row(378, 56, 344, 8);

export interface PlacedAnchor {
  id: string;
  label: string;
  minutes: number;
  onCounter: boolean;
  x: number | null; // reserved counter position, or null for room-changing anchors
  y: number | null;
}

// ─── Person figure (§6) ──────────────────────────────────────────────────────
// Config for the person's debut and presence. Rendering + the presence hash
// are build step 7; here we expose derived eligibility so that step can render
// without re-deriving.
export const PERSON_DEBUT_MINUTES = 250; // §12 judgment call 3 (v1.2)
export const PERSON_PRESENCE_RATE = 0.4; // ~40% of days
// Interim proxy for "the stool exists" until the stool becomes a first-class
// floor item in build step 7. The debut also requires the stool to be placed
// (§6 guard); we approximate "stool placed" as "a floor item has landed".
// TODO(step 7): promote the stool to an explicit floor item and key the guard
// off its placement rather than this proxy.

// ─── Determinism helpers ─────────────────────────────────────────────────────
// FNV-1a 32-bit string hash — small, fast, stable across engines. Used to pick
// an item's colorway from its session id (§8 step 3).
export function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// ─── Placed item ─────────────────────────────────────────────────────────────

export interface PlacedItem {
  sessionId: string;
  itemId: string;
  symbolId: string; // `it-${itemId}` when built, else the placeholder symbol
  built: boolean;
  name: string;
  drink: DrinkKind;
  zone: CafeZone; // resolved zone (may differ from affinity via fallback)
  slotIndex: number; // index within resolved zone's slot array
  x: number;
  y: number;
  colorway: Colorway;
  variantIndex: number;
  earnedAt: number; // session.startTime — drives reveal order + provenance
  taskName: string; // for provenance copy; "" for free-form sessions
  // Set only when all discrete slots are consumed and the session maps to a
  // depth detail instead of a new object (§3.2).
  depthDetail?: string;
}

const PLACEHOLDER_SYMBOL = "it-placeholder";

// ─── CafeState ───────────────────────────────────────────────────────────────

export interface CafeState {
  totalSessions: number; // completed sessions (one item each)
  totalFocusMinutes: number; // sum of actualFocusTime
  sessionsByType: Record<DrinkKind, number>;
  bloomDays: number; // days with all 3 tasks touched (passed in; §4.4/§7)
  anchorsPresent: PlacedAnchor[];
  placedItems: PlacedItem[];
  // Derived person eligibility (§6). Presence-on-a-given-day is a render-time
  // decision (build step 7) and is not computed here.
  personDebutReached: boolean;
  stoolPlaced: boolean;
  personEligible: boolean;
}

export interface DeriveOptions {
  // Days with all three tasks touched (§4.4). Computed from Day records by the
  // caller (see db.getGardenState for the equivalent). Defaults to 0.
  bloomDays?: number;
}

// ─── The pure function ───────────────────────────────────────────────────────
//
// sessions → CafeState → placedItems (§8). Fully deterministic: same input
// always yields identical output ordering and placement. Do not introduce
// Date.now(), Math.random(), or any ambient state here.

export function buildCafeState(
  sessions: Session[],
  opts: DeriveOptions = {}
): CafeState {
  // 1. Order all completed sessions chronologically. Tie-break on id so equal
  //    timestamps are still totally ordered (determinism across devices).
  const completed = sessions
    .filter((s) => s.completed)
    .sort((a, b) => a.startTime - b.startTime || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const totalFocusMinutes = completed.reduce((n, s) => n + (s.actualFocusTime || 0), 0);

  const sessionsByType: Record<DrinkKind, number> = {
    espresso: 0,
    cappuccino: 0,
    "cold-coffee": 0,
  };

  // Anchors present now (thresholds ≤ total focus minutes). The `counter`
  // anchor also requires at least one session (§4.3, "first session ever").
  const anchorsPresent: PlacedAnchor[] = [];
  let counterAnchorIdx = 0;
  for (const a of ANCHORS) {
    const reached =
      totalFocusMinutes >= a.minutes && (a.minutes > 0 || completed.length >= 1);
    if (!reached) continue;
    let x: number | null = null;
    let y: number | null = null;
    if (a.onCounter && counterAnchorIdx < ANCHOR_SLOTS.length) {
      x = ANCHOR_SLOTS[counterAnchorIdx].x;
      y = ANCHOR_SLOTS[counterAnchorIdx].y;
      counterAnchorIdx++;
    }
    anchorsPresent.push({ id: a.id, label: a.label, minutes: a.minutes, onCounter: a.onCounter, x, y });
  }

  const mugRailInstalled = totalFocusMinutes >= MUG_RAIL_ANCHOR_MINUTES;

  // Which zones are active for placement right now. mugRail is gated on its
  // anchor; every other zone is always active.
  const zoneActive = (z: CafeZone): boolean => (z === "mugRail" ? mugRailInstalled : true);

  // A "consumed" marker over FILL_ORDER. Because we walk sessions strictly in
  // chronological order, an item's placement is a pure function of the sessions
  // before it — no lookahead, no randomness.
  const slotTaken = new Array<boolean>(FILL_ORDER.length).fill(false);
  let overflowCount = 0; // sessions past the last slot → depth layer

  const placedItems: PlacedItem[] = [];

  for (const session of completed) {
    const drink = drinkForDuration(session.plannedDuration);
    const occ = sessionsByType[drink]; // 0-indexed occurrence of this type
    sessionsByType[drink] = occ + 1;

    const pool = POOLS[drink];
    const item = pool[occ % pool.length];

    // Variant: hash of session id, mod colorway count (§8 step 3).
    const variantIndex = hashStr(session.id) % item.colorways.length;
    const colorway = CAFE_COLORWAYS[item.colorways[variantIndex]];

    // Slot selection (§8 step 4), three phases, each scanning the global fill
    // order so slots within a zone are consumed in their hand-tuned sequence:
    //   1. the item's affinity zone,
    //   2. its fallback zones in order (only once the affinity zone is full),
    //   3. any remaining active slot ("when all slots are consumed" is the
    //      trigger for the Depth Layer, so an item never falls to depth while
    //      the room still has room — it just takes the last-resort slot).
    // Inactive zones (the un-installed mug rail) are skipped in every phase.
    const firstFreeInZone = (zone: CafeZone): number => {
      if (!zoneActive(zone)) return -1;
      for (let p = 0; p < FILL_ORDER.length; p++) {
        if (!slotTaken[p] && FILL_ORDER[p].zone === zone) return p;
      }
      return -1;
    };

    let chosenPos = firstFreeInZone(item.zone);
    if (chosenPos < 0) {
      for (const fb of ZONE_FALLBACK[item.zone]) {
        chosenPos = firstFreeInZone(fb);
        if (chosenPos >= 0) break;
      }
    }
    if (chosenPos < 0) {
      for (let p = 0; p < FILL_ORDER.length; p++) {
        if (!slotTaken[p] && zoneActive(FILL_ORDER[p].zone)) { chosenPos = p; break; }
      }
    }
    const chosen: SlotRef | null = chosenPos >= 0 ? FILL_ORDER[chosenPos] : null;

    if (chosen) {
      slotTaken[chosenPos] = true;
      placedItems.push({
        sessionId: session.id,
        itemId: item.id,
        symbolId: item.built ? `it-${item.id}` : PLACEHOLDER_SYMBOL,
        built: item.built,
        name: item.name,
        drink,
        zone: chosen.zone,
        slotIndex: chosen.index,
        x: chosen.x,
        y: chosen.y,
        colorway,
        variantIndex,
        earnedAt: session.startTime,
        taskName: session.taskName ?? "",
      });
    } else {
      // All accepted slots consumed → Depth Layer (§3.2). Deterministic map of
      // the overflow index onto the ordered depth list.
      const depthDetail = DEPTH_ORDER[overflowCount % DEPTH_ORDER.length];
      overflowCount++;
      placedItems.push({
        sessionId: session.id,
        itemId: item.id,
        symbolId: item.built ? `it-${item.id}` : PLACEHOLDER_SYMBOL,
        built: item.built,
        name: item.name,
        drink,
        zone: item.zone,
        slotIndex: -1,
        x: 0,
        y: 0,
        colorway,
        variantIndex,
        earnedAt: session.startTime,
        taskName: session.taskName ?? "",
        depthDetail,
      });
    }
  }

  const stoolPlaced = placedItems.some((p) => p.zone === "floor" && p.slotIndex >= 0);
  const personDebutReached = totalFocusMinutes >= PERSON_DEBUT_MINUTES;

  return {
    totalSessions: completed.length,
    totalFocusMinutes,
    sessionsByType,
    bloomDays: opts.bloomDays ?? 0,
    anchorsPresent,
    placedItems,
    personDebutReached,
    stoolPlaced,
    // §6 guard: debut requires both 250 focus minutes AND the stool placed.
    personEligible: personDebutReached && stoolPlaced,
  };
}

// ─── Reveal helpers (used by build step 4) ───────────────────────────────────
// Items earned since a timestamp, in chronological order. The reveal diffs on
// `lastCafeVisit` (§5.2); anchors crossed since then are handled separately.
export function itemsSince(state: CafeState, lastVisit: number | null): PlacedItem[] {
  if (lastVisit == null) return state.placedItems;
  return state.placedItems.filter((p) => p.earnedAt > lastVisit);
}

export function anchorsSince(state: CafeState, sinceMinutes: number): PlacedAnchor[] {
  return state.anchorsPresent.filter((a) => a.minutes > sinceMinutes);
}
// (end of module)