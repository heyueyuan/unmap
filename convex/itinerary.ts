import type { VibeId } from "./vibes/catalog";

export function buildItinerary(params: {
  vibe: VibeId;
  destinationDisplayName: string;
  dietaryNotes?: string;
}) {
  const { vibe, destinationDisplayName } = params;
  const baseFlight = `Economy round-trip into ${destinationDisplayName}. Gate and seat assignments arrive with your carrier confirmation.`;
  const baseHotel =
    "Stay matched to your vibe tier — exact property and confirmation numbers unlock at reveal.";

  const spotsByVibe: Record<VibeId, string[]> = {
    escape_grid: [
      "Trailhead morning hike with valley overlooks",
      "Local outfitter for maps and last-mile beta",
      "Low-light stargazing away from town glow",
    ],
    vibe_awakening: [
      "Chef-led tasting menu or omakase slot",
      "Live music room or indie venue crawl",
      "Late-night dessert bar with skyline walk",
    ],
    heritage_hunt: [
      "Walking architecture + harbor or riverfront",
      "Curated museum block with timed entry",
      "Historic district coffee and bookshop circuit",
    ],
    great_do_nothing: [
      "Spa circuit: pool, steam, and slow lunch",
      "Sunset deck or garden lounge reset",
      "No-agenda shoreline or desert ramble",
    ],
  };

  const retailByVibe: Record<VibeId, string[]> = {
    escape_grid: [
      "Trail-ready layers and compact daypack",
      "Regional pantry staples and camp mug",
    ],
    vibe_awakening: [
      "Design-forward boutique row",
      "Vinyl or bookstore with local presses",
    ],
    heritage_hunt: [
      "Maker market and antique lane",
      "Museum gift with local artist prints",
    ],
    great_do_nothing: [
      "Resort spa skincare and linen finds",
      "Wine or tea tasting room takeaway",
    ],
  };

  return {
    flightSummary: baseFlight,
    hotelSummary: baseHotel,
    spots: spotsByVibe[vibe],
    retail: retailByVibe[vibe],
  };
}
