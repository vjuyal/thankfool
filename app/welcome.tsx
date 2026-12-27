import { router } from 'expo-router';
import {
  BookOpen,
  Droplets,
  ArrowRight,
  Shirt,
  Users,
  Utensils,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  DecorativeMap,
  PinChip,
  Screen,
  UrgencyBadge,
} from '@/src/components';
import { devToolsEnabled } from '@/src/lib/dev-tools';
import { welcomePins } from '@/src/lib/nearby';
import { completeWelcome } from '@/src/lib/onboarding';
import { placeholderImages } from '@/src/lib/placeholders';
import { border, colors, layout, radius, spacing } from '@/src/theme';

export default function WelcomeScreen() {
  const [biryani, jacket, water, books, bread, walk] = welcomePins;

  return (
    <Screen>
      <View style={styles.art}>
        <DecorativeMap showYouDot />
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <View style={styles.brandDot} />
          </View>
          <AppText>Thankfool</AppText>
        </View>
        <PinChip
          icon={Utensils}
          image={placeholderImages[biryani.image]}
          label={biryani.label}
          style={layout.welcomePins.biryani}
        />
        <PinChip
          icon={Shirt}
          image={placeholderImages[jacket.image]}
          label={jacket.label}
          style={layout.welcomePins.jacket}
        />
        <PinChip icon={Droplets} label={water.label} style={layout.welcomePins.water} />
        <UrgencyBadge
          icon={Utensils}
          label="Going fast"
          style={layout.welcomePins.fast}
        />
        <PinChip icon={BookOpen} label={books.label} style={layout.welcomePins.books} />
        <PinChip
          icon={Utensils}
          image={placeholderImages[bread.image]}
          label={bread.label}
          style={layout.welcomePins.bread}
        />
        <PinChip
          icon={Users}
          label={`${walk.label} · 2 going`}
          style={layout.welcomePins.walk}
        />
      </View>
      <View style={styles.panel}>
        <View style={styles.copy}>
          <AppText size="hero">Be{`\n`}Thankfool.</AppText>
          <AppText size="heading" style={styles.highlight}>
            It is priceless.
          </AppText>
          <AppText style={styles.blurb}>
            Food, water, clothes, company. Find it nearby. Give what you can.
          </AppText>
        </View>
        <View style={styles.actions}>
          <Button
            icon={ArrowRight}
            label="Continue"
            onPress={() => {
              void completeWelcome().then(() => router.replace('/search'));
            }}
          />
        </View>
        {__DEV__ && devToolsEnabled ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/dev-login')}
            style={({ pressed }) => [styles.devLink, pressed && styles.pressed]}
          >
            <AppText size="tiny" style={styles.devLinkText}>
              Dev sign in
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  art: {
    backgroundColor: colors.surfaceLow,
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  brand: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    flexDirection: 'row',
    gap: spacing.xs,
    left: 20,
    paddingHorizontal: 14,
    paddingVertical: spacing.xs,
    position: 'absolute',
    top: 20,
  },
  brandMark: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 16,
    justifyContent: 'center',
    width: 16,
  },
  brandDot: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    height: 6,
    width: 6,
  },
  panel: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    flexShrink: 0,
    gap: 20,
    marginTop: -border.strong,
    paddingBottom: spacing.xl,
  },
  copy: { gap: 10, paddingHorizontal: 20, paddingTop: spacing.lg },
  highlight: {
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: spacing.xxs,
  },
  blurb: { color: colors.bodyMuted, marginTop: spacing.xxs },
  actions: {
    gap: spacing.sm,
    paddingHorizontal: 20,
  },
  devLink: {
    alignSelf: 'center',
    marginTop: -spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  devLinkText: { color: colors.bodyMuted, textDecorationLine: 'underline' },
  pressed: { opacity: 0.65 },
});
