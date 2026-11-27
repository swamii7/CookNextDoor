import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useColors } from '@/hooks/useColors';
import type { CustomerMapProps } from '@/lib/location';

export default function CustomerMap({ markers, userLocation }: CustomerMapProps) {
  const colors = useColors();

  const viewport = useMemo(() => {
    const points = [
      ...markers.map(({ lat, lng }) => ({ lat, lng })),
      ...(userLocation ? [userLocation] : []),
    ];
    const fallback = { lat: 44.9778, lng: -93.265 };
    if (points.length === 0) {
      points.push(fallback);
    }

    const lats = points.map(({ lat }) => lat);
    const lngs = points.map(({ lng }) => lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latPadding = Math.max((maxLat - minLat) * 0.2, 0.02);
    const lngPadding = Math.max((maxLng - minLng) * 0.2, 0.02);

    return {
      south: minLat - latPadding,
      north: maxLat + latPadding,
      west: minLng - lngPadding,
      east: maxLng + lngPadding,
    };
  }, [markers, userLocation]);

  const bbox = `${viewport.west},${viewport.south},${viewport.east},${viewport.north}`;

  const positionFor = (lat: number, lng: number) => {
    const left = ((lng - viewport.west) / (viewport.east - viewport.west)) * 100;
    const top = (1 - (lat - viewport.south) / (viewport.north - viewport.south)) * 100;
    return {
      left: `${Math.max(4, Math.min(96, left))}%`,
      top: `${Math.max(4, Math.min(90, top))}%`,
    } as const;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.muted }]}>
      {React.createElement('iframe', {
        title: 'Approximate neighborhood map',
        width: '100%',
        height: '100%',
        frameBorder: '0',
        scrolling: 'no',
        src: `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik`,
        style: { border: 0, borderRadius: 16, pointerEvents: 'none' },
      })}

      {userLocation && (
        <View
          accessibilityLabel="Your approximate location"
          style={[
            styles.userPin,
            positionFor(userLocation.lat, userLocation.lng),
            { backgroundColor: colors.accent, borderColor: colors.card },
          ]}
        />
      )}

      {markers.map((marker) => (
        <Pressable
          key={`${marker.kind}-${marker.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${marker.title}, approximate location`}
          onPress={() => marker.onSelect?.(marker.id)}
          style={[
            styles.marker,
            positionFor(marker.lat, marker.lng),
            {
              backgroundColor:
                marker.kind === 'dish' ? colors.primary : colors.shelfForeground,
              borderColor: colors.card,
            },
          ]}
          testID={`map-marker-${marker.kind}-${marker.id}`}
        >
          <Text style={styles.markerText} numberOfLines={1}>
            {marker.price != null ? `\u20B9${marker.price}+` : marker.title}
          </Text>
        </Pressable>
      ))}

      <View
        style={[
          styles.overlay,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.overlayText, { color: colors.foreground }]}>
          Approximate neighborhood locations
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  },
  marker: {
    position: 'absolute',
    maxWidth: 132,
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 2,
    transform: [{ translateX: -28 }, { translateY: -15 }],
    boxShadow: '0 2px 8px rgba(0,0,0,0.22)',
  },
  markerText: {
    color: '#fff',
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
  },
  userPin: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    transform: [{ translateX: -9 }, { translateY: -9 }],
    boxShadow: '0 2px 6px rgba(0,0,0,0.24)',
  },
  overlay: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  overlayText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  }
});
