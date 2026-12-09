import { useMemo, useState } from "react";
import { EdgeLabelRenderer, Position, type EdgeProps } from "@xyflow/react";
import {
  EDGE_BACK_COLORS,
  EDGE_FRONT_COLORS,
  SHIP_SIZE_BADGE_CLASSES,
  SHIP_SIZE_SHORT,
} from "@/lib/map-classes";

/** Per-edge payload computed by `buildGraph` (see `map-canvas.tsx`). */
export interface SystemEdgeData extends Record<string, unknown> {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  sourcePos: Position;
  targetPos: Position;
  /** Connection type (0 wormhole, 1 gate, 2 bridge). */
  type: number;
  time_status: number | null;
  mass_status: number | null;
  ship_size_type: number | null;
  wormhole_type: string | null;
}

/**
 * Cubic bezier between two side-anchored points. Control points extend along the
 * side normal, mirroring the legacy `getBezierPath` look.
 */
function bezierPath(
  sx: number,
  sy: number,
  sourcePos: Position,
  tx: number,
  ty: number,
  targetPos: Position,
): { d: string; labelX: number; labelY: number } {
  const dist = Math.hypot(tx - sx, ty - sy);
  const k = Math.max(30, Math.min(dist / 2, 150));

  const offset = (pos: Position): [number, number] => {
    switch (pos) {
      case Position.Top:
        return [0, -k];
      case Position.Bottom:
        return [0, k];
      case Position.Left:
        return [-k, 0];
      case Position.Right:
        return [k, 0];
    }
  };

  const [ox1, oy1] = offset(sourcePos);
  const [ox2, oy2] = offset(targetPos);
  const c1x = sx + ox1;
  const c1y = sy + oy1;
  const c2x = tx + ox2;
  const c2y = ty + oy2;

  // Bezier midpoint at t = 0.5: (P0 + 3P1 + 3P2 + P3) / 8.
  const labelX = (sx + 3 * c1x + 3 * c2x + tx) / 8;
  const labelY = (sy + 3 * c1y + 3 * c2y + ty) / 8;

  return {
    d: `M ${sx},${sy} C ${c1x},${c1y} ${c2x},${c2y} ${tx},${ty}`,
    labelX,
    labelY,
  };
}

/**
 * Legacy-style connection edge (port of `SolarSystemEdge`): a wide back path
 * coloured by lifetime/type (#80a5c5 normal, magenta 1h, violet 4h, green gates,
 * dashed green bridges) layered with a thin front path coloured by mass status
 * (dark normal, red verge, gold half, icy frigate), small pastel-blue handle
 * squares at both ends, and ship-size / bridge badges at the midpoint.
 */
export function SystemEdge(props: EdgeProps) {
  const data = props.data as SystemEdgeData | undefined;
  const [hovered, setHovered] = useState(false);

  const isWh = data?.type === 0;
  const isGate = data?.type === 1;
  const isBridge = data?.type === 2;

  const { d, labelX, labelY } = useMemo(() => {
    if (!data) return { d: "", labelX: 0, labelY: 0 };
    return bezierPath(data.sx, data.sy, data.sourcePos, data.tx, data.ty, data.targetPos);
  }, [data]);

  if (!data) return null;

  // Back path: lifetime / type colour.
  let backStroke: string = EDGE_BACK_COLORS.wormhole;
  let backWidth = 3;
  let backDash: string | undefined;
  let backCap: "butt" | "round" = "butt";
  if (isGate) {
    backStroke = EDGE_BACK_COLORS.gate;
  } else if (isBridge) {
    backStroke = EDGE_BACK_COLORS.bridge;
    backDash = "10 5";
    backCap = "round";
  } else if (isWh && data.time_status === 1) {
    backStroke = EDGE_BACK_COLORS.time1;
    backWidth = 4;
  } else if (isWh && data.time_status === 4) {
    backStroke = EDGE_BACK_COLORS.time4;
    backWidth = 4;
  }
  if (hovered && backStroke === EDGE_BACK_COLORS.wormhole) {
    backStroke = EDGE_FRONT_COLORS.normalHover;
  }

  // Front path: mass / ship-size colour.
  let frontStroke: string = EDGE_FRONT_COLORS.normal;
  if (isGate) {
    frontStroke = EDGE_FRONT_COLORS.gateInner;
  } else if (isWh) {
    if (data.ship_size_type === 0) {
      frontStroke = EDGE_FRONT_COLORS.frigate;
    } else if (data.mass_status === 2) {
      frontStroke = hovered ? EDGE_FRONT_COLORS.vergeHover : EDGE_FRONT_COLORS.verge;
    } else if (data.mass_status === 1) {
      frontStroke = hovered ? EDGE_FRONT_COLORS.halfHover : EDGE_FRONT_COLORS.half;
    }
  }
  if (hovered && frontStroke === EDGE_FRONT_COLORS.normal) {
    frontStroke = EDGE_FRONT_COLORS.normalHover;
  }

  const showShipBadge = isWh && data.ship_size_type != null && data.ship_size_type !== 2;
  const badgeClass = data.ship_size_type != null ? SHIP_SIZE_BADGE_CLASSES[data.ship_size_type] : undefined;

  return (
    <>
      {/* Back path (lifetime / type). */}
      <path
        id={`back_${props.id}`}
        d={d}
        fill="none"
        stroke={backStroke}
        strokeWidth={backWidth}
        strokeDasharray={backDash}
        strokeLinecap={backCap}
      />
      {/* Front path (mass / ship size). */}
      {!isBridge && (
        <path
          id={`front_${props.id}`}
          d={d}
          fill="none"
          stroke={frontStroke}
          strokeWidth={2}
        />
      )}
      {/* Wide transparent click/hover path. */}
      <path
        id={props.id}
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={8}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      />

      <EdgeLabelRenderer>
        {/* Handle squares at both anchor points (legacy `.Handle`). */}
        <div
          className="absolute nodrag pointer-events-none"
          style={{
            width: 5,
            height: 5,
            border: "1px solid #5a7d9a",
            transform: `translate(-50%, -50%) translate(${data.sx}px, ${data.sy}px)`,
          }}
        />
        <div
          className="absolute nodrag pointer-events-none"
          style={{
            width: 5,
            height: 5,
            border: "1px solid #5a7d9a",
            transform: `translate(-50%, -50%) translate(${data.tx}px, ${data.ty}px)`,
          }}
        />

        {/* Midpoint badges. */}
        <div
          className="absolute flex items-center gap-1 nodrag pointer-events-none"
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
        >
          {isBridge && (
            <span
              className="rounded bg-lime-300 px-1 text-[9px] font-bold leading-[10px] text-neutral-900"
              title="Ansiblex Jump Bridge"
            >
              B
            </span>
          )}
          {showShipBadge && (
            <span
              className={`rounded px-1 text-[9px] font-bold leading-[10px] text-neutral-900 ${badgeClass ?? ""}`}
              title={`Ship size: ${SHIP_SIZE_SHORT[data.ship_size_type ?? 0]}`}
            >
              {SHIP_SIZE_SHORT[data.ship_size_type ?? 0]}
            </span>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}