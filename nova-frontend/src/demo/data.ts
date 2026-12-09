import type { MapConnection, MapGraphResponse, MapStructure, MapSystem } from "@/api/types";

/**
 * Demo dataset for the map canvas — a realistic wormhole chain used by the
 * dev-only `?demo=1` mode (see `App.tsx`). System names, statics and effects are
 * taken from the real `priv/repo/data/wormholeSystems.json` seed so the preview is
 * faithful; classes/positions are laid out for a clean chain.
 *
 * This is fake data and never touches the backend. It exists so the canvas can be
 * developed and screenshotted while EVE SSO is unavailable.
 */

const NOW = "2026-12-09T00:00:00Z";

function sys(
  id: string,
  solar_system_id: number,
  name: string,
  system_class: number | null,
  position: [number, number],
  opts: Partial<MapSystem> = {},
): MapSystem {
  return {
    id,
    solar_system_id,
    name,
    status: 0,
    visible: true,
    locked: false,
    position_x: position[0],
    position_y: position[1],
    tag: null,
    description: null,
    labels: null,
    inserted_at: NOW,
    updated_at: NOW,
    system_class,
    security: null,
    class_title: null,
    statics: [],
    static_classes: [],
    effect_name: null,
    is_shattered: false,
    type_description: system_class != null ? "Wormhole System" : null,
    solar_system_name: name,
    ...opts,
  };
}

const systems: MapSystem[] = [
  // K-space gateway (low-sec) — the classic WH entry point.
  sys("demo-sys-1", 30000142, "Rens", 8, [110, 430], {
    name: null,
    security: "0.4",
    class_title: "Low Security",
    type_description: "Low Security System",
    statics: ["J123456"],
  }),
  // J-space chain (real names/statics/effects from wormholeSystems.json).
  sys("demo-sys-2", 31002318, "J111613", 2, [300, 300], {
    status: 1, // "Home" tint, like a base c2
    name: "Home Base", // custom label shown in the bottom row (legacy style)
    statics: ["E175"],
    static_classes: [3],
    effect_name: "Cataclysmic Variable",
  }),
  sys("demo-sys-3", 31001361, "J112747", 3, [480, 420], {
    name: null,
    statics: ["U210"],
    static_classes: [4],
  }),
  sys("demo-sys-4", 31001677, "J113551", 4, [660, 320], {
    name: null,
    statics: ["C247", "N766"],
    static_classes: [2, 5],
    effect_name: "Red Giant",
  }),
  sys("demo-sys-5", 31001695, "J224754", 4, [850, 430], {
    name: null,
    statics: ["C247", "N766"],
    static_classes: [2, 5],
  }),
  sys("demo-sys-6", 31002890, "J114876", 5, [850, 190], {
    name: null,
    statics: ["N766"],
    static_classes: [6],
  }),
  sys("demo-sys-7", 31003456, "J115234", 3, [660, 570], {
    name: null,
    statics: ["V301"],
    static_classes: [1],
  }),
  sys("demo-sys-8", 31004012, "J116002", 6, [1030, 300], {
    name: null,
    statics: ["C140"],
    static_classes: [4],
    effect_name: "Magnetar",
  }),
  sys("demo-sys-9", 31004567, "J117333", 2, [480, 180], {
    name: null,
    statics: ["Z142"],
    static_classes: [3],
  }),
  sys("demo-sys-10", 31005123, "J118444", 5, [1030, 540], {
    name: null,
    statics: ["N766"],
    static_classes: [6],
  }),
];

function conn(
  id: string,
  source: number,
  target: number,
  wormhole_type: string,
  type = 0,
  time_status = 0,
  mass_status = 0,
  ship_size_type = 0,
): MapConnection {
  return {
    id,
    solar_system_source: source,
    solar_system_target: target,
    type,
    time_status,
    mass_status,
    ship_size_type,
    wormhole_type,
    inserted_at: NOW,
    updated_at: NOW,
  };
}

const connections: MapConnection[] = [
  conn("demo-conn-1", 30000142, 31002318, "J123456"), // Rens → J111613 (static entry)
  conn("demo-conn-2", 31002318, 31001361, "E175", 0, 1), // 1h lifetime (magenta)
  conn("demo-conn-3", 31002318, 31004567, "Z142", 0, 0, 2), // verge of collapse (red)
  conn("demo-conn-4", 31001361, 31001677, "U210", 0, 4), // 4h lifetime (violet)
  conn("demo-conn-5", 31001677, 31001695, "C247", 0, 0, 0, 1), // medium (M badge)
  conn("demo-conn-6", 31001677, 31002890, "N766", 0, 0, 1), // half mass (gold)
  conn("demo-conn-7", 31001361, 31003456, "V301", 0, 0, 0, 3), // huge (H badge)
  conn("demo-conn-8", 31001695, 31004012, "C140", 0, 0, 0, 4), // capital (XL badge)
  conn("demo-conn-9", 31001695, 31005123, "N766", 2), // ansiblex bridge (dashed green)
];

function structure(
  id: string,
  system_id: string,
  solar_system_id: number,
  solar_system_name: string,
  name: string,
  structure_type: string,
  owner_name: string,
  owner_ticker: string | null,
): MapStructure {
  return {
    id,
    system_id,
    map_slug: "demo",
    solar_system_id,
    solar_system_name,
    structure_type,
    structure_type_id: structure_type,
    name,
    owner_name,
    owner_ticker,
    status: "reinforced",
  };
}

const structures: MapStructure[] = [
  structure("demo-str-1", "demo-sys-4", 31001677, "J113551", "Red Giant Holding", "Fortizar", "Nova Ops", "NOVA"),
  structure("demo-str-2", "demo-sys-8", 31004012, "J116002", "Magnetar Watch", "Ihara", "Antuto Dell", null),
  structure("demo-str-3", "demo-sys-2", 31002318, "J111613", "First Step", "Sotiyo", "Kira Vellum", null),
];

export const demoGraph: MapGraphResponse = {
  map: { id: "demo-map", slug: "demo", name: "WH Demo — C2→C6 Chain" },
  systems,
  connections,
  structures,
};