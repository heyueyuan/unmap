import type { VibeId } from "./vibes/catalog";
import { DESTINATION_POOLS } from "./vibes/catalog";

/** Extra metros not always in vibe pools (international + US). */
const EXTRA_IATA: Record<string, { lat: number; lon: number }> = {
  CHS: { lat: 32.898, lon: -80.04 },
  LIS: { lat: 38.775, lon: -9.135 },
  CDG: { lat: 49.009, lon: 2.548 },
  LHR: { lat: 51.47, lon: -0.454 },
  NRT: { lat: 35.772, lon: 140.393 },
  MAD: { lat: 40.472, lon: -3.562 },
  BCN: { lat: 41.297, lon: 2.078 },
  YVR: { lat: 49.193, lon: -123.184 },
  YYZ: { lat: 43.677, lon: -79.631 },
  CUN: { lat: 21.036, lon: -86.874 },
};

export function coordsForAirportIata(iata: string): { lat: number; lon: number } | null {
  const u = iata.trim().toUpperCase();
  for (const vibe of Object.keys(DESTINATION_POOLS) as VibeId[]) {
    const pool = DESTINATION_POOLS[vibe];
    const m = pool.find((p) => p.iata.toUpperCase() === u);
    if (m) return { lat: m.lat, lon: m.lon };
  }
  return EXTRA_IATA[u] ?? null;
}

/** Fallback center US for unknown IATA so weather API still returns something. */
export function coordsOrFallback(iata: string): { lat: number; lon: number } {
  return coordsForAirportIata(iata) ?? { lat: 39.8283, lon: -98.5795 };
}
