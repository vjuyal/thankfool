import { router } from 'expo-router';
import { Droplet } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import {
  AppText,
  ConfirmSheet,
  PageHeader,
  Screen,
  WaterPointForm,
} from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { useAuth } from '@/src/lib/auth';
import { requireVerification } from '@/src/lib/onboarding';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { WaterPointDraft, createWaterPoint } from '@/src/lib/water-points';
import { colors, sizes, spacing } from '@/src/theme';

export default function NewWaterPointScreen() {
  return (
    <SessionRequired>
      <NewWaterPointScreenContent />
    </SessionRequired>
  );
}

function NewWaterPointScreenContent() {
  const { postingBlocked } = useAuth();
  const [draft, setDraft] = useState<WaterPointDraft>();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    void requireVerification('/water/new');
  }, []);

  const save = async () => {
    if (!draft || postingBlocked) return;
    setSaving(true);
    setError(undefined);
    try {
      const id = await createWaterPoint(draft);
      if (!id) return;
      setConfirming(false);
      router.replace({ pathname: '/water/[id]', params: { created: '1', id } });
    } catch (nextError) {
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[create water point]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not add this water point. Try again.');
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Add a water point" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText tone="muted">
          Add a public place or a shared gate where neighbours can get drinking water.
        </AppText>
        <WaterPointForm
          onSubmit={(nextDraft) => {
            setDraft(nextDraft);
            setConfirming(true);
          }}
          disabled={postingBlocked}
          pending={saving}
          submitLabel="Review water point"
        />
        {error ? (
          <AppText accessibilityRole="alert" size="small" style={styles.error}>
            {error}
          </AppText>
        ) : null}
      </ScrollView>
      <ConfirmSheet
        cancelLabel="Cancel"
        action="Put it on the map"
        detail="This puts the spot on the map so neighbours within 3 km can ask you for water. You can remove it at any time."
        icon={Droplet}
        onClose={() => setConfirming(false)}
        onConfirm={() => void save()}
        open={confirming}
        pending={saving || postingBlocked}
        title="Share this water point?"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    padding: 20,
    paddingBottom: sizes.bottomBarClearance,
  },
  error: { color: colors.error },
});
