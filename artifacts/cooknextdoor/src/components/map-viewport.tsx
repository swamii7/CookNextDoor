import { useEffect } from "react";
import { useMap } from "react-leaflet";

export const MUMBAI_MAP_CENTER: [number, number] = [19.076, 72.8777];

/** Leaflet only reads MapContainer.center at mount. Keep it aligned with
 * location changes, and recalculate tiles after responsive layout changes. */
export function MapViewport({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    // Countdown updates resize an open popup, whose auto-pan would otherwise
    // pull the viewport back to the old listing after a location change.
    map.closePopup();
    map.setView(center, map.getZoom(), { animate: false });
  }, [map, center[0], center[1]]);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    map.invalidateSize({ pan: false });
    return () => observer.disconnect();
  }, [map]);
  return null;
}
