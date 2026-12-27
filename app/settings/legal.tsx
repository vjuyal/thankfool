import { ScrollView, StyleSheet } from 'react-native';

import { AppText, PageHeader, Screen } from '@/src/components';
import { spacing } from '@/src/theme';

export default function LegalScreen() {
  return (
    <Screen>
      <PageHeader title="Terms and Privacy" />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText size="heading">Free means free</AppText>
        <AppText tone="muted">Thankfool is for free giving and asking. No selling, scoring, or exact-location sharing.</AppText>
        <AppText size="heading">Your location</AppText>
        <AppText tone="muted">The app uses your location to show nearby posts and water points. Exact coordinates are never shown to neighbours.</AppText>
        <AppText size="heading">Safety</AppText>
        <AppText tone="muted">You must be 18 or older. Report or block anything that feels wrong, and leave any interaction whenever you need to.</AppText>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.md, padding: 20 } });
