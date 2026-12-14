import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking } from 'react-native';
import { SUPPORT_EMAIL } from '@/lib/parity';
import { useQueryClient } from '@tanstack/react-query';
import { useListSupportCases, getListSupportCasesQueryKey, useCreateSupportCase, useReplySupportCase, type SupportCase } from '@workspace/api-client-react';
import { CustomerGate, CustomerScreen } from '@/components/CustomerScreen';
import { Btn, Card, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { errorText, istDateTime } from '@/lib/market';

export default function Support() { return <CustomerGate><SupportContent /></CustomerGate>; }
function SupportContent() {
  const { userId } = useAuth();
  const preset = useLocalSearchParams<{ orderId?: string; subject?: string }>();
  const [orderId, setOrderId] = useState(preset.orderId ?? '');
  const [subject, setSubject] = useState((preset.subject ?? '').slice(0, 120));
  const [message, setMessage] = useState('');
  const [err, setErr] = useState('');
  const [pages, setPages] = useState<(string | undefined)[]>([undefined]);
  const params = { cursor: pages[pages.length - 1] };
  const q = useListSupportCases(params, { query: { queryKey: [...getListSupportCasesQueryKey(params), userId], refetchInterval: 60_000 } });
  const create = useCreateSupportCase();
  const qc = useQueryClient();
  const refresh = () => { void qc.invalidateQueries({ queryKey: getListSupportCasesQueryKey() }); };
  return <CustomerScreen><H>Customer care</H><P muted>Open a case about a test order or your account. Replies appear here.</P>
    <Btn label={`Email ${SUPPORT_EMAIL}`} variant="ghost" onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}${preset.orderId ? `?subject=${encodeURIComponent(`Order #${preset.orderId}`)}` : ''}`)} />
    <Card><Field label="Test order number (optional)" value={orderId} onChangeText={setOrderId} keyboardType="number-pad" />
      <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={120} />
      <Field label="What happened?" value={message} onChangeText={setMessage} maxLength={2000} multiline />
      {err ? <ErrorBox message={err} /> : null}
      <Btn label="Submit case" loading={create.isPending} onPress={() => {
        if (subject.trim().length < 3 || message.trim().length < 3) return setErr('Add a subject and message of at least 3 characters.');
        if (orderId && (!/^[1-9]\d*$/.test(orderId) || !Number.isSafeInteger(Number(orderId)))) return setErr('Enter a valid test order number.');
        create.mutate({ data: { subject: subject.trim(), message: message.trim(), orderId: orderId ? Number(orderId) : null } }, {
          onSuccess: () => { setSubject(''); setMessage(''); setErr(''); setPages([undefined]); refresh(); },
          onError: e => setErr(errorText(e)),
        });
      }} />
    </Card><H size={19}>Your cases</H>
    {q.isLoading ? <Skeleton /> : q.isError ? <ErrorBox message={errorText(q.error)} onRetry={() => void q.refetch()} /> : q.data?.items.length ? q.data.items.map(c => <Case key={c.id} c={c} refresh={refresh} />) : <P>No cases on this page.</P>}
    {pages.length > 1 ? <Btn label="Previous page" disabled={q.isFetching} variant="outline" onPress={() => setPages(p => p.slice(0, -1))} /> : null}
    {q.data?.nextCursor ? <Btn label="Next page" disabled={q.isFetching} onPress={() => setPages(p => [...p, q.data!.nextCursor!])} /> : null}
  </CustomerScreen>;
}
function Case({ c, refresh }: { c: SupportCase; refresh: () => void }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const reply = useReplySupportCase();
  return <Card><H size={17}>{c.subject}</H><P muted>Case #{c.id} · {c.status.replace('_', ' ')}{c.orderId ? ` · Test order #${c.orderId}` : ''}</P>
    {c.orderId ? <Btn label="Open test order" variant="ghost" onPress={() => router.push(`/order/${c.orderId}` as never)} /> : null}
    {c.messages.map((m, i) => <Card key={i} tone="muted"><P bold size={12}>{m.author} · {istDateTime(m.at)}</P><P>{m.message}</P></Card>)}
    <Field label={c.status === 'resolved' ? 'Reply to reopen' : 'Reply'} value={text} onChangeText={setText} maxLength={2000} multiline />
    {err ? <ErrorBox message={err} /> : null}
    <Btn label="Send reply" loading={reply.isPending} disabled={!text.trim()} onPress={() => reply.mutate({ id: c.id, data: { status: c.status === 'in_progress' ? 'in_progress' : 'open', message: text.trim() } }, { onSuccess: () => { setText(''); setErr(''); refresh(); }, onError: e => setErr(errorText(e)) })} />
  </Card>;
}
