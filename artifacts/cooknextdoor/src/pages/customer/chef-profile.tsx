import { KitchenAvailability } from "@/components/market/kitchen-availability";
import { priceOf } from "@/lib/money";
import { useState } from "react";
import { FoodPreferenceFilter, FoodTypeBadge } from "@/components/food-preference-filter";
import { matchesFoodFilter, type FoodFilter } from "@/lib/food-preference";
import { SpiceLevelBadge } from "@/components/spice-level-badge";
import { useGetChef, getGetChefQueryKey } from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { getImageUrl } from "@/lib/image-helper";
import { StarRating, VerifiedBadge } from "@/components/ui-kit";
import { useParams, Link } from "wouter";
import { MapPin, Clock, ChefHat } from "lucide-react";

export default function ChefProfilePage() {
  const [foodFilter, setFoodFilter] = useState<FoodFilter>("all");
  const { id } = useParams<{ id: string }>();
  const chefId = parseInt(id || "0", 10);
  const { data: chef, isLoading } = useGetChef(chefId, { query: { enabled: !!chefId, queryKey: getGetChefQueryKey(chefId), staleTime: 0, refetchInterval: 30_000 } });

  if (isLoading) return <CustomerLayout active="home"><div className="p-5 space-y-4"><div className="h-48 rounded-3xl bg-muted animate-pulse" /><div className="h-24 rounded-2xl bg-muted animate-pulse" /></div></CustomerLayout>;
  if (!chef) return <CustomerLayout active="home"><div className="p-10 text-center"><p className="font-serif text-2xl font-bold mb-2">Kitchen not found</p><p className="text-muted-foreground mb-4">It may have closed or the link is out of date.</p><button onClick={() => window.history.back()} className="px-4 py-2 rounded-full bg-primary text-primary-foreground font-bold text-sm">Go back</button></div></CustomerLayout>;

  return (
    <CustomerLayout active="home" width="wide">
      <div className="relative">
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
            <div className="mb-2">
              <StarRating value={chef.rating} count={chef.ratingCount} size={16} />
            </div>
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
            <div className="flex items-center gap-1"><Clock className="w-4 h-4"/> ~{chef.avgPrepMinutes}m prep</div>
          </div>

          <div className="mb-5 max-w-xl"><KitchenAvailability chefId={chef.id} /></div>
          <p className="text-sm md:text-base leading-relaxed mb-8 max-w-3xl">{chef.bio}</p>

          <h2 className="font-serif text-xl font-bold mb-4">Menu</h2>
          <FoodPreferenceFilter value={foodFilter} onChange={setFoodFilter} />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mb-8">
            {chef.dishes?.filter(dish => matchesFoodFilter(dish, foodFilter)).map((dish) => (
              <Link key={dish.id} href={`/dish/${dish.id}`} className="flex gap-4 p-3 bg-card rounded-2xl border border-border">
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                  <img src={getImageUrl(dish.image)} alt={dish.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 py-1">
                  <h3 className="font-bold text-sm mb-1 line-clamp-1">{dish.name}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{dish.description}</p>
                  <div className="mb-2 flex gap-2 flex-wrap"><SpiceLevelBadge level={dish.spiceLevel} /><FoodTypeBadge dish={dish} /></div>
                  <div className="font-bold text-primary text-sm">{priceOf(dish, dish.price)}</div>
                </div>
              </Link>
            ))}
            {!chef.dishes?.length && <p className="text-muted-foreground text-sm py-4">This chef is getting their menu ready. Check back soon for homemade dishes.</p>}
            {!!chef.dishes?.length && !chef.dishes.some(dish => matchesFoodFilter(dish, foodFilter)) && <p role="status" className="text-muted-foreground text-sm py-4">No dishes match this preference. Try All food. Unlabelled dishes appear only under All food.</p>}
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}
