import { useState } from "react";
import { useSearchLocations, getSearchLocationsQueryKey, type GeoResult } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Loader2, MapPin, Search } from "lucide-react";

/** Address input wired to the shared /api/geo search (useSearchLocations). */
export function AddressSearch({
  value,
  onChange,
  onPick,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (r: GeoResult) => void;
}) {
  const [q, setQ] = useState("");
  const [showResults, setShowResults] = useState(false);
  const params = { q };
  const search = useSearchLocations(params, {
    query: { queryKey: getSearchLocationsQueryKey(params), enabled: q.length >= 3, staleTime: 60_000, retry: false },
  });

  const run = () => {
    const t = value.trim();
    if (t.length < 3) return;
    setQ(t);
    setShowResults(true);
    if (t === q) void search.refetch();
  };

  const results = search.data ?? [];
  return (
    <div>
      <div className="flex gap-2">
        <Input
          placeholder="Flat, building, road, area, Mumbai PIN code"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              run();
            }
          }}
          className="bg-background"
          data-testid="input-address"
        />
        <button
          type="button"
          onClick={run}
          disabled={search.isFetching || value.trim().length < 3}
          className="shrink-0 px-4 h-9 inline-flex items-center gap-2 rounded-md bg-cnd-olive text-cnd-cream text-sm font-semibold disabled:opacity-50"
          data-testid="button-search-address"
        >
          {search.isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Find
        </button>
      </div>
      {showResults && !search.isFetching && (
        search.isError ? (
          <p className="text-xs text-destructive font-medium mt-2" data-testid="text-search-error">Address lookup is unavailable right now.</p>
        ) : q && results.length === 0 ? (
          <p className="text-xs text-destructive font-medium mt-2" data-testid="text-search-empty">No matches found. Try adding city and state.</p>
        ) : results.length > 0 ? (
          <div className="mt-2 bg-card border border-border rounded-xl overflow-hidden max-h-56 overflow-y-auto">
            {results.map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  onPick(r);
                  setShowResults(false);
                }}
                className="w-full text-left px-4 py-3 text-sm hover:bg-secondary/60 flex items-start gap-2 border-b border-border last:border-b-0"
                data-testid={`option-address-${i}`}
              >
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                {r.label}
              </button>
            ))}
          </div>
        ) : null
      )}
    </div>
  );
}
