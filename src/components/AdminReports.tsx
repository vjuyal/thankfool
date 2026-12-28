import { Ban, ChevronDown, ChevronUp, ClipboardCheck, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { ConfirmSheet } from './ConfirmSheet';
import { categoryIcons } from './PostCard';
import { Screen } from './Screen';
import { CenteredState } from './States';

import { AdminReport, ReportDecision, decideReport, undoReport } from '@/src/lib/admin';
import { formatRelativeTime } from '@/src/lib/format';
import { reportHeadline } from '@/src/lib/report-reasons';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

type QueueProps = {
  onRefresh:()=>void; rows: AdminReport[];
  busy: boolean;
  latestDecision?: string;
  onAction: (row: AdminReport, action: () => Promise<void>) => void;
};

function itemName(row: AdminReport) {
  if (row.target_type === 'user')
    return row.reported_name || row.target_title || 'Unavailable person';
  return (
    row.target_title ||
    (row.target_type === 'post' ? 'Unavailable post' : 'Unavailable water point')
  );
}

function outcome(row: AdminReport) {
  if (row.report_state === 'dismissed') return 'Dismissed';
  return row.target_type === 'post' ? 'Post removed' : 'Person restricted';
}

function reportAge(row: AdminReport, now: number) {
  return formatRelativeTime(row.resolved_at ?? row.created_at, now);
}

export function AdminReports({ onRefresh, rows, busy, latestDecision, onAction }: QueueProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState<AdminReport>();
  const [viewing, setViewing] = useState<AdminReport>();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const pending = rows.filter((row) => row.report_state === 'pending');
  const closed = rows
    .filter((row) => row.report_state !== 'pending')
    .sort(
      (a, b) =>
        Date.parse(b.resolved_at ?? b.created_at) -
        Date.parse(a.resolved_at ?? a.created_at),
    );
  const justClosed = closed.find((row) => row.id === latestDecision && !row.undone_at);
  const removing = confirm?.target_type === 'post';
  const decide = (row: AdminReport, decision: ReportDecision) => {
    if (busy) return;
    setConfirm(undefined);
    onAction(row, () => decideReport(row.id, decision));
  };

  return (
    <>
      {justClosed ? (
        <View accessibilityRole="alert" style={styles.outcome}>
          <AppText size="input">{outcome(justClosed)}</AppText>
          <AppText numberOfLines={2} tone="muted">
            {itemName(justClosed)}
          </AppText>
          <AppText size="small" tone="muted">
            {reportAge(justClosed, now)}
          </AppText>
        </View>
      ) : null}
      {pending.length === 0 ? (
        <CenteredState
          title="All"
          highlighted="clear."
          detail="No reports are waiting for review."
          icon={ClipboardCheck} action="Refresh" onAction={onRefresh}
        />
      ) : (
        pending.map((row) => (
          <PendingCard
            key={row.id}
            row={row}
            now={now}
            busy={busy}
            onView={() => setViewing(row)}
            onConfirm={() => setConfirm(row)}
            onDismiss={() => decide(row, 'dismiss')}
          />
        ))
      )}
      <View style={styles.closed}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={styles.toggle}
        >
          <AppText size="label" tone="muted">
            Closed ({closed.length})
          </AppText>
          {expanded ? (
            <ChevronUp color={colors.muted} size={sizes.iconSm} />
          ) : (
            <ChevronDown color={colors.muted} size={sizes.iconSm} />
          )}
        </Pressable>
        {expanded
          ? closed.map((row) => (
              <View style={styles.closedRow} key={row.id}>
                <View style={styles.grow}>
                  <AppText size="label">{outcome(row)}</AppText>
                  <AppText tone="muted" numberOfLines={2}>
                    {itemName(row)}
                  </AppText>
                  <AppText tone="muted" size="small">
                    {reportAge(row, now)}
                  </AppText>
                  {row.undone_at ? (
                    <AppText size="small" tone="muted">
                      Undone · {formatRelativeTime(row.undone_at, now)}
                    </AppText>
                  ) : null}
                </View>
                {row.can_undo ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Undo ' + outcome(row) + ' for ' + itemName(row)}
                    disabled={busy}
                    onPress={() => onAction(row, () => undoReport(row.id))}
                    style={styles.link}
                  >
                    <AppText tone="muted" size="small">
                      Undo
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            ))
          : null}
      </View>
      {confirm ? (
        <ConfirmSheet
          open
          destructive
          cancelLabel="Cancel"
          title={
            removing
              ? 'Remove this post?'
              : 'Restrict ' + (confirm.reported_name || 'this person') + '?'
          }
          detail={
            removing
              ? 'Neighbours will stop seeing this post. Its owner can still read it in My Posts. You can undo this in Closed.'
              : 'Their posts and water points will disappear from Near you. They won’t be able to post or message until you undo this in Closed.'
          }
          icon={removing ? Trash2 : Ban}
          action={removing ? 'Remove post' : 'Restrict person'}
          onClose={() => setConfirm(undefined)}
          onConfirm={() => decide(confirm, removing ? 'remove_post' : 'restrict_person')}
        />
      ) : null}
      {viewing ? (
        <Modal animationType="slide" onRequestClose={() => setViewing(undefined)}>
          <Screen>
            <ScrollView contentContainerStyle={styles.preview}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setViewing(undefined)}
                style={styles.link}
              >
                <AppText size="label">Back to reports</AppText>
              </Pressable>
              {viewing.target_photo_url ? (
                <Image
                  accessibilityLabel={itemName(viewing)} source={{ uri: viewing.target_photo_url }}
                  style={styles.photo}
                  resizeMode="contain"
                />
              ) : null}
              <AppText size="heading">{itemName(viewing)}</AppText>
              <AppText tone="muted">
                {viewing.reported_name || 'Neighbour'} · {viewing.category}
              </AppText>
            </ScrollView>
          </Screen>
        </Modal>
      ) : null}
    </>
  );
}

function PendingCard({
  row,
  now,
  busy,
  onView,
  onConfirm,
  onDismiss,
}: {
  row: AdminReport;
  now: number;
  busy: boolean;
  onView: () => void;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const isPost = row.target_type === 'post';
  const Icon = categoryIcons[row.category ?? 'other'] ?? categoryIcons.other;
  const name =
    row.reported_name || (row.target_type === 'user' && row.target_title) || 'Name unavailable';
  const joined = row.member_since
    ? new Date(row.member_since).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : null;
  const unavailable = isPost
    ? !row.target_exists || row.post_state === 'removed'
    : !row.user_state || row.user_state === 'restricted';
  const [failed, setFailed] = useState(false);
  return (
    <View style={styles.card}>
      <View style={styles.identity}>
        {isPost ? (
          <View style={styles.tile}>
            {row.target_photo_url && !failed ? (
              <Image
                accessibilityLabel={itemName(row)} resizeMode="contain" source={{ uri: row.target_photo_url }}
                style={StyleSheet.absoluteFill}
                onError={() => setFailed(true)}
              />
            ) : (
              <Icon size={sizes.iconLg} color={colors.black} strokeWidth={border.width} />
            )}
          </View>
        ) : (
          <Avatar
            size={56}
            firstName={name}
            photoUrl={row.target_photo_url ?? undefined}
            verified={row.verified === true}
          />
        )}
        <View style={styles.grow}>
          <AppText numberOfLines={2} size="input">
            {isPost ? itemName(row) : name}
          </AppText>
          {isPost ? <AppText size="small">Posted by {name}</AppText> : null}
          {isPost ? (
            row.target_exists ? (
              <Pressable
                accessibilityRole="link"
                onPress={onView}
                hitSlop={8}
                style={styles.viewPost}
              >
                <AppText size="small" tone="muted" style={styles.underline}>
                  View post
                </AppText>
              </Pressable>
            ) : (
              <AppText size="small" tone="muted">
                Post unavailable
              </AppText>
            )
          ) : (
            <AppText size="small" tone="muted">
              {joined ? 'Member since ' + joined + ' · ' : ''}
              {row.post_count} {row.post_count === 1 ? 'post' : 'posts'}
            </AppText>
          )}
          {row.target_type === 'water_point' ? (
            <AppText size="small" tone="muted">
              Water point · {itemName(row)}
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={styles.copy}>
        <AppText size="title" style={styles.reason}>
          {reportHeadline(row.reason)}
        </AppText>
        <AppText size="small" tone="muted">
          Reported by {row.reporter_name || 'Neighbour'} ·{' '}
          {formatRelativeTime(row.created_at, now)}
        </AppText>
        {!isPost && row.reports_30d > 1 ? (
          <AppText size="small" tone="muted">
            {row.reports_30d} reports in 30 days
          </AppText>
        ) : null}
        {row.removed_count > 0 ? (
          <AppText size="small" tone="muted">
            {row.removed_count} {row.removed_count === 1 ? 'post' : 'posts'} removed
            before
          </AppText>
        ) : null}
        {unavailable ? (
          <AppText size="small" tone="muted">
            {isPost
              ? row.target_exists
                ? 'Post already removed'
                : 'Post unavailable'
              : row.user_state === 'restricted'
                ? 'Person already restricted'
                : 'Person unavailable'}
          </AppText>
        ) : null}
      </View>
      <View>
        <Button disabled={busy} label="Dismiss" onPress={onDismiss} />
        <Pressable accessibilityRole="button" disabled={busy || unavailable} onPress={onConfirm} style={styles.dismiss}>
          <AppText size="label" style={{color:colors.error}}>{isPost?'Remove post':'Restrict person'}</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderColor: colors.outlineVariant,
    borderWidth: border.width,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    padding: spacing.md,
    paddingBottom: spacing.xxs,
    gap: spacing.md,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tile: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.yellow,
  },
  grow: { flex: 1, gap: spacing.xxs },
  viewPost: { alignSelf: 'flex-start', minHeight: 24, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  copy: { gap: spacing.xxs },
  reason: { fontSize: 23, lineHeight: 30, color: colors.black },
  dismiss: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, paddingHorizontal: spacing.xs, justifyContent: 'center' },
  closed: { borderTopColor: colors.outlineVariant, borderTopWidth: border.width },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
  },
  closedRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    borderTopColor: colors.outlineVariant,
    borderTopWidth: border.width,
    paddingVertical: spacing.sm,
  },
  outcome: {
    padding: spacing.md,
    gap: spacing.xxs,
    borderRadius: radius.lg,
    backgroundColor: colors.softYellow,
  },
  preview: { padding: spacing.lg, gap: spacing.md },
  photo: { width: '100%', aspectRatio: 1.2, borderRadius: radius.md },
});
