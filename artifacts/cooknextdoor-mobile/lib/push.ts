import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import type { DevicePushToken, NotificationResponse } from 'expo-notifications';
import { router, useRootNavigationState } from 'expo-router';
import { removeAppPushToken, getListNotificationsQueryKey, registerAppPushToken } from '@workspace/api-client-react';
import { notificationRoute } from './notificationRoute';

const supported = (Platform.OS === 'android' || Platform.OS === 'ios') && Device.isDevice && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
const warned = () => console.warn('[push] Notifications unavailable. Check permissions, connectivity and native push configuration.');
const TOKEN = 'cnd:push:token';
const ASKED = 'cnd:push:asked';
const listeners = new Set<() => void>();
let denied = false;
function setDenied(value: boolean) {
  denied = value;
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function usePushDenied() {
  return useSyncExternalStore(subscribe, () => denied, () => false);
}

// Keep unsupported native modules out of web and Expo Go initialization.
function loadNotifications() {
  if (!supported) return null;
  try {
    const api = require('expo-notifications') as typeof import('expo-notifications');
    api.setNotificationHandler({ handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }) });
    return api;
  } catch { warned(); return null; }
}
const Notifications = loadNotifications();
let currentOwner: string | null = null;
let token: string | null = null;
let writes = Promise.resolve();

// Serialize token writes so an in-flight registration cannot overtake sign-out.
function enqueue(work: (signal: AbortSignal) => Promise<void>) {
  writes = writes.then(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try { await work(controller.signal); } catch { warned(); } finally { clearTimeout(timeout); }
  });
  return writes;
}
async function removeToken(signal: AbortSignal) {
  const saved = token ?? await AsyncStorage.getItem(TOKEN);
  if (!saved) return;
  await removeAppPushToken({ token: saved }, { signal });
  token = null;
  await AsyncStorage.removeItem(TOKEN);
}

/** Must run before the auth provider revokes the caller's session. */
export async function unregisterPush() {
  if (!supported) return;
  currentOwner = null;
  await enqueue(removeToken);
}

async function refreshRegistration(valid: () => boolean, devicePushToken?: DevicePushToken) {
  const api = Notifications;
  const platform = Platform.OS;
  if (!api || (platform !== 'android' && platform !== 'ios')) return;
  try {
    if (platform === 'android') {
      const options = { importance: api.AndroidImportance.HIGH, sound: 'default' };
      await api.setNotificationChannelAsync('orders', { ...options, name: 'Order updates' });
      await api.setNotificationChannelAsync('default', { ...options, name: 'Other alerts' });
    }
    const permission = await api.getPermissionsAsync();
    if (!valid()) return;
    // The system prompt is shown once from home (askPushOnce); here we only register.
    if (!valid()) return;
    setDenied(!permission.granted);
    if (!permission.granted) {
      await enqueue(removeToken);
      return;
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (typeof projectId !== 'string' || !projectId) { warned(); return; }
    const { data } = await api.getExpoPushTokenAsync({ projectId, devicePushToken });
    if (!valid()) return;
    await enqueue(async signal => {
      if (!valid()) return;
      const old = token ?? await AsyncStorage.getItem(TOKEN);
      if (old && old !== data) await removeToken(signal);
      if (!valid()) return;
      token = data;
      await AsyncStorage.setItem(TOKEN, data);
      if (valid()) await registerAppPushToken({ token: data, platform, app: 'customer' }, { signal });
    });
  } catch { warned(); }
}

/** True when this build can show push notifications (real device, not web or Expo Go). */
export const pushSupported = !!Notifications;

let registerNow: (() => void) | null = null;

/**
 * Shows the standard system notification prompt, once per device, like other food apps.
 * Called from home after the location prompt. Registers the device right away if allowed.
 */
export async function askPushOnce() {
  const api = Notifications;
  if (!api) return;
  try {
    if (await AsyncStorage.getItem(ASKED)) return;
    await AsyncStorage.setItem(ASKED, '1');
    let permission = await api.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) permission = await api.requestPermissionsAsync();
    setDenied(!permission.granted);
    if (permission.granted) registerNow?.();
  } catch { warned(); }
}

let lastTap: string | undefined;
export function usePush(userId: string | null) {
  const qc = useQueryClient();
  const navReady = !!useRootNavigationState()?.key;
  useEffect(() => {
    const api = Notifications;
    if (!api || !userId) return;
    currentOwner = userId;
    let active = true;
    const valid = () => active && currentOwner === userId;
    let running = false;
    const refresh = (devicePushToken?: DevicePushToken) => {
      if (!valid() || running) return;
      running = true;
      void refreshRegistration(valid, devicePushToken).finally(() => { running = false; });
    };
    refresh();
    registerNow = () => refresh();
    const state = AppState.addEventListener('change', next => { if (next === 'active') refresh(); });
    let rotation: ReturnType<typeof api.addPushTokenListener> | undefined;
    try { rotation = api.addPushTokenListener(refresh); } catch { warned(); }
    return () => { active = false; registerNow = null; state.remove(); rotation?.remove(); };
  }, [userId]);

  useEffect(() => {
    const api = Notifications;
    if (!api || !navReady || !userId) return;
    let active = true;
    const invalidate = () => {
      if (active && currentOwner === userId) void qc.invalidateQueries({ queryKey: getListNotificationsQueryKey() }).catch(warned);
    };
    const open = (response: NotificationResponse | null) => {
      if (!active || currentOwner !== userId || !response) return;
      try {
        const { identifier, content } = response.notification.request;
        if (identifier === lastTap) return;
        lastTap = identifier;
        invalidate();
        const orderId = String(content.data?.orderId ?? '');
        const link = /^[1-9]\d*$/.test(orderId) && Number.isSafeInteger(Number(orderId))
          ? `/test-orders/${orderId}` : content.data?.link;
        router.push(notificationRoute(typeof link === 'string' ? link : null) as never);
        api.clearLastNotificationResponse();
      } catch { warned(); }
    };
    const subs: { remove(): void }[] = [];
    try {
      subs.push(api.addNotificationResponseReceivedListener(open));
      subs.push(api.addNotificationReceivedListener(invalidate));
      open(api.getLastNotificationResponse());
    } catch { warned(); }
    return () => { active = false; subs.forEach(sub => sub.remove()); };
  }, [navReady, qc, userId]);
}
