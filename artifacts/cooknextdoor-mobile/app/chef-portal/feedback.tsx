import React, { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { getListMarketReviewsQueryKey, useListMarketReviews, useReplyMarketReview, useReportMarketReview, type MarketReview } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Card, Empty, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { errorText, istDateTime } from '@/lib/market';

export default function ChefFeedback() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [prev, setPrev] = useState<(string | undefined)[]>([]);
  const p = { role: 'chef', limit: 20, ...(cursor ? { cursor } : {}) };
  const q = useListMarketReviews(p, { query: { queryKey: getListMarketReviewsQueryKey(p) } });
  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      data={q.data?.items ?? []}
      keyExtractor={(r) => String(r.id)}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ marginBottom: 10 }}><H size={22}>Customer ratings</H><P muted size={13}>Ratings come from completed test orders. Reply publicly or report abuse to moderators.</P></View>}
      ListEmptyComponent={q.isLoading ? <><Skeleton h={160} /><Skeleton h={160} /></> : q.isError ? <ErrorBox message="Couldn't load reviews." onRetry={() => void q.refetch()} /> : <Empty icon="star" title="No ratings yet" body="Completed orders can be rated by customers." />}
      renderItem={({ item }) => <ReviewCard r={item} />}
      ListFooterComponent={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {prev.length ? <Btn label="Newer" variant="outline" style={{ flex: 1 }} onPress={() => { const n = [...prev]; setCursor(n.pop()); setPrev(n); }} /> : null}
          {q.data?.nextCursor ? <Btn label="Older" variant="outline" style={{ flex: 1 }} onPress={() => { setPrev([...prev, cursor]); setCursor(q.data?.nextCursor ?? undefined); }} /> : null}
        </View>
      }
    />
  );
}

function ReviewCard({ r }: { r: MarketReview }) {
  const c = useColors();
  const qc = useQueryClient();
  const reply = useReplyMarketReview();
  const report = useReportMarketReview();
  const [text, setText] = useState(r.response);
  const [why, setWhy] = useState('');
  const [reporting, setReporting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const done = () => void qc.invalidateQueries({ queryKey: getListMarketReviewsQueryKey() });
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><P bold>{r.customerName}</P><P muted size={12}>Test order #{r.orderId} · {istDateTime(r.createdAt)}</P></View>
        <View style={{ flexDirection: 'row' }} accessibilityLabel={`${r.rating} of 5`}>
          {[1, 2, 3, 4, 5].map((i) => <Feather key={i} name="star" size={14} color={i <= r.rating ? c.accent : c.border} />)}
        </View>
      </View>
      {r.comment ? <P>{r.comment}</P> : null}
      {r.hidden ? <P bold size={12}>Hidden by moderation</P> : null}
      {r.reportReason ? <P muted size={12}>Reported: {r.reportReason}</P> : null}
      <View style={{ height: 8 }} />
      <Field label="Public reply" value={text} onChangeText={setText} maxLength={1000} multiline testID={`input-reply-${r.id}`} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label={r.response ? 'Update reply' : 'Reply'} variant="olive" disabled={!text.trim() || text === r.response} loading={reply.isPending} style={{ flex: 1 }} testID={`button-reply-${r.id}`}
          onPress={() => { setErr(''); reply.mutate({ id: r.id, data: { response: text.trim() } }, { onSuccess: () => { done(); setMsg('Reply saved.'); }, onError: (e) => setErr(errorText(e, 'Reply failed.')) }); }} />
        {!r.reportReason ? <Btn label="Report" icon="flag" variant="outline" onPress={() => setReporting(!reporting)} testID={`button-report-${r.id}`} /> : null}
      </View>
      {reporting ? (
        <View style={{ marginTop: 8 }}>
          <Field label="What is inappropriate?" value={why} onChangeText={setWhy} maxLength={500} testID={`input-report-${r.id}`} />
          <Btn label="Send to moderators" variant="danger" disabled={why.trim().length < 3} loading={report.isPending} testID={`button-submit-report-${r.id}`}
            onPress={() => report.mutate({ id: r.id, data: { reason: why.trim() } }, { onSuccess: () => { setReporting(false); done(); setMsg('Sent to moderators.'); }, onError: (e) => setErr(errorText(e, 'Report failed.')) })} />
        </View>
      ) : null}
      {err ? <ErrorBox message={err} /> : null}
      {msg ? <P bold size={13}>{msg}</P> : null}
    </Card>
  );
}
