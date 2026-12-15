import React from 'react';
import { Linking, Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { usePushDenied } from '@/lib/push';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import { getListNotificationsQueryKey, useListNotifications, useMarkNotificationsRead, type Notification } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Empty, ErrorBox, Skeleton } from '@/components/kit';
import { errorText, istDateTime } from '@/lib/market';
import { notificationRoute as nativeRouteFor } from '@/lib/notificationRoute';

export default function NotificationsScreen() {
  const c = useColors();
  const pushDenied = usePushDenied();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { isSignedIn, isLoaded, userId } = useAuth();
  const queryKey = [...getListNotificationsQueryKey(), userId];
  const q = useListNotifications({ query: { queryKey, enabled: !!isSignedIn, refetchInterval: 30_000 } });
  const mark = useMarkNotificationsRead();

  if (isLoaded && !isSignedIn) return <Empty icon="lock" title="Sign in to see notifications" action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} />;

  const markAll = (then?: () => void) => mark.mutate(undefined, {
    onSuccess: () => {
      qc.setQueryData(queryKey, (old: typeof q.data) => old ? { notifications: old.notifications.map((n) => ({ ...n, unread: false })), unreadCount: 0 } : old);
      void qc.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      then?.();
    },
    onError: (e) => Alert.alert("Couldn't mark as read", errorText(e)),
  });
  const open = (n: Notification) => {
    const to = nativeRouteFor(n.link);
    const go = () => { if (to) router.push(to as never); else if (n.link) Alert.alert(n.title, 'This update has no screen in the app. Details are shown above.'); };
    // The API only supports marking all read; mirror the website by doing so when one is opened.
    if (n.unread) markAll(); go();
  };

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      data={q.data?.notifications ?? []}
      keyExtractor={(n) => String(n.id)}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}
      ListHeaderComponent={<>
        {pushDenied && <View testID="push-off" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 14, marginBottom: 12, backgroundColor: c.secondary }}>
          <Feather name="bell-off" size={16} color={c.primary} />
          <Text style={{ flex: 1, color: c.foreground, fontFamily: 'Inter_500Medium' }}>Push notifications are off</Text>
          <Pressable accessibilityRole="button" testID="push-open-settings" style={{ paddingVertical: 14 }} onPress={async () => {
            try { await Linking.openSettings(); } catch { Alert.alert('Open Settings', 'Allow notifications for Cook Next Door in your phone settings.'); }
          }}><Text style={{ color: c.primary, fontFamily: 'Inter_600SemiBold' }}>Open settings</Text></Pressable>
        </View>}
        {(q.data?.unreadCount ?? 0) > 0 ? <Btn label={`Mark all ${q.data?.unreadCount} read`} variant="outline" icon="check" onPress={() => markAll()} loading={mark.isPending} testID="button-mark-all-read" style={{ marginBottom: 12 }} /> : null}
      </>}
      ListEmptyComponent={q.isLoading ? <><Skeleton h={70} /><Skeleton h={70} /></> : q.isError ? <ErrorBox message="Couldn't load notifications." onRetry={() => void q.refetch()} /> : <Empty icon="bell-off" title="All caught up" body="Order updates and kitchen alerts appear here." />}
      renderItem={({ item: n }) => {
        const to = nativeRouteFor(n.link);
        return (
          <Pressable onPress={() => open(n)} testID={`notification-${n.id}`} style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: n.unread ? c.secondary : c.card, marginBottom: 10 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: n.unread ? c.primary : 'transparent' }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 15, color: c.foreground }}>{n.title}</Text>
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 14, color: c.mutedForeground, marginTop: 2 }}>{n.body}</Text>
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: c.mutedForeground, marginTop: 6 }}>{istDateTime(n.createdAt)}</Text>
            </View>
            {to ? <Feather name="chevron-right" size={18} color={c.mutedForeground} /> : null}
          </Pressable>
        );
      }}
    />
  );
}
