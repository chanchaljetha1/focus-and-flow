"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGardenState } from "@/lib/db";
import {
  buildGardenRenderData,
  hasSeenGardenPreview,
  markGardenPreviewSeen,
  GardenRenderData,
  FlowerRenderData,
  CompanionRenderData,
  ToneConfig,
  TreeConfig,
  GrassSlot,
  Species,
} from "@/lib/garden";

export default function GardenPage() {
  const router = useRouter();
  const [data, setData] = useState<GardenRenderData | null>(null);
  const [ghostVisible, setGhostVisible] = useState(false);

  useEffect(() => {
    getGardenState().then((state) => {
      const seen = hasSeenGardenPreview();
      const renderData = buildGardenRenderData(
        state.totalSessions,
        state.firstSessionDate,
        state.allThreeTaskDaySessionIndices,
        state.weeksWith1PlusSession
      );
      setData(renderData);

      if (!seen) {
        setGhostVisible(true);
        markGardenPreviewSeen();
      }
    });
  }, []);

  return (
    <main
<<<<<<< HEAD
      className="ff-screen-enter ff-ritual-screen"
=======
      className="ff-screen-enter"
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: "var(--ff-bg)",
        padding: "var(--ff-padding-screen)",
        maxWidth: "480px",
        margin: "0 auto",
        width: "100%",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--ff-space-3)",
          marginBottom: "var(--ff-space-6)",
        }}
      >
        <button
          onClick={() => router.back()}
          aria-label="Back"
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
          }}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M12 4L6 10L12 16" />
          </svg>
        </button>
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "14px",
            color: "var(--ff-ink-soft)",
            margin: 0,
          }}
        >
          Focus Garden
        </p>
      </div>

      {/* Garden SVG */}
      <div style={{ width: "100%", flex: 1, display: "flex", alignItems: "flex-start" }}>
        <svg
          viewBox="0 0 680 380"
          style={{ width: "100%", height: "auto", borderRadius: "var(--ff-radius-md)", overflow: "hidden" }}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Gradient: sky */}
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-ocean-50)" />
              <stop offset="100%" stopColor="var(--ff-ocean-100)" />
            </linearGradient>
            {/* Gradient: field/ground */}
            <linearGradient id="fieldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-mist-100)" />
              <stop offset="100%" stopColor="var(--ff-mist-400)" />
            </linearGradient>
            {/* Gradient: leaf */}
            <linearGradient id="leafGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-mist-100)" />
              <stop offset="100%" stopColor="var(--ff-mist-400)" />
            </linearGradient>
            {/* Gradient: tree canopy */}
            <linearGradient id="canopyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-mist-100)" />
              <stop offset="100%" stopColor="var(--ff-mist-200)" />
            </linearGradient>
            {/* Flower tone gradients */}
            {["ocean","mist","sage","blush","cream","lavender"].map((name, i) => {
              const tops = [
                "var(--ff-ocean-100)", "var(--ff-mist-50)", "var(--ff-stone-100)",
                "var(--ff-bloom-blush-100)", "var(--ff-bloom-cream-100)", "var(--ff-bloom-lavender-100)",
              ];
              const bottoms = [
                "var(--ff-ocean-400)", "var(--ff-mist-200)", "var(--ff-stone-400)",
                "var(--ff-bloom-blush-400)", "var(--ff-bloom-cream-400)", "var(--ff-bloom-lavender-400)",
              ];
              return (
                <linearGradient key={name} id={`petal-${name}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tops[i]} />
                  <stop offset="100%" stopColor={bottoms[i]} />
                </linearGradient>
              );
            })}
            {/* Grain noise filter */}
            <filter id="grain" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
              <feColorMatrix in="noise" type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.05 0" />
            </filter>
          </defs>

          {/* 1. Sky wash */}
          <rect x="0" y="0" width="680" height="171" fill="url(#skyGrad)" />

          {/* 2. Field/ground — wavy top edge */}
          <path
            d="M0,165 C80,155 160,175 240,162 C320,149 400,170 480,160 C560,150 640,168 680,158 L680,380 L0,380 Z"
            fill="url(#fieldGrad)"
          />

          {/* 3. Trees (behind flowers) */}
          {data?.trees.map((tree, i) => (
            <TreeSVG key={i} tree={tree} />
          ))}

          {/* 4. Grass tufts */}
          {data?.grass.map((g, i) => (
            <GrassTuft key={i} slot={g} />
          ))}

          {/* 5. Flowers — back to front (already sorted by y in slot generator) */}
          {data?.flowers.map((f, i) => (
            <FlowerSVG key={i} flower={f} />
          ))}

          {/* 5b. Companion blooms */}
          {data?.companions.map((c, i) => (
            <CompanionSVG key={i} companion={c} />
          ))}

          {/* Ghost preview — first visit, no sessions yet */}
          {ghostVisible && (
            <GhostDaisy />
          )}

          {/* 6. Grain overlay — must be last */}
          <rect x="0" y="0" width="680" height="380" filter="url(#grain)" />
        </svg>
      </div>

      {/* Ghost caption */}
      {ghostVisible && (
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "13px",
            color: "var(--ff-ink-muted)",
            textAlign: "center",
            marginTop: "var(--ff-space-4)",
            fontStyle: "italic",
          }}
        >
          This is where things grow.
        </p>
      )}

      {/* Session count caption */}
      {data && data.flowers.length > 0 && (
        <p
          style={{
            fontFamily: "var(--ff-font-body)",
            fontSize: "11px",
            color: "var(--ff-ink-muted)",
            textAlign: "center",
            marginTop: "var(--ff-space-4)",
            letterSpacing: "0.04em",
          }}
        >
          {data.flowers.length} {data.flowers.length === 1 ? "session" : "sessions"} grown
        </p>
      )}
    </main>
  );
}

// ─── Tree ───────────────────────────────────────────────────────────────────

function TreeSVG({ tree }: { tree: TreeConfig }) {
  const { x, trunkH, canopyRx } = tree;
  const groundY = 170;
  const trunkTop = groundY - trunkH;
  const trunkW = Math.round(canopyRx * 0.22);

  return (
    <g>
      {/* Trunk */}
      <rect
        x={x - trunkW / 2}
        y={trunkTop}
        width={trunkW}
        height={trunkH}
        rx="3"
        fill="var(--ff-stone-400)"
        stroke="var(--ff-stone-600)"
        strokeWidth="1"
      />
      {/* Three overlapping canopy ellipses */}
      {[0, -canopyRx * 0.5, canopyRx * 0.5].map((dx, i) => (
        <ellipse
          key={i}
          cx={x + dx * 0.4}
          cy={trunkTop + canopyRx * 0.3 - i * canopyRx * 0.15}
          rx={canopyRx - i * 3}
          ry={Math.round((canopyRx - i * 3) * 0.8)}
          fill="url(#canopyGrad)"
          stroke="var(--ff-mist-600)"
          strokeWidth="1"
        />
      ))}
    </g>
  );
}

// ─── Grass tuft ─────────────────────────────────────────────────────────────

function GrassTuft({ slot }: { slot: GrassSlot }) {
  const { x, y, height: h, tone } = slot;
  return (
    <g>
      <path
        d={`M${x},${y} C${x - 3},${y - h * 0.6} ${x + 2},${y - h * 0.4} ${x},${y - h}`}
        fill="none"
        stroke={tone}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d={`M${x + 4},${y + 2} C${x + 1},${y - h * 0.5 + 2} ${x + 6},${y - h * 0.3 + 2} ${x + 5},${y - h * 0.85 + 2}`}
        fill="none"
        stroke={tone}
        strokeWidth="1"
        strokeLinecap="round"
      />
    </g>
  );
}

// ─── Flower dispatcher ───────────────────────────────────────────────────────

function FlowerSVG({ flower }: { flower: FlowerRenderData }) {
  const { x, y, scale, species, tone } = flower;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${scale})`}>
        <Stem groundOffset={0} />
        <Leaves />
        <FlowerHead species={species} tone={tone} />
      </g>
    </g>
  );
}

function CompanionSVG({ companion }: { companion: CompanionRenderData }) {
  const { x, y, scale, species, tone } = companion;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${scale})`}>
        <Stem groundOffset={0} />
        <FlowerHead species={species} tone={tone} />
      </g>
    </g>
  );
}

function Stem({ groundOffset }: { groundOffset: number }) {
  return (
    <line
      x1="0" y1={groundOffset}
      x2="0" y2="-30"
      stroke="var(--ff-mist-600)"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  );
}

function Leaves() {
  return (
    <g>
      <path
        d="M0,0 C-22,-16 -44,-10 -40,12 C-30,24 -10,22 -18,8 C-8,18 6,10 0,0 Z"
        fill="url(#leafGrad)"
        stroke="var(--ff-mist-600)"
        strokeWidth="1"
        transform="translate(0,-10) scale(0.5)"
      />
      <path
        d="M0,0 C-22,-16 -44,-10 -40,12 C-30,24 -10,22 -18,8 C-8,18 6,10 0,0 Z"
        fill="url(#leafGrad)"
        stroke="var(--ff-mist-600)"
        strokeWidth="1"
        transform="translate(0,-10) scale(-0.5,0.5)"
      />
    </g>
  );
}

function FlowerHead({ species, tone }: { species: Species; tone: ToneConfig }) {
  const gradId = `petal-${tone.name}`;
  switch (species) {
    case "daisy":   return <Daisy gradId={gradId} tone={tone} />;
    case "tulip":   return <Tulip gradId={gradId} tone={tone} />;
    case "pompom":  return <Pompom gradId={gradId} tone={tone} />;
    case "spike":   return <Spike gradId={gradId} tone={tone} />;
  }
}

// ─── Tulip ───────────────────────────────────────────────────────────────────

function Tulip({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  return (
    <path
      d="M -8,0 C -10,-9 -8,-20 0,-22 C 8,-20 10,-9 8,0 C 5,-3 -5,-3 -8,0 Z"
      fill={`url(#${gradId})`}
      stroke={tone.outline}
      strokeWidth="1"
      transform="translate(0,-30)"
    />
  );
}

// ─── Daisy ───────────────────────────────────────────────────────────────────

function Daisy({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g transform="translate(0,-47)">
      {angles.map((a) => (
        <ellipse
          key={a}
          transform={`rotate(${a})`}
          cx="0" cy="-17" rx="4" ry="16"
          fill={`url(#${gradId})`}
          stroke={tone.outline}
          strokeWidth="1"
        />
      ))}
      <circle r="8" fill={tone.outline400} stroke={tone.outline} strokeWidth="1" />
    </g>
  );
}

// ─── Pom-pom ─────────────────────────────────────────────────────────────────

function Pompom({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  return (
    <g transform="translate(0,-52)">
      <circle cx="0"   cy="-12" r="9" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="-10" cy="-5"  r="8" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="10"  cy="-5"  r="8" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="-7"  cy="-18" r="7" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="7"   cy="-18" r="7" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="0"   cy="-22" r="6" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <circle cx="0"   cy="-8"  r="6" fill={tone.outline400}   stroke={tone.outline} strokeWidth="1" />
    </g>
  );
}

// ─── Spike cluster ───────────────────────────────────────────────────────────

function Spike({ gradId, tone }: { gradId: string; tone: ToneConfig }) {
  return (
    <g transform="translate(0,-30)">
      <ellipse cx="2"  cy="-22" rx="7"   ry="9"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="-2" cy="-38" rx="6.5" ry="8.5" fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="2"  cy="-53" rx="6"   ry="8"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="-1" cy="-66" rx="5"   ry="7"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
      <ellipse cx="1"  cy="-77" rx="4"   ry="6"   fill={`url(#${gradId})`} stroke={tone.outline} strokeWidth="1" />
    </g>
  );
}

// ─── Ghost preview (first visit, no sessions) ────────────────────────────────

function GhostDaisy() {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g transform="translate(340, 345)" opacity="0.2">
      <g transform="scale(1.6)">
        <line x1="0" y1="0" x2="0" y2="-30" stroke="var(--ff-mist-600)" strokeWidth="1.8" strokeLinecap="round" />
        <g transform="translate(0,-47)">
          {angles.map((a) => (
            <ellipse
              key={a}
              transform={`rotate(${a})`}
              cx="0" cy="-17" rx="4" ry="16"
              fill="none"
              stroke="var(--ff-bloom-blush-400)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}
          <circle r="8" fill="none" stroke="var(--ff-bloom-blush-400)" strokeWidth="1" strokeDasharray="3 3" />
        </g>
      </g>
    </g>
  );
}
