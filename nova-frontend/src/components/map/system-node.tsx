import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";
import type { MapStructure, MapSystem } from "@/api/types";
import {
  EFFECT_COLORS,
  NODE_HEIGHT,
  NODE_STYLE,
  NODE_WIDTH,
  STATUS_NODE_STYLES,
  WORMHOLE_CLASS_COLORS,
  getClassTitleColor,
  getWormholeClassShort,
  isWormholeSpace,
} from "@/lib/map-classes";

export interface SystemNodeData extends Record<string, unknown> {
  system: MapSystem;
  /** Resolved node accent colour (see `getSystemColor`), used by the minimap. */
  color: string;
  /** Structures anchored in this system. */
  structures: MapStructure[];
}

/** Invisible side handles (legacy nodes carry Top/Right/Bottom/Left handles). */
const HANDLE_STYLE = { opacity: 0, width: 5, height: 5 } as const;

/**
 * Custom react-flow node for a solar system — a faithful port of the legacy
 * `SolarSystemNodeDefault`: a 130×34 dark box (#202020, pastel-blue border, 5px
 * radius) with a head row (class title, system name, statics, effect square) and
 * a bottom row (custom name / security, status icons), tinted by status and
 * highlighted pink when selected.
 */
export const SystemNode = memo(function SystemNode({ data, selected }: NodeProps) {
  const { system, structures } = data as SystemNodeData;
  const status = system.status ?? 0;
  const statusStyle = STATUS_NODE_STYLES[status] ?? {};
  const classId = system.system_class;
  const isWh = isWormholeSpace(classId);
  const titleColor = getClassTitleColor(classId, system.security);
  const classShort = getWormholeClassShort(classId) ?? system.class_title ?? null;
  const name = system.solar_system_name ?? system.name ?? `#${system.solar_system_id}`;
  const effectColor = system.effect_name ? EFFECT_COLORS[system.effect_name] : undefined;
  const statics = (system.static_classes ?? []).filter(
    (n) => n != null && getWormholeClassShort(n) != null,
  );

  return (
    <div className="relative" style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}>
      {/* Side handles for edge anchoring (invisible; edges compute their own paths). */}
      <Handle type="target" position={Position.Top} style={{ ...HANDLE_STYLE, left: "50%", top: 0 }} />
      <Handle type="target" position={Position.Left} style={{ ...HANDLE_STYLE, left: 0, top: "50%" }} />
      <Handle type="source" position={Position.Bottom} style={{ ...HANDLE_STYLE, left: "50%", bottom: 0 }} />
      <Handle type="source" position={Position.Right} style={{ ...HANDLE_STYLE, right: 0, top: "50%" }} />

      {/* Structure bookmark (sits above the box, legacy-bookmark style). */}
      {structures.length > 0 && (
        <div
          className="absolute -top-3 right-1 z-10 rounded-t-[4px] px-1 text-[8px] font-bold leading-[11px] text-white"
          style={{ backgroundColor: "#b45309", textShadow: "0 1px 0 rgba(0,0,0,0.4)" }}
          title={`${structures.length} structure${structures.length > 1 ? "s" : ""} anchored`}
        >
          {structures.length}
        </div>
      )}

      {/* The node box (legacy `.RootCustomNode`). */}
      <div
        className={cn("flex h-full w-full flex-col overflow-hidden rounded-[5px] px-[6px] py-[2px] text-[10px] text-white")}
        style={{
          backgroundColor: NODE_STYLE.bg,
          border: `1px solid ${selected ? NODE_STYLE.selectedBorder : (statusStyle.border ?? NODE_STYLE.border)}`,
          boxShadow: selected ? NODE_STYLE.selectedShadow : NODE_STYLE.shadow,
          backgroundImage: statusStyle.gradient,
        }}
      >
        {/* Head row: class title, name, statics, effect. */}
        <div className="flex items-center gap-[3px] text-[11px] font-medium leading-[14px]">
          {classShort != null && (
            <span
              className="shrink-0 text-[11px] font-bold"
              style={{ color: titleColor, textShadow: "0 1px 0 rgba(0,0,0,0.4)" }}
            >
              {classShort}
            </span>
          )}
          <span
            className="min-w-0 flex-grow overflow-hidden text-ellipsis whitespace-nowrap"
            style={{ textShadow: "0 1px 0 rgba(0,0,0,0.4)" }}
            title={name}
          >
            {name}
          </span>
          {isWh && statics.length > 0 && (
            <span className="flex shrink-0 gap-[2px] text-[8px]">
              {statics.map((cid, i) => (
                <span
                  key={`${cid}-${i}`}
                  style={{
                    color: WORMHOLE_CLASS_COLORS[cid] ?? "#ffffff",
                    textShadow: "0 1px 0 rgba(0,0,0,0.4)",
                  }}
                >
                  {getWormholeClassShort(cid)}
                </span>
              ))}
            </span>
          )}
          {isWh && effectColor && (
            <span
              className="-mt-[2px] ml-[1px] h-2 w-2 shrink-0 rounded-[2px] border border-black/40"
              style={{ backgroundColor: effectColor }}
              title={system.effect_name ?? undefined}
            />
          )}
        </div>

        {/* Bottom row: custom name / security, status icons. */}
        <div className="flex h-[15px] items-center justify-between">
          {system.name ? (
            <span
              className="mr-0.5 overflow-hidden text-ellipsis whitespace-nowrap text-blue-300"
              style={{ textShadow: "0 1px 0 rgba(0,0,0,0.4)" }}
            >
              {system.name}
            </span>
          ) : !isWh && system.security != null ? (
            <span
              className="mr-0.5 overflow-hidden text-ellipsis whitespace-nowrap text-stone-300"
              style={{ textShadow: "0 1px 0 rgba(0,0,0,0.4)" }}
            >
              sec {system.security}
            </span>
          ) : (
            <span />
          )}
          <span className="flex items-center gap-0.5 leading-none">
            {system.locked && (
              <span className="text-[8px] font-bold text-nova-muted" title="Locked">
                🔒
              </span>
            )}
            {system.description && (
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400/80" title="Has description" />
            )}
          </span>
        </div>
      </div>
    </div>
  );
});