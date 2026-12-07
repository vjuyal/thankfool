import { router } from 'expo-router';
import {
  BookOpen,
  Droplets,
  Gift,
  Search,
  Shirt,
  Users,
  Utensils,
  Wheat,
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
          <PinChip
            icon={Utensils}
            label="Veg biryani · 400 m"
            style={layout.welcomePins.biryani}
          />
          <PinChip
            icon={Droplets}
            label="Water bottles · 300 m"
            style={layout.welcomePins.water}
          />
          <PinChip
            icon={Shirt}
            label="Warm jacket · 1 km"
            style={layout.welcomePins.jacket}
          />
          <PinChip
            icon={Utensils}
            inverted
            label="Going fast"
            style={layout.welcomePins.fast}
          />
          <PinChip
            icon={BookOpen}
            label="Kids books · 900 m"
            style={layout.welcomePins.books}
          />
          <PinChip
            icon={Wheat}
            label="Fresh bread · 600 m"
            style={layout.welcomePins.bread}
          />
          <PinChip
            icon={Users}
            label="Walk at 8 PM · 2 going"
            style={layout.welcomePins.walk}
          />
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
