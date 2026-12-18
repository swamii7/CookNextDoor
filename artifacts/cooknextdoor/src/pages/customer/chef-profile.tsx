import { KitchenSkeleton } from "@/components/skeletons";
import { KitchenAvailability, useKitchenOrdering } from "@/components/market/kitchen-availability";
import { priceOf } from "@/lib/money";
import { useEffect, useRef, useState } from "react";
import { FoodPreferenceFilter, FoodTypeBadge } from "@/components/food-preference-filter";
import { matchesFoodFilter, type FoodFilter } from "@/lib/food-preference";
import { SpiceLevelBadge } from "@/components/spice-level-badge";
import { useGetChef, getGetChefQueryKey, type Dish } from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { getImageUrl } from "@/lib/image-helper";
import { StarRating, VerifiedBadge } from "@/components/ui-kit";
import { useParams, useLocation } from "wouter";
import { MapPin, Clock, ChefHat, Search, X } from "lucide-react";
import { DishStepper } from "@/components/market/dish-stepper";
import { CartSummaryBar } from "@/components/discovery/quick-access";
import { DISH_CATEGORIES } from "@/lib/dish-category";
import { ReviewsSection } from "@/components/market/reviews-section";

export default function ChefProfilePage() {
  const [foodFilter, setFoodFilter] = useState<FoodFilter>("all");
  const { id } = useParams<{ id: string }>();
  const chefId = parseInt(id || "0", 10);
  const { data: chef, isLoading } = useGetChef(chefId, { query: { enabled: !!chefId, queryKey: getGetChefQueryKey(chefId), staleTime: 0, refetchInterval: 30_000 } });
  const ordering = useKitchenOrdering(chefId);

  if (isLoading) return <CustomerLayout active="home" width="wide"><KitchenSkeleton /></CustomerLayout>;
  if (!chef) return <CustomerLayout active="home"><div className="p-10 text-center"><p className="font-serif text-2xl font-bold mb-2">Kitchen not found</p><p className="text-muted-foreground mb-4">It may have closed or the link is out of date.</p><button onClick={() => window.history.back()} className="px-4 py-2 rounded-full bg-primary text-primary-foreground font-bold text-sm">Go back</button></div></CustomerLayout>;

  return (
    <CustomerLayout active="home" width="wide">
      <div className="relative pb-24 md:pb-20">
        <div className="absolute md:hidden top-0 w-full z-10 p-5 flex justify-between">
          <button onClick={() => window.history.back()} className="w-10 h-10 rounded-full bg-black/30 backdrop-blur text-white flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
        </div>
        
        <div className="aspect-[21/9] md:aspect-[24/7] w-full relative md:mt-6 md:rounded-3xl md:overflow-hidden">
          <img src={getImageUrl(chef.coverImage || '/images/kitchen.png')} alt="Kitchen" className="w-full h-full object-cover" />
        </div>

        <div className="p-5 md:px-10 -mt-8 md:-mt-12 relative bg-background rounded-t-3xl md:mx-6">
          <div className="flex justify-between items-end mb-4">
            {chef.avatarImage ? (
              <img src={getImageUrl(chef.avatarImage)} className="w-20 h-20 rounded-full border-4 border-background object-cover" alt={chef.name} />
            ) : (
              <div className="w-20 h-20 rounded-full border-4 border-background bg-secondary text-primary grid place-items-center"><ChefHat aria-hidden="true" className="w-8 h-8" /></div>
            )}
            {/* With no ratings yet, the reviews section below carries the "Be the first to rate" line once. */}
            {chef.ratingCount > 0 && <div className="mb-2"><StarRating value={chef.rating} count={chef.ratingCount} size={16} /></div>}
          </div>
          
          <div className="mb-4">
            <h1 className="font-serif text-2xl md:text-4xl font-bold flex items-center gap-2 mb-1">
              {chef.name}
              {chef.verified && <VerifiedBadge label="" />}
            </h1>
            <p className="text-muted-foreground text-sm">{chef.tagline}</p>
          </div>

          <div className="flex gap-4 mb-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-1"><MapPin className="w-4 h-4"/> {chef.pickupArea}</div>
            {chef.avgPrepMinutes > 0 && (
              <div className="flex items-center gap-1" data-testid="text-kitchen-prep"><Clock className="w-4 h-4" aria-hidden="true" />
                {ordering.blocked ? `~${chef.avgPrepMinutes} min prep once ordering opens` : `~${chef.avgPrepMinutes} min prep`}
              </div>
            )}
          </div>

          <div className="mb-5 max-w-xl"><KitchenAvailability chefId={chef.id} /></div>
          <p className="text-sm md:text-base leading-relaxed mb-8 max-w-3xl">{chef.bio}</p>
          <div className="max-w-3xl"><ReviewsSection subject="kitchen" id={chef.id} rating={chef.rating} ratingCount={chef.ratingCount} /></div>

          <KitchenMenu dishes={chef.dishes ?? []} foodFilter={foodFilter} setFoodFilter={setFoodFilter} />
        </div>
      </div>
      <CartSummaryBar />
    </CustomerLayout>
  );
}

const MENU_GROUPS = [...DISH_CATEGORIES, "Other"] as const;
type MenuGroup = (typeof MENU_GROUPS)[number];
const groupOf = (dish: Dish): MenuGroup =>
  (DISH_CATEGORIES as readonly string[]).includes(dish.category ?? "") ? (dish.category as MenuGroup) : "Other";
const sectionId = (g: MenuGroup) => `menu-${g.toLowerCase().replace(/[^a-z]+/g, "-")}`;
/** Header (64/72px) plus the sticky tab row. */
const STICKY_OFFSET = () => (window.matchMedia("(min-width: 768px)").matches ? 72 : 64) + 56;

function KitchenMenu({ dishes, foodFilter, setFoodFilter }: { dishes: Dish[]; foodFilter: FoodFilter; setFoodFilter: (f: FoodFilter) => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = dishes.filter((d) => matchesFoodFilter(d, foodFilter) && (!q || d.name.toLowerCase().includes(q) || (d.description ?? "").toLowerCase().includes(q)));
  const groups = MENU_GROUPS.map((g) => ({ g, items: visible.filter((d) => groupOf(d) === g) })).filter((x) => x.items.length > 0);
  const [active, setActive] = useState<MenuGroup | null>(null);
  const lockUntil = useRef(0);
  const groupKey = groups.map((x) => x.g).join("|");

  // Active tab follows the section under the sticky header while scrolling.
  useEffect(() => {
    const onScroll = () => {
      if (Date.now() < lockUntil.current) return;
      const offset = STICKY_OFFSET() + 8;
      let current: MenuGroup | null = groups[0]?.g ?? null;
      for (const { g } of groups) {
        const el = document.getElementById(sectionId(g));
        if (el && el.getBoundingClientRect().top - offset <= 0) current = g;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupKey]);

  const jump = (g: MenuGroup) => {
    const el = document.getElementById(sectionId(g));
    if (!el) return;
    lockUntil.current = Date.now() + 900; // keep the tapped tab selected while the smooth scroll runs
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - STICKY_OFFSET() + 1, behavior: "smooth" });
    setActive(g);
  };

  return (
    <section aria-label="Menu" className="mb-8">
      <h2 className="font-serif text-xl font-bold mb-3">Menu</h2>
      {dishes.length > 0 && (
        <>
          <label className="relative block mb-3 max-w-xl">
            <span className="sr-only">Search this menu</span>
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search this menu" data-testid="input-menu-search"
              className="w-full h-11 rounded-xl border border-border bg-card pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear menu search" className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 grid place-items-center rounded-full hover:bg-muted"><X className="w-4 h-4" /></button>}
          </label>
          <FoodPreferenceFilter value={foodFilter} onChange={setFoodFilter} />
        </>
      )}
      {groups.length > 0 && (
        <nav aria-label="Menu categories" data-testid="menu-category-tabs"
          className="sticky top-16 md:top-[72px] z-20 -mx-5 md:mx-0 px-5 md:px-0 py-2 mb-2 bg-background/95 backdrop-blur border-b border-cnd-line">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {groups.map(({ g, items }) => (
              <button key={g} type="button" onClick={() => jump(g)} aria-current={active === g ? "true" : undefined} data-testid={`tab-menu-${sectionId(g)}`}
                className={`shrink-0 h-9 px-4 rounded-full text-sm font-semibold border transition-colors ${active === g ? "bg-cnd-olive text-cnd-cream border-cnd-olive" : "bg-card text-cnd-ink-soft border-border hover:bg-cnd-pistachio"}`}>
                {g} <span className="opacity-70">({items.length})</span>
              </button>
            ))}
          </div>
        </nav>
      )}
      {groups.map(({ g, items }, i) => (
        // The last section is tall enough to scroll to the top, so its tab can always be selected.
        <div key={g} id={sectionId(g)} className={`pt-4 ${i === groups.length - 1 && groups.length > 1 ? "min-h-[calc(100dvh-136px)] md:min-h-[calc(100dvh-144px)]" : ""}`} data-testid={`section-${sectionId(g)}`}>
          <h3 className="font-serif text-lg font-bold mb-2 text-cnd-olive">{g} <span className="text-sm font-sans font-semibold text-muted-foreground">· {items.length}</span></h3>
          <ul className="divide-y divide-cnd-line border-y border-cnd-line md:grid md:grid-cols-2 md:gap-x-8 md:divide-y-0 md:border-0">
            {items.map((dish) => <MenuDishRow key={dish.id} dish={dish} />)}
          </ul>
        </div>
      ))}
      {!dishes.length && <p className="text-muted-foreground text-sm py-4">This chef is getting their menu ready. Check back soon for homemade dishes.</p>}
      {!!dishes.length && !groups.length && (
        <p role="status" className="text-muted-foreground text-sm py-4">
          {q ? `No dishes match "${query.trim()}".` : "No dishes match this preference. Try All food. Unlabelled dishes appear only under All food."}
        </p>
      )}
    </section>
  );
}

/** One menu line; the whole row opens the dish page, the add control works in place. */
function MenuDishRow({ dish }: { dish: Dish }) {
  const [, navigate] = useLocation();
  const soldOut = dish.quantityAvailable <= 0;
  // While the kitchen isn't taking orders, listed portions aren't orderable; say so instead of "N left".
  const { blocked } = useKitchenOrdering(dish.chefId);
  return (
    <li className="md:border-b md:border-cnd-line">
      <div role="link" tabIndex={0} onClick={() => navigate(`/dish/${dish.id}`)} onKeyDown={(e) => { if (e.key === "Enter") navigate(`/dish/${dish.id}`); }}
        data-testid={`row-menu-dish-${dish.id}`} className="flex gap-4 py-4 cursor-pointer group">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-0.5"><FoodTypeBadge dish={dish} /><SpiceLevelBadge level={dish.spiceLevel} /></div>
          <h4 className="font-bold text-base leading-snug group-hover:underline break-words">{dish.name}</h4>
          <div className="flex items-center gap-2 text-sm mt-0.5">
            <span className="font-bold">{priceOf(dish, dish.price)}</span>
            <span className={`text-xs ${soldOut ? "text-destructive font-semibold" : blocked ? "text-muted-foreground" : dish.quantityAvailable <= 5 ? "text-primary font-semibold" : "text-muted-foreground"}`} data-testid={`text-menu-stock-${dish.id}`}>
              {soldOut ? "Sold out" : blocked ? `${dish.quantityAvailable} listed · not orderable yet` : `${dish.quantityAvailable} ${dish.quantityAvailable === 1 ? "portion" : "portions"} left`}
            </span>
          </div>
          {dish.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{dish.description}</p>}
          {dish.allergens?.length > 0 && <p className="text-xs font-bold text-red-700 mt-1 break-words" data-testid={`text-menu-allergens-${dish.id}`}>Contains: {dish.allergens.join(", ")}</p>}
        </div>
        <div className="shrink-0 w-28 flex flex-col items-center">
          <div className="w-28 h-24 rounded-xl overflow-hidden bg-muted">
            {dish.image ? <img src={getImageUrl(dish.image)} alt={dish.name} loading="lazy" className="w-full h-full object-cover" /> : <div className="w-full h-full grid place-items-center bg-cnd-pistachio"><ChefHat aria-hidden="true" className="w-8 h-8 text-cnd-olive" /></div>}
          </div>
          {/* The kitchen-level notice explains why; no wide label overlapping the photo. */}
          {blocked ? null : <DishStepper dish={dish} size="sm" className="-mt-4 relative" />}
        </div>
      </div>
    </li>
  );
}
