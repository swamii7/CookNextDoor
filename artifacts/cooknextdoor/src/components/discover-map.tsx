import { ChefAvatar } from "@/components/ui-kit";
import { formatMoney, priceOf, currencyOf } from "@/lib/money";
import { useMemo } from "react";
import { MapViewport, MUMBAI_MAP_CENTER } from "@/components/map-viewport";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
} from "react-leaflet";
import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Link } from "wouter";
import { getImageUrl } from "@/lib/image-helper";
import {
  distanceMiles,
  formatDistance,
  type CustomerLocation,
} from "@/lib/location";

export interface MapDish {
  id: number;
  name: string;
  price: number;
  currency?: string | null;
  image: string;
  chefId: number;
  chefName: string;
  chefAvatar: string;
  chefPickupArea: string;
  chefApproxLat: number | null;
  chefApproxLng: number | null;
}

interface ChefGroup {
  chefId: number;
  chefName: string;
  chefAvatar: string;
  pickupArea: string;
  lat: number;
  lng: number;
  dishes: MapDish[];
  minPrice: number;
}

function groupByChef(dishes: MapDish[]): ChefGroup[] {
  const map = new Map<number, ChefGroup>();
  for (const d of dishes) {
    if (d.chefApproxLat == null || d.chefApproxLng == null) continue;
    const existing = map.get(d.chefId);
    if (existing) {
      existing.dishes.push(d);
      existing.minPrice = Math.min(existing.minPrice, d.price);
    } else {
      map.set(d.chefId, {
        chefId: d.chefId,
        chefName: d.chefName,
        chefAvatar: d.chefAvatar,
        pickupArea: d.chefPickupArea,
        lat: d.chefApproxLat,
        lng: d.chefApproxLng,
        dishes: [d],
        minPrice: d.price,
      });
    }
  }
  return [...map.values()];
}

function chefPin(minPrice: number, currency: string) {
  return divIcon({
    className: "",
    html: `<div style="
      background:#B4532A;color:#FAF6EC;font-weight:700;font-size:12px;
      font-family:'Plus Jakarta Sans',sans-serif;
      padding:4px 10px;border-radius:999px;border:2px solid #FAF6EC;
      box-shadow:0 2px 8px rgba(42,36,32,.35);white-space:nowrap;
      transform:translate(-50%,-100%);display:inline-block;
    ">${formatMoney(minPrice, currency)}+</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

const userPin = divIcon({
  className: "",
  html: `<div style="
    width:16px;height:16px;border-radius:50%;background:#D9B26A;
    border:3px solid #FAF6EC;box-shadow:0 0 0 2px #D9B26A66,0 2px 6px rgba(0,0,0,.3);
    transform:translate(-50%,-50%);
  "></div>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

export function DiscoverMap({
  dishes,
  userLocation,
}: {
  dishes: MapDish[];
  userLocation: CustomerLocation | null;
}) {
  const groups = useMemo(() => groupByChef(dishes), [dishes]);

  const center: [number, number] = userLocation
    ? [userLocation.lat, userLocation.lng]
    : groups.length > 0
      ? [groups[0].lat, groups[0].lng]
      : MUMBAI_MAP_CENTER;

  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm relative z-0">
      <MapContainer
        center={center}
        zoom={13}
        style={{ height: "420px", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapViewport center={center} />
        {userLocation && (
          <Marker
            position={[userLocation.lat, userLocation.lng]}
            icon={userPin}
          />
        )}
        {groups.map((g) => (
          <div key={g.chefId}>
            <Circle
              center={[g.lat, g.lng]}
              radius={350}
              pathOptions={{
                color: "#B4532A",
                weight: 1,
                fillColor: "#B4532A",
                fillOpacity: 0.12,
              }}
            />
            <Marker position={[g.lat, g.lng]} icon={chefPin(g.minPrice, currencyOf(g.dishes[0]))}>
              <Popup minWidth={220} maxWidth={240}>
                <div style={{ fontFamily: "'Plus Jakarta Sans',sans-serif" }}>
                  <div className="flex items-center gap-2 mb-2">
                    <ChefAvatar src={g.chefAvatar} name={g.chefName} className="w-8 h-8" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {g.chefName}
                      </div>
                      <div style={{ fontSize: 11, color: "#8A7F76" }}>
                        {g.pickupArea} area
                        {userLocation &&
                          ` · ${formatDistance(
                            distanceMiles(
                              userLocation.lat,
                              userLocation.lng,
                              g.lat,
                              g.lng,
                            ),
                          )}`}
                      </div>
                    </div>
                  </div>
                  {g.dishes.slice(0, 2).map((d) => (
                    <Link
                      key={d.id}
                      href={`/dish/${d.id}`}
                      className="flex items-center gap-2 py-1.5"
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <img
                        src={getImageUrl(d.image)}
                        alt={d.name}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 8,
                          objectFit: "cover",
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 12,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {d.name}
                        </div>
                        <div style={{ fontSize: 11, color: "#B4532A", fontWeight: 700 }}>
                          {priceOf(d, d.price)}
                        </div>
                      </div>
                    </Link>
                  ))}
                  <Link
                    href={`/chef/${g.chefId}`}
                    style={{
                      display: "block",
                      textAlign: "center",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#B4532A",
                      marginTop: 6,
                      textDecoration: "none",
                    }}
                  >
                    View kitchen →
                  </Link>
                </div>
              </Popup>
            </Marker>
          </div>
        ))}
      </MapContainer>
      <div className="absolute bottom-2 left-2 z-[1000] bg-card/90 backdrop-blur text-[10px] text-muted-foreground px-2 py-1 rounded-md pointer-events-none">
        Pins show approximate areas — exact address shared after your order is
        accepted
      </div>
    </div>
  );
}

export function MiniMap({
  lat,
  lng,
  label,
}: {
  lat: number;
  lng: number;
  label?: string;
}) {
  const pin = divIcon({
    className: "",
    html: `<div style="
      width:30px;height:30px;border-radius:50% 50% 50% 0;background:#B4532A;
      border:2px solid #FAF6EC;transform:translate(-50%,-100%) rotate(-45deg);
      box-shadow:0 2px 8px rgba(42,36,32,.35);display:flex;align-items:center;justify-content:center;
    "><span style="transform:rotate(45deg);font-size:14px;">🍽️</span></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
  return (
    <div className="rounded-xl overflow-hidden border border-border relative z-0">
      <MapContainer
        center={[lat, lng]}
        zoom={16}
        style={{ height: "180px", width: "100%" }}
        scrollWheelZoom={false}
        dragging={false}
        zoomControl={false}
      >
        <MapViewport center={[lat, lng]} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lng]} icon={pin}>
          {label ? <Popup>{label}</Popup> : null}
        </Marker>
      </MapContainer>
    </div>
  );
}
