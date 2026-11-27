import { useState } from "react";
import { MapPin, LocateFixed, Loader2, Search } from "lucide-react";
import { searchLocations } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  useCustomerLocation,
  setCustomerLocation,
  type CustomerLocation,
} from "@/lib/location";

const MUMBAI_QUICK_PICKS: CustomerLocation[] = [
  { label: "Mumbai (central)", lat: 19.076, lng: 72.8777 },
  { label: "Dadar, Mumbai", lat: 19.0178, lng: 72.8478 },
  { label: "Bandra West, Mumbai", lat: 19.0596, lng: 72.8295 },
  { label: "Andheri, Mumbai", lat: 19.1197, lng: 72.8468 },
];

interface GeoOption {
  label: string;
  lat: number;
  lng: number;
}

export function LocationBar() {
  const location = useCustomerLocation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 w-full bg-card border border-border rounded-xl px-3 py-2.5 text-left mb-4"
      >
        <MapPin className="w-4 h-4 text-primary shrink-0" />
        <span className="text-sm font-semibold truncate flex-1">
          {location ? location.label : "Set your location"}
        </span>
        <span className="text-xs text-primary font-bold shrink-0">
          {location ? "Change" : "Set"}
        </span>
      </button>
      <LocationDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function LocationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  const pick = (loc: CustomerLocation) => {
    setCustomerLocation(loc);
    setResults([]);
    setQuery("");
    setError("");
    onOpenChange(false);
  };

  const runSearch = async () => {
    if (query.trim().length < 3) return;
    setSearching(true);
    setError("");
    try {
      const found = await searchLocations({ q: query.trim() });
      setResults(found);
      if (found.length === 0)
        setError("No matches found. Try adding the area and Mumbai, or a 6-digit PIN code.");
    } catch {
      setError("Address lookup is unavailable right now. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Location access isn't supported on this device.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pick({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: "Current location",
        });
      },
      () => {
        setLocating(false);
        setError(
          "Couldn't get your location. You can type your address instead.",
        );
      },
      { timeout: 10000 },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif">Where are you?</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <button
            onClick={useMyLocation}
            disabled={locating}
            className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold py-3 rounded-xl disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            Use my current location
          </button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="flex-1 h-px bg-border" />
            or pick a Mumbai area
            <div className="flex-1 h-px bg-border" />
          </div>
          <div className="flex flex-wrap gap-2" data-testid="mumbai-quick-picks">
            {MUMBAI_QUICK_PICKS.map((p) => (
              <button key={p.label} type="button" onClick={() => pick(p)} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-secondary text-secondary-foreground border border-border hover:bg-cnd-pistachio">
                {p.label.replace(", Mumbai", "")}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">Or search an address in India:</p>
          <div className="flex gap-2">
            <Input
              placeholder="Area, landmark or PIN code (e.g. 400028)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runSearch()}
            />
            <button
              onClick={runSearch}
              disabled={searching || query.trim().length < 3}
              className="shrink-0 w-10 h-10 grid place-items-center bg-card border border-border rounded-xl disabled:opacity-50"
              aria-label="Search"
            >
              {searching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </button>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          {results.length > 0 && (
            <div className="max-h-48 overflow-y-auto space-y-1">
              {results.map((r, i) => (
                <button
                  key={i}
                  onClick={() =>
                    pick({ lat: r.lat, lng: r.lng, label: shortLabel(r.label) })
                  }
                  className="w-full text-left text-sm px-3 py-2.5 rounded-lg hover:bg-muted border border-border"
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function shortLabel(label: string): string {
  const parts = label.split(",").map((p) => p.trim());
  return parts.slice(0, 2).join(", ");
}
