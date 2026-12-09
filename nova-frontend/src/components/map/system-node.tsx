import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";
import type { MapStructure, MapSystem } from "@/api/types";
import { getClassInfo, STATUS_COLORS } from "@/lib/map-classes";

export interface SystemNodeData extends Record<string, unknown> {
  system: MapSystem;
  /** Resolved node fill colour (see `getSystemColor`). */
  color: string;
  /** Structures anchored in this system. */
  structures: MapStructure[];
}

/**
 * Custom react-flow node for a solar system.
 *
 * The node box is just the 16px circle so the circle sits exactly on
 * `position_x/position_y`; the label and chips are absolutely positioned so they
 * don't shift the anchor. Two invisible, centre-placed handles let edges connect
 * node-to-node (centre → centre) like a graph rather than a left→right flow.
 */
export const SystemNode = memo(function SystemNode({ data, selected }: NodeProps) {
  const { system, color, structures } = data as SystemNodeData;
  const status = system.status ?? 0;
  const statusColor = STATUS_COLORS[status] ?? "transparent";
  const hasStatus = statusColor !== "transparent";
  const classInfo = getClassInfo(system.system_class);
  const structureCount = structures.length;
  const label =
    system.name ?? system.solar_system_name ?? `#${system.solar_system_id}`;

  return (
    <div className="relative h-4 w-4">
      {/* Centre-placed invisible handles (graph-style connections). */}
      <Handle
        type="target"
        position={Position.Top}
        className="!opacity-0"
        style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!opacity-0"
        style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
      />

      {/* Soft glow behind the node. */}
      <div
        className="absolute -inset-1.5 rounded-full"
        style={{ backgroundColor: color, opacity: 0.18 }}
      />

      {/* The system circle. Status ring via box-shadow; selection scales it up. */}
      <div
        className={cn(
          "absolute inset-0 rounded-full transition-transform duration-150",
          selected ? "scale-125" : "scale-100",
        )}
        style={{
          backgroundColor: color,
          boxShadow: hasStatus
            ? `0 0 0 2px ${statusColor}, 0 0 10px ${color}55`
            : `0 0 0 1.5px rgba(255,255,255,0.25), 0 0 10px ${color}44`,
        }}
      />

      {/* Structure marker (orange diamond, top-right). */}
      {structureCount > 0 && (
        <div
          className="absolute -right-2 -top-2 h-2 w-2 rotate-45 rounded-[1px]"
          style={{ backgroundColor: "#f5a623", boxShadow: "0 0 6px #f5a62388" }}
          title={`${structureCount} structure${structureCount > 1 ? "s" : ""}`}
        />
      )}

      {/* System name (below the circle). */}
      <div
        className={cn(
          "absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap text-[11px] leading-none",
          selected ? "font-semibold text-white" : "text-nova-text/85",
        )}
        style={{ textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}
      >
        {label}
      </div>

      {/* Class chip (e.g. C3 / HS) under the name. */}
      {classInfo && (
        <div
          className="absolute left-1/2 top-full mt-3.5 -translate-x-1/2 whitespace-nowrap text-[9px] font-semibold leading-none"
          style={{ color, textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}
        >
          {classInfo.short}
        </div>
      )}
    </div>
  );
});