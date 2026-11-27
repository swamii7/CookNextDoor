import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';

/** Official FSSAI online registration and licensing portal (FoSCoS). */
export const FSSAI_REGISTER_URL = 'https://foscos.fssai.gov.in/';

/**
 * Shown on sign-in screens for chefs. Opens the official FSSAI portal so a
 * home cook who isn't registered yet can apply. It does not check or record
 * anyone's registration status.
 */
export function FssaiRegisterNotice() {
  const c = useColors();
  return (
    <View style={[s.box, { backgroundColor: c.secondary, borderColor: c.border, borderRadius: c.radius }]} testID="fssai-register-notice">
      <Ionicons name="ribbon-outline" size={20} color={c.heading} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Text style={[s.title, { color: c.heading }]}>Signing in as a chef?</Text>
        <Text style={[s.body, { color: c.foreground }]}>
          Home food businesses in India need FSSAI registration. If you aren’t registered yet, you can apply on the official FSSAI portal.
        </Text>
        <Pressable
          onPress={() => void Linking.openURL(FSSAI_REGISTER_URL)}
          hitSlop={8}
          accessibilityRole="link"
          accessibilityLabel="Register with FSSAI on the official portal"
          testID="link-fssai-register"
        >
          <Text style={[s.link, { color: c.primary }]}>Register with FSSAI ↗</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', gap: 12, padding: 14, borderWidth: 1, marginTop: 24 },
  title: { fontSize: 15, fontFamily: 'Inter_600SemiBold', marginBottom: 4 },
  body: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular' },
  link: { fontSize: 15, fontFamily: 'Inter_600SemiBold', marginTop: 8 },
});
