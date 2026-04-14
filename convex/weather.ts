/** Open-Meteo (no API key) — call from Convex actions only (mutations cannot fetch). */

export type DayForecast = {
  minC: number;
  maxC: number;
  code: number;
  summary: string;
};

/** Used when Open-Meteo rate-limits (429) or errors — keeps planTrip from failing. */
export function syntheticDayForecast(lat: number, _lon: number, date: string): DayForecast {
  const month = Number(date.slice(5, 7)) || 6;
  const absLat = Math.abs(lat);
  let high = 20;
  if (month === 12 || month <= 2) {
    high = 6 + (absLat < 35 ? 10 : 4);
  } else if (month >= 3 && month <= 5) {
    high = 16 + (absLat < 35 ? 6 : 2);
  } else if (month >= 6 && month <= 8) {
    high = 28 + (absLat > 40 ? -5 : 2);
  } else {
    high = 18 + (absLat > 42 ? -4 : 0);
  }
  const maxC = Math.round(high + 2);
  const minC = Math.round(high - 9);
  return {
    minC,
    maxC,
    code: 2,
    summary: "Partly cloudy (estimated — live weather API unavailable)",
  };
}

const WMO: Record<number, string> = {
  0: "Clear skies",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Foggy",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Dense drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Snow fall",
  73: "Snow fall",
  75: "Heavy snow",
  80: "Rain showers",
  81: "Rain showers",
  82: "Violent rain showers",
  95: "Thunderstorm",
};

export async function fetchDayForecast(
  lat: number,
  lon: number,
  date: string,
): Promise<DayForecast> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("daily", "weathercode,temperature_2m_max,temperature_2m_min");
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("start_date", date);
  url.searchParams.set("end_date", date);

  try {
    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "unmap-trip-planner/1.0",
      },
    });
    if (!res.ok) {
      return syntheticDayForecast(lat, lon, date);
    }
    const data = (await res.json()) as {
      daily?: {
        weathercode: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
      };
    };
    const daily = data.daily;
    if (!daily?.temperature_2m_max?.length) {
      return syntheticDayForecast(lat, lon, date);
    }
    const code = daily.weathercode[0] ?? 3;
    const maxC = daily.temperature_2m_max[0] ?? 18;
    const minC = daily.temperature_2m_min[0] ?? 10;
    return {
      minC,
      maxC,
      code,
      summary: WMO[code] ?? "Mixed conditions",
    };
  } catch {
    return syntheticDayForecast(lat, lon, date);
  }
}

export function outfitFromForecast(f: DayForecast): string {
  const avg = (f.minC + f.maxC) / 2;
  const code = f.code;
  if (code >= 71 && code <= 77) {
    return "Insulated layers, warm boots, gloves, and a weatherproof shell.";
  }
  if (code >= 61 || code >= 80) {
    return "Pack a compact umbrella and a breathable waterproof jacket.";
  }
  if (avg >= 26) {
    return "Light breathable fabrics, sun coverage, and comfortable walking shoes.";
  }
  if (avg >= 18) {
    return "Layered outfits with a light jacket for evenings.";
  }
  if (avg >= 8) {
    return "Mid-weight jacket, scarf optional, and closed-toe shoes.";
  }
  return "Warm coat, thermal base layers, hat, and insulated footwear.";
}
