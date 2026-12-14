import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { FontAwesome, Feather } from '@expo/vector-icons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listPublicReviews, type PublicReview } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';

const FIRST_PAGE = 3;
const MORE_PAGE = 10;
const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function Stars({ value, size = 13 }: { value: number; size?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessible accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <FontAwesome key={n} name={n <= value ? 'star' : 'star-o'} size={size} color={n <= value ? c.accent : c.border} />)}
    </View>
  );
}

function ReviewRow({ r, showDishes }: { r: PublicReview; showDishes: boolean }) {
  const c = useColors();
  const d = new Date(r.createdAt);
  return (
    <View style={[st.item, { borderColor: c.border }]} testID={`review-${r.id}`}>
      <View style={st.itemHead}>
        <Stars value={r.rating} />
        <Text style={[st.name, { color: c.foreground }]} numberOfLines={1}>{r.reviewerName}</Text>
        {!Number.isNaN(d.getTime()) ? <Text style={[st.small, { color: c.mutedForeground }]}>· {dateFmt.format(d)}</Text> : null}
      </View>
      {showDishes && r.dishNames.length ? <Text style={[st.small, { color: c.mutedForeground, marginTop: 4 }]}>Ordered: {r.dishNames.join(', ')}</Text> : null}
      <Text style={[st.body, { color: c.foreground }]}>{r.comment}</Text>
      {r.reply ? (
        <View style={[st.reply, { backgroundColor: c.secondary }]}>
          <Text style={[st.replyLabel, { color: c.heading }]}>Reply from the cook</Text>
          <Text style={[st.body, { color: c.foreground, marginTop: 2 }]}>{r.reply}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** "Ratings & reviews": average/count from the kitchen or dish record; list shows only real, visible written reviews. */
export function ReviewsSection({ subject, id, rating, ratingCount }: { subject: 'kitchen' | 'dish'; id: number; rating: number; ratingCount: number }) {
  const c = useColors();
  const q = useInfiniteQuery({
    queryKey: ['public-reviews', subject, id],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => listPublicReviews(
      { ...(subject === 'kitchen' ? { kitchenId: id } : { dishId: id }), limit: pageParam ? MORE_PAGE : FIRST_PAGE, ...(pageParam ? { cursor: pageParam } : {}) },
      { signal },
    ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: id > 0,
    staleTime: 60_000,
  });
  const reviews = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={st.wrap} testID={`section-reviews-${subject}`}>
      <Text style={[st.title, { color: c.heading }]}>Ratings & reviews</Text>
      <View style={st.summary}>
        {ratingCount > 0 ? (
          <>
            <FontAwesome name="star" size={16} color={c.accent} />
            <Text style={[st.avg, { color: c.foreground }]}>{rating.toFixed(1)}</Text>
            <Text style={[st.small, { color: c.mutedForeground }]}>{ratingCount} {ratingCount === 1 ? 'rating' : 'ratings'}</Text>
          </>
        ) : !q.isLoading && reviews.length === 0 ? <Text style={[st.small, { color: c.mutedForeground, fontSize: 14 }]}>Be the first to rate this {subject}</Text> : null}
      </View>
      {q.isLoading ? <ActivityIndicator color={c.primary} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        : q.isError && !reviews.length ? (
          <Pressable onPress={() => void q.refetch()} accessibilityRole="button" style={{ marginTop: 8 }}>
            <Text style={[st.small, { color: c.mutedForeground, fontSize: 14 }]}>Reviews couldn't load. <Text style={{ color: c.primary, fontFamily: 'Inter_700Bold' }}>Try again</Text></Text>
          </Pressable>
        ) : reviews.length === 0 ? (
          ratingCount > 0 ? <Text style={[st.small, { color: c.mutedForeground, fontSize: 14, marginTop: 8 }]} testID="text-no-written-reviews">No written reviews yet.</Text> : null
        ) : (
          <View style={{ marginTop: 4 }}>
            {reviews.map((r) => <ReviewRow key={r.id} r={r} showDishes={subject === 'kitchen'} />)}
            {q.hasNextPage ? (
              <Pressable onPress={() => void q.fetchNextPage()} disabled={q.isFetchingNextPage} accessibilityRole="button" testID={`button-more-reviews-${subject}`}
                style={[st.more, { borderColor: c.border, backgroundColor: c.card, opacity: q.isFetchingNextPage ? 0.6 : 1 }]}>
                {q.isFetchingNextPage ? <ActivityIndicator size="small" color={c.primary} /> : <Feather name="chevron-down" size={15} color={c.foreground} />}
                <Text style={[st.moreText, { color: c.foreground }]}>{q.data && q.data.pages.length > 1 ? 'Show more reviews' : 'See all reviews'}</Text>
              </Pressable>
            ) : null}
            {q.isError ? <Text style={[st.small, { color: c.destructive, marginTop: 6 }]}>More reviews couldn't load. Try again.</Text> : null}
          </View>
        )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { paddingHorizontal: 20, marginTop: 24 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  avg: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  small: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  item: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  itemHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  name: { fontFamily: 'Inter_600SemiBold', fontSize: 14, flexShrink: 1 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, marginTop: 6 },
  reply: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginTop: 8 },
  replyLabel: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1 },
  moreText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
