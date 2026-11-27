import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Text, Platform } from 'react-native';
import MapView, { Marker, Circle, Callout } from 'react-native-maps';
import { useColors } from '@/hooks/useColors';
import { Image } from 'expo-image';
import { resolveAssetUrl } from '@/lib/assetUrl';
import type { CustomerMapProps } from '@/lib/location';

export default function CustomerMap({ markers, userLocation }: CustomerMapProps) {
  const colors = useColors();
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    if (markers.length > 0 && mapRef.current) {
      const coords = markers.map(m => ({ latitude: m.lat, longitude: m.lng }));
      if (userLocation) {
        coords.push({ latitude: userLocation.lat, longitude: userLocation.lng });
      }
      mapRef.current.fitToCoordinates(coords, {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      });
    }
  }, [markers, userLocation]);

  return (
    <MapView 
      ref={mapRef}
      style={styles.map} 
      initialRegion={{
        latitude: userLocation?.lat ?? 44.9778,
        longitude: userLocation?.lng ?? -93.265,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      }}
      showsUserLocation={false} 
      pitchEnabled={false}
    >
      {userLocation && (
        <Marker 
          coordinate={{ latitude: userLocation.lat, longitude: userLocation.lng }}
          anchor={{ x: 0.5, y: 0.5 }}
          style={{ zIndex: 2 }}
        >
          <View style={styles.userPinContainer}>
            <View style={[styles.userPin, { backgroundColor: colors.accent, borderColor: colors.card }]} />
          </View>
        </Marker>
      )}

      {markers.map(m => (
        <React.Fragment key={`${m.kind}-${m.id}`}>
          {m.kind === 'dish' && (
            <Circle 
              center={{ latitude: m.lat, longitude: m.lng }}
              radius={350}
              strokeColor={colors.primary}
              strokeWidth={1}
              fillColor={`${colors.primary}1E`}
              zIndex={0}
            />
          )}
          <Marker 
            coordinate={{ latitude: m.lat, longitude: m.lng }}
            onCalloutPress={() => m.onSelect?.(m.id)}
            style={{ zIndex: 1 }}
          >
            <View style={[styles.markerBadge, { backgroundColor: m.kind === 'dish' ? colors.primary : colors.shelfForeground, borderColor: colors.card }]}>
              <Text style={styles.markerText}>
                {m.price != null ? `\u20B9${m.price}+` : m.title}
              </Text>
            </View>
            <Callout tooltip onPress={() => m.onSelect?.(m.id)}>
               <View style={[styles.callout, { backgroundColor: colors.card, borderColor: colors.border }]}>
                 {m.image && (
                   <Image source={{ uri: resolveAssetUrl(m.image) }} style={styles.calloutImage} contentFit="cover" />
                 )}
                 <View style={styles.calloutBody}>
                    <Text style={[styles.calloutTitle, { color: colors.foreground }]} numberOfLines={1}>{m.title}</Text>
                    {m.subtitle && <Text style={[styles.calloutSubtitle, { color: colors.mutedForeground }]} numberOfLines={1}>{m.subtitle}</Text>}
                    <Text style={[styles.calloutAction, { color: colors.primary }]}>View details</Text>
                 </View>
               </View>
            </Callout>
          </Marker>
        </React.Fragment>
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  userPinContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userPin: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  markerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  markerText: {
    color: '#fff',
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
  },
  callout: {
    width: 200,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  calloutImage: {
    width: '100%',
    height: 100,
  },
  calloutBody: {
    padding: 10,
  },
  calloutTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    marginBottom: 2,
  },
  calloutSubtitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    marginBottom: 6,
  },
  calloutAction: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  }
});
