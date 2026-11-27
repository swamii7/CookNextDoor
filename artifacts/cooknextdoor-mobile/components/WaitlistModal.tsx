import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useJoinWaitlist } from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import type { CustomerLocation } from '@/lib/location';

interface WaitlistModalProps {
  visible: boolean;
  onClose: () => void;
  location: CustomerLocation | null;
}

export function WaitlistModal({
  visible,
  onClose,
  location,
}: WaitlistModalProps) {
  const colors = useColors();
  const [contact, setContact] = useState('');
  const [area, setArea] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const joinWaitlist = useJoinWaitlist();

  useEffect(() => {
    if (!visible) {
      setContact('');
      setArea('');
      setSubmitted(false);
      joinWaitlist.reset();
    }
  }, [visible]);

  const canSubmit = contact.trim().length >= 3 && !joinWaitlist.isPending;

  const submit = () => {
    if (!canSubmit) return;
    joinWaitlist.mutate(
      {
        data: {
          contact: contact.trim(),
          area: area.trim() || undefined,
          lat: location?.lat,
          lng: location?.lng,
        },
      },
      { onSuccess: () => setSubmitted(true) },
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[
          styles.content,
          { backgroundColor: colors.background },
        ]}
      >
        <View style={styles.header}>
          <View
            style={[styles.icon, { backgroundColor: colors.secondary }]}
          >
            <Feather name="map-pin" size={22} color={colors.primary} />
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            testID="close-waitlist"
            accessibilityLabel="Close waitlist form"
          >
            <Feather name="x" size={24} color={colors.foreground} />
          </Pressable>
        </View>

        {submitted ? (
          <View style={styles.success} testID="waitlist-success">
            <Feather name="check-circle" size={42} color={colors.success} />
            <Text style={[styles.title, { color: colors.foreground }]}>
              You’re on the list
            </Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              We’ll reach out when a home chef starts cooking near you.
            </Text>
            <Pressable
              onPress={onClose}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              testID="finish-waitlist"
            >
              <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>
                Done
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              Help us grow your neighborhood
            </Text>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Join the local waitlist
            </Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              Leave an email or phone number and we’ll let you know when
              homemade food is available nearby.
            </Text>

            <Text style={[styles.label, { color: colors.foreground }]}>
              Email or phone
            </Text>
            <TextInput
              value={contact}
              onChangeText={setContact}
              placeholder="you@example.com"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              testID="waitlist-contact"
            />

            <Text style={[styles.label, { color: colors.foreground }]}>
              Neighborhood or city
            </Text>
            <TextInput
              value={area}
              onChangeText={setArea}
              placeholder="Optional"
              placeholderTextColor={colors.mutedForeground}
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              testID="waitlist-area"
            />

            {joinWaitlist.isError ? (
              <Text style={[styles.error, { color: colors.destructive }]}>
                We couldn’t add you right now. Please try again.
              </Text>
            ) : null}

            <Pressable
              onPress={submit}
              disabled={!canSubmit}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: canSubmit ? 1 : 0.45,
                },
              ]}
              testID="submit-waitlist"
            >
              {joinWaitlist.isPending ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <Text
                  style={[
                    styles.primaryText,
                    { color: colors.primaryForeground },
                  ]}
                >
                  Notify me
                </Text>
              )}
            </Pressable>
          </>
        )}
      </KeyboardAwareScrollViewCompat>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 28,
    lineHeight: 34,
    marginBottom: 10,
  },
  body: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 28,
  },
  label: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    marginBottom: 8,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    marginBottom: 18,
  },
  error: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    marginBottom: 12,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
  },
  primaryText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
  },
  success: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
});