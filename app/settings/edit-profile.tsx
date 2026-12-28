import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText, Avatar, Button, LoadingState, PageHeader, Screen } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { signInDestination } from '@/src/lib/onboarding';
import { UserProfile, getMyProfile, saveProfile } from '@/src/lib/safety';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, radius, spacing, typography } from '@/src/theme';

export default function EditProfileScreen() {
  return (
    <SessionRequired>
      <EditProfileScreenContent />
    </SessionRequired>
  );
}

function EditProfileScreenContent() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [profile, setProfile] = useState<UserProfile>();
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    void getMyProfile()
      .then((next) => {
        if (!next) { setError('Could not load your profile.'); return; }
        setProfile(next);
        setName(next.firstName);
      })
      .catch((nextError) =>
        setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not load your profile.'),
      );
  }, []);

  const choosePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Allow photo access to change your photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const save = async () => {
    setSaving(true);
    setError(undefined);
    try {
      await saveProfile(name, photo);
      if (returnTo) router.replace(signInDestination(returnTo));
      else if (router.canGoBack()) router.back();
      else router.replace('/profile');
    } catch (nextError) {
      setError(__DEV__ ? formatSupabaseDiagnostic(nextError) : 'Could not save your profile.');
      setSaving(false);
    }
  };

  if (!profile && !error) return <LoadingState />;

  return (
    <Screen>
      <PageHeader title={profile && !profile.firstName ? 'Add your first name' : 'Edit profile'} />
      <View style={styles.content}>
        {profile && !profile.firstName ? <AppText tone="muted">Your profile is unfinished. What should your neighbours call you?</AppText> : null}
        <View style={styles.photoRow}>
          <Avatar
            firstName={name}
            photoUrl={photo?.uri ?? profile?.photoUrl}
            size="large"
            verified={profile?.verified}
          />
          <Pressable onPress={() => void choosePhoto()} style={styles.changePhoto}>
            <Camera color={colors.black} size={20} strokeWidth={border.width} />
            <AppText size="label">Change photo</AppText>
          </Pressable>
        </View>
        <View style={styles.field}>
          <AppText size="small" tone="muted">FIRST NAME</AppText>
          <TextInput
            accessibilityLabel="First name"
            autoCapitalize="words"
            maxLength={50}
            onChangeText={setName}
            placeholder="First name"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={name}
          />
        </View>
        {profile?.verified ? (
          <View style={styles.verified}>
            <Check color={colors.white} size={12} strokeWidth={border.strong} />
            <AppText size="small">Selfie checked</AppText>
          </View>
        ) : null}
        {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
        <Button disabled={!profile || saving || !name.trim()} disabledReason={!name.trim() ? "Enter your name." : undefined} icon={Check} label={saving ? 'Saving…' : returnTo ? 'Continue' : 'Save'} onPress={() => void save()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, padding: 20 },
  photoRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.lg },
  changePhoto: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, minHeight: 44 },
  field: { gap: spacing.xs },
  input: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    color: colors.black,
    fontFamily: typography.family,
    fontSize: typography.input,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  verified: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  error: { color: colors.error },
});
