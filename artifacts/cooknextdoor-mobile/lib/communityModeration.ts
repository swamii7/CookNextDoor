import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { reportCommunityPost, type CommunityPost } from '@workspace/api-client-react';

/** Blocked sharers and reported posts, kept on this device. */
const KEY = 'community-moderation-v1';
type State = { blocked: string[]; hidden: number[] };
let state: State = { blocked: [], hidden: [] };
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
function save(next: State) {
  state = next;
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}
async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) as Partial<State> : null;
    if (v) { state = { blocked: Array.isArray(v.blocked) ? v.blocked : [], hidden: Array.isArray(v.hidden) ? v.hidden : [] }; emit(); }
  } catch { /* start empty */ }
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const REASONS = ['Unsafe or spoiled food', 'Offensive or inappropriate', 'Spam or scam'];

function ask(title: string, message: string, options: string[], destructive = false): Promise<string | null> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`) ? options[0] : null);
  return new Promise(resolve => Alert.alert(title, message, [
    ...options.map(o => ({ text: o, style: destructive ? 'destructive' as const : 'default' as const, onPress: () => resolve(o) })),
    { text: 'Cancel', style: 'cancel' as const, onPress: () => resolve(null) },
  ], { cancelable: true, onDismiss: () => resolve(null) }));
}
const tell = (title: string, msg: string) => Platform.OS === 'web' ? window.alert(`${title}\n\n${msg}`) : Alert.alert(title, msg);

export function useCommunityModeration(isSignedIn: boolean) {
  useEffect(() => { void load(); }, []);
  const current = useSyncExternalStore(subscribe, () => state, () => state);

  const visible = useCallback((p: CommunityPost) =>
    p.isOwner || (!current.hidden.includes(p.id) && !(p.posterId && current.blocked.includes(p.posterId))), [current]);

  const report = useCallback(async (p: CommunityPost) => {
    if (!isSignedIn) { router.push('/sign-in' as never); return; }
    const reason = await ask('Report this post?', 'Tell us what’s wrong. Our team reviews reports within 24 hours, and the post is hidden for you now.', REASONS);
    if (!reason) return;
    try {
      await reportCommunityPost(p.id, { reason });
    } catch {
      tell('Report not sent', 'Check your connection and try again.');
      return;
    }
    save({ ...state, hidden: [...new Set([...state.hidden, p.id])] });
    tell('Thanks for reporting', 'We’ll review this post within 24 hours.');
  }, [isSignedIn]);

  const block = useCallback(async (p: CommunityPost) => {
    if (!p.posterId) return;
    const ok = await ask(`Block ${p.posterName}?`, 'You won’t see their Community posts on this device. To report a post to our team, use Report.', ['Block'], true);
    if (!ok) return;
    save({ ...state, blocked: [...new Set([...state.blocked, p.posterId])] });
  }, []);

  return { visible, report, block };
}
