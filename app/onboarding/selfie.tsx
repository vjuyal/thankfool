import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppText, Button, PageHeader, Screen } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { SELFIE_BUCKET } from '@/src/lib/onboarding';
import { currentSession } from '@/src/lib/session';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, spacing } from '@/src/theme';

export default function SelfieScreen() {
  return (
    <SessionRequired>
      <SelfieScreenContent />
    </SessionRequired>
  );
}

function SelfieScreenContent() {
  const { returnTo = '/search' } = useLocalSearchParams<{ returnTo?: string }>();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (capturedPhoto: ImagePicker.ImagePickerAsset) => {
    setUploading(true);
    setError(undefined);
    try {
      const session = await currentSession();
      if (!session) return;
      const mimeSubtype = capturedPhoto.mimeType?.split('/').pop()?.toLowerCase();
      const extension =
        mimeSubtype && /^[a-z0-9]+$/.test(mimeSubtype) ? mimeSubtype : 'jpg';
      const filename = `selfie-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
      const path = `${session.user.id}/${filename}`;
      const response = await fetch(capturedPhoto.uri);
      if (!response.ok) throw new Error('Could not read the captured selfie.');
      const { error: uploadError } = await supabase.storage
        .from(SELFIE_BUCKET)
        .upload(path, await response.arrayBuffer(), {
          contentType: capturedPhoto.mimeType ?? 'image/jpeg',
          upsert: false,
        });
      if (uploadError) throw uploadError;
      const { error: submitError } = await supabase.rpc('submit_verification_selfie', {
        object_path: path,
      });
      if (submitError) {
        await supabase.storage.from(SELFIE_BUCKET).remove([path]);
        throw submitError;
      }
      router.replace({ pathname: '/onboarding/pending', params: { returnTo } });
    } catch {
      setError('Could not submit your selfie. Try again.');
    } finally {
      setUploading(false);
    }
  };

  const takeSelfie = async () => {
    setError(undefined);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Camera access is needed to take your verification selfie.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (!result.canceled) {
        const capturedPhoto = result.assets[0];
        setPhoto(capturedPhoto);
        await submit(capturedPhoto);
      }
    } catch {
      setError('Could not open the camera. Try again.');
    }
  };

  return (
    <Screen>
      <PageHeader title="Take a selfie" />
      <View style={styles.page}>
        <View style={styles.preview}>
          {photo ? (
            <Image source={{ uri: photo.uri }} style={styles.photo} />
          ) : (
            <Camera color={colors.black} size={56} strokeWidth={border.width} />
          )}
        </View>
        <View style={styles.copy}>
          <AppText size="heading">Camera only</AppText>
          <AppText tone="muted">
            Take a clear photo of your face. It is used only for verification and deleted
            once your review is complete.
          </AppText>
        </View>
        {error ? (
          <AppText accessibilityRole="alert" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <View style={styles.actions}>
          <Button
            disabled={uploading}
            label={uploading ? 'Submitting…' : photo ? 'Retake selfie' : 'Open camera'}
            onPress={() => void takeSelfie()}
            variant="yellow"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: spacing.lg, padding: 20 },
  preview: {
    alignItems: 'center',
    aspectRatio: 1,
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.xl,
    borderWidth: border.width,
    justifyContent: 'center',
    overflow: 'hidden',
    width: '100%',
  },
  photo: { height: '100%', width: '100%' },
  copy: { gap: spacing.xs },
  error: { color: colors.error },
  actions: { gap: spacing.sm, marginTop: 'auto' },
});
