/** Shared vibe metadata + US destination pools for blind-box matching. */

/**
 * Canonical trip experience definitions for AI prompts (Gemini / Duffel design).
 * Use these instead of marketing titles (`VIBE_UI.title`) so models optimize for intent, not labels.
 */
export const VIBE_TRIP_DEFINITION: Record<
  VibeId,
  string
> = {
  escape_grid: `The traveler wants to leave dense urban life and "the grid" behind. Optimize for remote nature, wilderness access, quiet landscapes, and low-stimulus settings—forests, mountains, high desert, or rugged coasts. Favor cabins, lodges, trailheads, dark skies, and unplugged pacing over nightlife or shopping. The trip should feel restorative through nature immersion, not through spa luxury unless it is secondary to outdoor access.`,

  vibe_awakening: `The traveler wants high-sensory urban energy: late nights, live music or performance, creative dining, cocktail or wine culture, and walkable neighborhoods with variety. Optimize for cities with strong arts, food scenes, and after-dark life—not sleepy towns or purely resort bubbles. Pacing can be social and stimulating; include room for spontaneous exploration and "city pulse" experiences.`,

  heritage_hunt: `The traveler is drawn to history, craft, and place-specific culture: old quarters, museums, architecture, artisan shops, and stories embedded in streets. Optimize for destinations where heritage is legible—historic cores, colonial or premodern layers, local traditions—over generic glass skylines. Prefer thoughtful wandering, small-scale retail, and cultural depth over pure beach or club scenes.`,

  great_do_nothing: `The traveler wants deliberate slowness and restoration: long unscheduled hours, spa or thermal baths, pool or ocean calm, soft luxury, and minimal agenda. Optimize for resorts, boutique stays, warm climates or serene water settings where the point is rest—not sightseeing marathons. Avoid packing the day; emphasize ease, comfort, and unhurried meals.`,
};

export function vibeTripDefinitionFor(vibe: VibeId): string {
  return VIBE_TRIP_DEFINITION[vibe];
}

export type VibeId =
  | "escape_grid"
  | "vibe_awakening"
  | "heritage_hunt"
  | "great_do_nothing";

export type DestinationCandidate = {
  /** IATA metropolitan or airport code for Duffel */
  iata: string;
  /** Shown only after reveal */
  displayName: string;
  /** Open-Meteo */
  lat: number;
  lon: number;
  weight: number;
};

export const VIBE_UI: Record<
  VibeId,
  {
    title: string;
    subtitle: string;
    description: string;
    image: string;
    imageAlt: string;
  }
> = {
  escape_grid: {
    title: "Escape the Grid",
    subtitle: "Wilderness / cabins / unplug",
    description:
      "Deep wilderness retreats, silent cabins, and the unfiltered music of the natural world.",
    image:
      "https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1600&q=80",
    imageAlt:
      "secluded modern A-frame cabin deep in a misty pine forest at twilight",
  },
  vibe_awakening: {
    title: "Vibe Awakening",
    subtitle: "City / senses / shows / dining",
    description:
      "Pulsating city centers, secret cocktail bars, and multisensory dining in the heart of neon jungles.",
    image:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "vibrant neon-lit urban alleyway at night with street food",
  },
  heritage_hunt: {
    title: "Heritage Hunt",
    subtitle: "History / small towns / museums",
    description:
      "Timeless architecture, whispered legends, and the artisan spirit of historic small towns.",
    image:
      "https://images.unsplash.com/photo-1565008576549-57569a49371d?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "cobblestone street in a historic village at sunrise",
  },
  great_do_nothing: {
    title: "The Great Do-Nothing",
    subtitle: "Slow travel / spa / luxury calm",
    description:
      "Luxury redefined through silence. Infinity pools, organic spas, and the art of pure relaxation.",
    image:
      "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "luxury infinity pool overlooking calm ocean at sunset",
  },
};

export const DESTINATION_POOLS: Record<VibeId, DestinationCandidate[]> = {
  escape_grid: [
    { iata: "BZN", displayName: "Bozeman, MT", lat: 45.677, lon: -111.047, weight: 1 },
    { iata: "JAC", displayName: "Jackson Hole, WY", lat: 43.608, lon: -110.738, weight: 1 },
    { iata: "EGE", displayName: "Vail Valley, CO", lat: 39.642, lon: -106.918, weight: 1 },
    { iata: "FCA", displayName: "Glacier gateway, MT", lat: 48.311, lon: -114.256, weight: 1 },
    { iata: "SUN", displayName: "Sun Valley, ID", lat: 43.504, lon: -114.296, weight: 1 },
  ],
  vibe_awakening: [
    { iata: "LAX", displayName: "Los Angeles, CA", lat: 34.052, lon: -118.244, weight: 1 },
    { iata: "JFK", displayName: "New York, NY", lat: 40.713, lon: -74.006, weight: 1 },
    { iata: "MIA", displayName: "Miami, FL", lat: 25.762, lon: -80.192, weight: 1 },
    { iata: "AUS", displayName: "Austin, TX", lat: 30.267, lon: -97.743, weight: 1 },
    { iata: "ORD", displayName: "Chicago, IL", lat: 41.879, lon: -87.63, weight: 1 },
    { iata: "SEA", displayName: "Seattle, WA", lat: 47.606, lon: -122.332, weight: 1 },
  ],
  heritage_hunt: [
    { iata: "CHS", displayName: "Charleston, SC", lat: 32.776, lon: -79.931, weight: 1 },
    { iata: "SAV", displayName: "Savannah, GA", lat: 32.081, lon: -81.091, weight: 1 },
    { iata: "BOS", displayName: "Boston, MA", lat: 42.361, lon: -71.057, weight: 1 },
    { iata: "SFO", displayName: "San Francisco, CA", lat: 37.775, lon: -122.419, weight: 1 },
    { iata: "SAF", displayName: "Santa Fe, NM", lat: 35.687, lon: -105.938, weight: 1 },
  ],
  great_do_nothing: [
    { iata: "PSP", displayName: "Palm Springs, CA", lat: 33.83, lon: -116.545, weight: 1 },
    { iata: "EYW", displayName: "Key West, FL", lat: 24.555, lon: -81.78, weight: 1 },
    { iata: "OGG", displayName: "Maui, HI", lat: 20.899, lon: -156.439, weight: 0.6 },
    { iata: "PHX", displayName: "Sedona via Phoenix", lat: 34.871, lon: -111.761, weight: 0.8 },
    { iata: "LIH", displayName: "Kauai, HI", lat: 21.976, lon: -159.339, weight: 0.5 },
  ],
};

export function pickDestination(vibe: VibeId): DestinationCandidate {
  const pool = DESTINATION_POOLS[vibe];
  const total = pool.reduce((s, d) => s + d.weight, 0);
  let r = Math.random() * total;
  for (const d of pool) {
    r -= d.weight;
    if (r <= 0) return d;
  }
  return pool[pool.length - 1]!;
}
