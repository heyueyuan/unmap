import type { VibeId } from "./vibes/catalog";

const ORIGIN_CITY: Record<string, string> = {
  SFO: "San Francisco",
  LAX: "Los Angeles",
  JFK: "New York",
  EWR: "Newark",
  ORD: "Chicago",
  SEA: "Seattle",
  DEN: "Denver",
  ATL: "Atlanta",
  DFW: "Dallas",
  MIA: "Miami",
  BOS: "Boston",
  PHX: "Phoenix",
  AUS: "Austin",
};

const VIBE_HERO: Record<
  VibeId,
  { hero: string; secondary?: string }
> = {
  escape_grid: {
    hero: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=80",
    secondary:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80",
  },
  vibe_awakening: {
    hero: "https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=1200&q=80",
    secondary:
      "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=800&q=80",
  },
  heritage_hunt: {
    hero: "https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1200&q=80",
    secondary:
      "https://images.unsplash.com/photo-1598902108854-10e335adac99?auto=format&fit=crop&w=800&q=80",
  },
  great_do_nothing: {
    hero: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80",
    secondary:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
  },
};

function splitDestination(label: string): { city: string; region: string } {
  const parts = label.split(",").map((s) => s.trim());
  if (parts.length >= 2) {
    return { city: parts[0]!, region: parts.slice(1).join(", ") };
  }
  return { city: label, region: "" };
}

/** Lightweight editorial reveal when Gemini/full mock not used — still looks good in /journey */
export function buildRevealExperience(params: {
  destinationDisplayName: string;
  destinationIata: string;
  originIata: string;
  vibe: VibeId;
  departureDate: string;
  returnDate: string;
}) {
  const { city, region } = splitDestination(params.destinationDisplayName);
  const oc = ORIGIN_CITY[params.originIata.toUpperCase()] ?? params.originIata;
  const imgs = VIBE_HERO[params.vibe];
  const tags =
    params.vibe === "escape_grid"
      ? ["GETAWAY", "WILD & QUIET", "UNPLUG"]
      : params.vibe === "vibe_awakening"
        ? ["URBAN", "TASTE & SOUND", "NIGHTS"]
        : params.vibe === "heritage_hunt"
          ? ["HERITAGE", "STROLLS", "STORIES"]
          : ["SLOW", "REST", "RESET"];

  const d0 = new Date(params.departureDate);
  const d1 = new Date(params.returnDate);
  const nights = Math.max(
    1,
    Math.round((d1.getTime() - d0.getTime()) / (86400 * 1000)),
  );
  const daysLabel = `${nights + 1} DAYS`;

  return {
    heroImageUrl: imgs.hero,
    heroImageUrlSecondary: imgs.secondary,
    cityName: city,
    stateOrRegion: region || "USA",
    tags,
    daysLabel,
    ticket: {
      airline: "Vibe Airways",
      flightCode: `VB-${String(params.destinationIata).slice(0, 2)}24`,
      originAirport: params.originIata.toUpperCase(),
      originCity: oc,
      destAirport: params.destinationIata.toUpperCase(),
      destCity: city,
      gate: "B12",
      seat: "14A",
      boarding: "06:45 AM",
      zone: "Priority",
    },
    hotelName: "Curated stay (revealed at booking)",
    hotelDescription:
      "Boutique property matched to your vibe tier — exact name and confirmation land in your inbox.",
    mapImageUrl:
      "https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1200&q=80",
    guide: [
      {
        kind: "explore",
        timeLabel: "DAY ONE",
        title: "Neighborhood rhythm",
        body: "Walk the main historic or waterfront corridor — local pace, no itinerary overload.",
        imageUrl:
          "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=800&q=80",
      },
      {
        kind: "restaurant",
        timeLabel: "TASTE",
        title: "Chef-led or local classic",
        body: "One reservation-worthy meal aligned with your dietary notes.",
        imageUrl:
          "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=800&q=80",
      },
      {
        kind: "shopping",
        timeLabel: "FINDS",
        title: "Independent retail block",
        body: "A shortlist of shops and galleries that fit your vibe — no big-box defaulting.",
        imageUrl:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80",
      },
    ],
  };
}
