import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import { getGetMarketProfileQueryKey, useGetMarketProfile, useSaveMarketProfile, type MarketProfile } from '@workspace/api-client-react';
import { CustomerGate, CustomerScreen } from '@/components/CustomerScreen';
import { Btn, Card, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { errorText } from '@/lib/market';
import { EMAIL_ERROR, isEmailOrBlank, normalizePhoneE164, PHONE_ERROR } from '@/lib/parity';
import { router } from 'expo-router';

export default function Profile() { return <CustomerGate><ProfileContent /></CustomerGate>; }
function ProfileContent() {
  const { userId } = useAuth();
  const key = [...getGetMarketProfileQueryKey(), userId];
  const q = useGetMarketProfile({ query: { queryKey: key } });
  return <CustomerScreen><H>Contact details</H><P muted>Your name and mobile are shared with the cook when you place an order. Your email isn’t shared, and it doesn’t change how you sign in.</P>
    <Btn label="Manage saved places" variant="ghost" onPress={() => router.push('/addresses' as never)} />
    {q.isLoading ? <Skeleton /> : q.isError ? <ErrorBox message={errorText(q.error)} onRetry={() => void q.refetch()} /> : q.data ? <ProfileForm initial={q.data} /> : null}
  </CustomerScreen>;
}
function ProfileForm({ initial }: { initial: MarketProfile }) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [email, setEmail] = useState(initial.email ?? '');
  const [message, setMessage] = useState('');
  const save = useSaveMarketProfile();
  const qc = useQueryClient();
  return <Card><Field label="Name" value={name} onChangeText={setName} maxLength={80} testID="input-profile-name" />
    <Field label="Mobile" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={30} testID="input-profile-phone" />
    <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} testID="input-profile-email" />
    {message ? <P>{message}</P> : null}
    <Btn label="Save details" loading={save.isPending} testID="button-save-profile" onPress={() => {
      const normalized = normalizePhoneE164(phone);
      if (!name.trim()) return setMessage('Enter your name.');
      if (!normalized) return setMessage(PHONE_ERROR);
      if (!isEmailOrBlank(email)) return setMessage(EMAIL_ERROR);
      save.mutate({ data: { name: name.trim(), phone: normalized, email: email.trim() } }, {
        onSuccess: () => { void qc.invalidateQueries({ queryKey: getGetMarketProfileQueryKey() }); setMessage('Contact details saved.'); },
        onError: e => setMessage(errorText(e)),
      });
    }} />
  </Card>;
}
