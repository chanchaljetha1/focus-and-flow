// src/lib/cafe-presence.tsx
//
// The Café Corner — presence details (Addendum build step 7, §4.4/§6):
// the wall lamp fixture, the stool, the person figure, and the bloom vase.
//
// The person is the user's presence in their own corner (§6): a soft, back-view
// figure, no face detail, holding a cup. It never gestures at the user, never
// has dialogue, never reacts to session counts. Presence on a given day is
// decided deterministically from the date — sometimes you find yourself
// already there. All colours are design tokens; the same drawings are the
// morning café in light mode and the evening café in dark mode (§7.4).

import { hashStr, PERSON_PRESENCE_RATE } from "./cafe";

const LINE = "var(--ff-cafe-line)";
const LINE_SOFT = "var(--ff-cafe-line-soft)";
const WALNUT = "var(--ff-wood-walnut)";
const WOOD_DEEP = "var(--ff-wood-deep)";
const ESPRESSO = "var(--ff-roast-espresso)";
const TERRACOTTA = "var(--ff-roast-terracotta)";
const CARAMEL = "var(--ff-roast-caramel)";
const CREAM = "var(--ff-roast-cream)";
const STONE = "var(--ff-stone-200)";
const OCEAN = "var(--ff-ocean-400)";

// ─── Presence hash (§6, v1.2) ────────────────────────────────────────────────
// Deterministic per calendar day: hash of YYYY-MM-DD, present ~40% of days.
// Render-time decision — never stored, never part of the derivation engine.
export function isPersonPresentToday(dateKey: string): boolean {
  return hashStr(dateKey) % 100 < PERSON_PRESENCE_RATE * 100;
}

// ─── Wall lamp (fixture) ─────────────────────────────────────────────────────
// The room's light source — a sconce on the right wall whose shade sits at the
// origin of the cafe-lamp glow gradient (~x296, y350 in scene space). Ambient
// furniture, present from day one; only its LIGHT changes with the theme.
export function WallLamp() {
  return (
    <g>
      <rect x={376} y={294} width={10} height={16} rx={2.5} fill={ESPRESSO} stroke={LINE} strokeWidth={1} />
      <path d="M378 302 h-56 l-12 14" fill="none" stroke={ESPRESSO} strokeWidth={3} strokeLinecap="round" />
      <path d="M296 316 q12 -4 24 0 l-4 15 q-8 3 -16 0 z" fill={ESPRESSO} stroke={LINE} strokeWidth={1} />
      <ellipse cx={308} cy={332} rx={9} ry={3} fill="var(--ff-cafe-glow)" opacity={0.9} />
    </g>
  );
}

// ─── Stool ───────────────────────────────────────────────────────────────────
// The person's seat, centre-front of the counter. Appears once the corner's
// first floor item has landed (the engine's stoolPlaced guard, §6).
export function Stool() {
  return (
    <g>
      <ellipse cx={200} cy={748} rx={30} ry={5} fill={WOOD_DEEP} opacity={0.25} />
      <path d="M182 704 l-7 44 M218 704 l7 44 M200 706 v40" stroke={WOOD_DEEP} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <path d="M184 728 h32" stroke={WOOD_DEEP} strokeWidth={2.6} />
      <ellipse cx={200} cy={700} rx={27} ry={7.5} fill={WALNUT} stroke={LINE} strokeWidth={1.2} />
    </g>
  );
}

// ─── The person (§6) ─────────────────────────────────────────────────────────
// Back three-quarter view, seated on the stool, sipping. Hand-drawn register:
// soft shapes, no face. It is you, at rest, in the thing you built.
export function PersonFigure() {
  return (
    <g>
      {/* torso — soft sweater */}
      <path
        d="M178 702 q-4 -34 10 -46 q12 -10 25 -2 q12 8 8 48 z"
        fill={TERRACOTTA}
        stroke={LINE}
        strokeWidth={1.2}
      />
      <path d="M184 672 q-7 8 -5 22" fill="none" stroke={LINE_SOFT} strokeWidth={1} />
      {/* head + hair, no face detail */}
      <circle cx={201} cy={640} r={13} fill={CARAMEL} stroke={LINE} strokeWidth={1.1} />
      <path
        d="M188 642 a13 13 0 0 1 26 -4 l-1 -6 q-6 -8 -14 -6 q-9 2 -11 10 z"
        fill={ESPRESSO}
        stroke={LINE}
        strokeWidth={1}
      />
      <circle cx={210} cy={628} r={6} fill={ESPRESSO} stroke={LINE} strokeWidth={1} />
      {/* arm raised with the cup */}
      <path d="M214 676 q12 -2 12 -14" fill="none" stroke={TERRACOTTA} strokeWidth={7} strokeLinecap="round" />
      <rect x={221} y={650} width={12} height={10} rx={2.5} fill={CREAM} stroke={LINE} strokeWidth={1} />
      <g stroke={STONE} strokeWidth={1.2} fill="none" opacity={0.5}>
        <path d="M225 646 q-2 -4 1 -7" />
        <path d="M230 646 q2 -4 -1 -7" />
      </g>
      {/* legs + feet */}
      <path d="M188 702 q-2 22 0 32 M212 702 q2 22 0 32" stroke={ESPRESSO} strokeWidth={7} strokeLinecap="round" fill="none" />
      <ellipse cx={187} cy={738} rx={7} ry={3.2} fill={ESPRESSO} />
      <ellipse cx={213} cy={738} rx={7} ry={3.2} fill={ESPRESSO} />
    </g>
  );
}

// ─── Bloom vase (§4.4) ───────────────────────────────────────────────────────
// A day on which all three tasks are touched adds a fresh stem. The vase
// itself arrives with the first bloom day; past 12 stems the arrangement
// advances in fullness instead (Depth Layer pattern). Stems fan out
// deterministically — no randomness. Flower colours are the Bloom ramp.
const BLOOM_FILLS = [
  "var(--ff-bloom-blush-400)",
  "var(--ff-bloom-cream-400)",
  "var(--ff-bloom-lavender-400)",
];

export function BloomVase({ bloomDays }: { bloomDays: number }) {
  if (bloomDays <= 0) return null;
  const stems = Math.min(bloomDays, 12);
  // Fullness stage past 12 stems: blooms grow slightly rounder/denser.
  const stage = Math.min(3, Math.floor(Math.max(0, bloomDays - 12) / 6));
  const r = 2.6 + stage * 0.4;
  const cx = 28;
  const baseY = 388;
  return (
    <g>
      {/* stems fan out from the vase mouth */}
      {Array.from({ length: stems }, (_, i) => {
        const t = stems === 1 ? 0.5 : i / (stems - 1);
        const angle = -68 + t * 136; // degrees, fanned
        const rad = (angle * Math.PI) / 180;
        const len = 22 + ((i * 7) % 3) * 4;
        const tipX = cx + Math.sin(rad) * len * 0.55;
        const tipY = baseY - 16 - Math.cos(rad) * 0 - len;
        const bendX = cx + Math.sin(rad) * len * 0.3;
        return (
          <g key={i}>
            <path
              d={`M ${cx} ${baseY - 14} Q ${bendX} ${baseY - 14 - len * 0.6} ${tipX} ${tipY}`}
              fill="none"
              stroke="var(--ff-mist-600)"
              strokeWidth={1.1}
            />
            <circle cx={tipX} cy={tipY} r={r} fill={BLOOM_FILLS[i % BLOOM_FILLS.length]} stroke={LINE_SOFT} strokeWidth={0.7} />
          </g>
        );
      })}
      {/* the vase */}
      <path
        d={`M ${cx - 8} ${baseY} q -3 -10 2 -14 h 12 q 5 4 2 14 z`}
        fill={OCEAN}
        opacity={0.85}
        stroke={LINE}
        strokeWidth={1}
      />
    </g>
  );
}
