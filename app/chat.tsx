import { MessageSquare } from 'lucide-react-native';

import { ComingSoon } from '@/src/components';

export default function ChatScreen() {
  return (
    <ComingSoon
      active="chat"
      detail="Chats arrive in a later slice."
      icon={MessageSquare}
      title="Chats"
    />
  );
}
