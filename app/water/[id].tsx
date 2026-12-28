import * as Location from 'expo-location';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Droplet, Pencil, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  ConfirmSheet,
  CenteredState,
  ErrorState,
  LoadingState,
  NearbyMap,
  PageHeader,
  Screen,
  WaterPointForm,
} from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { WaterPoint } from '@/src/lib/types';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import {
  OwnedWaterPoint,
  WaterPointDraft,
  getWaterPoint,
  removeWaterPoint,
  updateWaterPoint,
} from '@/src/lib/water-points';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function WaterPointScreen() {
  const { session,loading:restoring, postingBlocked } = useAuth();
  const params = useLocalSearchParams<{ created?: string; id: string }>();
  const [point, setPoint] = useState<OwnedWaterPoint & { ownerId: string }>();
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [createdNotice, setCreatedNotice] = useState(params.created === '1');
  const [resolvedAddress, setResolvedAddress] = useState<{
    key: string;
    value: string;
  }>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    if (restoring || !params.id) return;
    setLoading(true);
    setPoint(undefined);
    setEditing(false);
    setConfirmRemove(false);
    setError(undefined);
    try {
      setPoint(await getWaterPoint(params.id));
    } catch (nextError) {
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[load water point]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not load this water point.');
    } finally {
      setLoading(false);
    }
  }, [params.id,restoring,session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    if (!createdNotice) return;
    const timer = setTimeout(() => setCreatedNotice(false), 2600);
    return () => clearTimeout(timer);
  }, [createdNotice]);

  useEffect(() => {
    if (!point) return;
    let active = true;
    const key = `${point.position.lat},${point.position.lng}`;
    void Location.reverseGeocodeAsync({
      latitude: point.position.lat,
      longitude: point.position.lng,
    })
      .then(([result]) => {
        if (!active || !result) return;
        const value = formatAddress(result);
        if (value) setResolvedAddress({ key, value });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [point]);

  const save = async (draft: WaterPointDraft) => {
    if (!mine || postingBlocked) return;
    setSaving(true);
    setError(undefined);
    try {
      await updateWaterPoint(params.id, draft);
      setEditing(false);
      await load();
    } catch (nextError) {
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[update water point]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not save this water point.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!mine) return;
    setRemoving(true);
    setError(undefined);
    try {
      await removeWaterPoint(params.id);
      router.replace('/post');
    } catch (nextError) {
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[remove water point]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not remove this water point.');
      setConfirmRemove(false);
    } finally {
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <PageHeader title="Water point" />
        <LoadingState />
      </Screen>
    );
  }

  if (!point) {
    // A shared water link opened by someone who is not signed in cannot read the
    // point at all: water_points is revoked from anon. That is a sign-in prompt,
    // not a missing point.
    const signedOut = !session;
    return (
      <Screen>
        <PageHeader title="Water point" />
        {signedOut ? (
          <CenteredState
            icon={Droplet}
            title="Sign in to see"
            highlighted="this water point."
            detail="Water points are shared between neighbours who are signed in."
            action="Sign in"
            onAction={() =>
              router.replace({
                pathname: '/sign-in',
                params: { returnTo: `/water/${params.id}` },
              })
            }
          />
        ) : (
          <ErrorState
            title="Water point"
            highlighted="unavailable."
            detail="We couldn’t find this point or you don’t have access."
            action="Retry"
            onAction={() => void load()}
          />
        )}
      </Screen>
    );
  }

  const mine = point.ownerId === session?.user.id;
  const mapPoint: WaterPoint | undefined = point
    ? {
        id: point.id,
        ownerId: point.ownerId,
        ownerFirstName: '',
        name: mine ? point.name + ' · Your water point' : point.name,
        kind: point.kind,
        lat: point.position.lat,
        lng: point.position.lng,
        waterTypes: point.waterTypes,
        opensAt: point.opensAt,
        closesAt: point.closesAt,
        ownerNotes: point.ownerNotes,
        createdAt: point.createdAt,
        distanceM: 0,
        verified: false,
        viewerConfirmed: false,
      }
    : undefined;
  const addressKey = point
    ? `${point.position.lat},${point.position.lng}`
    : undefined;

  return (
    <Screen>
      <PageHeader title="Water point" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {createdNotice ? (
          <View accessibilityRole="alert" style={styles.notice}>
            <AppText size="small">Water point added.</AppText>
          </View>
        ) : null}
        {error ? (
          <AppText accessibilityRole="alert" size="small" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        {mine && point && editing ? (
          <>
            <WaterPointForm
              initial={point}
              onSubmit={(draft) => void save(draft)}
              disabled={postingBlocked}
              pending={saving}
              submitLabel="Save changes"
            />
            <Button label="Cancel" onPress={() => setEditing(false)} variant="white" />
          </>
        ) : null}
        {point && !editing ? (
          <>
            <View style={styles.hero}>
              <View style={styles.icon}>
                <Droplet
                  color={colors.waterInk}
                  fill={colors.waterSurface}
                  size={sizes.iconLg}
                  strokeWidth={border.width}
                />
              </View>
              <View style={styles.copy}>
                <AppText size="small" tone="muted">{mine ? 'Your water point' : 'Water point'}</AppText>
                <AppText size="title">{point.name}</AppText>
                <AppText tone="muted">
                  {point.kind === 'place' ? 'Place' : 'Gate'} ·{' '}
                  {point.waterTypes.join(', ')}
                </AppText>
              </View>
            </View>

            <View style={styles.section}>
              <AppText size="small" tone="muted">
                HOURS
              </AppText>
              <AppText>
                {point.kind === 'gate' ? 'Ask first' : point.opensAt && point.closesAt
                  ? `${point.opensAt.slice(0, 5)}–${point.closesAt.slice(0, 5)}`
                  : 'Always open'}
              </AppText>
            </View>

            <View style={styles.section}>
              <AppText size="small" tone="muted">
                NOTES
              </AppText>
              {point.ownerNotes.length === 0 ? (
                <AppText tone="muted">No owner notes.</AppText>
              ) : (
                point.ownerNotes.map((note) => (
                  <AppText key={note}>• {note}</AppText>
                ))
              )}
            </View>

            <View style={styles.section}>
              <AppText size="small" tone="muted">
                MAP LOCATION
              </AppText>
              <View style={styles.mapFrame}>
                <NearbyMap
                  active
                  center={point.position}
                  posts={[]}
                  selectedWaterPointId={point.id}
                  waterLayerEnabled
                  waterPoints={mapPoint ? [mapPoint] : []}
                />
              </View>
              {resolvedAddress && resolvedAddress.key === addressKey ? (
                <AppText numberOfLines={1} size="small" tone="muted">
                  {resolvedAddress.value}
                </AppText>
              ) : null}
            </View>

            {mine ? <>
            <Button
              icon={Pencil}
              disabled={postingBlocked} disabledReason={postingBlocked?"Posting is restricted on this account.":undefined}
              label="Edit water point"
              onPress={() => setEditing(true)}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmRemove(true)}
              style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
            >
              <Trash2 color={colors.error} size={sizes.iconSm} strokeWidth={border.width} />
              <AppText size="label" style={styles.removeText}>
                Remove water point
              </AppText>
            </Pressable></> : <Button label="View on map" onPress={() => router.replace({ pathname: '/search', params: { waterPoint: point.id } })} />}
          </>
        ) : null}
      </ScrollView>
      <ConfirmSheet
        action="Remove water point"
        destructive
        detail="This removes the spot from the map. Neighbours will no longer see it or ask for water here."
        icon={Trash2}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => void remove()}
        open={confirmRemove}
        pending={removing}
        title="Remove this water point?"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, padding: 20, paddingBottom: spacing.xl },
  notice: {
    backgroundColor: colors.softYellow,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  error: { color: colors.error },
  hero: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.waterSurface,
    borderRadius: radius.md,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  copy: { flex: 1 },
  section: { gap: spacing.xs },
  mapFrame: {
    borderRadius: radius.lg,
    height: 132,
    overflow: 'hidden',
  },
  remove: {
    alignItems: 'center',
    borderColor: colors.error,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: sizes.button,
  },
  removeText: { color: colors.error },
  pressed: { opacity: 0.65 },
});

function formatAddress(address: Location.LocationGeocodedAddress) {
  const street = [address.streetNumber, address.street].filter(Boolean).join(' ');
  return [street, address.city, address.region, address.postalCode]
    .filter(Boolean)
    .join(', ');
}
