import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";

const pin = divIcon({
  className: "",
  html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#B4532A;border:3px solid #FAF6EC;transform:translate(-50%,-100%) rotate(-45deg);box-shadow:0 4px 10px rgba(42,36,32,.35)"></div>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

export function KitchenMap({
  lat,
  lng,
  label,
  approx,
  height = 320,
  interactive = true,
}: {
  lat: number;
  lng: number;
  label?: string;
  approx?: { lat: number; lng: number } | null;
  height?: number;
  interactive?: boolean;
}) {
  return (
    <div className="rounded-2xl overflow-hidden border border-border relative z-0" data-testid="map-kitchen">
      <MapContainer
        key={`${lat},${lng}`}
        center={[lat, lng]}
        zoom={15}
        style={{ height, width: "100%" }}
        scrollWheelZoom={false}
        dragging={interactive}
        zoomControl={interactive}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {approx && (
          <Circle
            center={[approx.lat, approx.lng]}
            radius={400}
            pathOptions={{ color: "#4A5427", fillColor: "#E3EBCF", fillOpacity: 0.35, weight: 1.5, dashArray: "4 6" }}
          />
        )}
        <Marker position={[lat, lng]} icon={pin}>
          {label ? <Popup>{label}</Popup> : null}
        </Marker>
      </MapContainer>
    </div>
  );
}
