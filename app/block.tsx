import { router, useLocalSearchParams } from 'expo-router';
import { Ban } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, PageHeader, Screen } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { blockUser } from '@/src/lib/safety';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { colors, spacing } from '@/src/theme';

export default function BlockScreen() {
  return (
    <SessionRequired>
      <BlockScreenContent />
    </SessionRequired>
  );
}

function BlockScreenContent() {
  const { userId, name: suppliedName } = useLocalSearchParams<{ userId: string; name?: string }>();
  const name = suppliedName?.trim() || 'this neighbour';
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();

  const block = async () => {
    setWorking(true);
    setError(undefined);
    try {
      await blockUser(userId);
      router.replace('/settings/blocked');
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not block this person.');
      setWorking(false);
    }
  };

  return (
    <Screen>
      <PageHeader title={'Block ' + name} />
      <View style={styles.content}>
        <Avatar firstName={suppliedName} size="large" />
        <AppText size="title" style={styles.center}>Block {name}?</AppText>
        <AppText style={styles.center} tone="muted">They can’t see your posts or message you. You won’t see theirs either.</AppText>
        {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
        <Button disabled={working} icon={Ban} label={working ? 'Blocking…' : 'Block'} onPress={() => void block()} />
        <Button label="Not now" onPress={() => router.back()} variant="white" />
        <AppText size="small" tone="muted">You can unblock later.</AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: spacing.md, padding: 20, paddingTop: spacing.xl },
  center: { maxWidth: 310, textAlign: 'center' },
  error: { color: colors.error },
});
