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