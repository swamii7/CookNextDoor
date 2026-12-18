import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/lib/auth';
import { router } from 'expo-router';

import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { distanceMiles, formatDistance } from '@/lib/location';
import {
  useListCommunityPosts,
  useCreateCommunityPost,
  useUpdateCommunityPostStatus,
  getListCommunityPostsQueryKey,
  type CommunityPost
} from '@workspace/api-client-react';
import CustomerMap from '@/components/CustomerMap';
import { useCommunityModeration } from '@/lib/communityModeration';
import { COMMUNITY_ALLERGENS, countdown, formatIstInput, parseIst } from '@/lib/parity';

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export default function CommunityTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, user } = useUser();
  const queryClient = useQueryClient();
  const {
    location,
    status: locationStatus,
    requestLocation,
    openSettings,
  } = useCustomerLocation();

  const [view, setView] = useState<'list' | 'map'>('list');
  const [showForm, setShowForm] = useState(false);

  const { data: posts, isLoading, isError } = useListCommunityPosts({ query: { queryKey: getListCommunityPostsQueryKey(), refetchInterval: 15_000 } });
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const updateStatus = useUpdateCommunityPostStatus();
  const moderation = useCommunityModeration(!!isSignedIn);

  const sortedPosts = useMemo(() => {
    if (!posts) return [];
    const availablePosts = posts.filter(p => p.status !== 'removed' && moderation.visible(p));
    
    if (!location) {
      return availablePosts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return [...availablePosts].sort((a, b) => {
      const da = a.lat != null && a.lng != null
        ? distanceMiles(location.lat, location.lng, a.lat, a.lng)
        : Infinity;
      const db = b.lat != null && b.lng != null
        ? distanceMiles(location.lat, location.lng, b.lat, b.lng)
        : Infinity;
      return da - db;
    });
  }, [posts, location, moderation.visible]);

  const mapPosts = useMemo(() => {
    return sortedPosts.filter(p => p.lat != null && p.lng != null);
  }, [sortedPosts]);

  const handleMarkGone = (post: CommunityPost) => {
    updateStatus.mutate(
      { id: post.id, data: { status: 'claimed' } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
        },
        onError: () => {
          Alert.alert('Error', 'Could not update post status. Please try again.');
        }
      }
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]} testID="community-tab">
      <View style={[styles.header, { backgroundColor: colors.shelf, borderBottomColor: colors.border }]}>
        <View style={styles.headerTitleRow}>
          <Feather name="heart" size={24} color={colors.shelfForeground} />
          <Text style={[styles.headerTitle, { color: colors.heading }]}>Community Shelf</Text>
        </View>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          Free food shared by neighbors — extra portions and garden surplus. No charge, ever.
        </Text>
      </View>

      <View style={styles.contentWrapper}>
        <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scrollContent}>
          
          <View style={[styles.safetyNotice, { backgroundColor: 'rgba(217, 178, 106, 0.16)', borderColor: 'rgba(217, 178, 106, 0.55)' }]}>
            <Feather name="alert-triangle" size={20} color="#8A6420" style={styles.safetyIcon} />
            <Text style={[styles.safetyText, { color: colors.foreground }]}>
              <Text style={{ fontWeight: '700' }}>Please note:</Text> community food is shared by neighbors, not sold or inspected by Cook Next Door. We can't verify how it was prepared or stored — if you take it, you eat it at your own risk.
            </Text>
          </View>

          <View style={styles.actionBar}>
            {isSignedIn ? (
              <TouchableOpacity
                testID="share-food-btn"
                style={[styles.shareBtn, { backgroundColor: colors.primary }]}
                onPress={() => setShowForm(true)}
              >
                <Feather name="gift" size={16} color={colors.primaryForeground} />
                <Text style={[styles.shareBtnText, { color: colors.primaryForeground }]}>Share food</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => router.push('/sign-in' as any)}
                style={[
                  styles.shareBtnOutline,
                  { borderColor: colors.border, backgroundColor: colors.card },
                ]}
                testID="community-sign-in"
              >
                <Feather name="gift" size={16} color={colors.primary} />
                <Text
                  style={[
                    styles.shareBtnOutlineText,
                    { color: colors.foreground },
                  ]}
                >
                  Sign in to share
                </Text>
              </TouchableOpacity>
            )}

            <View style={[styles.toggleContainer, { backgroundColor: colors.shelf, borderColor: colors.border }]}>
              <TouchableOpacity
                style={[styles.toggleBtn, view === 'list' && { backgroundColor: colors.primary }]}
                onPress={() => setView('list')}
              >
                <Feather name="list" size={14} color={view === 'list' ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={[styles.toggleText, { color: view === 'list' ? colors.primaryForeground : colors.mutedForeground }]}>List</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, view === 'map' && { backgroundColor: colors.primary }]}
                onPress={() => setView('map')}
              >
                <Feather name="map" size={14} color={view === 'map' ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={[styles.toggleText, { color: view === 'map' ? colors.primaryForeground : colors.mutedForeground }]}>Map</Text>
              </TouchableOpacity>
            </View>
          </View>

          {isLoading ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : isError ? (
            <View style={styles.centerError}>
              <Feather name="alert-circle" size={32} color={colors.destructive} style={styles.errorIcon} />
              <Text style={{ color: colors.mutedForeground, textAlign: 'center' }}>Failed to load community shelf.</Text>
            </View>
          ) : view === 'map' ? (
            <View style={[styles.mapContainer, { borderColor: colors.border }]}>
              <CustomerMap
                markers={mapPosts.map(p => ({
                  id: p.id,
                  title: p.title,
                  subtitle: `${p.servings} serving${p.servings === 1 ? '' : 's'}`,
                  lat: p.lat!,
                  lng: p.lng!,
                   kind: 'community',
                   onSelect: () => setView('list'),
                }))}
                 userLocation={location}
              />
              <View style={[styles.mapDisclaimer, { backgroundColor: 'rgba(255,255,255,0.9)' }]}>
                <Text style={styles.mapDisclaimerText}>
                  Green pins are free community food — eat at your own risk
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.listContainer} testID="post-list">
              {sortedPosts.length === 0 ? (
                <View style={styles.emptyState}>
                  <Feather name="gift" size={48} color={colors.mutedForeground} style={{ marginBottom: 16, opacity: 0.5 }} />
                  <Text style={[styles.emptyStateText, { color: colors.mutedForeground }]}>
                    Nothing on the shelf right now. Cooked too much tonight? Be the first to share!
                  </Text>
                </View>
              ) : (
                sortedPosts.map(post => (
                  <PostCard
                    key={post.id}
                    post={post}
                    colors={colors}
                    location={location}
                    onMarkGone={() => handleMarkGone(post)}
                    onReport={() => moderation.report(post)}
                    onBlock={() => moderation.block(post)}
                    isMarkingGone={updateStatus.isPending && updateStatus.variables?.id === post.id}
                    now={now}
                  />
                ))
              )}
            </View>
          )}

          {!location && (
            <View style={[styles.locationPrompt, { borderColor: colors.border }]}>
              <Feather name="navigation" size={16} color={colors.primary} />
              <Text style={[styles.locationPromptText, { color: colors.mutedForeground }]}>
                Add your location to sort community shares by distance.
              </Text>
              {locationStatus === 'denied' ? (
                <TouchableOpacity onPress={openSettings} testID="community-open-location-settings">
                  <Text style={[styles.locationPromptAction, { color: colors.primary }]}>
                    Open settings
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={requestLocation}
                  disabled={locationStatus === 'requesting'}
                  testID="community-use-location"
                >
                  <Text style={[styles.locationPromptAction, { color: colors.primary }]}>
                    {locationStatus === 'requesting' ? 'Finding…' : 'Use my location'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </KeyboardAwareScrollViewCompat>
      </View>

      {showForm && (
        <ShareFormModal
          colors={colors}
          visible={showForm}
          onClose={() => setShowForm(false)}
          defaultName={user?.firstName || ''}
          location={location}
        />
      )}
    </View>
  );
}

function PostCard({ post, colors, location, onMarkGone, onReport, onBlock, isMarkingGone, now }: any) {
  const cd = countdown(post, now ?? Date.now());
  const dist = location && post.lat != null && post.lng != null
    ? distanceMiles(location.lat, location.lng, post.lat, post.lng)
    : null;

  return (
    <View style={[styles.postCard, { backgroundColor: colors.card, borderColor: colors.shelf }]} testID="post-card">
      <View style={styles.postCardHeader}>
        <Text style={[styles.postTitle, { color: colors.cardForeground }]} numberOfLines={2}>
          {post.title}
        </Text>
        <View style={styles.freeBadge}>
          <Text style={styles.freeBadgeText}>Free</Text>
        </View>
      </View>
      
      {!!post.description && (
        <Text style={[styles.postDescription, { color: colors.mutedForeground }]}>
          {post.description}
        </Text>
      )}

      <View style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.secondary, borderRadius: 10, padding: 8, marginVertical: 8 }} testID="post-countdown">
        <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 12, color: colors.primary }}>{cd.label}</Text>
        {cd.at ? <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>{cd.at} IST</Text> : null}
      </View>
      <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 8, marginBottom: 8 }} testID="post-allergens">
        <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 11, color: colors.destructive, textTransform: 'uppercase', marginBottom: 4 }}>Allergen information</Text>
        <Text style={{ fontFamily: post.allergens?.length ? 'Inter_700Bold' : 'Inter_400Regular', fontSize: 12, color: post.allergens?.length ? colors.destructive : colors.foreground }}>{post.allergens?.length ? `Contains (reported by sharer): ${post.allergens.join(', ')}` : 'Allergen information not provided.'}</Text>
        <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: colors.mutedForeground, marginTop: 2 }}>Other allergens may be present through cross-contact. Confirm ingredients and preparation with the sharer before collecting.</Text>
      </View>
      <View style={styles.postMeta}>
        <View style={styles.metaItem}>
          <Feather name="users" size={12} color={colors.mutedForeground} />
          <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
            {post.servings} serving{post.servings === 1 ? '' : 's'}
          </Text>
        </View>
        <Text style={[styles.metaDot, { color: colors.mutedForeground }]}>·</Text>
        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
          by {post.posterName}
        </Text>
        <Text style={[styles.metaDot, { color: colors.mutedForeground }]}>·</Text>
        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
          {timeAgo(post.createdAt)}
        </Text>
        {(dist != null || post.area) && (
          <>
            <View style={styles.metaSpacer} />
            <View style={styles.metaItem}>
              <Feather name="map-pin" size={12} color={colors.heading} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                {dist != null ? formatDistance(dist) : post.area}
              </Text>
            </View>
          </>
        )}
      </View>

      {!!post.pickupNote && (
        <Text style={styles.pickupNote}>
          Pickup: {post.pickupNote}
        </Text>
      )}

      {post.isOwner && post.status === 'available' && (
        <TouchableOpacity
          style={[styles.markGoneBtn, { borderColor: colors.border }]}
          onPress={onMarkGone}
          disabled={isMarkingGone || cd.finished}
        >
          {isMarkingGone ? (
            <ActivityIndicator size="small" color={colors.mutedForeground} />
          ) : (
            <Text style={[styles.markGoneBtnText, { color: colors.mutedForeground }]}>Mark as gone</Text>
          )}
        </TouchableOpacity>
      )}
      {!post.isOwner && (
        <View style={styles.moderationRow}>
          <TouchableOpacity onPress={onReport} hitSlop={8} testID="post-report" accessibilityRole="button">
            <Text style={[styles.moderationText, { color: colors.mutedForeground }]}>Report</Text>
          </TouchableOpacity>
          {!!post.posterId && (
            <TouchableOpacity onPress={onBlock} hitSlop={8} testID="post-block" accessibilityRole="button">
              <Text style={[styles.moderationText, { color: colors.mutedForeground }]}>Block {post.posterName}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

function ShareFormModal({ colors, visible, onClose, defaultName, location }: any) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [servings, setServings] = useState('2');
  const [posterName, setPosterName] = useState(defaultName);
  const [pickupNote, setPickupNote] = useState('');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [otherAllergen, setOtherAllergen] = useState('');
  const [readyAt, setReadyAt] = useState('');
  const [endsAt, setEndsAt] = useState(formatIstInput(Date.now() + 2 * 3600_000));
  const [formError, setFormError] = useState('');

  const createPost = useCreateCommunityPost();
  const queryClient = useQueryClient();

  const canSubmit = title.trim().length >= 3 && !!endsAt.trim() && !createPost.isPending;

  const handleSubmit = () => {
    if (!canSubmit) return;
    setFormError('');
    const portions = Number(servings);
    if (!Number.isInteger(portions) || portions < 1 || portions > 100) return setFormError('Enter a whole number of servings between 1 and 100.');
    const extra = otherAllergen.split(',').map((x) => x.trim()).filter(Boolean);
    const reported = Array.from(new Set([...allergens, ...extra]));
    if (reported.length > 30 || reported.some((a) => a.length > 80)) return setFormError('Enter at most 30 allergens, each no longer than 80 characters.');
    const ready = readyAt.trim() ? parseIst(readyAt) : Date.now();
    const end = parseIst(endsAt);
    if (ready === null || end === null) return setFormError('Use the format YYYY-MM-DD HH:MM (IST).');
    if (end <= Date.now() || end <= ready) return setFormError('Choose a future pickup end time after the food is ready.');
    
    createPost.mutate(
      {
        data: {
          title: title.trim(),
          description: description.trim() || undefined,
          servings: Math.max(1, Math.min(100, Number(servings) || 1)),
          pickupNote: pickupNote.trim() || undefined,
          allergens: reported,
          readyAt: readyAt.trim() ? new Date(ready).toISOString() : undefined,
          endsAt: new Date(end).toISOString(),
          posterName: posterName.trim() || undefined,
          area: location?.label || undefined,
          lat: location?.lat,
          lng: location?.lng,
        }
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey() });
          onClose();
        },
        onError: (e: any) => {
          setFormError(e?.data?.error ?? 'Could not share this food. Please try again.');
        }
      }
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]} testID="share-food-form">
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Share free food</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Feather name="x" size={24} color={colors.foreground} />
          </TouchableOpacity>
        </View>
        
        <KeyboardAwareScrollViewCompat
          style={styles.container}
          contentContainerStyle={styles.formScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>What are you sharing?</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="e.g. Extra dal & rice"
              placeholderTextColor={colors.mutedForeground}
              value={title}
              onChangeText={setTitle}
              maxLength={80}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Details (Optional)</Text>
            <TextInput
              style={[styles.textArea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="When it was made, how it was stored"
              placeholderTextColor={colors.mutedForeground}
              value={description}
              onChangeText={setDescription}
              maxLength={500}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.rowGroup}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.foreground }]}>Servings</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                placeholder="2"
                placeholderTextColor={colors.mutedForeground}
                value={servings}
                onChangeText={setServings}
                keyboardType="numeric"
                maxLength={3}
              />
            </View>
            <View style={[styles.formGroup, { flex: 2 }]}>
              <Text style={[styles.label, { color: colors.foreground }]}>Your name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                placeholder="Shown publicly"
                placeholderTextColor={colors.mutedForeground}
                value={posterName}
                onChangeText={setPosterName}
                maxLength={80}
              />
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Pickup instructions (Optional)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="e.g. porch box at 12 Oak St until 8pm"
              placeholderTextColor={colors.mutedForeground}
              value={pickupNote}
              onChangeText={setPickupNote}
              maxLength={200}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Allergens it contains</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {COMMUNITY_ALLERGENS.map((a) => {
                const on = allergens.includes(a);
                return (
                  <TouchableOpacity key={a} onPress={() => setAllergens(on ? allergens.filter((x) => x !== a) : [...allergens, a])} testID={`allergen-${a}`}
                    style={{ borderWidth: 1, borderColor: on ? colors.heading : colors.border, backgroundColor: on ? colors.heading : colors.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
                    <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: on ? colors.primaryForeground : colors.foreground }}>{a}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, marginTop: 8 }]}
              placeholder="Other allergens, comma separated" placeholderTextColor={colors.mutedForeground} value={otherAllergen} onChangeText={setOtherAllergen} maxLength={400} />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Ready from (optional, IST)</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="YYYY-MM-DD HH:MM, blank = now" placeholderTextColor={colors.mutedForeground} value={readyAt} onChangeText={setReadyAt} testID="input-ready-at" />
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
              {[['Now', 0], ['+30 min', 30], ['+1 h', 60]].map(([l, m]) => (
                <TouchableOpacity key={l as string} onPress={() => setReadyAt(m ? formatIstInput(Date.now() + (m as number) * 60_000) : '')} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.foreground }}>{l}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Pickup ends (required, IST)</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="YYYY-MM-DD HH:MM" placeholderTextColor={colors.mutedForeground} value={endsAt} onChangeText={setEndsAt} testID="input-ends-at" />
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
              {[['+1 h', 60], ['+2 h', 120], ['+4 h', 240], ['+8 h', 480]].map(([l, m]) => (
                <TouchableOpacity key={l as string} onPress={() => setEndsAt(formatIstInput((parseIst(readyAt) ?? Date.now()) + (m as number) * 60_000))} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.foreground }}>{l}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {formError ? <Text style={{ color: colors.destructive, fontFamily: 'Inter_600SemiBold', marginBottom: 10 }}>{formError}</Text> : null}

          <Text style={[styles.formDisclaimer, { color: colors.mutedForeground }]}>
            {location 
              ? `Your post will appear on the map near ${location.label || 'your set location'}.` 
              : 'Set your location in the main app to show this on the map (optional).'} By sharing you confirm the food is safe to eat to the best of your knowledge. Neighbors take it at their own risk.
          </Text>

          <TouchableOpacity
            testID="submit-share-btn"
            style={[styles.submitBtn, { backgroundColor: canSubmit ? colors.primary : colors.muted }]}
            onPress={handleSubmit}
            disabled={!canSubmit}
          >
            {createPost.isPending ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <>
                <Feather name="gift" size={18} color={canSubmit ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={[styles.submitBtnText, { color: canSubmit ? colors.primaryForeground : colors.mutedForeground }]}>
                  Post to Community Shelf
                </Text>
              </>
            )}
          </TouchableOpacity>
        </KeyboardAwareScrollViewCompat>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  moderationRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20, marginTop: 10 },
  moderationText: { fontSize: 12, fontFamily: 'Inter_500Medium', textDecorationLine: 'underline' },
  container: { flex: 1 },
  header: { padding: 20, paddingBottom: 16, borderBottomWidth: 1 },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '800' },
  headerSubtitle: { fontSize: 15, lineHeight: 22 },
  
  contentWrapper: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },

  safetyNotice: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 20,
  },
  safetyIcon: { marginTop: 2 },
  safetyText: { flex: 1, fontSize: 13, lineHeight: 18 },
  
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  shareBtnText: { fontWeight: '700', fontSize: 14 },
  shareBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  shareBtnOutlineText: { fontWeight: '700', fontSize: 14 },
  
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 999,
    padding: 2,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toggleText: { fontSize: 12, fontWeight: '700' },

  centerLoading: { padding: 40, alignItems: 'center' },
  centerError: { padding: 40, alignItems: 'center' },
  errorIcon: { marginBottom: 16 },

  mapContainer: {
    height: 420,
    width: '100%',
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative'
  },
  mapDisclaimer: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  mapDisclaimerText: { fontSize: 10, color: '#666', fontWeight: '500' },
  
  listContainer: {
    gap: 16,
    paddingBottom: 40,
  },
  locationPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  locationPromptText: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  locationPromptAction: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyStateText: {
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
  },
  
  postCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  postCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  postTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 22,
  },
  freeBadge: {
    backgroundColor: '#E3EBCF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  freeBadgeText: {
    color: '#4A5427',
    fontSize: 12,
    fontWeight: '700',
  },
  postDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  postMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaDot: {
    fontSize: 12,
    fontWeight: '900',
  },
  metaSpacer: { flex: 1, minWidth: 10 },
  pickupNote: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4A5427',
    marginTop: 4,
  },
  markGoneBtn: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  markGoneBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: { padding: 4 },
  formScrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  formGroup: {
    marginBottom: 16,
  },
  rowGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    minHeight: 80,
    fontSize: 15,
  },
  formDisclaimer: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 24,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 14,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
  }
});
