const COMMUNITY_COORDINATE_PRECISION = 2;

export interface PublicCommunityLocation {
  lat: number | null;
  lng: number | null;
}

/**
 * Community posts only need a neighborhood-level point. Quantizing coordinates
 * to two decimals keeps the public map useful without retaining a device's
 * precise GPS position.
 */
export function coarsenCommunityLocation(
  lat: number | null | undefined,
  lng: number | null | undefined,
): PublicCommunityLocation {
  if (lat == null || lng == null) {
    return { lat: null, lng: null };
  }

  const factor = 10 ** COMMUNITY_COORDINATE_PRECISION;
  return {
    lat: Math.round(lat * factor) / factor,
    lng: Math.round(lng * factor) / factor,
  };
}