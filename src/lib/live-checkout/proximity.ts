import { calculateDistanceKm, type GeoPoint } from "../utils/geo-distance";

export function insideCheckoutRadius(branch: GeoPoint, fix: GeoPoint & { accuracy: number }, radius: number) {
  // Require the reported uncertainty to fit inside the permitted area.
  return calculateDistanceKm(branch, fix) * 1_000 + fix.accuracy <= radius;
}
