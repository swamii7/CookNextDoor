import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { Btn, Empty } from '@/components/kit';

/**
 * Live card payments are not available. This screen intentionally collects no money
 * and creates no orders; it only routes people to the test checkout.
 */
export default function PayUnavailable() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, justifyContent: 'center' }}>
      <Empty
        icon="slash"
        title="Online payment is unavailable"
        body="Cook Next Door is running test orders only. No card, UPI or wallet payment is collected in the app."
        action={
          <View style={{ gap: 10, width: 260 }}>
            <Btn label="Go to test checkout" onPress={() => router.replace('/checkout')} testID="button-to-test-checkout" />
            <Btn label="Back to Discover" variant="outline" onPress={() => router.replace('/')} />
          </View>
        }
      />
    </View>
  );
}
