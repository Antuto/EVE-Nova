import { useCallback, useEffect, useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { SystemNode, type SystemNodeData } from "./system-node";
import type { MapGraphResponse, MapStructure } from "@/api/types";
import { CONNECTION_COLORS, getSystemColor } from "@/lib/map-classes";

/** react-flow node registry (custom system node; edges use the built-in straight type). */
const nodeTypes = { system: SystemNode };

interface BuildOptions {
  /** When set, edges touching this system are highlighted. */
  selectedSystemId: string | null;
  /** Solar-system ids hidden by the class filter (and their edges). */
  hiddenSolarSystemIds: Set<number>;
}

/**
 * Convert a map graph payload into react-flow nodes + edges.
 *
 * - Only `visible`, non-filtered systems become nodes; connections whose endpoints
 *   aren't on the map are skipped.
 * - Edges are styled by connection type (wormhole / gate / bridge) and highlighted
 *   when they touch the selected system.
 * - Structures are grouped per system and attached to the node data (marker + panel).
 */
function buildGraph(graph: MapGraphResponse, { selectedSystemId, hiddenSolarSystemIds }: BuildOptions) {
  const ssidToId = new Map<number, string>();
  for (const s of graph.systems) {
    if (s.visible && !hiddenSolarSystemIds.has(s.solar_system_id)) {
      ssidToId.set(s.solar_system_id, s.id);
    }
  }

  const structuresBySystem = new Map<string, MapStructure[]>();
  for (const st of graph.structures ?? []) {
    const list = structuresBySystem.get(st.system_id) ?? [];
    list.push(st);
    structuresBySystem.set(st.system_id, list);
  }

  const nodes: Node<SystemNodeData>[] = graph.systems
    .filter((s) => s.visible && !hiddenSolarSystemIds.has(s.solar_system_id))
    .map((s) => ({
      id: s.id,
      type: "system",
      position: { x: s.position_x ?? 0, y: s.position_y ?? 0 },
      selected: s.id === selectedSystemId,
      data: {
        system: s,
        color: getSystemColor(s.system_class, s.security),
        structures: structuresBySystem.get(s.id) ?? [],
      },
    }));

  const edges: Edge[] = graph.connections
    .filter(
      (c) => ssidToId.has(c.solar_system_source) && ssidToId.has(c.solar_system_target),
    )
    .map((c) => {
      const type = c.type ?? 0;
      const touchesSelection =
        selectedSystemId != null &&
        (ssidToId.get(c.solar_system_source) === selectedSystemId ||
          ssidToId.get(c.solar_system_target) === selectedSystemId);

      const color = touchesSelection
        ? CONNECTION_COLORS.highlighted
        : type === 1
          ? CONNECTION_COLORS.gate
          : type === 2
            ? CONNECTION_COLORS.bridge
            : CONNECTION_COLORS.wormhole;

      return {
        id: c.id,
        source: ssidToId.get(c.solar_system_source)!,
        target: ssidToId.get(c.solar_system_target)!,
        type: "straight",
        selected: touchesSelection,
        style: {
          stroke: color,
          strokeWidth: touchesSelection ? 2.4 : type === 0 ? 1.4 : 2,
          opacity: touchesSelection ? 1 : 0.75,
        },
      };
    });

  return { nodes, edges };
}

interface MapCanvasProps {
  graph: MapGraphResponse;
  selectedSystemId: string | null;
  onSelectSystem: (id: string | null) => void;
  /** Solar-system ids hidden by the class filter. */
  hiddenSolarSystemIds: Set<number>;
}

/**
 * The interactive map canvas: pan/zoom, dot background, controls, minimap and
 * node selection. Pure rendering — data fetching, filters and panels live in
 * `MapView`.
 */
export function MapCanvas(props: MapCanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}

function CanvasInner({ graph, selectedSystemId, onSelectSystem, hiddenSolarSystemIds }: MapCanvasProps) {
  const { fitView } = useReactFlow();

  const { nodes, edges } = useMemo(
    () => buildGraph(graph, { selectedSystemId, hiddenSolarSystemIds }),
    [graph, selectedSystemId, hiddenSolarSystemIds],
  );

  // Fly to the selected system (mirrors the legacy "recenter on selection").
  useEffect(() => {
    if (!selectedSystemId) return;
    const node = nodes.find((n) => n.id === selectedSystemId);
    if (node) {
      fitView({ nodes: [node], duration: 400, maxZoom: 1.4, padding: 0.7 });
    }
  }, [selectedSystemId, nodes, fitView]);

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      onSelectSystem(node.id === selectedSystemId ? null : node.id);
    },
    [onSelectSystem, selectedSystemId],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodeClick={onNodeClick}
      onPaneClick={() => onSelectSystem(null)}
      fitView
      fitViewOptions={{ padding: 0.25 }}
      minZoom={0.15}
      maxZoom={3}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable
      elevateNodesOnSelect
      className="bg-nova-bg"
    >
      <Background variant={BackgroundVariant.Dots} gap={26} size={1.2} color="#232c3d" />
      <Controls showInteractive={false} />
      <MiniMap
        pannable
        zoomable
        nodeColor={(node) => (node.data as SystemNodeData | undefined)?.color ?? "#5a6b82"}
        nodeStrokeWidth={0}
        maskColor="rgba(11,14,20,0.75)"
        style={{ background: "#0d1220", border: "1px solid #2a3244", borderRadius: 8 }}
      />
    </ReactFlow>
  );
}