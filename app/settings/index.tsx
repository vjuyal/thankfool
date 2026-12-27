import { router } from 'expo-router';
import {
  ChevronRight,
  FileText,
  LogOut,
  Pencil,
  ShieldAlert,
  Trash2,
  UserX,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, ConfirmSheet, PageHeader, Screen } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { useAuth } from '@/src/lib/auth';
import { deleteAccount } from '@/src/lib/safety';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, sizes, spacing } from '@/src/theme';

type Confirming = 'logout' | 'delete';

const rows = [
  { icon: Pencil, label: 'Edit profile', route: '/settings/edit-profile' },
  { icon: UserX, label: 'Blocked people', route: '/settings/blocked' },
  { icon: ShieldAlert, label: 'Safety', route: '/settings/safety' },
  { icon: FileText, label: 'Terms and Privacy', route: '/settings/legal' },
] as const;

export default function SettingsScreen() {
  return (
    <SessionRequired>
      <SettingsScreenContent />
    </SessionRequired>
  );
}

function SettingsScreenContent() {
  const { signOut } = useAuth();
  const [confirming, setConfirming] = useState<Confirming>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const logOut = async () => {
    setPending(true);
    setError(undefined);
    try {
      await signOut();
      router.replace('/profile');
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not log out.');
      setPending(false);
    }
  };

  const removeAccount = async () => {
    setPending(true);
    setError(undefined);
    try {
      await deleteAccount();
      router.replace('/profile');
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not delete your account.');
      setPending(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText tone="muted">Your settings</AppText>
        <View style={styles.rows}>
          {rows.map(({ icon: Icon, label, route }) => (
            <SettingRow icon={Icon} key={label} label={label} onPress={() => router.push(route)} />
          ))}
          <SettingRow icon={LogOut} label="Log out" onPress={() => setConfirming('logout')} />
          <SettingRow destructive icon={Trash2} label="Delete account" onPress={() => setConfirming('delete')} />
        </View>
        {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
      </ScrollView>
      <ConfirmSheet
        action="Log out"
        detail="You can sign back in with Google or an email code."
        icon={LogOut}
        onClose={() => !pending && setConfirming(undefined)}
        onConfirm={() => void logOut()}
        open={confirming === 'logout'}
        pending={pending}
        title="Log out?"
      />
      <ConfirmSheet
        action="Delete account"
        destructive
        detail="Your posts, chats and tick are removed. This can’t be undone."
        icon={Trash2}
        onClose={() => !pending && setConfirming(undefined)}
        onConfirm={() => void removeAccount()}
        open={confirming === 'delete'}
        pending={pending}
        title="Delete account?"
      />
    </Screen>
  );
}

function SettingRow({
  destructive,
  icon: Icon,
  label,
  onPress,
}: {
  destructive?: boolean;
  icon: typeof Pencil;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon color={destructive ? colors.error : colors.black} size={sizes.iconMd} strokeWidth={border.width} />
      <AppText size="input" style={[styles.grow, destructive && styles.error]}>{label}</AppText>
      <ChevronRight color={destructive ? colors.error : colors.muted} size={sizes.iconMd} strokeWidth={border.width} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: 20 },
  rows: { borderTopColor: colors.outlineVariant, borderTopWidth: border.width },
  row: {
    alignItems: 'center',
    borderBottomColor: colors.outlineVariant,
    borderBottomWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 60,
  },
  grow: { flex: 1 },
  error: { color: colors.error },
  pressed: { opacity: 0.65 },
});
