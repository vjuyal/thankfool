import { router, useLocalSearchParams } from 'expo-router';
import { Clock3 } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/src/components';
import { signInDestination } from '@/src/lib/onboarding';
import { border, colors, radius, spacing } from '@/src/theme';

export default function VerificationPendingScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.page}
        contentInsetAdjustmentBehavior="never"
        style={styles.viewport}
      >
        <View style={styles.icon}>
          <Clock3 color={colors.black} size={40} strokeWidth={border.width} />
        </View>
        <AppText size="title">We are checking.</AppText>
        <AppText tone="muted">
          This is usually done within a day. You can keep browsing while your selfie is
          under review, but Message, Ask and Post stay locked.
        </AppText>
        <Button
          label="Browse Near you"
          onPress={() => router.replace(returnTo?.startsWith('/detail/') || returnTo?.startsWith('/search?') ? signInDestination(returnTo) : '/search')}
          style={styles.button}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1 },
  page: {
    alignItems: 'flex-start',
    flexGrow: 1,
    gap: spacing.md,
    justifyContent: 'center',
    padding: 20,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  button: { marginTop: spacing.md, width: '100%' },
});
