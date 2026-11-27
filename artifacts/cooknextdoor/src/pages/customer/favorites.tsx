import { Link } from "wouter";
import { useQueries } from "@tanstack/react-query";
import { getGetDishQueryOptions } from "@workspace/api-client-react";
import { Heart } from "lucide-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { FavoriteButton, useFavorites } from "@/components/market/favorite-button";
import { getImageUrl } from "@/lib/image-helper";
import { priceOf } from "@/lib/money";
import { useMarketUser } from "@/lib/market";
import { PageNavigation } from "@/hooks/use-cursor-page";

export default function FavoritesPage() {
  const { isLoaded, ready } = useMarketUser();
  const fav = useFavorites();
  const ids = (fav.data ?? []).map((f) => f.dishId);
  const dishes = useQueries({ queries: ids.map((id) => getGetDishQueryOptions(id)) });

  return (
    <CustomerLayout active="account" width="medium">
      <TopBar title="Favourites" backTo="/account" />
      <div className="p-5 pb-24">
        {isLoaded && !ready ? <p className="text-center py-16"><Link href="/sign-in" className="text-primary font-bold underline">Sign in</Link> to see saved dishes.</p>
          : fav.isLoading ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <div key={i} className="h-56 rounded-2xl bg-muted animate-pulse" />)}</div>
          : fav.isError ? <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">Couldn't load favourites. <button className="underline font-semibold" onClick={() => void fav.refetch()}>Retry</button></p>
          : ids.length === 0 ? (
            <div className="text-center py-16" data-testid="empty-favorites">
              <Heart className="w-10 h-10 mx-auto text-primary mb-3" />
              <h1 className="font-serif text-2xl font-bold mb-2">No favourites yet</h1>
              <p className="text-muted-foreground mb-5">Tap the heart on any dish to keep it here.</p>
              <Link href="/" className="inline-block px-5 py-3 rounded-xl bg-primary text-primary-foreground font-bold">Discover dishes</Link>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ids.map((id, i) => {
                const r = dishes[i];
                const d = r?.data;
                if (r?.isLoading) return <div key={id} className="h-56 rounded-2xl bg-muted animate-pulse" />;
                if (!d) return (
                  <div key={id} className="rounded-2xl border border-dashed border-border p-4 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">This dish is no longer listed.</span><FavoriteButton dishId={id} />
                  </div>
                );
                return (
                  <article key={id} className="bg-card rounded-2xl border border-border overflow-hidden" data-testid={`card-favorite-${id}`}>
                    <Link href={`/dish/${id}`}><img src={getImageUrl(d.image)} alt={d.name} className="w-full h-36 object-cover" /></Link>
                    <div className="p-4 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/dish/${id}`} className="font-serif font-bold block truncate">{d.name}</Link>
                        <Link href={`/chef/${d.chefId}`} className="text-xs text-muted-foreground hover:underline">{d.chefKitchenName || d.chefName}</Link>
                        <p className="text-sm font-bold text-primary mt-1">{priceOf(d, d.price)} {d.quantityAvailable <= 0 && <span className="text-xs text-destructive font-semibold ml-1">Sold out</span>}</p>
                      </div>
                      <FavoriteButton dishId={id} />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        {ready&&<PageNavigation paging={fav.paging} nextCursor={fav.nextCursor} busy={fav.isFetching}/>}
      </div>
    </CustomerLayout>
  );
}
