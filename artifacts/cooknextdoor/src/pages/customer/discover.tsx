import { DISH_CATEGORIES, dishCategoryOf } from "@/lib/dish-category";
import { useListDishes, getListDishesQueryKey } from "@workspace/api-client-react";
import { CustomerLayout } from "@/components/layout";
import { useMemo, useState } from "react";
import { usePersistentState } from "@/lib/market";
import { Link, useSearch } from "wouter";
import { Search, List, Map as MapIcon, MapPin, Info, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { LocationBar } from "@/components/location-bar";
import { NotificationBell } from "@/components/notification-bell";
import { DiscoverMap } from "@/components/discover-map";
import { ChefDirectory } from "@/components/chef-directory";
import { FoodPreferenceFilter } from "@/components/food-preference-filter";
import { matchesFoodFilter, type FoodFilter } from "@/lib/food-preference";
import { DiscoveryFiltersPanel } from "@/components/discovery-filters";
import { DEFAULT_DISCOVERY_FILTERS, SORT_LABELS, filterAndSortDishes, type DiscoveryFilters } from "@/lib/discovery-filters";
import { KitchenCard, pickKitchenRepresentatives } from "@/components/discovery/kitchen-cards";
import { DiscoveryShortcuts } from "@/components/discovery/shortcuts";
import { ActiveFilters } from "@/components/discovery/active-filters";
import { QuickAccess, CartSummaryBar } from "@/components/discovery/quick-access";
import { NearbySummary } from "@/components/discovery/nearby-summary";
import { WaitlistCard } from "@/components/discovery/waitlist-card";
import { NearbyChefAlert } from "@/components/nearby-chef-alert";
import { useNearbyChefs } from "@/hooks/use-nearby-chefs";
import {
  useCustomerLocation,
  distanceMiles,
  NEARBY_RADIUS_MILES,
  NEARBY_RADIUS_KM,
} from "@/lib/location";

export default function DiscoverPage() {
  const showChefs = new URLSearchParams(useSearch()).get("tab") === "chefs";
  const [search, setSearch] = usePersistentState("cnd-discover-search", "");
  const [cuisine, setCuisine] = usePersistentState("cnd-discover-cuisine", "");
  const [category, setCategory] = usePersistentState<string>("cnd-discover-category", "");
  const [foodFilter, setFoodFilter] = usePersistentState<FoodFilter>("cnd-discover-food", "all");
  const [filters, setFilters] = usePersistentState("cnd-discover-filters", DEFAULT_DISCOVERY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = usePersistentState<"list" | "map">("cnd-discover-view", "list");
  const location = useCustomerLocation();
  const chefAvailability = useNearbyChefs();

  const { data: dishes, isLoading, isError: dishesError, refetch: refetchDishes } = useListDishes({ search, cuisine }, { query: { queryKey: getListDishesQueryKey({ search, cuisine }), enabled: !!location, refetchInterval: 30_000, refetchOnWindowFocus: true } });

  const cuisines = ["", "Maharashtrian", "North Indian", "South Indian", "Gujarati", "Bengali", "Hyderabadi"];

  const sortedDishes = useMemo(() => {
    if (!dishes) return dishes;
    if (!location) return dishes;
    return dishes.filter(dish => dish.chefApproxLat != null && dish.chefApproxLng != null &&
      distanceMiles(location.lat, location.lng, dish.chefApproxLat, dish.chefApproxLng) <= NEARBY_RADIUS_MILES
    ).sort((a, b) => {
      const da =
        a.chefApproxLat != null && a.chefApproxLng != null
          ? distanceMiles(location.lat, location.lng, a.chefApproxLat, a.chefApproxLng)
          : Infinity;
      const db =
        b.chefApproxLat != null && b.chefApproxLng != null
          ? distanceMiles(location.lat, location.lng, b.chefApproxLat, b.chefApproxLng)
          : Infinity;
      return da - db;
    });
  }, [dishes, location]);

  const visibleDishes = useMemo(
    () => sortedDishes && filterAndSortDishes(sortedDishes.filter(d => (!category || dishCategoryOf(d) === category) && matchesFoodFilter(d, foodFilter)), filters),
    [sortedDishes, category, foodFilter, filters],
  );

  const kitchens = useMemo(() => pickKitchenRepresentatives(visibleDishes), [visibleDishes]);

  const resetAll = () => { setFilters(DEFAULT_DISCOVERY_FILTERS); setFoodFilter("all"); setCategory(""); setCuisine(""); setSearch(""); };
  const filterCount = [cuisine, category, filters.chef, filters.maxPrep, filters.minRating, filters.minPrice, filters.maxPrice].filter(Boolean).length + (filters.fssaiOnly ? 1 : 0) + (foodFilter !== "all" ? 1 : 0);

  const outOfRange = chefAvailability.isSuccess && chefAvailability.nearby.length === 0;
  const nearbyFoodUnavailable = !outOfRange && chefAvailability.foodAvailabilityKnown && !chefAvailability.hasAvailableFood;

  if (!location) {
    return (
      <CustomerLayout active="home">
        <section className="mx-auto max-w-xl px-5 py-10 md:py-20">
          <div className="bg-card border border-border rounded-2xl p-6 md:p-8">
            <MapPin aria-hidden="true" className="w-10 h-10 text-primary mb-5" />
            <p className="text-xs font-bold uppercase tracking-widest text-primary mb-3">Location first</p>
            <h1 className="font-serif text-3xl font-bold mb-3">Find home cooks near you in Mumbai</h1>
            <p className="text-muted-foreground mb-6">Choose your location to see if chefs and meals are available within {NEARBY_RADIUS_KM} km.</p>
            <LocationBar />
            <p className="text-xs text-muted-foreground">Use your current location or search by area, landmark or 6-digit PIN code across Mumbai. You can change it anytime.</p>
          </div>
        </section>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout active="home">
      <div className="p-5 md:pt-10 pb-36 md:pb-28">
        <div className="md:flex md:items-end md:justify-between md:gap-10 md:mb-6">
          <div>
            <span className="hidden md:inline-block text-xs uppercase tracking-[0.2em] font-bold text-primary mb-3">Cooking near you in Mumbai</span>
            <div className="flex items-start justify-between mb-1">
              <h1 className="font-serif text-3xl md:text-5xl font-bold tracking-tight text-cnd-olive">{showChefs ? "Meet Your Chefs" : "Discover Homemade Meals"}</h1>
              <div className="md:hidden"><NotificationBell /></div>
            </div>
            <p className="text-muted-foreground mb-4 md:text-lg md:mb-0">{showChefs ? "Explore the home kitchens in your community." : "Discover what your neighbours are cooking."}</p>
          </div>
          <div className="md:w-[380px] md:shrink-0 [&>*]:md:mb-0">
            <LocationBar />
          </div>
        </div>

        {!showChefs && (
        <div className="flex items-center gap-2 mb-4">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search meals..."
            aria-label="Search dishes"
            data-testid="input-search-dishes"
            className="pl-9 bg-card border-border rounded-xl"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" onClick={() => setFiltersOpen(!filtersOpen)}
          aria-expanded={filtersOpen} aria-controls="discovery-filter-panel"
          data-testid="button-toggle-filters"
          className={`inline-flex shrink-0 items-center gap-1.5 h-10 px-3 rounded-xl border text-sm font-bold ${filtersOpen ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card hover:bg-secondary"}`}>
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />Filters
          {filterCount > 0 && <span className="rounded-full bg-cnd-gold text-cnd-ink text-[11px] px-1.5">{filterCount}</span>}
        </button>
        <label className="flex shrink-0 items-center gap-2 text-sm font-bold">
          <span className="sr-only sm:not-sr-only">Sort</span>
          <select aria-label="Sort dishes" data-testid="select-sort-dishes"
            value={filters.sort} onChange={e => setFilters({ ...filters, sort: e.target.value as DiscoveryFilters["sort"] })}
            className="h-10 w-[88px] sm:w-48 rounded-xl border border-border bg-card px-2 text-sm font-medium">
            {Object.entries(SORT_LABELS).map(([key, label]) => <option key={key} value={key}>Sort: {label}</option>)}
          </select>
        </label>
        </div>
        )}

        <nav aria-label="Browse meals or chefs" className="flex gap-2 mb-6 border-b border-border pb-3">
          {[
            { label: "Meals", href: "/", active: !showChefs },
            { label: "Chefs", href: "/?tab=chefs", active: showChefs },
          ].map((tab) => (
            <Link key={tab.label} href={tab.href} aria-current={tab.active ? "page" : undefined}
              data-testid={`home-tab-${tab.label.toLowerCase()}`}
              className={`px-6 py-2.5 rounded-full text-sm font-bold transition-colors ${tab.active ? "bg-primary text-primary-foreground" : "bg-card border border-border text-foreground hover:bg-secondary"}`}>
              {tab.label}
            </Link>
          ))}
        </nav>

        <div id="discovery-filter-panel" hidden={showChefs || !filtersOpen}
          className="max-h-[60vh] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-4 mb-4"
          role="region" aria-label="Food filters">
        <p className="text-sm font-bold mb-2">Cuisine</p>
        <div role="group" aria-label="Filter by cuisine" className="flex flex-wrap gap-2 mb-4">
          {cuisines.map((c) => (
            <button
              key={c}
              onClick={() => setCuisine(c)}
              aria-pressed={cuisine === c}
              data-testid={`filter-cuisine-${c || "all"}`}
              className={`whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                cuisine === c 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-card text-foreground border border-border"
              }`}
            >
              {c || "All"}
            </button>
          ))}
        </div>

        <p className="text-sm font-bold mb-2">Categories</p>
        <div role="group" aria-label="Filter by food category" className="flex flex-wrap items-center gap-2 mb-4">
          {["", ...DISH_CATEGORIES].map((c) => (
            <button key={c || "all"} type="button" onClick={() => setCategory(c)} aria-pressed={category === c}
              data-testid={`filter-category-${(c || "all").toLowerCase().replace(/\s+/g, "-")}`}
              className={`whitespace-nowrap px-3.5 py-1 rounded-full text-xs font-bold transition-colors ${
                category === c ? "bg-cnd-olive text-cnd-cream" : "bg-secondary/60 text-secondary-foreground border border-border hover:bg-secondary"
              }`}>
              {c || "All"}
            </button>
          ))}
        </div>
        <p className="text-sm font-bold mb-2">Food preference</p>
        <FoodPreferenceFilter value={foodFilter} onChange={setFoodFilter} />
        <DiscoveryFiltersPanel value={filters} onChange={setFilters} onReset={resetAll} />
        <button type="button" onClick={() => setFiltersOpen(false)} className="mt-4 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-bold">Show results</button>
        </div>
        <aside className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4 mb-4 text-sm flex gap-3" data-testid="launch-preview-disclosure">
          <Info aria-hidden="true" className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-foreground">Mumbai launch preview. Ordering is in test mode.</p>
            <p className="text-muted-foreground text-xs mt-1">Kitchens named "Demo" are sample listings to show how the app will work. They are not real or verified cooks. Prices are indicative in rupees. The cart supports test checkout only: no real payments are taken and no couriers are dispatched.</p>
          </div>
        </aside>
        <div>
          <NearbySummary dishes={sortedDishes} />
        </div>
        {outOfRange && <WaitlistCard areaLabel={location.label} lat={location.lat} lng={location.lng} />}
        {showChefs ? <ChefDirectory /> : <>
        {sortedDishes && sortedDishes.length > 0 && <DiscoveryShortcuts dishes={sortedDishes} filters={filters} setFilters={setFilters} foodFilter={foodFilter} setFoodFilter={setFoodFilter} />}

        <ActiveFilters search={search} cuisine={cuisine} category={category} foodFilter={foodFilter} filters={filters}
          onSearch={setSearch} onCuisine={setCuisine} onCategory={setCategory} onFood={setFoodFilter} onFilters={setFilters} onReset={resetAll} />

        {nearbyFoodUnavailable && (
          <div className="mb-5">
            <p className="text-sm text-muted-foreground">Nearby kitchens don’t have food available right now. Request an alert when their menus are ready.</p>
            <NearbyChefAlert />
          </div>
        )}
        <div className="flex items-center justify-between mb-4">
          {location ? (
            <span className="text-xs text-muted-foreground font-semibold">
              {SORT_LABELS[filters.sort]} · {kitchens.length} {kitchens.length === 1 ? "kitchen" : "kitchens"}
            </span>
          ) : (
            <span />
          )}
          <div className="flex bg-card border border-border rounded-full p-0.5">
            <button
              onClick={() => setView("list")} aria-pressed={view === "list"} data-testid="button-view-list"
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-colors ${
                view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              onClick={() => setView("map")} aria-pressed={view === "map"} data-testid="button-view-map"
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-colors ${
                view === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-72 bg-muted animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : dishesError ? (
          <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center" data-testid="error-dishes">
            <p className="font-semibold mb-2">We couldn't load nearby dishes.</p>
            <p className="text-sm text-muted-foreground mb-4">Your filters are kept. Check your connection and retry.</p>
            <button type="button" onClick={() => void refetchDishes()} className="px-4 py-2 rounded-full bg-foreground text-background text-sm font-semibold" data-testid="button-retry-dishes">Try again</button>
          </div>
        ) : view === "map" ? (
          <DiscoverMap dishes={kitchens} userLocation={location} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {kitchens.map((dish) => <KitchenCard key={dish.chefId} dish={dish} />)}
            {kitchens.length === 0 && (
              <div className="text-center py-12 col-span-full">
                <p className="text-muted-foreground" data-testid="text-empty-dishes">
                  {foodFilter !== "all" ? `No ${foodFilter === "veg" ? "Veg" : "Non-Veg"} dishes match your filters. Try All food or another category. Unlabelled dishes appear under All food.`
                    : category && (sortedDishes?.length ?? 0) > 0
                    ? `No ${category.toLowerCase()} from nearby kitchens right now. Try another category or check back later.`
                    : filters.fssaiOnly ? "No dishes match your filters from kitchens with a verified, unexpired FSSAI licence. Try adjusting the filters."
                    : "No matching meals nearby. Try adjusting the filters or resetting them."}
                </p>
                <button type="button" onClick={resetAll} className="mt-3 mr-4 text-sm font-bold text-primary underline" data-testid="button-reset-empty">Reset all filters</button>
                {category && <button type="button" onClick={() => setCategory("")} className="mt-3 text-sm font-bold text-primary underline" data-testid="button-clear-category">Show all categories</button>}
              </div>
            )}
          </div>
        )}
        <div className="mt-8"><QuickAccess /></div>
        </>}
      </div>
      <CartSummaryBar />
    </CustomerLayout>
  );
}
