import React, { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { getListMarketReviewsQueryKey, useListMarketReviews, useReplyMarketReview, useReportMarketReview, type MarketReview } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Empty, ErrorBox, Field, H, P, Skeleton, TestBanner } from '@/components/kit';
import { errorText } from '@/lib/market';

export default function ChefReviews() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const params = { role: 'chef', limit: 20, cursor: cursors[cursors.length - 1] };
  const q = useListMarketReviews(params, { query: { queryKey: getListMarketReviewsQueryKey(params), refetchInterval: 30_000, refetchOnMount: 'always' } });
  return <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}>
    <TestBanner title="Test order reviews" body="Feedback from test orders is separate from public ratings." />
    {q.isLoading ? <Skeleton h={180} /> : q.isError ? <ErrorBox message="Couldn't load reviews." onRetry={() => void q.refetch()} />
      : q.data?.items.length ? q.data.items.map(r => <ReviewCard key={r.id} review={r} />)
        : <Empty icon="message-square" title="No reviews yet" body="Reviews from completed test orders appear here." />}
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {cursors.length > 1 ? <Btn label="Previous" variant="outline" onPress={() => setCursors(p => p.slice(0, -1))} /> : null}
      {q.data?.nextCursor ? <Btn label="More reviews" variant="outline" onPress={() => setCursors(p => [...p, q.data!.nextCursor!])} /> : null}
    </View>
  </KeyboardAwareScrollViewCompat>;
}

function ReviewCard({ review: r }: { review: MarketReview }) {
  const qc = useQueryClient();
  const reply = useReplyMarketReview();
  const report = useReportMarketReview();
  const [draft, setDraft] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const busy = reply.isPending || report.isPending;
  const submit = async (kind: 'reply' | 'report') => {
    setError(''); setMessage('');
    try {
      if (kind === 'reply') {
        const response = (draft ?? r.response).trim();
        if (!response) return setError('Write a response before saving.');
        await reply.mutateAsync({ id: r.id, data: { response } });
        setDraft(null); setMessage('Response saved.');
      } else {
        if (reason.trim().length < 3) return setError('Describe why you are reporting this review (at least 3 characters).');
        await report.mutateAsync({ id: r.id, data: { reason: reason.trim() } });
        setReason(''); setReporting(false); setMessage('Report sent for review.');
      }
      await qc.invalidateQueries({ queryKey: getListMarketReviewsQueryKey() });
    } catch (e) { setError(errorText(e, 'Could not save. Please try again.')); }
  };
  return <Card>
    <H size={16}>{r.customerName} · {r.rating}/5</H><P muted size={12}>Order #{r.orderId}{r.hidden ? ' · Hidden by moderation' : ''}</P>
    <P>{r.comment || 'No written comment.'}</P>
    <Field label="Your response" value={draft ?? r.response} onChangeText={setDraft} multiline maxLength={1000} />
    <Btn label={r.response ? 'Update response' : 'Send response'} disabled={busy} loading={reply.isPending} onPress={() => void submit('reply')} />
    {r.reportReason ? <P muted>Reported: {r.reportReason}</P> : null}
    <Btn label={reporting ? 'Cancel report' : 'Report review'} variant="ghost" disabled={busy} onPress={() => setReporting(v => !v)} />
    {reporting ? <><Field label="Report reason" value={reason} onChangeText={setReason} multiline maxLength={500} /><Btn label="Send report" disabled={busy} loading={report.isPending} onPress={() => void submit('report')} /></> : null}
    {error ? <ErrorBox message={error} /> : null}{message ? <P>{message}</P> : null}
  </Card>;
}
