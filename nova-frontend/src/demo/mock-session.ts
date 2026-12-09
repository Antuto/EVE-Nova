import type { CharacterSummary, SessionResponse } from "@/api/types";

/**
 * Fake session used by the dev-only `?demo=1` mode. Clearly labelled as a demo and
 * never used against the real backend (the demo map page reads `demoGraph`, not the
 * API). Kept separate so the production bundle never renders it.
 */

const characters: CharacterSummary[] = [
  {
    id: "demo-char-1",
    eve_id: "90000001",
    name: "Antuto Dell",
    online: true,
    corporation_name: "Nova Ops",
    alliance_name: null,
    solar_system_id: 31001677,
    ship_name: "Probe",
  },
  {
    id: "demo-char-2",
    eve_id: "90000002",
    name: "Kira Vellum",
    online: false,
    corporation_name: "Nova Ops",
    alliance_name: null,
    solar_system_id: 31004012,
    ship_name: "Busta",
  },
];

export const mockSession: SessionResponse = {
  authenticated: true,
  user: {
    id: "demo-user",
    hash: "demo",
    role: "admin",
    characters,
  },
};