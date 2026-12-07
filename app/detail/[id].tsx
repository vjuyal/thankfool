import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, MapPin } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/src/components';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function DetailPlaceholder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <ArrowLeft color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
        <AppText>Back</AppText>
      </Pressable>
      <View style={styles.center}>
        <View style={styles.icon}>
          <MapPin color={colors.black} size={sizes.iconHero} strokeWidth={border.width} />
        </View>
        <AppText size="title">
          Post{' '}
          <AppText size="title" style={styles.highlight}>
            detail.
          </AppText>
        </AppText>
        <AppText size="small">
          A full detail screen comes in a later slice. ({id})
        </AppText>
      </View>
      <Button
        label="Back to nearby"
        onPress={() => router.back()}
        style={styles.button}
        variant="black"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.md,
  },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.stateIcon,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: sizes.stateIcon,
  },
  highlight: { backgroundColor: colors.yellow },
  button: { margin: spacing.md },
});
