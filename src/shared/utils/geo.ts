// Straight-line distance between two points on Earth, in km (Haversine).
export function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Is the current time between "09:00" and "22:00"? Handles overnight hours.
export function isWithinHours(open: string, close: string, now = new Date()) {
  const mins = (s: string) => {
    const p = s.split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  };
  const cur = now.getHours() * 60 + now.getMinutes();
  const o = mins(open);
  const c = mins(close);
  return o <= c ? cur >= o && cur < c : cur >= o || cur < c;
}