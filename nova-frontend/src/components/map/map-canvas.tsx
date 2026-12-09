import { useCallback, useEffect, useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { SystemNode, type SystemNodeData } from "./system-node";
import { SystemEdge, type SystemEdgeData } from "./system-edge";
import type { MapGraphResponse, MapStructure } from "@/api/types";
import { NODE_HEIGHT, NODE_WIDTH, getSystemColor } from "@/lib/map-classes";

/** react-flow registries (custom nodal system node + legacy-style edge). */
const nodeTypes = { system: SystemNode };
const edgeTypes = { system: SystemEdge };

interface BuildOptions {
  /** When set, edges touching this system are highlighted. */
  selectedSystemId: string | null;
  /** Solar-system ids hidden by the class filter (and their edges). */
  hiddenSolarSystemIds: Set<number>;
}

interface PlacedNode {
  x: number;
  y: number;
}

/**
 * Port of the legacy `getParams`/`getEdgeParams` (map/utils.ts): pick the side of
 * each node the edge should leave from — Top/Bottom when the nodes' horizontal
 * spans overlap, otherwise Left/Right towards the other node — and compute the
 * anchor point on that side.
 */
function segmentsIntersect(a1: number, a2: number, b1: number, b2: number): boolean {
  const [minA, maxA] = a1 < a2 ? [a1, a2] : [a2, a1];
  const [minB, maxB] = b1 < b2 ? [b1, b2] : [b2, b1];
  return maxA >= minB && maxB >= minA;
}

function getEdgeParams(from: PlacedNode, to: PlacedNode) {
  const fromCenter = { x: from.x + NODE_WIDTH / 2, y: from.y + NODE_HEIGHT / 2 };
  const toCenter = { x: to.x + NODE_WIDTH / 2, y: to.y + NODE_HEIGHT / 2 };

  let position: Position;
  if (
    segmentsIntersect(from.x - 10, from.x + NODE_WIDTH + 10, to.x, to.x + NODE_WIDTH)
  ) {
    position = fromCenter.y > toCenter.y ? Position.Top : Position.Bottom;
  } else {
    position = fromCenter.x > toCenter.x ? Position.Left : Position.Right;
  }

  let x = fromCenter.x;
  let y = fromCenter.y;
  switch (position) {
    case Position.Left:
      x = from.x;
      break;
    case Position.Right:
      x = from.x + NODE_WIDTH;
      break;
    case Position.Top:
      y = from.y;
      break;
    case Position.Bottom:
      y = from.y + NODE_HEIGHT;
      break;
  }

  return { x, y, position };
}

/**
 * Convert a map graph payload into react-flow nodes + edges.
 *
 * - Only `visible`, non-filtered systems become nodes; connections whose endpoints
 *   aren't on the map are skipped.
 * - Edge anchor points/sides are computed legacy-style (see `getEdgeParams`) and
 *   handed to `SystemEdge` for rendering.
 * - Structures are grouped per system and attached to the node data (marker + panel).
 */
function buildGraph(graph: MapGraphResponse, { selectedSystemId, hiddenSolarSystemIds }: BuildOptions) {
  const ssidToId = new Map<number, string>();
  const placed = new Map<number, PlacedNode>();
  for (const s of graph.systems) {
    if (s.visible && !hiddenSolarSystemIds.has(s.solar_system_id)) {
      ssidToId.set(s.solar_system_id, s.id);
      placed.set(s.solar_system_id, { x: s.position_x ?? 0, y: s.position_y ?? 0 });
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

  const edges: Edge<SystemEdgeData>[] = graph.connections
    .filter(
      (c) => ssidToId.has(c.solar_system_source) && ssidToId.has(c.solar_system_target),
    )
    .map((c) => {
      const source = getEdgeParams(
        placed.get(c.solar_system_source)!,
        placed.get(c.solar_system_target)!,
      );
      const target = getEdgeParams(
        placed.get(c.solar_system_target)!,
        placed.get(c.solar_system_source)!,
      );

      return {
        id: c.id,
        source: ssidToId.get(c.solar_system_source)!,
        target: ssidToId.get(c.solar_system_target)!,
        type: "system",
        data: {
          sx: source.x,
          sy: source.y,
          tx: target.x,
          ty: target.y,
          sourcePos: source.position,
          targetPos: target.position,
          type: c.type ?? 0,
          time_status: c.time_status,
          mass_status: c.mass_status,
          ship_size_type: c.ship_size_type,
          wormhole_type: c.wormhole_type,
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
      edgeTypes={edgeTypes}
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