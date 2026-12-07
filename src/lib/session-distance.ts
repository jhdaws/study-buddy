// "Near me" (US-12, #160): order the session list by distance from the
// student's own position, and say how far each one is. Pure and client-safe;
// unit tested in session-distance.test.ts.
//
// The position comes from the browser's Geolocation API when the student taps
// "Near me" and never leaves their device: nothing here (or in
// SessionBrowser) sends it to the server, writes it to the URL, stores it or
// logs it. Sessions already carry their place's lat/lng
// (SessionListItem), so no query or migration is involved.

import { distanceMeters, isValidLatLng, type LatLng } from "@/lib/geo";
import type { SessionListItem } from "@/lib/sessions";

/** A session and how far it is from the student; null when that is unknown. */
export type SessionWithDistance = { session: SessionListItem; meters: number | null };

/**
 * The sessions nearest first, each with its distance in metres.
 *
 * Stable: sessions the same distance away (and every session with an unknown
 * distance) keep the order they came in, which is soonest-first. A session
 * whose coordinates are not real, or any session at all when `origin` is not
 * real, has a null distance and sorts last rather than being dropped or
 * placed at "0 m".
 */
export function sortByDistance(sessions: SessionListItem[], origin: LatLng): SessionWithDistance[] {
  const originOk = isValidLatLng(origin);
  const measured = sessions.map((session, index) => {
    const point = { lat: session.lat, lng: session.lng };
    const meters = originOk && isValidLatLng(point) ? distanceMeters(origin, point) : null;
    return { session, meters, index };
  });
  measured.sort((a, b) => {
    if (a.meters === null || b.meters === null) {
      if (a.meters === b.meters) return a.index - b.index;
      return a.meters === null ? 1 : -1;
    }
    return a.meters - b.meters || a.index - b.index;
  });
  return measured.map(({ session, meters }) => ({ session, meters }));
}

/** Below this, a distance reads in metres; from it up, in miles. About 0.2 mi. */
const METRES_UNTIL = 300;

const METRES_PER_MILE = 1609.344;

/**
 * "250 m" or "0.6 mi". Metres are rounded to the nearest 10 (a GPS fix is not
 * better than that indoors) and never shown below "10 m"; miles to one
 * decimal, never below "0.2 mi" because the metres branch covers shorter
 * walks. The unit is chosen after rounding, so nothing reads "300 m": 295 m
 * is "0.2 mi", like 300 m. Unknown or negative distances give an empty
 * string, so a caller can show nothing.
 */
export function formatDistance(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters) || meters < 0) return "";
  const rounded = Math.max(10, Math.round(meters / 10) * 10);
  if (rounded < METRES_UNTIL) return `${rounded} m`;
  return `${(meters / METRES_PER_MILE).toFixed(1)} mi`;
}
