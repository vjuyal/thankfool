import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { SourceCodePro_500Medium } from '@expo-google-fonts/source-code-pro';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, LoadingState } from '@/src/components';
import { AuthProvider, useAuth } from '@/src/lib/auth';
import { WaterAvailabilityProvider } from '@/src/lib/water-availability-context';
import { colors, spacing } from '@/src/theme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    SourceCodePro_500Medium,
  });

  if (Platform.OS !== 'web' && !fontsLoaded) return <LoadingState />;

  return (
    <AuthProvider>
      <WaterAvailabilityProvider>
        <StatusBar hidden />
        <AppStack />
      </WaterAvailabilityProvider>
    </AuthProvider>
  );
}

function AppStack() {
  const {width}= useWindowDimensions();
  const { restricted, checkFailed } = useAuth();
  return (
    <View style={[styles.container, Platform.OS === 'web' && [styles.web,width>900 && {maxWidth:1200}]]}>
      {restricted || checkFailed ? (
        <SafeAreaView edges={['top']} style={styles.banner}>
          <AppText accessibilityRole="alert" size="small" style={styles.notice}>
            {restricted
              ? "Your account is restricted. You can't post or message right now."
              : 'Could not check account access. Retrying…'}
          </AppText>
        </SafeAreaView>
      ) : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.surface },
        }}
      >
        <Stack.Screen
          name="sign-in"
          options={{
            presentation: 'transparentModal',
            animation: 'fade',
            contentStyle: { backgroundColor: colors.transparent },
          }}
        />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  web: { width: '100%', maxWidth: 430, alignSelf: 'center' },
  banner: { backgroundColor: colors.errorContainer },
  notice: { color: colors.black, paddingHorizontal: 20, paddingVertical: spacing.sm },
});
