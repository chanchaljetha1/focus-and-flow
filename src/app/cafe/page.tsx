"use client";

// src/app/cafe/page.tsx
//
// The Café Corner — scene shell (Addendum build step 1, §3/§7) + anchor
// equipment (build step 6, §4.3).
//
// A full-bleed, edge-to-edge scene (not a card inside app chrome). The corner
// is a fixed composition that DEEPENS over time; this file renders the furniture,
// the window + lamp lighting washes, the zone groups, the derived placed items
// via <use>, and the real anchor equipment in its reserved counter positions.
// Vertical pan (drag) peeks the floor / upper shelves with rubber-band limits;
// a floating back affordance fades after stillness.
//
// Remaining steps: the staggered Since-You-Were-Here reveal (§5.2) is build
// step 4; provenance labels, bloom vase, person figure and ambient animation
// are steps 6–7. The Arrival Card (§5.1) lives on the break screen
// (cafe-arrival.ts); its tappable glimpse sheet is still pending. Hooks
// (lastCafeVisit, personEligible) are already derived by the engine.

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getAllSessions, getBloomDayCount } from "@/lib/db";
import {
  buildCafeState,
  itemsSince,
  CafeState,
  PlacedItem,
  PlacedAnchor,
  FILL_ORDER,
  CAFE_COLORWAYS,
  ANCHORS,
  ANCHOR_SLOTS,
  POOLS,
  ItemDef,
  CafeZone,
} from "@/lib/cafe";
import { getLastCafeVisit, setLastCafeVisit } from "@/lib/cafe-storage";
import { CafeItemDefs, CafeItem } from "@/lib/cafe-items";
import { AnchorEquipment } from "@/lib/cafe-anchors";
import {
  WallLamp,
  Stool,
  PersonFigure,
  BloomVase,
  isPersonPresentToday,
} from "@/lib/cafe-presence";


const SCENE_W = 400;
const SCENE_H = 760;

// ── Zone scale hierarchy ──────────────────────────────────────────────────────
// Items render at per-zone scale so density reads as depth, not clutter:
// drawer supplies are miniature, shelf items slightly small, floor pieces full
// size. The counter's back row (slot indices 0–7) shrinks a step further and
// paints behind the anchor equipment.
const ZONE_SCALE: Record<CafeZone, number> = {
  shelfA: 0.8,
  shelfB: 0.8,
  mugRail: 0.95,
  counter: 0.9,
  drawer: 0.55,
  wall: 0.85,
  floor: 1,
};

const isCounterBack = (p: PlacedItem) => p.zone === "counter" && p.slotIndex < 8;
const itemScale = (p: PlacedItem) => (isCounterBack(p) ? 0.78 : ZONE_SCALE[p.zone]);

// useSearchParams() must resolve inside a Suspense boundary (Next App Router),
// mirroring the session screen's pattern.
export default function CafePage() {
  return (
    <Suspense>
      <CafeCorner />
    </Suspense>
  );
}

function CafeCorner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [state, setState] = useState<CafeState | null>(null);

  // Since-You-Were-Here reveal (§5.2): items earned since the last visit fade
  // in one by one, in the order they were earned. Keyed by sessionId → stagger
  // index. On a first-ever visit nothing animates (the whole corner is new).
  const [revealOrder, setRevealOrder] = useState<Record<string, number>>({});

  // Dev-only composition toggle: render every slot filled (§11 step 1). Enabled
  // in development, or with ?fill=1 in any build.
  const devEnabled =
    process.env.NODE_ENV !== "production" || searchParams.get("fill") === "1";
  const [devFill, setDevFill] = useState(searchParams.get("fill") === "1");

  useEffect(() => {
    Promise.all([getAllSessions(), getBloomDayCount()]).then(
      ([sessions, bloomDays]) => {
        const next = buildCafeState(sessions, { bloomDays });
        setState(next);

        const lastVisit = getLastCafeVisit();
        if (lastVisit != null) {
          const fresh = itemsSince(next, lastVisit).filter((p) => p.slotIndex >= 0);
          setRevealOrder(
            Object.fromEntries(fresh.map((p, i) => [p.sessionId, i]))
          );
        }
        setLastCafeVisit(Date.now());
      }
    );
  }, []);

  // Person presence (§6): decided from today's date. Lazy-initialised state —
  // the value is never rendered as text and the figure is additionally gated
  // on IndexedDB-derived state (client-only), so SSR can never disagree.
  const [todayKey] = useState(() => new Date().toISOString().slice(0, 10));

  // ── Floating back affordance: fade after 3s of stillness, return on activity.
  const [backVisible, setBackVisible] = useState(true);
  const backTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeBack = useCallback(() => {
    setBackVisible(true);
    if (backTimer.current) clearTimeout(backTimer.current);
    backTimer.current = setTimeout(() => setBackVisible(false), 3000);
  }, []);
  useEffect(() => {
    backTimer.current = setTimeout(() => setBackVisible(false), 3000);
    return () => {
      if (backTimer.current) clearTimeout(backTimer.current);
    };
  }, []);

  // ── Vertical pan with rubber-band limits. panY is applied to the scene group.
  const [panY, setPanY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef<{ startY: number; startPan: number; active: boolean }>({
    startY: 0,
    startPan: 0,
    active: false,
  });
  const panFrame = useRef<number | null>(null);
  const pendingPan = useRef(0);
  // Bounded peek range for the vertical pan. The scene is shown contained (whole
  // corner visible, "needs no panning to feel complete", §3); this small range
  // lets the drag gesture exist and rubber-band. The real overscan is set once
  // the scene's viewBox height is tuned against real phones (build step 1's
  // on-device composition pass) so panning peeks true floor / upper-shelf detail.
  const PAN_RANGE = 36;

  const rubber = (raw: number) => {
    // Past the range, movement is damped so the edge feels elastic (§3).
    if (raw > PAN_RANGE) return PAN_RANGE + (raw - PAN_RANGE) * 0.3;
    if (raw < -PAN_RANGE) return -PAN_RANGE + (raw + PAN_RANGE) * 0.3;
    return raw;
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    drag.current = { startY: e.clientY, startPan: panY, active: true };
    setIsDragging(true);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    wakeBack();
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag.current.active) return;
    const dy = e.clientY - drag.current.startY;
    pendingPan.current = rubber(drag.current.startPan + dy);
    if (panFrame.current !== null) return;
    panFrame.current = requestAnimationFrame(() => {
      setPanY(pendingPan.current);
      panFrame.current = null;
    });
  };
  const onPointerUp = () => {
    drag.current.active = false;
    setIsDragging(false);
    // Spring back inside the range.
    setPanY((p) => Math.max(-PAN_RANGE, Math.min(PAN_RANGE, p)));
  };

  useEffect(() => () => {
    if (panFrame.current !== null) cancelAnimationFrame(panFrame.current);
  }, []);

  const items = useMemo<PlacedItem[]>(() => {
    if (devFill) return devFillItems();
    return state?.placedItems ?? [];
  }, [state, devFill]);

  const placedItems = useMemo(
    () => items.filter((p) => p.slotIndex >= 0),
    [items]
  );

  // In dev fill, every anchor is present so the full composition can be tuned.
  const anchors = useMemo<PlacedAnchor[]>(() => {
    if (devFill) return devFillAnchors();
    return state?.anchorsPresent ?? [];
  }, [state, devFill]);

  const railInstalled = devFill || anchors.some((a) => a.id === "mug-rail");

  // Presence details (§4.4/§6). Dev fill previews everything at full depth.
  const bloomDays = devFill ? 12 : state?.bloomDays ?? 0;
  const stoolVisible = devFill || (state?.stoolPlaced ?? false);
  const personVisible =
    devFill ||
    ((state?.personEligible ?? false) &&
      todayKey != null &&
      isPersonPresentToday(todayKey));

  return (
    <main
      className="ff-screen-enter"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        position: "fixed",
        inset: 0,
        overflow: "hidden",
        background: "var(--ff-cafe-bg)",
        touchAction: "none",
        cursor: isDragging ? "grabbing" : "grab",
      }}
    >
      {/* The whole corner is shown contained (no side-cropping); the letterbox
          margins take the scene's own wall/floor tone so they read as more room,
          and centre it as a tall column on desktop (§3). panY nudges it for the
          peek gesture. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateY(${panY}px)`,
          transition: isDragging ? "none" : "transform 320ms cubic-bezier(0.22,1,0.36,1)",
          willChange: "transform",
        }}
      >
        <svg
          viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid meet"
          xmlns="http://www.w3.org/2000/svg"
          style={{ display: "block" }}
        >
          <defs>
            <CafeItemDefs />
            {/* Morning daylight from the window (§7.3) — warm, like the
                reference. Colours are tokens so the gradients resolve against
                the current theme. */}
            <radialGradient id="cafe-daylight" cx="0.82" cy="0.13" r="0.55">
              <stop offset="0%" stopColor="var(--ff-roast-cream)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="var(--ff-roast-cream)" stopOpacity="0" />
            </radialGradient>
            {/* Warm wash from the lamp over the counter's right side (§7.3/
                §7.4) — a point of light, not a fog. In the evening café this
                becomes the primary light. */}
            <radialGradient id="cafe-lamp" cx="0.74" cy="0.46" r="0.5">
              <stop offset="0%" stopColor="var(--ff-cafe-glow)" stopOpacity="0.8" />
              <stop offset="40%" stopColor="var(--ff-cafe-glow)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--ff-cafe-glow)" stopOpacity="0" />
            </radialGradient>
            {/* Form shading (§7.1 register, softened port): the sky through the
                arched window, a glazing sheen, and low-opacity light rolling
                across the counter, wall and cabinet so the big surfaces read
                as lit forms instead of flat boxes. */}
            <linearGradient id="cafe-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-cafe-window-sky)" />
              <stop offset="100%" stopColor="var(--ff-cafe-window-sky-lo)" />
            </linearGradient>
            <linearGradient id="cafe-pane-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-white)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--ff-white)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="cafe-counter-form" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-wood-walnut)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--ff-wood-walnut)" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="cafe-wall-light" x1="1" y1="0" x2="0" y2="0.35">
              <stop offset="0%" stopColor="var(--ff-cafe-wall-shade)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--ff-cafe-wall-shade)" stopOpacity="0.5" />
            </linearGradient>
            <linearGradient id="cafe-cabinet-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-roast-cream)" stopOpacity="0.10" />
              <stop offset="60%" stopColor="var(--ff-roast-cream)" stopOpacity="0" />
            </linearGradient>
            <clipPath id="cafe-window-open">
              <path d="M 270 264 L 270 110 Q 270 50 321 50 Q 372 50 372 110 L 372 264 Z" />
            </clipPath>
          </defs>

          <Furniture railInstalled={railInstalled} />

          {/* Counter BACK row paints first (behind the equipment), then the
              anchor equipment, then everything else back-to-front by y — so
              the counter reads as three shallow depths, not stacked rows. */}
          <g>
            {placedItems.filter(isCounterBack).map((p) => (
              <Reveal key={p.sessionId + p.itemId} order={revealOrder[p.sessionId]}>
                <CafeItem
                  symbolId={p.symbolId}
                  x={p.x}
                  y={p.y}
                  colorway={p.colorway}
                  scale={itemScale(p)}
                />
              </Reveal>
            ))}
          </g>

          {/* Anchor equipment in reserved counter positions (§4.3), plus the
              bloom vase in its own reserved spot at the counter's left (§4.4). */}
          <g>
            {anchors
              .filter((a) => a.onCounter && a.x != null && a.y != null)
              .map((a) => (
                <AnchorEquipment key={a.id} anchor={a} />
              ))}
            <BloomVase bloomDays={bloomDays} />
          </g>

          {/* Remaining placed items, back-to-front by y. */}
          <g>
            {placedItems
              .filter((p) => !isCounterBack(p))
              .sort((a, b) => a.y - b.y)
              .map((p) => (
                <Reveal key={p.sessionId + p.itemId} order={revealOrder[p.sessionId]}>
                  <CafeItem
                    symbolId={p.symbolId}
                    x={p.x}
                    y={p.y}
                    colorway={p.colorway}
                    scale={itemScale(p)}
                  />
                </Reveal>
              ))}
          </g>

          {/* The stool and, some days, the person (§6) — front of scene,
              painted over the floor items. The figure appears only when the
              debut guard is met AND today's date-hash says present. */}
          {stoolVisible && <Stool />}
          {stoolVisible && personVisible && <PersonFigure />}

          {/* Lighting overlays sit above everything so the whole scene —
              furniture and items — shares one light (§7.4). Strengths are
              tokens: daylight in the morning café, dim + lamp glow in the
              evening café. Static fills; no animation, nothing to reduce. */}
          <g pointerEvents="none">
            <rect
              x="0" y="0" width={SCENE_W} height={SCENE_H}
              fill="var(--ff-ocean-900)"
              style={{ opacity: "var(--ff-cafe-dim)" }}
            />
            <rect
              x="0" y="0" width={SCENE_W} height={SCENE_H}
              fill="url(#cafe-daylight)"
              style={{ opacity: "var(--ff-cafe-glow-day)" }}
            />
            <rect
              x="0" y="0" width={SCENE_W} height={SCENE_H}
              fill="url(#cafe-lamp)"
              style={{ opacity: "var(--ff-cafe-glow-lamp)" }}
            />
          </g>
        </svg>
      </div>

      {/* Since-You-Were-Here reveal animation. Items new since the last visit
          start invisible and settle in one by one after the scene has had a
          moment to breathe. transform-box makes the SVG group scale from its
          own footprint rather than the scene origin. */}
      <style>{`
        .cafe-reveal {
          opacity: 0;
          transform-box: fill-box;
          transform-origin: 50% 85%;
          animation: cafeRevealIn 800ms ease-out forwards;
        }
        @keyframes cafeRevealIn {
          0%   { opacity: 0; transform: translateY(4px) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      {/* Floating back affordance — soft, low-opacity, top-left, safe-area aware. */}
      <button
        onClick={() => router.back()}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label="Back"
        style={{
          position: "absolute",
          top: "calc(env(safe-area-inset-top, 0px) + 12px)",
          left: "calc(env(safe-area-inset-left, 0px) + 12px)",
          width: 44,
          height: 44,
          borderRadius: "var(--ff-radius-pill)",
          border: "none",
          background: "color-mix(in srgb, var(--ff-surface) 60%, transparent)",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
          color: "var(--ff-ink-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          opacity: backVisible ? 1 : 0,
          transition: "opacity var(--ff-ease-fade)",
          pointerEvents: backVisible ? "auto" : "none",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M12 4L6 10L12 16" />
        </svg>
      </button>

      {/* Quiet fact — the corner's only number. A fact, never a score: no
          target, no percentage, nothing to lose. Shares the back affordance's
          fade so the scene returns to stillness. */}
      {(state?.totalSessions ?? 0) > 0 && (
        <p
          style={{
            position: "absolute",
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)",
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: "var(--ff-font-display)",
            fontStyle: "italic",
            fontWeight: 300,
            fontSize: "12.5px",
            letterSpacing: "0.01em",
            color: "var(--ff-ink-soft)",
            opacity: backVisible ? 0.8 : 0,
            transition: "opacity var(--ff-ease-fade)",
            pointerEvents: "none",
            margin: 0,
          }}
        >
          {state!.totalSessions === 1
            ? "1 session lives in this corner."
            : `${state!.totalSessions} sessions live in this corner.`}
        </p>
      )}

      {/* Dev-only composition toggle. */}
      {devEnabled && (
        <button
          onClick={() => setDevFill((v) => !v)}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
            right: "calc(env(safe-area-inset-right, 0px) + 12px)",
            padding: "8px 12px",
            borderRadius: "var(--ff-radius-pill)",
            border: "1px solid var(--ff-cafe-line-soft)",
            background: devFill
              ? "var(--ff-ocean-600)"
              : "color-mix(in srgb, var(--ff-surface) 70%, transparent)",
            color: devFill ? "var(--ff-white)" : "var(--ff-ink-muted)",
            fontFamily: "var(--ff-font-body)",
            fontSize: 12,
            cursor: "pointer",
            minHeight: 44,
          }}
        >
          {devFill ? "Showing all slots" : "Fill all slots"}
        </button>
      )}
    </main>
  );
}

// ─── Reveal wrapper ──────────────────────────────────────────────────────────
// Wraps a placed item that arrived since the last visit in a staggered fade-in.
// `order` is the item's position in the earned-since-last-visit sequence;
// undefined means the item was already here and renders unwrapped.
function Reveal({
  order,
  children,
}: {
  order: number | undefined;
  children: ReactNode;
}) {
  if (order === undefined) return <>{children}</>;
  return (
    <g
      className="cafe-reveal"
      style={{ animationDelay: `${700 + order * 320}ms` }}
    >
      {children}
    </g>
  );
}

// ─── Furniture ───────────────────────────────────────────────────────────────
// All colours are design tokens (globals.css) — the same geometry renders the
// morning café in light mode and the evening café in dark mode (§7.4). The
// register is the mockup's: cream wall, oak surfaces, walnut body, cabinet
// green below the counter, brass hardware.
function Furniture({ railInstalled }: { railInstalled: boolean }) {
  const OAK = "var(--ff-wood-oak)";
  const WALNUT = "var(--ff-wood-walnut)";
  const LINE = "var(--ff-cafe-line)";
  const LINE_SOFT = "var(--ff-cafe-line-soft)";
  return (
    <g>
      {/* Wall — shade deepens away from the window so the light has a source */}
      <rect x="0" y="0" width={SCENE_W} height="662" fill="var(--ff-cafe-wall)" />
      <rect x="0" y="0" width={SCENE_W} height="662" fill="url(#cafe-wall-light)" />
      {/* Floor — warm planks */}
      <rect x="0" y="660" width={SCENE_W} height="100" fill="var(--ff-cafe-floor)" />
      <line x1="0" y1="661" x2={SCENE_W} y2="661" stroke={LINE} strokeWidth="1.5" opacity="0.5" />
      <g stroke="var(--ff-cafe-floor-dark)" strokeWidth="1" opacity="0.5">
        <line x1="0" y1="700" x2={SCENE_W} y2="700" />
        <line x1="0" y1="732" x2={SCENE_W} y2="732" />
        <line x1="90" y1="662" x2="90" y2="700" />
        <line x1="250" y1="662" x2="250" y2="700" />
        <line x1="170" y1="700" x2="170" y2="732" />
        <line x1="320" y1="700" x2="320" y2="732" />
      </g>

      {/* Window, upper-right — a tall arch, the scene's signature curve. The
          glazing holds a real morning-sky gradient, two quiet clouds and a
          glass sheen, so the window reads in light mode even against the cream
          wall (evening: the same arch turns dusk blue-green). Bottom stops
          above the mug rail (y=292) and the lamp bracket (y=294). */}
      <g>
        <path
          d="M 262 272 L 262 108 Q 262 42 321 42 Q 380 42 380 108 L 380 272 Z"
          fill="var(--ff-cafe-window-frame)" stroke={LINE} strokeWidth="1.5" strokeLinejoin="round"
        />
        <g clipPath="url(#cafe-window-open)">
          <rect x="270" y="50" width="102" height="214" fill="url(#cafe-sky)" />
          <circle cx="354" cy="92" r="24" fill="var(--ff-cafe-window-cloud)" opacity="0.32" />
          <circle cx="292" cy="176" r="17" fill="var(--ff-cafe-window-cloud)" opacity="0.24" />
          <rect x="270" y="50" width="102" height="120" fill="url(#cafe-pane-light)" />
        </g>
        <line x1="321" y1="50" x2="321" y2="264" stroke="var(--ff-cafe-window-frame)" strokeWidth="5" />
        <line x1="270" y1="152" x2="372" y2="152" stroke="var(--ff-cafe-window-frame)" strokeWidth="5" />
        <path
          d="M 270 264 L 270 110 Q 270 50 321 50 Q 372 50 372 110 L 372 264 Z"
          fill="none" stroke={LINE_SOFT} strokeWidth="1"
        />
        {/* Sill + a small sprig pot — ambient furniture, present from day one */}
        <rect x="252" y="268" width="138" height="9" rx="4" fill="var(--ff-cafe-window-frame)" stroke={LINE} strokeWidth="1.2" />
        <path d="M 287 268 v -8 h 14 v 8" fill="var(--ff-roast-terracotta)" stroke={LINE} strokeWidth="1" />
        <g fill="none" stroke="var(--ff-mist-600)" strokeWidth="1.2">
          <path d="M 291 260 C 289 254 289 250 292 246" />
          <path d="M 294 260 C 294 253 294 249 294 245" />
          <path d="M 297 260 C 299 254 299 250 296 247" />
        </g>
        <circle cx="292" cy="245" r="2" fill="var(--ff-mist-400)" />
        <circle cx="296" cy="246" r="2" fill="var(--ff-mist-600)" />
      </g>

      {/* Shelves — two tiers each (A: y=118/164, B: y=216/262), walnut brackets */}
      {[118, 164, 216, 262].map((y) => (
        <g key={y}>
          <rect x="36" y={y} width="222" height="5" rx="2.5" fill={OAK} stroke={LINE} strokeWidth="1" />
          <path d={`M 48 ${y + 5} v 7 q 7 -1 7 -7 Z`} fill={WALNUT} />
          <path d={`M 246 ${y + 5} v 7 q -7 -1 -7 -7 Z`} fill={WALNUT} />
        </g>
      ))}

      {/* Mug rail — installed only after the 900-min anchor (§4.3) */}
      {railInstalled && (
        <g>
          <rect x="52" y="292" width="300" height="4" rx="2" fill="var(--ff-roast-espresso)" />
          <circle cx="54" cy="294" r="3" fill="var(--ff-roast-espresso)" />
          <circle cx="350" cy="294" r="3" fill="var(--ff-roast-espresso)" />
          {Array.from({ length: 10 }, (_, i) => {
            const x = 60 + ((344 - 60) / 9) * i;
            return <path key={i} d={`M ${x} 296 q -3 5 0 8`} fill="none" stroke={LINE} strokeWidth="1.5" strokeLinecap="round" />;
          })}
        </g>
      )}

      {/* Counter — oak top with a curved back edge, light rolling toward a
          bullnose front lip, walnut apron. Item baselines (y=366/396) and the
          anchor row (y=378) sit on the same surface as before. */}
      <path d="M 20 362 Q 200 350 380 362 L 380 424 Q 200 434 20 424 Z" fill={OAK} />
      <path d="M 20 362 Q 200 350 380 362 L 380 424 Q 200 434 20 424 Z" fill="url(#cafe-counter-form)" />
      <path d="M 20 362 Q 200 350 380 362" fill="none" stroke={LINE} strokeWidth="1" opacity="0.6" />
      <path d="M 40 380 Q 200 390 360 380" fill="none" stroke={WALNUT} strokeWidth="0.8" opacity="0.4" />
      <path d="M 20 424 Q 200 434 380 424 L 380 434 Q 200 444 20 434 Z" fill={WALNUT} opacity="0.9" />
      <path d="M 24 434 Q 200 444 376 434 L 376 450 L 24 450 Z" fill={WALNUT} />

      {/* Open drawer showing supplies compartment */}
      <rect x="44" y="452" width="312" height="92" rx="10" fill={WALNUT} />
      <rect x="54" y="460" width="292" height="76" rx="7" fill="var(--ff-wood-deep)" />
      <rect x="54" y="460" width="292" height="12" rx="6" fill="var(--ff-cafe-line-soft)" opacity="0.55" />
      <g stroke={LINE_SOFT} strokeWidth="1.2" strokeLinecap="round">
        <line x1="127" y1="466" x2="127" y2="530" />
        <line x1="200" y1="466" x2="200" y2="530" />
        <line x1="273" y1="466" x2="273" y2="530" />
      </g>
      <circle cx="200" cy="540" r="3.5" fill="var(--ff-cafe-brass)" stroke={LINE} strokeWidth="1" />

      {/* Cabinet — the reference images' green; the door insets are arched
          panels echoing the window, brass knobs */}
      <rect x="20" y="544" width="360" height="118" fill="var(--ff-cafe-cabinet)" />
      <rect x="20" y="544" width="360" height="118" fill="url(#cafe-cabinet-light)" />
      <rect x="36" y="556" width="156" height="92" rx="8" fill="var(--ff-cafe-cabinet-panel)" stroke="var(--ff-cafe-cabinet-dark)" strokeWidth="2" />
      <path d="M 46 638 L 46 594 Q 46 568 114 568 Q 182 568 182 594 L 182 638 Z" fill="none" stroke="var(--ff-cafe-cabinet-dark)" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="208" y="556" width="156" height="92" rx="8" fill="var(--ff-cafe-cabinet-panel)" stroke="var(--ff-cafe-cabinet-dark)" strokeWidth="2" />
      <path d="M 218 638 L 218 594 Q 218 568 286 568 Q 354 568 354 594 L 354 638 Z" fill="none" stroke="var(--ff-cafe-cabinet-dark)" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="184" cy="600" r="3.5" fill="var(--ff-cafe-brass)" />
      <circle cx="216" cy="600" r="3.5" fill="var(--ff-cafe-brass)" />
      <rect x="20" y="650" width="360" height="12" fill="var(--ff-cafe-cabinet-dark)" />

      {/* Wall lamp — the room's light source, at the origin of the cafe-lamp
          glow. Ambient furniture, present from day one (§7.3). */}
      <WallLamp />
    </g>
  );
}

// ─── Dev fill ────────────────────────────────────────────────────────────────
// Every slot filled for composition tuning at true full-screen size — with
// ZONE-APPROPRIATE symbols (mugs on the rail, small supplies in the drawer,
// frames on the wall), cycling each zone's plausible items and their real
// colorways. Deterministic; no randomness.

const DEV_ZONE_ITEMS: Record<CafeZone, string[]> = {
  shelfA: ["beans-jar", "canister", "sugar-cube-jar", "biscotti-jar", "cocoa-tin", "succulent", "saucer-stack"],
  shelfB: ["demitasse", "book-stack", "egg-cup", "pothos-bottle", "cinnamon-shaker", "brass-kettle", "saucer-stack"],
  mugRail: ["ceramic-mug"],
  counter: ["espresso-spoons", "milk-pitcher", "recipe-card", "butter-dish", "tall-glass", "carafe", "serving-tray", "hand-grinder", "marble-slab", "dispenser-jar", "cork-coasters", "tea-towel"],
  drawer: ["matchbox", "honey-dipper", "latte-stencil", "espresso-spoons", "sugar-cube-jar"],
  wall: ["framed-print", "framed-postcard", "note-card"],
  floor: ["woven-basket", "trailing-plant", "table-lamp", "stool-cushion"],
};

// id → ItemDef lookup across all pools, for real colorways in dev fill.
const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(
  Object.values(POOLS).flat().map((d) => [d.id, d])
);

function devFillItems(): PlacedItem[] {
  const perZoneCount: Record<string, number> = {};
  return FILL_ORDER.map((ref, i) => {
    const zoneList = DEV_ZONE_ITEMS[ref.zone];
    const n = perZoneCount[ref.zone] ?? 0;
    perZoneCount[ref.zone] = n + 1;
    const itemId = zoneList[n % zoneList.length];
    const def = ITEM_BY_ID[itemId];
    const colorwayKey = def.colorways[n % def.colorways.length];
    return {
      sessionId: `dev-${i}`,
      itemId,
      symbolId: `it-${itemId}`,
      built: true,
      name: def.name,
      drink: def.pool,
      zone: ref.zone,
      slotIndex: ref.index,
      x: ref.x,
      y: ref.y,
      colorway: CAFE_COLORWAYS[colorwayKey],
      variantIndex: n % def.colorways.length,
      earnedAt: 0,
      taskName: "",
    } as PlacedItem;
  });
}

// Every on-counter anchor present, in its reserved position — so ?fill=1
// previews the counter at full depth (the espresso machine as the crown).
function devFillAnchors(): PlacedAnchor[] {
  let idx = 0;
  return ANCHORS.map((a) => {
    const onCounter = a.onCounter;
    const slot = onCounter && idx < ANCHOR_SLOTS.length ? ANCHOR_SLOTS[idx++] : null;
    return {
      id: a.id,
      label: a.label,
      minutes: a.minutes,
      onCounter,
      x: slot ? slot.x : null,
      y: slot ? slot.y : null,
    };
  });
}
