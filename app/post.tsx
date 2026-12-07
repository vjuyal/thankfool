import { Camera, Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, BottomBar, Button, Card, Screen } from '@/src/components';
import { border, colors, sizes, spacing } from '@/src/theme';

export default function PostScreen() {
  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="heading">Posts</AppText>
      </View>
      <View style={styles.content}>
        <AppText size="small">Posting unlocks after your selfie.</AppText>
        <Card style={styles.locked}>
          <View style={styles.titleRow}>
            <Lock color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
            <AppText size="heading">Posting is locked.</AppText>
          </View>
          <AppText size="small">Finish your selfie to post.</AppText>
          <Button
            icon={Camera}
            label="Finish selfie"
            onPress={() => undefined}
            variant="white"
          />
        </Card>
      </View>
      <BottomBar active="posts" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md },
  content: {
    flex: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    padding: spacing.md,
  },
  locked: { backgroundColor: colors.yellow, gap: spacing.sm, padding: spacing.md },
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
});
