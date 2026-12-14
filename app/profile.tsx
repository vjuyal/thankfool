import { CircleUserRound } from 'lucide-react-native';

import { ComingSoon } from '@/src/components';

export default function ProfileScreen() {
  return (
    <ComingSoon
      active="profile"
      detail="Your profile details will appear here."
      icon={CircleUserRound}
      title="You"
    />
  );
}
