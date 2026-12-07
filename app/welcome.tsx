import { router } from 'expo-router';
import { Gift, Music2, Search, Shirt, Users, Utensils, Waves } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, Screen } from '@/src/components';
import { border, colors, spacing } from '@/src/theme';

export default function WelcomeScreen() {
  const devLoginEnabled = process.env.EXPO_PUBLIC_DEV_LOGIN === 'true';

  return (
    <Screen>
      <View style={styles.art}>
        <AppText size="small">THANKFOOL</AppText>
        <View style={styles.artCloud}>
          <Chip icon={Utensils} label="2 left" selected />
          <Chip icon={Waves} label="Free" />
          <Chip icon={Users} label="5" />
          <Chip icon={Shirt} label="3" />
          <Chip icon={Music2} label="8 PM" />
        </View>
      </View>
      <View style={styles.copy}>
        <AppText size="display">Be{`\n`}Thankfool.</AppText>
        <AppText size="heading" style={styles.highlight}>
          {"It's priceless."}
        </AppText>
        <AppText tone="muted" style={styles.blurb}>
          Food, water, clothes, company. Find it nearby. Give what you can.
        </AppText>
      </View>
      <View style={styles.actions}>
        <Button
          icon={Search}
          label="Find something near me"
          onPress={() => router.push('/phone')}
        />
        <Button
          icon={Gift}
          label="I want to give"
          onPress={() => router.push('/phone')}
          variant="white"
        />
        {devLoginEnabled ? (
          <AppText
            accessibilityRole="link"
            onPress={() => router.push('/dev-login')}
            size="small"
            style={styles.devLogin}
          >
            Dev login
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  art: {
    backgroundColor: colors.subtle,
    borderBottomColor: colors.black,
    borderBottomWidth: border.width,
    height: '43%',
    padding: spacing.lg,
  },
  artCloud: {
    alignContent: 'space-around',
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    justifyContent: 'space-around',
    paddingVertical: spacing.lg,
  },
  copy: { padding: spacing.lg },
  highlight: { alignSelf: 'flex-start', backgroundColor: colors.yellow },
  blurb: { marginTop: spacing.sm },
  actions: { gap: spacing.sm, marginTop: 'auto', padding: spacing.lg },
  devLogin: { textAlign: 'center', textDecorationLine: 'underline' },
});
