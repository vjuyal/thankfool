import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Image, Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';

import { AppText, Button, CenteredState, PageHeader, Screen } from '@/src/components';
import {ConfirmSheet} from '@/src/components/ConfirmSheet';
import {Trash2} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdminReports } from '@/src/components/AdminReports';
import { SessionRequired } from '@/src/components/SessionRequired';
import {
  AdminReport,
  PendingVerification,
  getAdminReports,
  getAdminSelfieUrl,
  getPendingVerifications,
  isCurrentUserAdmin,
  reviewVerification,
} from '@/src/lib/admin';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, radius, spacing } from '@/src/theme';

type Tab = 'Verifications' | 'Reports';
const tabs: Tab[] = ['Verifications', 'Reports'];

export default function AdminScreen() {
  return (
    <SessionRequired>
      <AdminArea />
    </SessionRequired>
  );
}

function AccessUnavailable() {
  return (
    <Screen>
      <PageHeader title="Admin" />
      <View style={styles.content}>
        <AppText>Admin access is required.</AppText>
        <Button label="Go to Near you" onPress={() => router.replace('/search')} />
      </View>
    </Screen>
  );
}

function AdminArea() {
  const focused = useIsFocused();
  const [allowed, setAllowed] = useState<boolean>();
  const [tab, setTab] = useState<Tab>('Verifications');
  const [verifications, setVerifications] = useState<PendingVerification[]>([]);
  const [reports, setReports] = useState<AdminReport[]>();
  const [latestDecision, setLatestDecision] = useState<string>();
  const pendingCount = reports?.[0]?.pending_count ?? 0;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [revision, setRevision] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (!focused) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError(undefined);
      try {
        const access = await isCurrentUserAdmin();
        if (!active) return;
        setAllowed(access);
        if (!access) {
          setVerifications([]);
          setReports(undefined);
          return;
        }
        if (tab === 'Verifications') {
          const rows = await getPendingVerifications();
          if (!active) return;
          setVerifications(rows);
          // A count failure must not prevent review of a pending selfie.
          void getAdminReports().then(
            (queue) => {
              if (active) setReports(queue);
            },
            () => {
              if (active) setReports(undefined);
            },
          );
        } else {
          const rows = await getAdminReports();
          if (active) setReports(rows);
        }
      } catch (cause) {
        if (!active) return;
        setVerifications([]);
        setReports(undefined);
        setError(formatError(cause, 'Could not load this queue.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [focused, revision, tab]);

  const perform = async (id: string, action: () => Promise<void>) => {
    setBusy(id);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(formatError(cause, 'Could not complete this action. Try again.'));
    } finally {
      setBusy(undefined);
    }
  };

  const review = (row: PendingVerification, decision: 'approve' | 'reject') =>
    perform(row.id, async () => {
      try {
        await reviewVerification(row.id, decision, row.submitted_at);
      } catch (cause) {
        try {
          setVerifications(await getPendingVerifications());
        } catch {
          setVerifications([]);
        }
        throw cause;
      }
      setVerifications((previous) => previous.filter((item) => item.id !== row.id));
      setRevision((value) => value + 1);
    });

  if (allowed === false) return <AccessUnavailable />;

  return (
    <Screen>
      <PageHeader title="Admin" />
      {allowed ? (
        <View accessibilityRole="tablist" style={styles.tabs}>
          {tabs.map((item) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item }}
              disabled={!!busy}
              key={item}
              onPress={() => {
                if (item === tab) return;
                setLoading(true);
                setLatestDecision(undefined);
                scrollRef.current?.scrollTo({ y: 0, animated: false });
                setTab(item);
              }}
              style={[styles.tab, tab === item && styles.selected]}
            >
              <AppText size="label">
                {item === 'Reports' && reports ? 'Reports (' + pendingCount + ')' : item}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          tab === 'Reports' && styles.reportsContent,
        ]}
        refreshControl={
          <RefreshControl
            enabled={!busy}
            refreshing={loading}
            onRefresh={() => {
              if (!busy) setRevision((value) => value + 1);
            }}
          />
        }
      >
        {error ? (
          <AppText accessibilityRole="alert" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        {loading || !allowed ? null : tab === 'Verifications' ? (
          verifications.length === 0 && !error ? (
            <CenteredState title="All" highlighted="clear." detail="No selfies are waiting for review." action="Refresh" onAction={()=>setRevision(value=>value+1)} />
          ) : (
            verifications.map((row) => (
              <VerificationCard
                key={`${row.id}:${row.submitted_at}`}
                busy={!!busy}
                onReview={(decision) => void review(row, decision)}
                row={row}
              />
            ))
          )
        ) : reports ? (
          <AdminReports onRefresh={()=>setRevision(value=>value+1)}
            rows={reports}
            busy={!!busy}
            latestDecision={latestDecision}
            onAction={(row, action) =>
              void perform(row.id, async () => {
                try {
                  await action();
                } catch (cause) {
                  scrollRef.current?.scrollTo({ y: 0, animated: false });
                  throw cause;
                }
                try {
                  const queue = await getAdminReports();
                  setReports(queue);
                  const newlyClosed = row.report_state === 'pending';
                  setLatestDecision(newlyClosed ? row.id : undefined);
                  if (newlyClosed) scrollRef.current?.scrollTo({ y: 0, animated: false });
                } catch (cause) {
                  // A completed decision must never leave a stale, actionable card.
                  setReports(undefined);
                  setError(
                    formatError(cause, 'Decision saved. Pull down to reload reports.'),
                  );
                }
              })
            }
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function VerificationCard({
  row,
  busy,
  onReview,
}: {
  row: PendingVerification;
  busy: boolean;
  onReview: (decision: 'approve' | 'reject') => void;
}) {
  const [preview, setPreview] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [photoStatus, setPhotoStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [photo, setPhoto] = useState<string>();
  const [attempt,setAttempt]=useState(0);
  useEffect(() => {
    if (!row.has_selfie) return;
    setPhotoStatus("loading");setPhoto(undefined);
    let active = true;
    void getAdminSelfieUrl(row).then(
      (url) => {
        if (active) setPhoto(url);
      },
      () => {
        if (active) setPhotoStatus('failed');
      },
    );
    return () => {
      active = false;
    };
  }, [row,attempt]);

  return (
    <View style={styles.card}>
      {photo && photoStatus !== 'failed' ? (
<Pressable accessibilityRole="button" accessibilityLabel="Open full-size selfie" onPress={()=>setPreview(true)}>
        <Image resizeMode="contain"
          accessibilityLabel="Verification selfie"
          onError={() => setPhotoStatus('failed')}
          onLoad={() => setPhotoStatus('ready')}
          source={{ uri: photo, cache: 'reload' }}
          style={styles.selfie} />
        </Pressable>
      ) : (
        <AppText tone="muted">
          {row.has_selfie && photoStatus==="loading"?"Loading selfie…":"Selfie unavailable."}
        </AppText>
      )}
      {photoStatus==="failed" && <Button variant="white" label="Retry selfie" onPress={()=>setAttempt(n=>n+1)} />}
      <AppText size="heading">{row.first_name || 'Name unavailable'}</AppText>
      <AppText tone="muted">{row.phone || 'No phone on account'}</AppText>
      <AppText size="small" tone="muted">
        {pendingAge(row.submitted_at)}
      </AppText>
      {preview && photo && <Modal visible onRequestClose={()=>setPreview(false)}>
        <SafeAreaView style={styles.preview}>
          <Image resizeMode="contain" accessibilityLabel="Full-size verification selfie" source={{uri:photo}} style={{flex:1,width:'100%'}}/>
          <Button label="Close" onPress={()=>setPreview(false)}/>
        </SafeAreaView>
      </Modal>}
      <ConfirmSheet open={rejecting} destructive icon={Trash2} title={'Reject '+(row.first_name || 'this selfie')+'?'} detail="Only reject if you can’t verify the person from this photo. Rejection permanently deletes the selfie and they’ll need to submit another one." action="Reject and delete selfie" cancelLabel="Cancel" onClose={()=>setRejecting(false)} onConfirm={()=>{setRejecting(false);onReview('reject');}}/>
      <View style={styles.actions}>
        <Button
          disabled={
            busy ||
            row.review_approved === false ||
            (row.review_approved === null && photoStatus !== 'ready')
          }
          disabledReason={row.review_approved===false?'Finish the pending rejection.':row.review_approved===null && photoStatus!=='ready'?'Review the selfie before approving.':undefined}
          label={row.review_approved === true ? 'Retry approval' : 'Approve'}
          onPress={() => onReview('approve')}
          style={styles.action}
        />
        <Button
          disabled={busy || row.review_approved === true}
          label={row.review_approved === false ? 'Retry rejection' : 'Reject'}
          onPress={() => setRejecting(true)}
          style={styles.action}
          variant="white"
        />
      </View>
    </View>
  );
}

function pendingAge(value: string | null) {
  if (!value) return 'Submission time unavailable';
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60_000));
  if (minutes === 0) return 'Submitted just now';
  if (minutes < 60) return `Pending for ${minutes} min`;
  if (minutes < 1440) return `Pending for ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / 1440);
  return `Pending for ${days} ${days === 1 ? 'day' : 'days'}`;
}

function formatError(error: unknown, fallback: string) {
  return __DEV__ ? formatSupabaseDiagnostic(error) : fallback;
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: 20 },
  tabs: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: spacing.md,
  },
  tab: {
    alignItems: 'center',
    borderColor: colors.transparent,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    padding: spacing.xs,
  },
  selected: { backgroundColor: colors.yellow, borderColor: colors.black },
  card: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    gap: spacing.sm,
    padding: spacing.md,
  },
  preview: {flex:1,padding:spacing.md,backgroundColor:colors.surface}, selfie: { aspectRatio: 3/4, borderRadius: radius.md, width: '100%', maxWidth:390,alignSelf:'center' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  reportsContent: { flexGrow: 1, paddingBottom: spacing.xl },
  error: { color: colors.error },
});
