import { router, useLocalSearchParams } from 'expo-router';
import {
  AlertTriangle,
  Ban,
  Check,
  ChevronRight,
  Flag,
  Megaphone,
  MoreHorizontal,
  Shapes,
  Shield,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, PageHeader, Screen } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { reportLabel } from '@/src/lib/report-reasons';
import { ReportTargetType, submitReport } from '@/src/lib/safety';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

const reasons = [
  { icon: Ban, label: 'Not free' },
  { icon: Megaphone, label: 'Spam or ad' },
  { icon: Shapes, label: 'Wrong category' },
  { icon: Shield, label: 'Feels unsafe' },
  { icon: MoreHorizontal, label: 'Something else' },
] as const;

export default function ReportScreen() {
  return (
    <SessionRequired>
      <ReportScreenContent />
    </SessionRequired>
  );
}

function ReportScreenContent() {
  const params = useLocalSearchParams<{
    targetType: ReportTargetType;
    targetId: string;
    targetName?: string;
    targetOwnerId?: string;
    ownerName?: string;
  }>();
  const [submitting, setSubmitting] = useState<string>();
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string>();

  const report = async (reason: string) => {
    setSubmitting(reason);
    setError(undefined);
    try {
      await submitReport(params.targetType, params.targetId, reason);
      setComplete(true);
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not send this report.');
    } finally {
      setSubmitting(undefined);
    }
  };

  if (complete) {
    return (
      <Screen>
        <View style={styles.outcome}>
          <AppText style={styles.center} tone="muted">{"Thanks, we'll take a look"}</AppText>
          {params.targetOwnerId && params.ownerName ? (
            <Button
              icon={Ban}
              label={'Block ' + params.ownerName}
              onPress={() =>
                router.replace({
                  pathname: '/block',
                  params: { userId: params.targetOwnerId, name: params.ownerName },
                })
              }
              variant="white"
            />
          ) : null}
          <Button icon={Check} label="Done" onPress={() => router.back()} variant="white" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader title="Report" />
      <View style={styles.content}>
        <View style={styles.target}>
          <Flag color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          <AppText size="input" numberOfLines={2}>{params.targetName ?? 'This item'}</AppText>
        </View>
        <AppText size="title">What’s wrong?</AppText>
        <View style={styles.reasons}>
          {reasons.map(({ icon: Icon, label }) => (
            <Pressable
              disabled={Boolean(submitting)}
              key={label}
              onPress={() => void report(label)}
              style={({ pressed }) => [styles.reason, pressed && styles.pressed]}
            >
              <View style={styles.reasonIcon}><Icon color={colors.black} size={sizes.iconMd} strokeWidth={border.width} /></View>
              <AppText size="input" style={styles.grow}>{submitting === label ? 'Sending…' : reportLabel(label)}</AppText>
              <ChevronRight color={colors.muted} size={sizes.iconMd} strokeWidth={border.width} />
            </Pressable>
          ))}
        </View>
        <View style={styles.note}>
          <AlertTriangle color={colors.muted} size={sizes.iconSm} strokeWidth={border.width} />
          <AppText size="small" tone="muted">One tap. Straight to review.</AppText>
        </View>
        {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, padding: 20 },
  target: { alignItems: 'center', backgroundColor: colors.surfaceLow, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  reasons: { borderTopColor: colors.outlineVariant, borderTopWidth: border.width },
  reason: { alignItems: 'center', borderBottomColor: colors.outlineVariant, borderBottomWidth: border.width, flexDirection: 'row', gap: spacing.sm, minHeight: 60 },
  reasonIcon: { alignItems: 'center', backgroundColor: colors.softYellow, borderRadius: radius.pill, height: 40, justifyContent: 'center', width: 40 },
  grow: { flex: 1 },
  note: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  outcome: { alignItems: 'center', flex: 1, gap: spacing.md, justifyContent: 'center', padding: 20 },
  center: { maxWidth: 310, textAlign: 'center' },
  error: { color: colors.error },
  pressed: { opacity: 0.65 },
});
