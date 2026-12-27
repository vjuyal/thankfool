import { MapPin, Phone, Share2, ShieldAlert } from 'lucide-react-native';
import { Linking, Share, StyleSheet, View } from 'react-native';

import { AppText, Button, PageHeader, Screen } from '@/src/components';
import { getSessionPosition } from '@/src/lib/location';
import { emergencyNumberForLocale } from '@/src/lib/safety';
import { colors, spacing } from '@/src/theme';

export default function SafetyScreen() {
  const emergencyNumber = emergencyNumberForLocale();

  const shareSpot = async () => {
    const position = await getSessionPosition();
    const url = 'https://maps.apple.com/?ll=' + position.lat + ',' + position.lng;
    await Share.share({ message: 'Here is my current spot: ' + url, url });
  };

  return (
    <Screen>
      <PageHeader title="Safety" />
      <View style={styles.content}>
        <View style={styles.hero}>
          <View style={styles.icon}><ShieldAlert color={colors.black} size={40} /></View>
          <AppText size="title" style={styles.center}>Feeling unsafe?</AppText>
          <AppText style={styles.center} tone="muted">Leave the situation first. You do not owe anyone an explanation.</AppText>
        </View>
        <Button icon={Phone} label={'Call ' + emergencyNumber} onPress={() => void Linking.openURL('tel:' + emergencyNumber)} />
        <Button icon={Share2} label="Share my spot with a friend" onPress={() => void shareSpot()} variant="white" />
        <View style={styles.tip}>
          <MapPin color={colors.black} size={20} />
          <AppText style={styles.grow}>Meet in a public place and tell someone where you are going.</AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: 20 },
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  icon: { alignItems: 'center', backgroundColor: colors.yellow, borderRadius: 48, height: 88, justifyContent: 'center', width: 88 },
  center: { textAlign: 'center' },
  tip: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  grow: { flex: 1 },
});
