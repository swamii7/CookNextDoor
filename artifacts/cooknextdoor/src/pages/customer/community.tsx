import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListCommunityPosts,
  createCommunityPost,
  updateCommunityPostStatus,
  getListCommunityPostsQueryKey,
  type CommunityPost,
} from "@workspace/api-client-react";
import { useUser } from "@/lib/auth";
import { CustomerLayout } from "@/components/layout";
import { Input } from "@/components/ui/input";
import { LocationBar } from "@/components/location-bar";
import { NotificationBell } from "@/components/notification-bell";
import { CommunityCountdown } from "@/components/community-countdown";
import { CommunityAllergens, COMMUNITY_ALLERGENS } from "@/components/community-allergens";
import { MapViewport, MUMBAI_MAP_CENTER } from "@/components/map-viewport";
import {
  Gift,
  HeartHandshake,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  useCustomerLocation,
  distanceMiles,
  formatDistance,
} from "@/lib/location";

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

const communityPin = divIcon({
  className: "",
  html: `<div style="
    background:#2E7D46;color:#FAF6EC;font-weight:700;font-size:12px;
    font-family:'Plus Jakarta Sans',sans-serif;
    padding:4px 10px;border-radius:999px;border:2px solid #FAF6EC;
    box-shadow:0 2px 8px rgba(42,36,32,.35);white-space:nowrap;
    transform:translate(-50%,-100%);display:inline-block;
  ">Free</div>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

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

export default function CommunityPage() {
  const [view, setView] = useState<"list" | "map">("list");
  const [showForm, setShowForm] = useState(false);
  const location = useCustomerLocation();
  const { isSignedIn, user } = useUser();
  const { data: posts, isLoading, isError, refetch } = useListCommunityPosts({
    query: { queryKey: [...getListCommunityPostsQueryKey(), user?.id ?? "guest"], refetchInterval: 15_000, refetchOnWindowFocus: true },
  });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [actionError, setActionError] = useState("");
  const [posted, setPosted] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  const sorted = useMemo(() => {
    if (!posts) return posts;
    if (!location) return posts;
    return [...posts].sort((a, b) => {
      const da =
        a.lat != null && a.lng != null
          ? distanceMiles(location.lat, location.lng, a.lat, a.lng)
          : Infinity;
      const db =
        b.lat != null && b.lng != null
          ? distanceMiles(location.lat, location.lng, b.lat, b.lng)
          : Infinity;
      return da - db;
    });
  }, [posts, location]);

  const mapPosts = useMemo(
    () => (sorted ?? []).filter((p) => p.lat != null && p.lng != null),
    [sorted],
  );

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });

  const markGone = async (post: CommunityPost) => {
    setMarkingId(post.id);
    setActionError("");
    try {
      await updateCommunityPostStatus(post.id, { status: "claimed" });
      await refresh();
    } catch {
      setActionError("Could not mark this food as gone. Please try again.");
    } finally {
      setMarkingId(null);
    }
  };

  const center: [number, number] = location
    ? [location.lat, location.lng]
    : mapPosts.length > 0
      ? [mapPosts[0].lat!, mapPosts[0].lng!]
      : MUMBAI_MAP_CENTER;

  return (
    <CustomerLayout active="community">
      <div className="p-5 md:pt-10 pb-20 bg-cnd-pistachio/60 md:bg-transparent min-h-full">
        <div className="flex items-center gap-2 mb-1">
          <HeartHandshake className="w-7 h-7 text-primary" />
          <h1 className="font-serif text-3xl md:text-5xl font-bold text-cnd-olive tracking-tight">Community Shelf</h1>
          <div className="ml-auto md:hidden"><NotificationBell /></div>
        </div>
        <p className="text-muted-foreground mb-4 md:text-lg md:max-w-2xl">
          Free food shared by neighbours — extra dal, rotis, sabzi or festival mithai. No charge, ever.
        </p>

        <div className="md:grid md:grid-cols-[1fr_380px] md:gap-6 md:items-start md:mb-2">
        <div className="bg-[#D9B26A]/10 border border-[#D9B26A]/40 rounded-2xl p-4 mb-4 flex gap-3">
          <ShieldAlert className="w-5 h-5 text-[#7A5A1C] shrink-0 mt-0.5" />
          <p className="text-xs text-[#5C4415] leading-relaxed">
            <span className="font-bold">Sharing with care:</span> Enjoy free food shared by your neighbours
            and help good food go further. Ask the sharer about ingredients, allergens, preparation
            and storage before collecting. Cook Next Door doesn’t sell or inspect community food,
            so please use your judgment when deciding what’s right for you.
          </p>
        </div>

        <div><LocationBar /></div>
        </div>

        <div className="flex items-center justify-between mb-4">
          {isSignedIn ? (
            <button
              onClick={() => setShowForm((s) => !s)}
              className="flex items-center gap-1.5 bg-primary text-primary-foreground text-sm font-bold px-4 py-2 rounded-full"
            >
              {showForm ? <X className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
              {showForm ? "Close" : "Share food"}
            </button>
          ) : (
            <Link
              href="/sign-in"
              className="flex items-center gap-1.5 bg-card border border-border text-foreground text-sm font-bold px-4 py-2 rounded-full"
            >
              <Gift className="w-4 h-4 text-primary" /> Sign in to share
            </Link>
          )}
          <div className="flex bg-card border border-border rounded-full p-0.5">
            <button
              onClick={() => setView("list")}
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-colors ${
                view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              onClick={() => setView("map")}
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-colors ${
                view === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map
            </button>
          </div>
        </div>

        {showForm && isSignedIn && (
          <ShareFoodForm
            defaultName={user?.firstName ?? ""}
            onPosted={async () => {
              setShowForm(false);
              setPosted(true);
              setView("list");
              await refresh();
            }}
          />
        )}

        <p className="text-xs text-muted-foreground mb-4">Countdowns show the sharer’s pickup window, not a guarantee of food safety. Times are shown in your local timezone.</p>
        {posted && <p role="status" className="rounded-xl bg-card border border-border p-3 mb-4 text-sm">Your food has been shared on the Community Shelf.</p>}
        {actionError && <p role="alert" className="text-sm text-destructive mb-4">{actionError}</p>}
        {isError ? (
          <div role="alert" className="rounded-xl bg-card p-5 border border-border">
            Couldn’t load the community shelf. <button onClick={() => void refetch()} className="font-bold underline">Try again</button>
          </div>
        ) : isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-muted animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : view === "map" ? (
          <>
          {mapPosts.length === 0 && <p role="status" className="bg-card border border-border rounded-xl p-4 mb-3 text-sm">
            {sorted?.length ? "These listings don’t have a map location. Switch to List to see their pickup details." : "No food is being shared right now. The map shows your selected area, or Mumbai if no area is selected."}
          </p>}
          {!!mapPosts.length && mapPosts.length < (sorted?.length ?? 0) && <p className="text-sm text-muted-foreground mb-3">Some listings have no map location. You can still find them in List view.</p>}
          <div className="rounded-2xl overflow-hidden border border-border shadow-sm relative z-0">
            <MapContainer center={center} zoom={13} style={{ height: "min(70vh, 620px)", minHeight: "420px", width: "100%" }} scrollWheelZoom>
              <MapViewport center={center} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {location && <Marker position={[location.lat, location.lng]} icon={userPin} />}
              {mapPosts.map((p) => (
                <Marker key={p.id} position={[p.lat!, p.lng!]} icon={communityPin}>
                  <Popup minWidth={200} maxWidth={240} maxHeight={320}>
                    <div style={{ fontFamily: "'Plus Jakarta Sans',sans-serif" }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{p.title}</div>
                      <div style={{ fontSize: 11, color: "#8A7F76", marginBottom: 4 }}>
                        {p.servings} serving{p.servings === 1 ? "" : "s"} · by {p.posterName} · {timeAgo(p.createdAt)}
                      </div>
                      <CommunityCountdown post={p} now={now} />
                      <CommunityAllergens allergens={p.allergens} />
                      {p.description && (
                        <div style={{ fontSize: 12, marginBottom: 4 }}>{p.description}</div>
                      )}
                      {p.pickupNote && (
                        <div style={{ fontSize: 11, color: "#2E7D46", fontWeight: 600 }}>
                          Pickup: {p.pickupNote}
                        </div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
            <div className="absolute bottom-2 left-2 z-[1000] bg-card/90 backdrop-blur text-[10px] text-muted-foreground px-2 py-1 rounded-md pointer-events-none">
              Green pins show approximate pickup areas. Check ingredients and pickup details with the sharer.
            </div>
          </div>
          </>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 items-start">
            {sorted?.map((p) => {
              const dist =
                location && p.lat != null && p.lng != null
                  ? distanceMiles(location.lat, location.lng, p.lat, p.lng)
                  : null;
              return (
                <div key={p.id} className="bg-card rounded-2xl border border-border shadow-sm p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-serif font-bold text-lg leading-tight">{p.title}</h3>
                    <span className="shrink-0 bg-[#2E7D46]/10 text-[#2E7D46] text-xs font-bold px-2.5 py-1 rounded-full">
                      Free
                    </span>
                  </div>
                  {p.description && (
                    <p className="text-muted-foreground text-sm mb-2">{p.description}</p>
                  )}
                  <CommunityCountdown post={p} now={now} />
                  <CommunityAllergens allergens={p.allergens} />
                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold flex-wrap">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {p.servings} serving{p.servings === 1 ? "" : "s"}
                    </span>
                    <span>· by {p.posterName}</span>
                    <span>· {timeAgo(p.createdAt)}</span>
                    {(dist != null || p.area) && (
                      <span className="flex items-center gap-1 ml-auto">
                        <MapPin className="w-3 h-3 text-[#2E7D46]" />
                        {dist != null ? formatDistance(dist) : p.area}
                      </span>
                    )}
                  </div>
                  {p.pickupNote && (
                    <p className="text-xs font-semibold text-[#2E7D46] mt-2">
                      Pickup: {p.pickupNote}
                    </p>
                  )}
                  {p.isOwner && (
                    <button
                      onClick={() => markGone(p)}
                      disabled={markingId !== null || (!!p.endsAt && Date.parse(p.endsAt) <= now)}
                      className="mt-3 w-full text-sm font-bold py-2 rounded-xl border border-border text-muted-foreground hover:bg-muted"
                    >
                      {markingId === p.id ? "Updating…" : "Mark as gone"}
                    </button>
                  )}
                </div>
              );
            })}
            {sorted?.length === 0 && (
              <div className="text-center py-12 col-span-full">
                <Gift className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">
                  Nothing on the shelf right now. Cooked too much tonight? Be the first to share!
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}

function ShareFoodForm({
  defaultName,
  onPosted,
}: {
  defaultName: string;
  onPosted: () => Promise<void>;
}) {
  const location = useCustomerLocation();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [servings, setServings] = useState("2");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [otherAllergens, setOtherAllergens] = useState("");
  const [pickupNote, setPickupNote] = useState("");
  const [posterName, setPosterName] = useState(defaultName);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [readyAt, setReadyAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [error, setError] = useState("");

  const canSubmit = title.trim().length >= 3 && !!endsAt && status !== "saving";

  const submit = async () => {
    if (!canSubmit) return;
    const reportedAllergens = [...new Set([...allergens, ...otherAllergens.split(",").map(a => a.trim()).filter(Boolean)])];
    if (reportedAllergens.length > 30 || reportedAllergens.some(a => a.length > 80)) {
      setError("Enter at most 30 allergens, each no longer than 80 characters.");
      setStatus("error");
      return;
    }
    const portionCount = Number(servings);
    if (!Number.isInteger(portionCount) || portionCount < 1 || portionCount > 100) {
      setError("Enter a whole number of servings between 1 and 100.");
      setStatus("error");
      return;
    }
    const ready = readyAt ? new Date(readyAt).getTime() : Date.now();
    const end = new Date(endsAt).getTime();
    if (!Number.isFinite(ready) || !Number.isFinite(end) || end <= Date.now() || end <= ready) {
      setError("Choose a future pickup end time after the food is ready.");
      setStatus("error");
      return;
    }
    setStatus("saving");
    setError("");
    try {
      await createCommunityPost({
        title: title.trim(),
        description: description.trim() || undefined,
        allergens: reportedAllergens,
        servings: portionCount,
        pickupNote: pickupNote.trim() || undefined,
        posterName: posterName.trim() || undefined,
        area: location?.label || undefined,
        lat: location?.lat,
        lng: location?.lng,
        readyAt: readyAt ? new Date(readyAt).toISOString() : undefined,
        endsAt: new Date(endsAt).toISOString(),
      });
      await onPosted();
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^HTTP \d+ [^:]*:\s*/, "") : "Could not share this food. Please try again.");
      setStatus("error");
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4 md:p-6 mb-6 space-y-3 md:max-w-2xl">
      <h3 className="font-serif font-bold text-lg">Share free food</h3>
      <Input
        placeholder="What are you sharing? e.g. Extra dal & rice"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={80}
      />
      <textarea
        placeholder="Details — when it was made, ingredients and storage"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={500}
        rows={3}
        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
      />
      <fieldset className="border border-border rounded-xl p-3">
        <legend className="text-sm font-bold px-1">Allergen information</legend>
        <div className="grid grid-cols-2 gap-2">
          {COMMUNITY_ALLERGENS.map(a => (
            <label key={a} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={allergens.includes(a)}
                onChange={() => setAllergens(current => current.includes(a) ? current.filter(x => x !== a) : [...current, a])}
                className="accent-primary w-4 h-4" />
              {a}
            </label>
          ))}
        </div>
        <label className="block text-sm mt-3">
          Other allergens (comma separated)
          <Input value={otherAllergens} onChange={e => setOtherAllergens(e.target.value)} maxLength={2400} placeholder="For example: celery, lupin" className="mt-1" />
        </label>
        <p className="text-xs text-muted-foreground mt-2">Selecting nothing does not mean allergen-free. Listings will say “Allergen information not provided.” Include known allergens and discuss possible cross-contact with anyone collecting.</p>
      </fieldset>
      <div className="flex gap-2">
        <Input
          type="number"
          min={1}
          max={100}
          placeholder="Servings"
          value={servings}
          onChange={(e) => setServings(e.target.value)}
          className="w-28"
        />
        <Input
          placeholder="Your name (shown publicly)"
          value={posterName}
          onChange={(e) => setPosterName(e.target.value)}
          maxLength={80}
        />
      </div>
      <Input
        placeholder="Pickup instructions, e.g. collect from the society gate"
        value={pickupNote}
        onChange={(e) => setPickupNote(e.target.value)}
        maxLength={200}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold min-w-0">
          Ready from (optional)
          <Input type="datetime-local" value={readyAt} onChange={e => setReadyAt(e.target.value)} className="mt-1 w-full min-w-0" />
          <span className="block mt-1 text-xs font-normal text-muted-foreground">Leave blank if ready now.</span>
        </label>
        <label className="text-sm font-semibold min-w-0">
          Pickup ends
          <Input type="datetime-local" required value={endsAt} onChange={e => setEndsAt(e.target.value)} className="mt-1 w-full min-w-0" />
          <span className="block mt-1 text-xs font-normal text-muted-foreground">The listing leaves the shelf at this time.</span>
        </label>
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {location
          ? `Your post will appear on the map near ${location.label || "your set location"}.`
          : "Set your location above to show this on the map (optional)."}{" "}
        By sharing you confirm the food is safe to eat to the best of your knowledge. Neighbours
        take it at their own risk.
      </p>
      <button
        onClick={submit}
        disabled={!canSubmit}
        className="w-full bg-primary text-primary-foreground font-bold text-sm py-2.5 rounded-xl disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {status === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
        Post to Community Shelf
      </button>
      {(!endsAt || title.trim().length < 3) && <p className="text-xs text-muted-foreground">Add a food title (at least 3 characters) and a future pickup end time to enable posting.</p>}
      {status === "error" && (
        <p role="alert" className="text-xs text-destructive">{error || "Something went wrong — please try again."}</p>
      )}
    </div>
  );
}
