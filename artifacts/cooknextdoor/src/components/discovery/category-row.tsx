import type { Dish } from "@workspace/api-client-react";
import { DISH_CATEGORIES, dishCategoryOf } from "@/lib/dish-category";
import { getImageUrl } from "@/lib/image-helper";
import { hasRealPhoto } from "@/lib/search-suggestions";
import { Utensils } from "lucide-react";

/**
 * "What's on your mind?" — one round tile per category that has at least one orderable dish nearby.
 * The photo is a real photo of one of those dishes (best rated first); categories with no photo show an icon.
 */
export function CategoryRow({ orderable, category, setCategory }: { orderable: Dish[]; category: string; setCategory: (c: string) => void }) {
  const tiles = DISH_CATEGORIES.map(cat => {
    const list = orderable.filter(d => dishCategoryOf(d) === cat);
    const photo = [...list].filter(d => hasRealPhoto(d.image))
      .sort((a, b) => (b.ratingCount > 0 ? b.rating : -1) - (a.ratingCount > 0 ? a.rating : -1))[0];
    return { cat, count: list.length, photo };
  }).filter(t => t.count > 0);
  if (!tiles.length) return null;
  return (
    <section aria-labelledby="whats-on-your-mind" className="mb-5" data-testid="category-row">
      <h2 id="whats-on-your-mind" className="font-serif text-xl font-bold mb-3">What's on your mind?</h2>
      <div className="flex gap-4 overflow-x-auto cnd-scroll pb-2 -mx-5 px-5 md:mx-0 md:px-0">
        {tiles.map(t => {
          const active = category === t.cat;
          return (
            <button key={t.cat} type="button" onClick={() => setCategory(active ? "" : t.cat)} aria-pressed={active}
              data-testid={`category-tile-${t.cat.toLowerCase().replace(/\s+/g, "-")}`}
              className="group shrink-0 w-[76px] flex flex-col items-center gap-1.5 text-center">
              <span className={`relative h-[72px] w-[72px] overflow-hidden rounded-full border-2 transition-colors ${active ? "border-cnd-olive ring-2 ring-cnd-olive/30" : "border-transparent group-hover:border-cnd-gold"}`}>
                {t.photo
                  ? <img src={getImageUrl(t.photo.image)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  : <span className="flex h-full w-full items-center justify-center bg-secondary"><Utensils className="w-6 h-6 text-muted-foreground" aria-hidden="true" /></span>}
              </span>
              <span className={`text-xs leading-tight ${active ? "font-bold text-cnd-olive" : "font-semibold"}`}>{t.cat}</span>
              <span className="sr-only">{t.count} {t.count === 1 ? "dish" : "dishes"}{active ? ", selected. Tap again to clear." : ""}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
