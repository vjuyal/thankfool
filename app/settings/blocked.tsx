import { router,useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, CenteredState, ErrorState, LoadingState, PageHeader, Screen } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { BlockedPerson, getBlockedPeople, unblockUser } from '@/src/lib/safety';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, radius, spacing } from '@/src/theme';

export default function BlockedPeopleScreen() {
  return (
    <SessionRequired>
      <BlockedPeopleScreenContent />
    </SessionRequired>
  );
}

function BlockedPeopleScreenContent() {
  const [people, setPeople] = useState<BlockedPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      setPeople(await getBlockedPeople());
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not load blocked people.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void load(), [load]));

  const unblock = async (person: BlockedPerson) => {
    setWorking(person.id);
    setError(undefined);
    try {
      await unblockUser(person.id);
      setPeople((current) => current.filter((item) => item.id !== person.id));
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not unblock this person.');
    } finally {
      setWorking(undefined);
    }
  };

  return (
    <Screen>
      <PageHeader title="Blocked people" />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText tone="muted">
          People you have blocked. They cannot see your posts and you cannot see theirs.
        </AppText>
        {loading ? <LoadingState /> : error && !people.length ? <ErrorState onAction={()=>void load()} detail="We couldn’t load the blocked list."/> : people.length === 0 ? (
          <CenteredState title="No one" highlighted="blocked." detail="You can manage blocked neighbours here." action="Back to settings" onAction={()=>router.replace("/settings")} />
        ) : (
          <View style={styles.list}>
            {people.map((person) => (
              <View key={person.id} style={styles.row}>
                <Avatar firstName={person.firstName} photoUrl={person.photoUrl} size="medium" />
                <AppText size="input" style={styles.grow}>{person.firstName}</AppText>
                <Pressable
                  accessibilityLabel={'Unblock ' + person.firstName}
                  disabled={working === person.id}
                  onPress={() => void unblock(person)}
                  style={({ pressed }) => [styles.unblock, pressed && styles.pressed]}
                >
                  <AppText size="small">{working === person.id ? 'Unblocking…' : 'Unblock'}</AppText>
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {error && people.length ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {flexGrow:1, gap: spacing.lg, padding: 20 },
  list: { borderTopColor: colors.outlineVariant, borderTopWidth: border.width },
  row: {
    alignItems: 'center',
    borderBottomColor: colors.outlineVariant,
    borderBottomWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 68,
  },
  grow: { flex: 1 },
  unblock: { borderColor: colors.outlineVariant, borderRadius: radius.pill, borderWidth: border.width, minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md },
  error: { color: colors.error },
  pressed: { opacity: 0.65 },
});
