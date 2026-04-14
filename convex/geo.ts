const EARTH_KM = 6371;

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_KM * c;
}

export function estimateFlightHeuristic(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number,
): { durationMinutes: number; priceUsd: number } {
  const km = haversineKm(originLat, originLon, destLat, destLon);
  const hours = km / 750 + 0.75;
  const durationMinutes = Math.round(hours * 60);
  const priceUsd = Math.round(200 + km * 0.08);
  return { durationMinutes, priceUsd };
}
