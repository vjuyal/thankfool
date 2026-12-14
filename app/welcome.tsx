import { router } from 'expo-router';
import {
  BookOpen,
  Droplets,
  Gift,
  Search,
  Shirt,
  Users,
  Utensils,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  DecorativeMap,
  PinChip,
  Screen,
  UrgencyBadge,
} from '@/src/components';
import { welcomePins } from '@/src/lib/nearby';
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
            {"It's priceless."}
          </AppText>
          <AppText style={styles.blurb}>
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
        </View>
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
});
