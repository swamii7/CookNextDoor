import { useNearbyChefs } from "@/hooks/use-nearby-chefs";
import { formatDistance, NEARBY_RADIUS_MILES, NEARBY_RADIUS_KM } from "@/lib/location";
import { Link } from "wouter";
import { ArrowRight, ChefHat, MapPin } from "lucide-react";
import { getImageUrl } from "@/lib/image-helper";
import { VerifiedBadge } from "@/components/ui-kit";
import { NearbyChefAlert } from "@/components/nearby-chef-alert";
import { KitchenAvailability } from "@/components/market/kitchen-availability";

export function ChefDirectory() {
  const { nearby: chefs, isLoading, isError, refetch, foodAvailabilityKnown, hasAvailableFood } = useNearbyChefs();

  return (
    <section aria-labelledby="chef-directory-title" className="my-8 rounded-2xl bg-secondary/60 border border-border p-5 md:p-6">
      <h2 id="chef-directory-title" className="font-serif text-2xl font-bold">Meet our chefs</h2>
      <p className="text-sm text-muted-foreground mt-1 mb-5">Chefs within {NEARBY_RADIUS_KM} km, nearest first. Some kitchens may still be preparing their first menu.</p>
      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading chefs…</p>
      ) : isError ? (
        <div role="alert" className="text-sm">
          <p>We couldn’t load the chefs right now.</p>
          <button type="button" onClick={() => void refetch()} className="mt-2 text-primary font-semibold underline">Try again</button>
        </div>
      ) : !chefs?.length ? (
        <div>
          <p className="text-sm text-muted-foreground">No chefs with a listed location were found nearby. Try changing your location or request an alert below.</p>
          <NearbyChefAlert />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {chefs.map((chef) => (
            <Link key={chef.id} href={`/chef/${chef.id}`} data-testid={`chef-card-${chef.id}`}
              className="flex items-center gap-3 min-w-0 rounded-xl bg-card border border-border p-4 hover:shadow-md transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              {chef.avatarImage ? (
                <img src={getImageUrl(chef.avatarImage)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="h-14 w-14 shrink-0 rounded-full bg-secondary text-primary grid place-items-center"><ChefHat aria-hidden="true" className="h-6 w-6" /></span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-semibold truncate">{chef.name}</h3>
                  {chef.verified && <VerifiedBadge label="" />}
                </div>
                <p className="text-sm text-muted-foreground truncate">{chef.tagline || "Home cooking from your community"}</p>
                {chef.pickupArea && <p className="flex items-center gap-1 text-xs text-muted-foreground mt-1"><MapPin aria-hidden="true" className="h-3 w-3 shrink-0" /><span className="truncate">{chef.pickupArea}</span></p>}
                <span className="block mt-1.5"><KitchenAvailability chefId={chef.id} compact /></span>
                <span className="text-xs text-primary font-semibold mt-2 inline-block">{formatDistance(chef.distance)} · View kitchen</span>
              </div>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
            </Link>
          ))}
        </div>
      )}
      {!!chefs.length && foodAvailabilityKnown && !hasAvailableFood && (
        <div className="mt-4">
          <p className="text-sm text-muted-foreground">Nearby kitchens don’t have any food available right now.</p>
          <NearbyChefAlert />
        </div>
      )}
    </section>
  );
}
