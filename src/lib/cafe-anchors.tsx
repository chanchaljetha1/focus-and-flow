// src/lib/cafe-anchors.tsx
//
// The Café Corner — anchor equipment illustrations (Addendum build step 6, §4.3).
//
// Each on-counter anchor renders as a hand-drawn piece of equipment in its
// reserved counter position, in the same register as the item library: soft
// fills, warm linework, no hard black, all colours from design tokens so the
// same drawing is the morning café in light mode and the evening café in dark
// mode (§7.4). The espresso machine reads largest — it is the crown of the
// counter (§4.3).
//
// Drawing convention: each piece is authored with its base at local (0, 0),
// bottom-centre, and is translated to the anchor's (x, y) slot. Heights stay
// under ~64 units so nothing collides with the hanging mugs above the counter.

import type { PlacedAnchor } from "./cafe";

const LINE = "var(--ff-cafe-line)";
const LINE_SOFT = "var(--ff-cafe-line-soft)";
const STEEL = "var(--ff-cafe-steel)";
const STEEL_DARK = "var(--ff-cafe-steel-dark)";
const CREAM = "var(--ff-roast-cream)";
const CARAMEL = "var(--ff-roast-caramel)";
const TERRACOTTA = "var(--ff-roast-terracotta)";
const ESPRESSO = "var(--ff-roast-espresso)";
const WALNUT = "var(--ff-wood-walnut)";
const BRASS = "var(--ff-cafe-brass)";
const CABINET_DARK = "var(--ff-cafe-cabinet-dark)";
const STONE = "var(--ff-stone-100)";

// Soft contact shadow shared by every piece.
function Shadow({ rx }: { rx: number }) {
  return <ellipse cx={0} cy={1.5} rx={rx} ry={2.6} fill={WALNUT} opacity={0.35} />;
}

// ─── The pieces ──────────────────────────────────────────────────────────────

// Kettle (100 min) — cream gooseneck on a walnut trivet.
function Kettle() {
  return (
    <g>
      <Shadow rx={15} />
      <ellipse cx={0} cy={-1} rx={14} ry={2.4} fill={WALNUT} stroke={LINE} strokeWidth={0.8} />
      <path d="M-12 -2 Q-13.5 -20 0 -21.5 Q13.5 -20 12 -2 Z" fill={CREAM} stroke={LINE} strokeWidth={1.1} strokeLinejoin="round" />
      <path d="M-11 -13 q-8 1.5 -7.5 10.5" fill="none" stroke={ESPRESSO} strokeWidth={2.2} strokeLinecap="round" />
      <path d="M-6 -21 q6 -6 12 0" fill="none" stroke={ESPRESSO} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={0} cy={-24} r={1.7} fill={ESPRESSO} />
    </g>
  );
}

// French press (250 min) — glass body, coffee inside, plunger knob.
function FrenchPress() {
  return (
    <g>
      <Shadow rx={11} />
      <rect x={-9} y={-30} width={18} height={30} rx={2.5} fill={STONE} opacity={0.55} stroke={LINE} strokeWidth={1} />
      <rect x={-7.5} y={-18} width={15} height={17} fill={ESPRESSO} opacity={0.9} />
      <line x1={0} y1={-30} x2={0} y2={-36} stroke={LINE} strokeWidth={1.8} />
      <circle cx={0} cy={-37.5} r={2.4} fill={ESPRESSO} stroke={LINE} strokeWidth={0.8} />
      <path d="M9 -24 q5 2.5 0 9" fill="none" stroke={LINE} strokeWidth={1.4} />
    </g>
  );
}

// Pour-over set (500 min) — wooden stand, paper dripper, carafe with coffee.
function PourOver() {
  return (
    <g>
      <Shadow rx={14} />
      <rect x={-13} y={-4} width={26} height={4} rx={1.5} fill={WALNUT} stroke={LINE} strokeWidth={0.8} />
      <rect x={-12} y={-38} width={4} height={34} fill={WALNUT} />
      <rect x={-13} y={-40} width={26} height={4} rx={1.5} fill={WALNUT} stroke={LINE} strokeWidth={0.8} />
      <path d="M-6 -40 h14 l-4.5 7.5 h-5 z" fill="var(--ff-cafe-window-frame)" opacity={0.95} stroke={LINE} strokeWidth={0.9} />
      <path d="M-5 -22 q-2.5 11 5.5 17 q8 -6 5.5 -17 z" fill={STONE} opacity={0.5} stroke={LINE} strokeWidth={0.9} />
      <path d="M-3.5 -14 q-1 6.5 4 9.5 q5 -3 4 -9.5 z" fill={ESPRESSO} opacity={0.85} />
    </g>
  );
}

// AeroPress + small brass scale (1,500 min).
function AeroPress() {
  return (
    <g>
      <Shadow rx={13} />
      <rect x={-12} y={-22} width={10} height={22} rx={2} fill="var(--ff-stone-200)" stroke={LINE} strokeWidth={0.9} />
      <rect x={-10.5} y={-27} width={7} height={6} rx={1.5} fill={ESPRESSO} />
      <rect x={1} y={-8} width={13} height={8} rx={1.5} fill={BRASS} stroke={LINE} strokeWidth={0.9} />
      <circle cx={7.5} cy={-4} r={1.9} fill="var(--ff-cafe-window-frame)" />
    </g>
  );
}

// Drip coffee machine (2,500 min) — dark body, glass carafe on the plate.
function DripMachine() {
  return (
    <g>
      <Shadow rx={15} />
      <rect x={-14} y={-42} width={28} height={10} rx={2.5} fill={CABINET_DARK} stroke={LINE} strokeWidth={0.9} />
      <rect x={-14} y={-42} width={8} height={42} rx={2.5} fill={CABINET_DARK} stroke={LINE} strokeWidth={0.9} />
      <rect x={-14} y={-6} width={28} height={6} rx={2} fill={CABINET_DARK} stroke={LINE} strokeWidth={0.9} />
      <path d="M-3 -28 q-1.5 10 3.5 16 h6 q5 -6 3.5 -16 z" fill={STONE} opacity={0.55} stroke={LINE} strokeWidth={0.9} />
      <path d="M-1.5 -19 q0 5.5 3 8 h4 q3 -2.5 3 -8 z" fill={ESPRESSO} opacity={0.85} />
      <circle cx={-10} cy={-14} r={1.7} fill={TERRACOTTA} />
    </g>
  );
}

// Espresso machine (4,000 min) — the crown of the counter. Steel body, gauge,
// group head, warming cups on top, demitasse under the spout.
function EspressoMachine() {
  return (
    <g>
      <Shadow rx={23} />
      {/* body */}
      <rect x={-22} y={-46} width={44} height={34} rx={3} fill={STEEL} stroke={LINE} strokeWidth={1.1} />
      <rect x={-22} y={-46} width={44} height={5} fill={STEEL_DARK} opacity={0.6} />
      {/* top slab + warming cups */}
      <rect x={-19} y={-56} width={38} height={10} rx={2.5} fill={STEEL} stroke={LINE} strokeWidth={1} />
      <rect x={-15} y={-61} width={12} height={6} rx={1.8} fill={CREAM} stroke={LINE} strokeWidth={0.7} />
      <rect x={0} y={-61} width={12} height={6} rx={1.8} fill={TERRACOTTA} stroke={LINE} strokeWidth={0.7} />
      {/* gauge + badge + dials */}
      <circle cx={11} cy={-36} r={4.6} fill="var(--ff-cafe-window-frame)" stroke={LINE} strokeWidth={0.9} />
      <line x1={11} y1={-36} x2={13.5} y2={-38.5} stroke={TERRACOTTA} strokeWidth={0.9} />
      <rect x={-17} y={-39} width={14} height={6} rx={1.5} fill={TERRACOTTA} opacity={0.9} />
      <circle cx={-12} cy={-24} r={2.8} fill={STEEL_DARK} stroke={LINE} strokeWidth={0.8} />
      <circle cx={-3} cy={-24} r={2.8} fill={STEEL_DARK} stroke={LINE} strokeWidth={0.8} />
      {/* group head + portafilter */}
      <rect x={3} y={-28} width={12} height={6.5} rx={1.5} fill={STEEL_DARK} stroke={LINE} strokeWidth={0.8} />
      <rect x={6.5} y={-21.5} width={5} height={4} fill={STEEL_DARK} />
      <path d="M15 -19 h8" stroke={ESPRESSO} strokeWidth={2.2} strokeLinecap="round" />
      {/* steam wand */}
      <path d="M22 -34 q6 4 5 13" fill="none" stroke={STEEL_DARK} strokeWidth={1.8} />
      {/* drip tray + demitasse */}
      <rect x={-22} y={-12} width={44} height={5} rx={1.5} fill={STEEL_DARK} stroke={LINE} strokeWidth={0.8} />
      <rect x={-22} y={-7} width={44} height={7} rx={1.5} fill={STEEL} stroke={LINE} strokeWidth={1} />
      <path d="M4 -12 a4.5 4.5 0 0 0 9 0 v-4 h-9 z" fill={CREAM} stroke={LINE} strokeWidth={0.8} />
      <path d="M13 -15 q2.6 0.7 0 3.4" fill="none" stroke={LINE} strokeWidth={0.7} />
    </g>
  );
}

// Milk-steaming pitcher + barista tools (6,000 min).
function SteamPitcher() {
  return (
    <g>
      <Shadow rx={12} />
      <path d="M-10 0 l2 -13 h9 l2 13 z" fill={STEEL} stroke={LINE} strokeWidth={1} strokeLinejoin="round" />
      <path d="M-8 -13 l-2.5 -2.5" stroke={LINE} strokeWidth={1.2} strokeLinecap="round" />
      <path d="M3 -10 q3.5 1.5 1.5 6.5" fill="none" stroke={LINE} strokeWidth={1} />
      <rect x={5} y={-10} width={7} height={10} rx={1.5} fill="var(--ff-stone-200)" stroke={LINE} strokeWidth={0.8} />
      <line x1={7.5} y1={-10} x2={7} y2={-16} stroke={WALNUT} strokeWidth={1.4} strokeLinecap="round" />
      <line x1={10} y1={-10} x2={10.7} y2={-15.5} stroke={ESPRESSO} strokeWidth={1.4} strokeLinecap="round" />
      <ellipse cx={-1} cy={0} rx={4} ry={1.6} fill={CARAMEL} stroke={LINE} strokeWidth={0.7} />
    </g>
  );
}

const PIECES: Record<string, () => React.ReactElement> = {
  kettle: Kettle,
  "french-press": FrenchPress,
  "pour-over": PourOver,
  aeropress: AeroPress,
  "drip-machine": DripMachine,
  "espresso-machine": EspressoMachine,
  "steam-pitcher": SteamPitcher,
};

// ─── Placement ───────────────────────────────────────────────────────────────
// Renders the equipment for an on-counter anchor at its reserved position.
// Unknown ids (future anchors) fall back to a quiet steel silhouette so a new
// threshold never renders as nothing.
export function AnchorEquipment({ anchor }: { anchor: PlacedAnchor }) {
  if (anchor.x == null || anchor.y == null) return null;
  const Piece = PIECES[anchor.id];
  return (
    <g transform={`translate(${anchor.x} ${anchor.y})`}>
      {Piece ? (
        <Piece />
      ) : (
        <g>
          <ellipse cx={0} cy={1.5} rx={9} ry={2.4} fill={WALNUT} opacity={0.35} />
          <rect x={-8} y={-20} width={16} height={20} rx={3} fill={STEEL} stroke={LINE_SOFT} strokeWidth={1} />
        </g>
      )}
    </g>
  );
}
