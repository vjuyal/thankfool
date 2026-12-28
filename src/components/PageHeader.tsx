import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { border, colors, sizes, spacing } from '@/src/theme';

export function PageHeader({ title }: { title: string }) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Back"
        accessibilityRole="button"
        onPress={() => router.canGoBack() ? router.back() : router.replace('/search')}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <ArrowLeft color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
        <AppText size="small">Back</AppText>
      </Pressable>
      <AppText size="display">{title}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, paddingHorizontal: 20, paddingTop: 20 },
  back: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: spacing.xs, minHeight: 44 },
  pressed: { opacity: 0.65 },
});
