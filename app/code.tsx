import { Redirect } from 'expo-router';

// Old SMS URLs cannot be used to authenticate.
export default function LegacyCodeScreen() {
  return <Redirect href="/search" />;
}
