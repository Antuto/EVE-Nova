/**
 * EVE Nova map styling — system classes, security, wormhole colours, statuses and
 * connection types.
 *
 * This is a faithful port of the legacy Wanderer map styling:
 *  - class ids & colour logic mirror `assets/js/hooks/Mapper/components/map/constants.ts`
 *    (`SOLAR_SYSTEM_CLASS_IDS`, `getBackgroundClass`) and the canonical hex values in
 *    `styles/eve-common-variables.scss`.
 *  - the SPA receives `system_class` + `security` per system (joined from the
 *    `map_solar_system_v2` SDE table by the backend), so all resolution happens here
 *    without extra round-trips.
 */

/** Solar-system class ids (legacy `SOLAR_SYSTEM_CLASS_IDS`). */
export const SYS_CLASS = {
  C1: 1,
  C2: 2,
  C3: 3,
  C4: 4,
  C5: 5,
  C6: 6,
  HS: 7,
  LS: 8,
  NS: 9,
  THERA: 12,
  C13: 13,
  DRIFTER_1: 14,
  DRIFTER_2: 15,
  DRIFTER_3: 16,
  DRIFTER_4: 17,
  DRIFTER_5: 18,
  POCHVEN: 25,
  ZARZAKH: 10100,
} as const;

/** Neutral fill for systems with no resolvable class (custom / off-grid). */
export const NEUTRAL_COLOR = "#5a6b82";

/** Wormhole-class fills (J-space), canonical `--eve-wh-type-color-*`. */
export const WORMHOLE_CLASS_COLORS: Record<number, string> = {
  1: "#69bfce", // C1
  2: "#6991ce", // C2
  3: "#a8cb70", // C3
  4: "#e39c68", // C4
  5: "#de8686", // C5
  6: "#e76363", // C6
  12: "#ffffff", // Thera
  13: "#988cb5", // C13 (shattered)
  14: "#ff44f6", // Drifter
  15: "#ff44f6",
  16: "#ff44f6",
  17: "#ff44f6",
  18: "#ff44f6",
};

/** Special-space fills. Legacy Zarzakh (#212121) is near-invisible on our dark bg,
 *  so a distinct violet is used; Pochven keeps a Triglavian red. */
export const SPECIAL_COLORS: Record<number, string> = {
  [SYS_CLASS.POCHVEN]: "#e0556a",
  [SYS_CLASS.ZARZAKH]: "#8b5cf6",
};

/**
 * Security-level gradient (canonical `--eve-security-color-*`). EVE paints security
 * as a continuous scale (1.0 blue → 0.5 yellow → 0.4 orange → 0.0/pink), not three
 * flat bands; we keep that fidelity.
 */
export const SECURITY_COLORS: Record<string, string> = {
  "1.0": "#2c74df",
  "0.9": "#3998e8",
  "0.8": "#4dcbf5",
  "0.7": "#60d8a2",
  "0.6": "#71e454",
  "0.5": "#f2fc81",
  "0.4": "#d96c07",
  "0.3": "#cb440f",
  "0.2": "#b91117",
  "0.1": "#732020",
  "0.0": "#8b3263",
};

/** Representative band colours (for the legend / chips), not node fills. */
export const SECURITY_BAND = {
  high: "#71e454",
  low: "#d96c07",
  null: "#b91117",
} as const;

/** Node status ring colours (legacy `--eve-solar-system-status-color-*`). */
export const STATUS_COLORS: Record<number, string> = {
  0: "transparent", // unknown / clear
  1: "#b3fd43", // home
  2: "#3bbd39", // friendly
  3: "#43c2fd", // looking for
  4: "#ffb93b", // warning
  5: "#b439ff", // target
  6: "#d54040", // dangerous
};

export const STATUS_NAMES: Record<number, string> = {
  0: "Clear",
  1: "Home",
  2: "Friendly",
  3: "Looking for",
  4: "Warning",
  5: "Target",
  6: "Dangerous",
};

/** Connection edge colours (legacy `--rf-edge-*` / `--conn-*`). */
export const CONNECTION_COLORS = {
  wormhole: "#7d8ca3",
  gate: "#10b981",
  bridge: "#84cc16",
  highlighted: "#4f9cf9",
} as const;

/** Connection `type` values (legacy `ConnectionType`). */
export const CONNECTION_TYPE = {
  wormhole: 0,
  gate: 1,
  bridge: 2,
} as const;

export const CONNECTION_TYPE_NAMES: Record<number, string> = {
  0: "Wormhole",
  1: "Gate",
  2: "Bridge",
};

const KNOWN_SPACE_CLASSES = new Set<number>([SYS_CLASS.HS, SYS_CLASS.LS, SYS_CLASS.NS]);
const WORMHOLE_SPACE_CLASSES = new Set<number>([1, 2, 3, 4, 5, 6, 13, 14, 15, 16, 17, 18]);

export function isKnownSpace(systemClass: number | null | undefined): boolean {
  return systemClass != null && KNOWN_SPACE_CLASSES.has(systemClass);
}

export function isWormholeSpace(systemClass: number | null | undefined): boolean {
  return systemClass != null && WORMHOLE_SPACE_CLASSES.has(systemClass);
}

/** True for J-space (wormhole) systems — the map's primary focus. */
export function isJSpace(systemClass: number | null | undefined): boolean {
  return isWormholeSpace(systemClass);
}

/** Resolve the security gradient colour for a `security` string ("0.8", "-0.4", …). */
export function getSecurityColor(security: string | null | undefined): string {
  if (security == null) return NEUTRAL_COLOR;
  const value = Number.parseFloat(security);
  if (Number.isNaN(value)) return NEUTRAL_COLOR;
  const key = value.toFixed(1);
  if (SECURITY_COLORS[key]) return SECURITY_COLORS[key];
  // Bucket out-of-range values into the nearest band colour.
  if (value >= 0.45) return SECURITY_BAND.high;
  if (value >= 0.05) return SECURITY_BAND.low;
  return SECURITY_BAND.null;
}

/**
 * Node fill colour for a system — port of the legacy `getBackgroundClass`:
 * Zarzakh special → known-space security gradient → wormhole-class colour → neutral.
 */
export function getSystemColor(
  systemClass: number | null | undefined,
  security: string | null | undefined,
): string {
  if (systemClass == null) return NEUTRAL_COLOR;
  if (systemClass === SYS_CLASS.ZARZAKH) return SPECIAL_COLORS[SYS_CLASS.ZARZAKH];
  if (systemClass === SYS_CLASS.POCHVEN) return SPECIAL_COLORS[SYS_CLASS.POCHVEN];
  if (isKnownSpace(systemClass)) return getSecurityColor(security);
  if (isWormholeSpace(systemClass)) return WORMHOLE_CLASS_COLORS[systemClass] ?? NEUTRAL_COLOR;
  return NEUTRAL_COLOR;
}

export interface ClassInfo {
  short: string;
  title: string;
  color: string;
}

/** Legend / label metadata for the classes that matter on a wormhole map. */
export const CLASS_INFO: Record<number, ClassInfo> = {
  1: { short: "C1", title: "Class 1 wormhole", color: WORMHOLE_CLASS_COLORS[1] },
  2: { short: "C2", title: "Class 2 wormhole", color: WORMHOLE_CLASS_COLORS[2] },
  3: { short: "C3", title: "Class 3 wormhole", color: WORMHOLE_CLASS_COLORS[3] },
  4: { short: "C4", title: "Class 4 wormhole", color: WORMHOLE_CLASS_COLORS[4] },
  5: { short: "C5", title: "Class 5 wormhole", color: WORMHOLE_CLASS_COLORS[5] },
  6: { short: "C6", title: "Class 6 wormhole", color: WORMHOLE_CLASS_COLORS[6] },
  13: { short: "C13", title: "Class 13 (shattered)", color: WORMHOLE_CLASS_COLORS[13] },
  12: { short: "T", title: "Thera", color: WORMHOLE_CLASS_COLORS[12] },
  [SYS_CLASS.HS]: { short: "HS", title: "High-security", color: SECURITY_BAND.high },
  [SYS_CLASS.LS]: { short: "LS", title: "Low-security", color: SECURITY_BAND.low },
  [SYS_CLASS.NS]: { short: "NS", title: "Null-security", color: SECURITY_BAND.null },
  [SYS_CLASS.POCHVEN]: { short: "P", title: "Pochven", color: SPECIAL_COLORS[SYS_CLASS.POCHVEN] },
  [SYS_CLASS.ZARZAKH]: { short: "Z", title: "Zarzakh", color: SPECIAL_COLORS[SYS_CLASS.ZARZAKH] },
};

export function getClassInfo(systemClass: number | null | undefined): ClassInfo | null {
  if (systemClass == null) return null;
  return CLASS_INFO[systemClass] ?? null;
}

/** Connection `time_status` labels (legacy `TimeStatus`). */
export const TIME_STATUS_NAMES: Record<number, string> = {
  0: "Reserved",
  1: "1h",
  2: "4h",
  3: "4.5h",
  4: "16h",
  5: "24h",
  6: "48h",
};

/** Connection `mass_status` labels (legacy `MassState`). */
export const MASS_STATUS_NAMES: Record<number, string> = {
  0: "Normal",
  1: "Half",
  2: "Verge of collapse",
};

/** Connection `ship_size_type` labels (legacy `ShipSizeStatus`). */
export const SHIP_SIZE_NAMES: Record<number, string> = {
  0: "Frigate",
  1: "Medium",
  2: "Normal",
  3: "Huge",
  4: "Capital",
};

export const SHIP_SIZE_SHORT: Record<number, string> = {
  0: "S",
  1: "M",
  2: "L",
  3: "H",
  4: "XL",
};

/**
 * Legacy node/edge rendering constants — the nodal look of Wanderer
 * (`SolarSystemNodeDefault.module.scss`, `SolarSystemEdge.module.scss`,
 * `eve-common-variables.scss`).
 */

/** Canonical node box size (legacy `convertSystem2Node`: width 130, height 34). */
export const NODE_WIDTH = 130;
export const NODE_HEIGHT = 34;

/** Node chrome (legacy `.RootCustomNode`). */
export const NODE_STYLE = {
  bg: "#202020",
  border: "#4f6b86", // --pastel-blue-darken10 (legacy border = pastel-blue -10%)
  selectedBorder: "rgb(30, 161, 255)", // $pastel-pink in solar-system-node.scss
  selectedShadow: "0 0 10px #9a1af1c2",
  shadow: "0 0 5px rgba(45,45,45,0.5)",
} as const;

/**
 * Per-status node tint (legacy `.eve-system-status-*` blocks): border colour and a
 * directional background gradient over the #202020 base.
 */
export const STATUS_NODE_STYLES: Record<number, { border?: string; gradient?: string }> = {
  0: {},
  1: { border: "#79b52f", gradient: "linear-gradient(45deg, rgba(160,250,86,0.21), transparent)" }, // home
  2: { border: "#2b8b2a", gradient: "linear-gradient(275deg, rgba(34,104,32,0.5), transparent)" }, // friendly
  3: { border: "#2ba4de", gradient: "linear-gradient(275deg, rgba(69,255,143,0.18), rgba(69,127,255,0.18))" }, // lookingFor
  4: { gradient: "linear-gradient(275deg, rgba(144,101,24,0.65), transparent)" }, // warning
  5: { gradient: "linear-gradient(275deg, rgba(180,57,255,0.42), transparent)" }, // target
  6: { gradient: "linear-gradient(275deg, rgba(213,64,64,0.65), transparent)" }, // dangerous
};

/** Short wormhole-class labels for the statics row (legacy `wormholeClasses.json`). */
export const WORMHOLE_CLASS_SHORT: Record<number, string> = {
  [-1]: "CCP",
  1: "C1",
  2: "C2",
  3: "C3",
  4: "C4",
  5: "C5",
  6: "C6",
  7: "HS",
  8: "LS",
  9: "NS",
  10: "CCP",
  11: "CCP",
  12: "T",
  13: "C13",
  14: "D",
  15: "D",
  16: "D",
  17: "D",
  18: "D",
  19: "A1",
  20: "A2",
  21: "A3",
  22: "A4",
  23: "A5",
  24: "CCP",
  25: "P",
  10100: "N",
};

export function getWormholeClassShort(classId: number | null | undefined): string | null {
  if (classId == null) return null;
  return WORMHOLE_CLASS_SHORT[classId] ?? null;
}

/**
 * Class-title text colour (legacy `getSystemClassStyles`): known space → security
 * gradient colour, wormhole space → wormhole-class colour, specials → own colour.
 */
export function getClassTitleColor(
  systemClass: number | null | undefined,
  security: string | null | undefined,
): string {
  if (systemClass == null) return NEUTRAL_COLOR;
  if (isKnownSpace(systemClass)) return getSecurityColor(security);
  if (isWormholeSpace(systemClass)) return WORMHOLE_CLASS_COLORS[systemClass] ?? NEUTRAL_COLOR;
  return SPECIAL_COLORS[systemClass] ?? NEUTRAL_COLOR;
}

/** Wormhole effect square colours (legacy `--eve-effect-*`). */
export const EFFECT_COLORS: Record<string, string> = {
  Pulsar: "#40aef5",
  Magnetar: "#f058f8",
  "Wolf-Rayet Star": "#ef7843",
  "Black Hole": "#1b1b1b",
  "Cataclysmic Variable": "#ffea90",
  "Red Giant": "#fd3c3c",
  "Dazh Liminality Locus": "#ff6464",
  "Imperial Stellar Observatory": "#6991ce",
  "State Stellar Observatory": "#6991ce",
  "Republic Stellar Observatory": "#6991ce",
  "Federal Stellar Observatory": "#6991ce",
};

/** Edge back-path colours (legacy `.EdgePathBack`). */
export const EDGE_BACK_COLORS = {
  wormhole: "#80a5c5",
  time1: "#f11ab2", // 1h lifetime
  time4: "#a654e3", // 4h lifetime
  gate: "#9aff40",
  bridge: "#9aff40",
} as const;

/** Edge front-path colours (legacy `.EdgePathFront`). */
export const EDGE_FRONT_COLORS = {
  normal: "#2c3844",
  verge: "#af0000",
  half: "#ffd700",
  frigate: "#d4f0ff",
  gateInner: "#1c1e15",
  vergeHover: "#9d4c34",
  halfHover: "#ec992c",
  normalHover: "#4e5d6c",
} as const;

/** Ship-size label badge backgrounds (legacy `SHIP_SIZES_COLORS`). */
export const SHIP_SIZE_BADGE_CLASSES: Record<number, string> = {
  0: "bg-indigo-400", // Frigate
  1: "bg-cyan-500", // Medium
  3: "bg-lime-400", // Huge
  4: "bg-red-400", // Capital
};