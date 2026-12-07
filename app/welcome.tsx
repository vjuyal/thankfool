import { router } from 'expo-router';
import {
  Droplets,
  Gift,
  Music2,
  Search,
  Shirt,
  UserRound,
  Users,
  Utensils,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, PinChip, Screen } from '@/src/components';
import { border, colors, layout, radius, sizes, spacing } from '@/src/theme';

export default function WelcomeScreen() {
  const devLoginEnabled = process.env.EXPO_PUBLIC_DEV_LOGIN === 'true';

  return (
    <Screen>
      <View style={styles.art}>
        <View style={styles.artHeader}>
          <AppText size="small">THANKFOOL</AppText>
        </View>
        <View style={styles.artMap}>
          <View style={[styles.mapBlockSmall, layout.welcomePins.blockOne]} />
          <View style={[styles.mapBlockLarge, layout.welcomePins.blockTwo]} />
          <PinChip icon={Utensils} label="2 left" style={layout.welcomePins.food} />
          <PinChip icon={Droplets} label="Free" style={layout.welcomePins.water} />
          <PinChip icon={Users} label="5" style={layout.welcomePins.people} />
          <PinChip icon={Shirt} label="3" style={layout.welcomePins.clothes} />
          <PinChip
            icon={Utensils}
            inverted
            label="HOT · Free"
            style={layout.welcomePins.hot}
          />
          <PinChip icon={UserRound} label="Free" style={layout.welcomePins.person} />
          <PinChip icon={Music2} label="8 PM" style={layout.welcomePins.music} />
        </View>
      </View>
      <View style={styles.copy}>
        <AppText size="display">Be{`\n`}Thankfool.</AppText>
        <AppText size="heading" style={styles.highlight}>
          {"It's priceless."}
        </AppText>
        <AppText size="small" style={styles.blurb}>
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
    backgroundColor: colors.mapBackground,
    height: layout.welcomeArtHeight,
  },
  artHeader: {
    borderBottomColor: colors.black,
    borderBottomWidth: border.width,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  artMap: {
    flex: 1,
    position: 'relative',
  },
  mapBlockSmall: {
    backgroundColor: colors.mapBlock,
    borderRadius: radius.sm,
    height: sizes.mapBlockSmall,
    position: 'absolute',
    width: sizes.mapBlockSmall,
  },
  mapBlockLarge: {
    backgroundColor: colors.mapBlock,
    borderRadius: radius.sm,
    height: sizes.mapBlockLarge,
    position: 'absolute',
    width: sizes.mapBlockLarge,
  },
  copy: { padding: spacing.lg },
  highlight: { alignSelf: 'flex-start', backgroundColor: colors.yellow },
  blurb: { color: colors.bodyMuted, marginTop: spacing.xxs },
  actions: { gap: spacing.sm, marginTop: 'auto', padding: spacing.lg },
  devLogin: { textAlign: 'center', textDecorationLine: 'underline' },
});
