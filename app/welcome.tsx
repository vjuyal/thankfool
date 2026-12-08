import { router } from 'expo-router';
import { Gift, MapPin, Search, Users, Utensils } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, DecorativeMap, PinChip, Screen } from '@/src/components';
import { welcomePins } from '@/src/lib/nearby';
import { placeholderImages } from '@/src/lib/placeholders';
import { border, colors, layout, radius, sizes, spacing } from '@/src/theme';

export default function WelcomeScreen() {
  const devLoginEnabled = process.env.EXPO_PUBLIC_DEV_LOGIN === 'true';
  const [biryani, jacket, water, books, bread, walk] = welcomePins;

  return (
    <Screen>
      <View style={styles.art}>
        <DecorativeMap />
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <MapPin color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
          </View>
          <AppText>Thankfool</AppText>
        </View>
        <PinChip
          icon={Utensils}
          image={placeholderImages[biryani.image]}
          label={`${biryani.label} · ${biryani.detail}`}
          style={layout.welcomePins.biryani}
        />
        <PinChip
          icon={Utensils}
          image={placeholderImages[jacket.image]}
          label={`${jacket.label} · ${jacket.detail}`}
          style={layout.welcomePins.jacket}
        />
        <PinChip
          icon={Utensils}
          image={placeholderImages[water.image]}
          label={`${water.label} · ${water.detail}`}
          style={layout.welcomePins.water}
        />
        <PinChip
          icon={Utensils}
          inverted
          label="Going fast"
          style={layout.welcomePins.fast}
        />
        <PinChip
          icon={Utensils}
          image={placeholderImages[books.image]}
          label={`${books.label} · ${books.detail}`}
          style={layout.welcomePins.books}
        />
        <PinChip
          icon={Utensils}
          image={placeholderImages[bread.image]}
          label={`${bread.label} · ${bread.detail}`}
          style={layout.welcomePins.bread}
        />
        <PinChip
          icon={Users}
          label={`${walk.label} · ${walk.detail}`}
          style={layout.welcomePins.walk}
        />
      </View>
      <View style={styles.panel}>
        <View style={styles.copy}>
          <AppText size="hero">Be{`\n`}Thankfool.</AppText>
          <AppText size="heading" style={styles.highlight}>
            {"It's priceless."}
          </AppText>
          <AppText size="small" style={styles.blurb}>
            Food, water, clothes, company.{`\n`}Find it nearby. Give what you can.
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
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  art: {
    backgroundColor: colors.mapBackground,
    height: layout.welcomeArtHeight,
    position: 'relative',
  },
  brand: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    left: spacing.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    position: 'absolute',
    top: spacing.md,
  },
  brandMark: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.iconLg,
    justifyContent: 'center',
    width: sizes.iconLg,
  },
  panel: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: border.width,
    flex: 1,
    marginTop: -border.width,
  },
  copy: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  highlight: {
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    marginTop: spacing.xs,
  },
  blurb: { color: colors.bodyMuted, marginTop: spacing.sm },
  actions: {
    gap: spacing.sm,
    marginTop: 'auto',
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
  devLogin: { textAlign: 'center', textDecorationLine: 'underline' },
});
