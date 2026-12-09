import { X, Building2, Users, ArrowRightLeft, Zap } from "lucide-react";
import type { CharacterSummary, MapGraphResponse } from "@/api/types";
import { cn } from "@/lib/utils";
import {
  CLASS_INFO,
  MASS_STATUS_NAMES,
  SHIP_SIZE_SHORT,
  STATUS_COLORS,
  STATUS_NAMES,
  TIME_STATUS_NAMES,
  getSystemColor,
} from "@/lib/map-classes";

interface SystemDetailPanelProps {
  graph: MapGraphResponse;
  systemId: string;
  characters: CharacterSummary[];
  onClose: () => void;
}

/**
 * Right-hand detail panel for the selected system: class/security, statics,
 * effect, structures, tracked characters present, and the connections leaving
 * the system (with lifetime / mass / ship-size badges).
 */
export function SystemDetailPanel({
  graph,
  systemId,
  characters,
  onClose,
}: SystemDetailPanelProps) {
  const system = graph.systems.find((s) => s.id === systemId);
  if (!system) return null;

  const color = getSystemColor(system.system_class, system.security);
  const classInfo = system.system_class != null ? CLASS_INFO[system.system_class] : null;
  const status = system.status ?? 0;
  const statusColor = STATUS_COLORS[status] ?? "transparent";

  const nameById = new Map(graph.systems.map((s) => [s.solar_system_id, s]));
  const connections = graph.connections.filter(
    (c) => c.solar_system_source === system.solar_system_id || c.solar_system_target === system.solar_system_id,
  );
  const structures = (graph.structures ?? []).filter((st) => st.system_id === systemId);
  const here = characters.filter((ch) => ch.solar_system_id === system.solar_system_id);

  return (
    <aside className="pointer-events-auto flex h-full w-80 shrink-0 flex-col border-l border-nova-border bg-nova-surface/95 backdrop-blur">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-nova-border p-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}66` }}
            />
            <h2 className="truncate text-base font-semibold">{system.name ?? `#${system.solar_system_id}`}</h2>
          </div>
          <p className="mt-0.5 truncate font-mono text-xs text-nova-muted">
            #{system.solar_system_id}
            {system.solar_system_name && system.solar_system_name !== system.name
              ? ` · ${system.solar_system_name}`
              : ""}
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-nova-muted transition-colors hover:bg-nova-surface-2 hover:text-nova-text"
          aria-label="Close details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Class / security / status */}
        <div className="flex flex-wrap items-center gap-2">
          {classInfo && (
            <span
              className="rounded px-2 py-0.5 text-xs font-semibold"
              style={{ backgroundColor: `${classInfo.color}22`, color: classInfo.color }}
              title={classInfo.title}
            >
              {classInfo.short}
            </span>
          )}
          {system.security && (
            <span className="rounded bg-nova-surface-2 px-2 py-0.5 text-xs text-nova-muted">
              sec {system.security}
            </span>
          )}
          {status !== 0 && (
            <span
              className="rounded px-2 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: `${statusColor}22`,
                color: statusColor === "transparent" ? undefined : statusColor,
              }}
            >
              {STATUS_NAMES[status] ?? "Status"}
            </span>
          )}
          {system.is_shattered && (
            <span className="rounded bg-nova-surface-2 px-2 py-0.5 text-xs text-nova-muted">Shattered</span>
          )}
        </div>

        {/* Effect */}
        {system.effect_name && (
          <Section icon={<Zap className="h-3.5 w-3.5" />} title="Effect">
            <p className="text-sm text-nova-muted">{system.effect_name}</p>
          </Section>
        )}

        {/* Statics */}
        {system.statics.length > 0 && (
          <Section title="Static connections">
            <div className="flex flex-wrap gap-1.5">
              {system.statics.map((st) => (
                <span
                  key={st}
                  className="rounded border border-nova-border bg-nova-surface-2 px-2 py-0.5 font-mono text-xs text-nova-text"
                >
                  {st}
                </span>
              ))}
            </div>
          </Section>
        )}

        {/* Characters present */}
        {here.length > 0 && (
          <Section icon={<Users className="h-3.5 w-3.5" />} title="Tracked characters here">
            <ul className="space-y-1">
              {here.map((ch) => (
                <li key={ch.id} className="flex items-center gap-2 text-sm">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      ch.online ? "bg-green-400" : "bg-nova-muted",
                    )}
                  />
                  <span className="truncate">{ch.name}</span>
                  {ch.ship_name && (
                    <span className="truncate text-xs text-nova-muted">· {ch.ship_name}</span>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Structures */}
        {structures.length > 0 && (
          <Section icon={<Building2 className="h-3.5 w-3.5" />} title="Structures">
            <ul className="space-y-2">
              {structures.map((st) => (
                <li key={st.id} className="rounded-md border border-nova-border bg-nova-surface-2 p-2">
                  <p className="truncate text-sm font-medium">{st.name ?? st.structure_type ?? "Structure"}</p>
                  <p className="truncate text-xs text-nova-muted">
                    {[st.structure_type, st.owner_name, st.owner_ticker].filter(Boolean).join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Connections */}
        <Section
          icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
          title={`Connections (${connections.length})`}
        >
          {connections.length === 0 ? (
            <p className="text-sm text-nova-muted">No known connections.</p>
          ) : (
            <ul className="space-y-1.5">
              {connections.map((c) => {
                const otherId =
                  c.solar_system_source === system.solar_system_id
                    ? c.solar_system_target
                    : c.solar_system_source;
                const other = nameById.get(otherId);
                return (
                  <li
                    key={c.id}
                    className="flex items-center gap-2 rounded-md border border-nova-border bg-nova-surface-2 px-2 py-1.5"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: getSystemColor(other?.system_class, other?.security) }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {other?.name ?? `#${otherId}`}
                    </span>
                    {c.wormhole_type && (
                      <span className="font-mono text-xs text-nova-muted">{c.wormhole_type}</span>
                    )}
                    <span className="flex gap-1">
                      {c.time_status != null && c.time_status !== 0 && (
                        <Badge title={`Lifetime: ${TIME_STATUS_NAMES[c.time_status] ?? c.time_status}`}>
                          {TIME_STATUS_NAMES[c.time_status] ?? c.time_status}
                        </Badge>
                      )}
                      {c.mass_status != null && c.mass_status !== 0 && (
                        <Badge title={`Mass: ${MASS_STATUS_NAMES[c.mass_status] ?? c.mass_status}`}>
                          {MASS_STATUS_NAMES[c.mass_status]?.[0] ?? c.mass_status}
                        </Badge>
                      )}
                      {c.ship_size_type != null && (
                        <Badge title={`Ship size: ${SHIP_SIZE_SHORT[c.ship_size_type] ?? ""}`}>
                          {SHIP_SIZE_SHORT[c.ship_size_type] ?? c.ship_size_type}
                        </Badge>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>
    </aside>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon?: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-nova-muted">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function Badge({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <span
      title={title}
      className="rounded bg-nova-bg px-1.5 py-0.5 text-[10px] font-medium text-nova-muted"
    >
      {children}
    </span>
  );
}