// src/lib/cafe-items.tsx
//
// The Café Corner — item symbol library (Addendum build step 2, §7.3).
//
// Each item is one SVG <symbol> authored in a 48×48 local box, drawn in the
// app's ink-and-wash register: a soft blurred wash underlay + crisp linework on
// top (§7.1/§7.3). Colour is applied PER INSTANCE via CSS custom properties
// (--it-fill / --it-stroke) set on the <use> element, which inherit into the
// symbol's cloned tree — so one symbol renders in any colorway without
// duplication (the performance path for 300+ items, §10).
//
// Authoring convention: the object's base (where it rests on a shelf/counter)
// sits at local (24, 44) — bottom-centre. CafeItem() places a symbol so that
// point lands on the scene slot coordinate.
//
// The library is complete: all 36 items (12 per pool) have real symbols in the
// mockup's register (cabinet-green/walnut port, 5 July). Every silhouette is
// authored to read at ~28–44px rendered height; charm lives in silhouette,
// not detail (§7.3).

import type { CSSProperties, ReactNode } from "react";
import type { Colorway } from "./cafe";

// The item ids that have real symbols — all 36. Used by the scene's dev fill
// toggle and to sanity-check coverage.
export const BUILT_ITEM_SYMBOLS = [
  // espresso pool
  "demitasse", "saucer-stack", "espresso-spoons", "sugar-cube-jar",
  "succulent", "cork-coasters", "matchbox", "honey-dipper",
  "egg-cup", "cocoa-tin", "biscotti-jar", "note-card",
  // cappuccino pool
  "ceramic-mug", "milk-pitcher", "beans-jar", "tea-towel",
  "pothos-bottle", "cinnamon-shaker", "recipe-card", "book-stack",
  "canister", "latte-stencil", "butter-dish", "framed-postcard",
  // cold coffee pool
  "tall-glass", "carafe", "serving-tray", "brass-kettle",
  "hand-grinder", "table-lamp", "framed-print", "trailing-plant",
  "woven-basket", "dispenser-jar", "marble-slab", "stool-cushion",
] as const;

const FILL = "var(--it-fill)";
const STROKE = "var(--it-stroke)";

// Shared symbol wrapper: a blurred wash copy of the silhouette behind crisp
// linework. `children` is the crisp layer; `wash` is the silhouette to blur.
function Sym({ id, wash, children }: { id: string; wash: ReactNode; children: ReactNode }) {
  return (
    <symbol id={id} viewBox="0 0 48 48">
      {/* Wash kept quiet (0.3) — at 0.55 the blurred underlay read as a glow
          halo around light-coloured items, especially in the evening café. */}
      <g filter="url(#it-wash)" opacity={0.3}>{wash}</g>
      {children}
    </symbol>
  );
}

const LW = 1.3; // linework stroke width in local units

// ─── The library <defs> ──────────────────────────────────────────────────────
// Rendered once inside the scene's root <svg><defs>. Includes the wash filter
// and every symbol + the placeholder.
export function CafeItemDefs() {
  return (
    <>
      <filter id="it-wash" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.1" />
      </filter>

      {/* Placeholder — neutral rounded pebble for not-yet-built items. Reads as
          "something is here" without pretending to be a specific object. */}
      <symbol id="it-placeholder" viewBox="0 0 48 48">
        <g filter="url(#it-wash)" opacity={0.5}>
          <rect x={15} y={24} width={18} height={18} rx={7} fill={FILL} />
        </g>
        <rect x={15} y={24} width={18} height={18} rx={7} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.9} />
      </symbol>

      {/* ── Espresso pool ──────────────────────────────────────────────── */}

      {/* Demitasse cup on a saucer */}
      <Sym id="it-demitasse" wash={<path d="M17 40 L18 27 H30 L31 40 Z" fill={FILL} />}>
        <ellipse cx={24} cy={42} rx={13} ry={3} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M17 40 L18 28 H30 L31 40 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <ellipse cx={24} cy={28} rx={6} ry={1.8} fill="none" stroke={STROKE} strokeWidth={LW} />
        <path d="M31 30 q6 1 4 6 q-1 3 -5 3" fill="none" stroke={STROKE} strokeWidth={LW} strokeLinecap="round" />
      </Sym>

      {/* Espresso spoons in a small glass */}
      <Sym id="it-espresso-spoons" wash={<rect x={16} y={28} width={16} height={14} rx={2} fill={FILL} />}>
        {[19, 24, 29].map((x, i) => (
          <g key={i}>
            <line x1={x} y1={30} x2={x - 1 + i} y2={16} stroke={STROKE} strokeWidth={LW} strokeLinecap="round" />
            <ellipse cx={x - 1 + i} cy={15} rx={2} ry={2.6} fill={FILL} stroke={STROKE} strokeWidth={LW} />
          </g>
        ))}
        <rect x={16} y={28} width={16} height={14} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.85} />
        <line x1={16} y1={31} x2={32} y2={31} stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Sugar-cube jar with a lid */}
      <Sym id="it-sugar-cube-jar" wash={<rect x={14} y={22} width={20} height={20} rx={4} fill={FILL} />}>
        <rect x={14} y={22} width={20} height={20} rx={4} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={13} y={17} width={22} height={6} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        {[[19, 30], [26, 30], [22, 35]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width={5} height={5} rx={1} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.7} />
        ))}
      </Sym>

      {/* Stack of tiny saucers */}
      <Sym id="it-saucer-stack" wash={<ellipse cx={24} cy={39} rx={12} ry={5} fill={FILL} />}>
        <ellipse cx={24} cy={42} rx={12} ry={2.6} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <ellipse cx={24} cy={38.5} rx={11} ry={2.4} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <ellipse cx={24} cy={35} rx={10} ry={2.2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <ellipse cx={24} cy={31.5} rx={9} ry={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <ellipse cx={24} cy={31} rx={4.5} ry={1.2} fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Set of cork coasters — a low stack with one leaning against it */}
      <Sym id="it-cork-coasters" wash={<rect x={13} y={31} width={18} height={12} rx={2} fill={FILL} />}>
        <rect x={13} y={39} width={18} height={4} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={14} y={35} width={17} height={4} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={13.5} y={31} width={17.5} height={4} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <ellipse cx={35} cy={37} rx={3.4} ry={7} fill={FILL} stroke={STROKE} strokeWidth={LW} transform="rotate(14 35 37)" />
        <line x1={16} y1={41} x2={19} y2={41} stroke={STROKE} strokeWidth={0.7} opacity={0.5} />
      </Sym>

      {/* Matchbox — tray slid out, a few matches showing */}
      <Sym id="it-matchbox" wash={<rect x={13} y={34} width={22} height={9} rx={1.5} fill={FILL} />}>
        <rect x={13} y={35} width={19} height={8} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={17} y={32.5} width={18} height={6} rx={1} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.92} />
        {[21, 25, 29].map((x, i) => (
          <g key={i}>
            <line x1={x} y1={35.5} x2={x + 3} y2={34} stroke={STROKE} strokeWidth={0.9} />
            <circle cx={x + 3.4} cy={33.8} r={0.9} fill={STROKE} opacity={0.8} />
          </g>
        ))}
        <line x1={14.5} y1={39} x2={30} y2={39} stroke={STROKE} strokeWidth={0.7} opacity={0.4} />
      </Sym>

      {/* Honey dipper — resting at an angle on its little dish */}
      <Sym id="it-honey-dipper" wash={<ellipse cx={24} cy={41} rx={10} ry={3.4} fill={FILL} />}>
        <ellipse cx={24} cy={42} rx={10} ry={2.4} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <line x1={14} y1={30} x2={28} y2={40} stroke={STROKE} strokeWidth={1.6} strokeLinecap="round" />
        <ellipse cx={30.5} cy={41.5} rx={4.4} ry={3.2} fill={FILL} stroke={STROKE} strokeWidth={LW} transform="rotate(28 30.5 41.5)" />
        {[-1.6, 0, 1.6].map((o, i) => (
          <line key={i} x1={27.5 + o} y1={39.4 + o * 0.7} x2={32.8 + o} y2={43 + o * 0.7} stroke={STROKE} strokeWidth={0.8} opacity={0.6} />
        ))}
      </Sym>

      {/* Salt-glaze egg cup — footed cup with a rounded crown */}
      <Sym id="it-egg-cup" wash={<path d="M17 34 Q17 26 24 26 Q31 26 31 34 L29 40 H19 Z" fill={FILL} />}>
        <path d="M17 33 Q17 26 24 26 Q31 26 31 33 Q31 37 27 38 H21 Q17 37 17 33 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M21 38 L20 42 H28 L27 38" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <ellipse cx={24} cy={44} rx={6.5} ry={1.6} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M19 30 q5 -3 10 0" fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Mini tin of cocoa — short tin with a paper label band */}
      <Sym id="it-cocoa-tin" wash={<rect x={16} y={26} width={16} height={17} rx={2.5} fill={FILL} />}>
        <rect x={16} y={27} width={16} height={17} rx={2.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={15.5} y={24} width={17} height={4} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={17.5} y={32} width={13} height={7} rx={1} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.75} />
        <line x1={20} y1={35.5} x2={28} y2={35.5} stroke={STROKE} strokeWidth={0.8} opacity={0.55} />
      </Sym>

      {/* Small biscotti jar — glass jar, biscotti leaning inside */}
      <Sym id="it-biscotti-jar" wash={<rect x={15} y={23} width={18} height={20} rx={3.5} fill={FILL} />}>
        <rect x={15} y={24} width={18} height={20} rx={3.5} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.85} />
        <rect x={14} y={19} width={20} height={6} rx={2.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <line x1={20} y1={41} x2={23} y2={27} stroke={STROKE} strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
        <line x1={25} y1={41} x2={29} y2={28} stroke={STROKE} strokeWidth={2.4} strokeLinecap="round" opacity={0.65} />
      </Sym>

      {/* Folded note card — a small tent, standing */}
      <Sym id="it-note-card" wash={<path d="M14 42 L23 28 L34 42 Z" fill={FILL} />}>
        <path d="M14 42 L23 29 L28 42 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M23 29 L34 42 H28" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" opacity={0.92} />
        <line x1={19} y1={38} x2={24} y2={38} stroke={STROKE} strokeWidth={0.8} opacity={0.55} />
        <line x1={20.5} y1={35} x2={24} y2={35} stroke={STROKE} strokeWidth={0.8} opacity={0.55} />
      </Sym>

      {/* Small potted succulent — a rosette of pointed leaves in a pot */}
      <Sym id="it-succulent" wash={<path d="M18 44 L20 35 H28 L30 44 Z M24 34 C16 30 15 19 21 15 C24 23 24 30 24 34 C24 30 24 23 27 15 C33 19 32 30 24 34 Z" fill={FILL} />}>
        {[
          "M24 34 C15 31 14 20 20 15 C23 23 24 30 24 34 Z",
          "M24 34 C19 29 19 19 23 14 C24 22 25 29 24 34 Z",
          "M24 34 C24 27 24 18 24 12 C24 18 24 27 24 34 Z",
          "M24 34 C29 29 29 19 25 14 C24 22 23 29 24 34 Z",
          "M24 34 C33 31 34 20 28 15 C25 23 24 30 24 34 Z",
        ].map((d, i) => (
          <path key={i} d={d} fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        ))}
        <path d="M18 44 L20 35 H28 L30 44 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <line x1={19} y1={38} x2={29} y2={38} stroke={STROKE} strokeWidth={0.9} opacity={0.5} />
      </Sym>

      {/* ── Cappuccino pool ────────────────────────────────────────────── */}

      {/* Ceramic mug (the workhorse) */}
      <Sym id="it-ceramic-mug" wash={<rect x={16} y={24} width={15} height={18} rx={3} fill={FILL} />}>
        <rect x={16} y={24} width={15} height={18} rx={3} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <ellipse cx={23.5} cy={24} rx={7.5} ry={2} fill="none" stroke={STROKE} strokeWidth={LW} />
        <path d="M31 28 q7 1 5 7 q-1 4 -6 4" fill="none" stroke={STROKE} strokeWidth={LW} strokeLinecap="round" />
      </Sym>

      {/* Milk pitcher with spout + handle */}
      <Sym id="it-milk-pitcher" wash={<path d="M16 42 L17 29 H31 L32 42 Z" fill={FILL} />}>
        <path d="M16 42 L17 30 H31 L32 42 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M17 30 q-2 -3 2 -4 l10 0" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M32 32 q6 2 4 7 q-1 3 -4 3" fill="none" stroke={STROKE} strokeWidth={LW} strokeLinecap="round" />
      </Sym>

      {/* Glass jar of beans */}
      <Sym id="it-beans-jar" wash={<rect x={15} y={20} width={18} height={22} rx={4} fill={FILL} />}>
        <rect x={15} y={20} width={18} height={22} rx={4} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.85} />
        <rect x={14} y={15} width={20} height={6} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        {[[19, 36], [24, 37], [28, 35], [22, 33], [26, 32]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx={2.2} ry={1.5} fill={STROKE} opacity={0.7} transform={`rotate(${i * 25} ${x} ${y})`} />
        ))}
      </Sym>

      {/* Small stack of books */}
      <Sym id="it-book-stack" wash={<rect x={14} y={24} width={22} height={18} rx={1.5} fill={FILL} />}>
        <rect x={14} y={36} width={22} height={6} rx={1} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={16} y={30} width={20} height={6} rx={1} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={15} y={24} width={21} height={6} rx={1} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        {[39, 33, 27].map((y, i) => (
          <line key={i} x1={i === 1 ? 18 : (i === 0 ? 16 : 17)} y1={y} x2={i === 1 ? 20 : (i === 0 ? 18 : 19)} y2={y} stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
        ))}
      </Sym>

      {/* Tea towel on a hook — hanging fold with a woven stripe */}
      <Sym id="it-tea-towel" wash={<rect x={17} y={18} width={14} height={25} rx={2} fill={FILL} />}>
        <circle cx={24} cy={15.5} r={1.8} fill="none" stroke={STROKE} strokeWidth={LW} />
        <path d="M18 18 H30 L29 42 Q24 44 19 42 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M18 18 Q24 21 30 18" fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.6} />
        <line x1={19.2} y1={34} x2={28.8} y2={34} stroke={STROKE} strokeWidth={1.6} opacity={0.55} />
        <line x1={19.1} y1={37} x2={28.9} y2={37} stroke={STROKE} strokeWidth={0.9} opacity={0.45} />
      </Sym>

      {/* Pothos sprig in a bottle — heart leaves over glass */}
      <Sym id="it-pothos-bottle" wash={<path d="M19 44 L19 30 H29 L29 44 Z M24 30 C18 26 16 18 22 14" fill={FILL} />}>
        <path d="M20 44 L20 32 Q20 30 22 30 H26 Q28 30 28 32 L28 44 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" opacity={0.85} />
        <rect x={21.5} y={26} width={5} height={5} rx={1} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M24 26 C22 21 18 19 16 15" fill="none" stroke={STROKE} strokeWidth={1.1} />
        <path d="M24 26 C26 21 29 18 32 16" fill="none" stroke={STROKE} strokeWidth={1.1} />
        <path d="M16 15 q-3 -4 1 -6 q4 -1 3 4 q0 3 -4 2 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M32 16 q0 -5 4 -4 q3 2 0 5 q-2 2 -4 -1 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <line x1={20} y1={38} x2={28} y2={38} stroke={STROKE} strokeWidth={0.8} opacity={0.4} />
      </Sym>

      {/* Cinnamon shaker — cylinder with a domed, perforated cap */}
      <Sym id="it-cinnamon-shaker" wash={<rect x={18} y={24} width={12} height={19} rx={2.5} fill={FILL} />}>
        <rect x={18} y={27} width={12} height={17} rx={2.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M18 27 Q18 21 24 21 Q30 21 30 27 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        {[[21.5, 24.5], [24, 23.4], [26.5, 24.5]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.75} fill={STROKE} opacity={0.75} />
        ))}
        <line x1={19} y1={31} x2={29} y2={31} stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Recipe card in a little wooden stand */}
      <Sym id="it-recipe-card" wash={<rect x={14} y={24} width={20} height={15} rx={1.5} fill={FILL} />}>
        <path d="M17 44 L21 38 H27 L31 44" fill="none" stroke={STROKE} strokeWidth={1.4} strokeLinecap="round" />
        <rect x={14} y={24} width={20} height={15} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} transform="rotate(-3 24 31)" />
        {[28.5, 31.5, 34.5].map((y, i) => (
          <line key={i} x1={17} y1={y} x2={i === 0 ? 26 : 31} y2={y - 1} stroke={STROKE} strokeWidth={0.8} opacity={0.55} />
        ))}
      </Sym>

      {/* Canister with a wooden lid */}
      <Sym id="it-canister" wash={<rect x={15} y={22} width={18} height={21} rx={3} fill={FILL} />}>
        <rect x={15} y={24} width={18} height={20} rx={3} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={14} y={19} width={20} height={6} rx={2.5} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.92} />
        <circle cx={24} cy={18.5} r={1.8} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <line x1={16.5} y1={30} x2={31.5} y2={30} stroke={STROKE} strokeWidth={0.8} opacity={0.45} />
      </Sym>

      {/* Latte-art stencil — a disc with a heart cut-out and a handle tab */}
      <Sym id="it-latte-stencil" wash={<circle cx={23} cy={34} r={10} fill={FILL} />}>
        <circle cx={23} cy={34} r={10} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M23 39 C18 35 18.5 30.5 21 30.5 Q23 30.5 23 32.5 Q23 30.5 25 30.5 C27.5 30.5 28 35 23 39 Z" fill="none" stroke={STROKE} strokeWidth={1.1} strokeLinejoin="round" />
        <rect x={32} y={31} width={6} height={4} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
      </Sym>

      {/* Ceramic butter dish — domed lid on an oval base */}
      <Sym id="it-butter-dish" wash={<path d="M13 41 Q13 30 24 30 Q35 30 35 41 Z" fill={FILL} />}>
        <ellipse cx={24} cy={42} rx={12} ry={2.6} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M14 41 Q14 30 24 30 Q34 30 34 41 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <circle cx={24} cy={28.5} r={1.8} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M17 37 q7 -3 14 0" fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Small framed postcard — landscape frame, a far hill inside */}
      <Sym id="it-framed-postcard" wash={<rect x={13} y={28} width={22} height={16} rx={1.5} fill={FILL} />}>
        <rect x={13} y={28} width={22} height={16} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={16} y={31} width={16} height={10} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.8} />
        <path d="M16 38 q4 -4 7 -1 q3 3 9 -2" fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.7} />
        <circle cx={28} cy={33.5} r={1.2} fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.6} />
      </Sym>

      {/* ── Cold coffee pool ───────────────────────────────────────────── */}

      {/* Tall iced glass */}
      <Sym id="it-tall-glass" wash={<path d="M18 14 L20 42 H28 L30 14 Z" fill={FILL} />}>
        <path d="M18 14 L20 42 H28 L30 14 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" opacity={0.85} />
        <ellipse cx={24} cy={14} rx={6} ry={1.8} fill="none" stroke={STROKE} strokeWidth={LW} />
        <rect x={20.5} y={22} width={4} height={4} rx={1} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.6} transform="rotate(12 22 24)" />
        <rect x={23.5} y={30} width={4} height={4} rx={1} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.6} transform="rotate(-10 25 32)" />
      </Sym>

      {/* Carafe — bulb body + neck + stopper */}
      <Sym id="it-carafe" wash={<path d="M16 42 Q15 28 21 26 L21 18 H27 L27 26 Q33 28 32 42 Z" fill={FILL} />}>
        <path d="M16 42 Q15 28 21 26 L21 18 H27 L27 26 Q33 28 32 42 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" opacity={0.9} />
        <rect x={20} y={14} width={8} height={4} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M18 40 H30" stroke={STROKE} strokeWidth={0.8} opacity={0.4} />
      </Sym>

      {/* Small table lamp — base, stem, shade */}
      <Sym id="it-table-lamp" wash={<path d="M16 28 L20 16 H28 L32 28 Z" fill={FILL} />}>
        <ellipse cx={24} cy={43} rx={8} ry={2.4} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <line x1={24} y1={42} x2={24} y2={28} stroke={STROKE} strokeWidth={2} strokeLinecap="round" />
        <path d="M16 28 L20 16 H28 L32 28 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
      </Sym>

      {/* Wooden serving tray — wide and low, handle cut-outs */}
      <Sym id="it-serving-tray" wash={<rect x={9} y={34} width={30} height={9} rx={2.5} fill={FILL} />}>
        <path d="M10 44 L12 34 H36 L38 44 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <rect x={13.5} y={37.5} width={4} height={2.2} rx={1.1} fill="none" stroke={STROKE} strokeWidth={0.9} />
        <rect x={30.5} y={37.5} width={4} height={2.2} rx={1.1} fill="none" stroke={STROKE} strokeWidth={0.9} />
        <line x1={12} y1={41.5} x2={36} y2={41.5} stroke={STROKE} strokeWidth={0.8} opacity={0.45} />
      </Sym>

      {/* Brass kettle (decor) — round body, arc handle, upturned spout */}
      <Sym id="it-brass-kettle" wash={<path d="M14 42 Q12 26 24 26 Q36 26 34 42 Z" fill={FILL} />}>
        <path d="M14 42 Q12 27 24 27 Q36 27 34 42 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M15 33 Q9 34 10 40" fill="none" stroke={STROKE} strokeWidth={1.8} strokeLinecap="round" />
        <path d="M18 26 Q24 18 30 26" fill="none" stroke={STROKE} strokeWidth={1.6} strokeLinecap="round" />
        <circle cx={24} cy={24.5} r={1.6} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M18 36 q6 -2.5 12 0" fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Hand grinder (decor) — box body, dome, folded crank */}
      <Sym id="it-hand-grinder" wash={<rect x={16} y={26} width={16} height={17} rx={2} fill={FILL} />}>
        <rect x={16} y={28} width={16} height={16} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M18 28 Q18 22 24 22 Q30 22 30 28 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M24 21 Q31 16 34 20" fill="none" stroke={STROKE} strokeWidth={1.4} strokeLinecap="round" />
        <circle cx={34.5} cy={20.5} r={1.6} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={19} y={33} width={10} height={7} rx={1} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.7} />
      </Sym>

      {/* Framed print — a leaf study in a tall frame */}
      <Sym id="it-framed-print" wash={<rect x={14} y={20} width={20} height={24} rx={1.5} fill={FILL} />}>
        <rect x={14} y={20} width={20} height={24} rx={1.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <rect x={17} y={23} width={14} height={18} fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.8} />
        <path d="M24 38 C24 32 22 28 24 25 C26 28 24 32 24 38 Z" fill="none" stroke={STROKE} strokeWidth={1} opacity={0.75} />
        <path d="M24 34 q-3 -2 -4 -5 M24 31 q3 -2 4 -5" fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.6} />
      </Sym>

      {/* Trailing plant (large) — pot with strands spilling over */}
      <Sym id="it-trailing-plant" wash={<path d="M16 44 L18 32 H30 L32 44 Z M24 32 C14 28 12 16 20 12 M24 32 C34 28 36 18 28 12" fill={FILL} />}>
        <path d="M17 44 L19 33 H29 L31 44 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M22 33 C18 26 16 18 20 13" fill="none" stroke={STROKE} strokeWidth={1.2} />
        <path d="M26 33 C30 26 32 19 28 14" fill="none" stroke={STROKE} strokeWidth={1.2} />
        <path d="M19 33 C13 32 10 27 11 22" fill="none" stroke={STROKE} strokeWidth={1.2} />
        <path d="M29 33 C35 32 38 27 37 22" fill="none" stroke={STROKE} strokeWidth={1.2} />
        {[[20, 13], [28, 14], [11, 22], [37, 22], [17, 27], [31, 27]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx={2.4} ry={1.7} fill={FILL} stroke={STROKE} strokeWidth={0.9} transform={`rotate(${i % 2 ? 30 : -30} ${x} ${y})`} />
        ))}
        <line x1={19.5} y1={37} x2={28.5} y2={37} stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
      </Sym>

      {/* Glass dispenser jar — big jar with a little spigot */}
      <Sym id="it-dispenser-jar" wash={<rect x={14} y={20} width={20} height={23} rx={4} fill={FILL} />}>
        <rect x={14} y={21} width={20} height={23} rx={4} fill={FILL} stroke={STROKE} strokeWidth={LW} opacity={0.85} />
        <rect x={13} y={16} width={22} height={6} rx={2.5} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M34 36 h4 v3 h-2.5" fill="none" stroke={STROKE} strokeWidth={1.4} strokeLinecap="round" />
        <circle cx={36.6} cy={35} r={1.1} fill={FILL} stroke={STROKE} strokeWidth={0.9} />
        <path d="M16 26 q0 12 3 16" fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.4} />
      </Sym>

      {/* Marble slab — a low thick board with soft veining */}
      <Sym id="it-marble-slab" wash={<rect x={10} y={37} width={28} height={7} rx={2} fill={FILL} />}>
        <rect x={10} y={37} width={28} height={7} rx={2} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M14 39 q6 2 11 0 q5 -2 9 1" fill="none" stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
        <path d="M20 42 q5 -1.5 9 0.5" fill="none" stroke={STROKE} strokeWidth={0.7} opacity={0.4} />
      </Sym>

      {/* Low stool cushion — round, tufted, seen from the side */}
      <Sym id="it-stool-cushion" wash={<ellipse cx={24} cy={37} rx={13} ry={7} fill={FILL} />}>
        <path d="M11 37 Q11 31 24 31 Q37 31 37 37 Q37 43 24 43 Q11 43 11 37 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} />
        <path d="M11 37 Q24 41.5 37 37" fill="none" stroke={STROKE} strokeWidth={0.9} opacity={0.55} />
        {[18, 24, 30].map((x, i) => (
          <line key={i} x1={x} y1={32.5} x2={x} y2={35.5} stroke={STROKE} strokeWidth={0.8} opacity={0.5} />
        ))}
      </Sym>

      {/* Woven basket */}
      <Sym id="it-woven-basket" wash={<path d="M14 42 L17 29 H31 L34 42 Z" fill={FILL} />}>
        <path d="M15 41 L17 30 H31 L33 41 Z" fill={FILL} stroke={STROKE} strokeWidth={LW} strokeLinejoin="round" />
        <ellipse cx={24} cy={30} rx={7.5} ry={2.4} fill={FILL} stroke={STROKE} strokeWidth={LW} />
        {[20, 24, 28].map((x, i) => (
          <line key={i} x1={x} y1={31} x2={x} y2={40} stroke={STROKE} strokeWidth={0.8} opacity={0.45} />
        ))}
        {[34, 38].map((y, i) => (
          <line key={i} x1={16} y1={y} x2={32} y2={y} stroke={STROKE} strokeWidth={0.8} opacity={0.45} />
        ))}
      </Sym>
    </>
  );
}

// ─── Placement ───────────────────────────────────────────────────────────────
// Instantiate a symbol at a scene slot with its colorway. The 48×48 box is
// centred horizontally on the slot and rests its base at the slot's y; `scale`
// shrinks/grows the item around that base point (used for the zone scale
// hierarchy — drawer supplies miniature, shelf items slightly small, floor
// pieces full size — so density reads as depth, not clutter).
export function CafeItem({
  symbolId,
  x,
  y,
  colorway,
  scale = 1,
  opacity = 1,
}: {
  symbolId: string;
  x: number;
  y: number;
  colorway: Colorway;
  scale?: number;
  opacity?: number;
}) {
  const style = {
    "--it-fill": colorway.fill,
    "--it-stroke": colorway.stroke,
  } as CSSProperties;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity} style={style}>
      <use href={`#${symbolId}`} x={-24} y={-44} width={48} height={48} />
    </g>
  );
}
// (end of module)
