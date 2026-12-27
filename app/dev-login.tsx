import { Redirect } from 'expo-router';

import { devToolsEnabled } from '@/src/lib/dev-tools';

export default function DevLoginScreen() {
  if (__DEV__ && devToolsEnabled) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- eliminate password UI from release exports
    const DevLoginForm = require('@/src/components/DevLoginForm').default;
    return <DevLoginForm />;
  }
  return <Redirect href="/search" />;
}
