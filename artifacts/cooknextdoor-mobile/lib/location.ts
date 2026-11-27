export type MarkerKind = 'dish' | 'community';

export interface MapMarker {
  id: string | number;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  kind: MarkerKind;
  image?: string;
  price?: number;
  onSelect?: (id: string | number) => void;
}

export interface CustomerLocation {
  lat: number;
  lng: number;
  label?: string;
}

export interface CustomerMapProps {
  markers: MapMarker[];
  userLocation: CustomerLocation | null;
}

export function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8; // Radius of the Earth in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  return R * c;
}

export function formatDistance(miles: number): string {
  const km = miles * 1.609344;
  if (km < 0.2) return 'Under 200 m';
  return `${km.toFixed(1)} km`;
}

// 15 km service radius, as on the website.
export const NEARBY_RADIUS_MILES = 15 / 1.609344;
