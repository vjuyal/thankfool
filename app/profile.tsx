import { router } from 'expo-router';
import { CircleUserRound, LogOut } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, BottomBar, Button, Screen } from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { sizes, spacing } from '@/src/theme';

export default function ProfileScreen() {
  const { signOut } = useAuth();
  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="heading">Me</AppText>
      </View>
      <View style={styles.center}>
        <CircleUserRound size={sizes.iconHero} />
        <AppText size="title">Coming soon.</AppText>
        <AppText size="small">Profiles arrive in a later slice.</AppText>
      </View>
      {__DEV__ ? (
        <Button
          icon={LogOut}
          label="Dev sign out"
          onPress={() => {
            void signOut().then(() => router.replace('/welcome'));
          }}
          style={styles.signOut}
          variant="white"
        />
      ) : null}
      <BottomBar active="profile" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md },
  center: { alignItems: 'center', flex: 1, gap: spacing.sm, justifyContent: 'center' },
  signOut: { margin: spacing.md, marginBottom: sizes.bottomBarClearance },
});
