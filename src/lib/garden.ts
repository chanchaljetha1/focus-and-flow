// src/lib/garden.ts

export type Species = "daisy" | "tulip" | "pompom" | "spike";

export interface ToneConfig {
  name: string;
  gradTop: string;
  gradBottom: string;
  outline: string;
  outline400: string;
}

export const FLOWER_TONES: ToneConfig[] = [
  { name: "ocean", gradTop: "var(--ff-ocean-100)", gradBottom: "var(--ff-ocean-400)", outline: "var(--ff-ocean-600)", outline400: "var(--ff-ocean-400)" },
  { name: "mist", gradTop: "var(--ff-mist-50)", gradBottom: "var(--ff-mist-200)", outline: "var(--ff-mist-600)", outline400: "var(--ff-mist-400)" },
  { name: "sage", gradTop: "var(--ff-stone-100)", gradBottom: "var(--ff-stone-400)", outline: "var(--ff-stone-600)", outline400: "var(--ff-stone-400)" },
  { name: "blush", gradTop: "var(--ff-bloom-blush-100)", gradBottom: "var(--ff-bloom-blush-400)", outline: "var(--ff-bloom-blush-600)", outline400: "var(--ff-bloom-blush-400)" },
  { name: "cream", gradTop: "var(--ff-bloom-cream-100)", gradBottom: "var(--ff-bloom-cream-400)", outline: "var(--ff-bloom-cream-600)", outline400: "var(--ff-bloom-cream-400)" },
  { name: "lavender", gradTop: "var(--ff-bloom-lavender-100)", gradBottom: "var(--ff-bloom-lavender-400)", outline: "var(--ff-bloom-lavender-600)", outline400: "var(--ff-bloom-lavender-400)" },
];

export interface FlowerSlot {
  x: number;
  y: number;
  scale: number;
}

export interface GrassSlot {
  x: number;
  y: number;
  height: number;
  tone: string;
}

export interface FlowerRenderData {
  x: number;
  y: number;
  scale: number;
  species: Species;
  tone: ToneConfig;
}

export interface CompanionRenderData {
  x: number;
  y: number;
  scale: number;
  species: Species;
  tone: ToneConfig;
}

export interface TreeConfig {
  x: number;
  trunkH: number;
  canopyRx: number;
}

export interface GardenRenderData {
  flowers: FlowerRenderData[];
  grass: GrassSlot[];
  companions: CompanionRenderData[];
  trees: TreeConfig[];
  showGhostPreview: boolean;
}

// Mulberry32 — fast, seeded, deterministic PRNG
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dateToSeed(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

function generateFlowerSlots(seed: number): FlowerSlot[] {
  const rnd = mulberry32(seed);
  const rows = [
    { y0: 172, y1: 194, s0: 0.42, s1: 0.55, count: 16 },
    { y0: 206, y1: 232, s0: 0.58, s1: 0.75, count: 16 },
    { y0: 242, y1: 276, s0: 0.80, s1: 1.00, count: 16 },
    { y0: 284, y1: 332, s0: 1.05, s1: 1.35, count: 16 },
  ];
  const slots: FlowerSlot[] = [];
  rows.forEach((row) => {
    for (let i = 0; i < row.count; i++) {
      slots.push({
        x: 12 + 656 * ((i + rnd() * 0.7) / row.count),
        y: row.y0 + rnd() * (row.y1 - row.y0),
        scale: row.s0 + rnd() * (row.s1 - row.s0),
      });
    }
  });
  return slots;
}

function generateGrassSlots(seed: number): GrassSlot[] {
  const rnd = mulberry32(seed + 1);
  const tones = ["var(--ff-mist-600)", "var(--ff-ocean-400)", "var(--ff-stone-600)"];
  return Array.from({ length: 60 }, (_, i) => ({
    x: 8 + 664 * ((i + rnd() * 0.8) / 60),
    y: 270 + rnd() * 70,
    height: 15 + rnd() * 20,
    tone: tones[Math.floor(rnd() * 3)],
  }));
}

function visibleFlowerCount(n: number): number {
  return Math.min(Math.ceil(Math.sqrt(4.096 * n)), 64);
}

function visibleGrassCount(n: number): number {
  return Math.min(Math.floor(n / 16), 60);
}

function visibleCompanionCount(n: number): number {
  if (n <= 1000) return 0;
  return Math.min(Math.floor((n - 1000) / 10), 64);
}

function getSpecies(
  slotIndex: number,
  allThreeIndices: number[]
): Species {
  if (slotIndex === 0) return "daisy";
  if (allThreeIndices.includes(slotIndex + 1)) return "daisy";
  const cycle: Species[] = ["tulip", "pompom", "spike"];
  return cycle[slotIndex % 3];
}

function getTreeConfigs(weeks: number, total: number): TreeConfig[] {
  const trees: TreeConfig[] = [];
  if (weeks >= 1) {
    let trunkH = 70, canopyRx = 18;
    if (total >= 30)   { trunkH = 100; canopyRx = 26; }
    if (total >= 1000) { trunkH = 120; canopyRx = 32; }
    trees.push({ x: 45, trunkH, canopyRx });
  }
  if (total >= 30) {
    let trunkH = 70, canopyRx = 18;
    if (total >= 100)  { trunkH = 90; canopyRx = 22; }
    if (total >= 1000) { trunkH = 100; canopyRx = 26; }
    trees.push({ x: 630, trunkH, canopyRx });
  }
  return trees;
}

export function buildGardenRenderData(
  totalSessions: number,
  firstSessionDate: Date | null,
  allThreeTaskDaySessionIndices: number[],
  weeksWith1PlusSession: number
): GardenRenderData {
  if (!firstSessionDate || totalSessions === 0) {
    return { flowers: [], grass: [], companions: [], trees: [], showGhostPreview: true };
  }

  const seed = dateToSeed(firstSessionDate);

  const allFlowerSlots = generateFlowerSlots(seed);
  const allGrassSlots  = generateGrassSlots(seed);

  // Pre-generate colour indices for flowers (seed+3) and companions (seed+2)
  const flowerColorRnd    = mulberry32(seed + 3);
  const flowerColorValues = Array.from({ length: 64 }, () => flowerColorRnd());
  const compColorRnd      = mulberry32(seed + 2);
  const compColorValues   = Array.from({ length: 64 }, () => compColorRnd());
  const compSpecies: Species[] = ["tulip", "pompom", "daisy", "spike"];

  const fCount = visibleFlowerCount(totalSessions);
  const gCount = visibleGrassCount(totalSessions);
  const cCount = visibleCompanionCount(totalSessions);

  // Origin flower override (slot 0): fixed position + scale, always daisy
  const ORIGIN: FlowerSlot = { x: 340, y: 345, scale: 1.6 };

  const flowers: FlowerRenderData[] = allFlowerSlots.slice(0, fCount).map((slot, i) => ({
    x:       i === 0 ? ORIGIN.x : slot.x,
    y:       i === 0 ? ORIGIN.y : slot.y,
    scale:   i === 0 ? ORIGIN.scale : slot.scale,
    species: getSpecies(i, allThreeTaskDaySessionIndices),
    tone:    FLOWER_TONES[Math.floor(flowerColorValues[i] * FLOWER_TONES.length)],
  }));

  const grass = allGrassSlots.slice(0, gCount);

  const companions: CompanionRenderData[] = allFlowerSlots
    .slice(0, cCount)
    .map((f, i) => ({
      x:       f.x + 12,
      y:       f.y + 6,
      scale:   f.scale * 0.5,
      species: compSpecies[i % 4],
      tone:    FLOWER_TONES[Math.floor(compColorValues[i] * FLOWER_TONES.length)],
    }));

  const trees = getTreeConfigs(weeksWith1PlusSession, totalSessions);

  return { flowers, grass, companions, trees, showGhostPreview: false };
}

export function hasSeenGardenPreview(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("ff_garden_preview_seen") === "1";
}

export function markGardenPreviewSeen(): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("ff_garden_preview_seen", "1");
  }
}
