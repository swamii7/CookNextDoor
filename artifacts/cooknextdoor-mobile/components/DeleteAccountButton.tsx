import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, ActivityIndicator } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { deleteMyAccount } from '@workspace/api-client-react';
import { useClerk } from '@/lib/auth';
import { useColors } from '@/hooks/useColors';

const TITLE = 'Delete your account?';
const BODY = 'This permanently deletes your account, profile, saved places, favourites, reviews, Community posts and notifications. Past orders stay with the kitchen without your name or phone number. This can’t be undone.';

function confirm(): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${TITLE}\n\n${BODY}`));
  return new Promise(resolve => Alert.alert(TITLE, BODY, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: 'Delete account', style: 'destructive', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));
}
function notify(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`); else Alert.alert(title, msg);
}

export function DeleteAccountButton() {
  const colors = useColors();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const onPress = async () => {
    if (busy || !(await confirm())) return;
    setBusy(true);
    try {
      await deleteMyAccount();
    } catch (e) {
      const err = e as { data?: { error?: string } } | null;
      notify('Account not deleted', err?.data?.error ?? 'We couldn’t delete your account. Check your connection and try again.');
      setBusy(false);
      return;
    }
    // The sign-in account is already gone, so a failed sign-out only clears local state.
    try { await signOut(); } catch { /* session already revoked */ }
    queryClient.clear();
    notify('Account deleted', 'Your Cook Next Door account and personal data have been deleted.');
  };
  return (
    <Pressable onPress={onPress} disabled={busy} style={s.btn} testID="button-delete-account" accessibilityRole="button">
      {busy ? <ActivityIndicator color={colors.destructive} /> : <Text style={[s.text, { color: colors.destructive }]}>Delete account</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center', height: 48, marginTop: 8 },
  text: { fontSize: 15, fontFamily: 'Inter_600SemiBold', textDecorationLine: 'underline' },
});
