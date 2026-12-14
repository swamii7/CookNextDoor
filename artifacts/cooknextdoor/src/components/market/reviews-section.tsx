import { useInfiniteQuery } from "@tanstack/react-query";
import { Star, Loader2, MessageSquareReply } from "lucide-react";
import { listPublicReviews, type PublicReview } from "@workspace/api-client-react";
import { StarRating } from "@/components/ui-kit";

const FIRST_PAGE = 3;
const MORE_PAGE = 10;
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} aria-hidden="true" className={`w-3.5 h-3.5 ${n <= value ? "fill-current" : ""}`} style={{ color: n <= value ? "var(--color-cnd-gold)" : "var(--color-cnd-line)" }} />
      ))}
    </span>
  );
}

function ReviewItem({ review, showDishes }: { review: PublicReview; showDishes: boolean }) {
  const date = new Date(review.createdAt);
  return (
    <li className="py-4 first:pt-0" data-testid={`review-${review.id}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Stars value={review.rating} />
        <span className="font-semibold text-cnd-ink">{review.reviewerName}</span>
        {!Number.isNaN(date.getTime()) && <span className="text-xs text-muted-foreground">· {dateFmt.format(date)}</span>}
      </div>
      {showDishes && review.dishNames.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground break-words">Ordered: {review.dishNames.join(", ")}</p>
      )}
      <p className="mt-1.5 text-sm leading-relaxed text-cnd-ink whitespace-pre-line break-words">{review.comment}</p>
      {review.reply && (
        <div className="mt-2 rounded-xl bg-cnd-pistachio/50 px-3 py-2 text-sm">
          <p className="flex items-center gap-1.5 text-xs font-bold text-cnd-olive"><MessageSquareReply className="w-3.5 h-3.5" aria-hidden="true" />Reply from the cook</p>
          <p className="mt-0.5 text-cnd-ink whitespace-pre-line break-words">{review.reply}</p>
        </div>
      )}
    </li>
  );
}

/**
 * "Ratings & reviews" for a kitchen or a dish. The average/count come from the existing
 * kitchen/dish record; the list shows only real, visible written reviews from the public API.
 */
export function ReviewsSection({ subject, id, rating, ratingCount }: { subject: "kitchen" | "dish"; id: number; rating: number; ratingCount: number }) {
  const query = useInfiniteQuery({
    queryKey: ["public-reviews", subject, id],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => listPublicReviews(
      { ...(subject === "kitchen" ? { kitchenId: id } : { dishId: id }), limit: pageParam ? MORE_PAGE : FIRST_PAGE, ...(pageParam ? { cursor: pageParam } : {}) },
      { signal },
    ),
    getNextPageParam: last => last.nextCursor ?? undefined,
    enabled: id > 0,
    staleTime: 60_000,
  });
  const reviews = query.data?.pages.flatMap(p => p.items) ?? [];

  return (
    <section aria-labelledby={`reviews-${subject}-heading`} className="mb-6" data-testid={`section-reviews-${subject}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 id={`reviews-${subject}-heading`} className="font-serif text-xl font-bold">Ratings &amp; reviews</h2>
        {/* Never pair "Be the first…" with a visible list of reviews. */}
        {(ratingCount > 0 || (!query.isLoading && reviews.length === 0)) && <StarRating value={rating} count={ratingCount} subject={subject} />}
      </div>
      {query.isLoading ? (
        <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />Loading reviews…</p>
      ) : query.isError && !reviews.length ? (
        <p role="alert" className="text-sm text-muted-foreground">
          Reviews couldn't load. <button type="button" className="font-semibold underline" onClick={() => void query.refetch()}>Try again</button>
        </p>
      ) : reviews.length === 0 ? (
        ratingCount > 0 ? <p className="text-sm text-muted-foreground" data-testid="text-no-written-reviews">No written reviews yet.</p> : null
      ) : (
        <>
          <ul className="divide-y divide-cnd-line">
            {reviews.map(r => <ReviewItem key={r.id} review={r} showDishes={subject === "kitchen"} />)}
          </ul>
          {query.hasNextPage && (
            <button type="button" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-cnd-pistachio disabled:opacity-60"
              data-testid={`button-more-reviews-${subject}`}>
              {query.isFetchingNextPage && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {query.data && query.data.pages.length > 1 ? "Show more reviews" : "See all reviews"}
            </button>
          )}
          {query.isError && reviews.length > 0 && <p role="alert" className="mt-2 text-sm text-destructive">More reviews couldn't load. Try again.</p>}
        </>
      )}
    </section>
  );
}
