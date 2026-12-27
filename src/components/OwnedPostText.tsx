import { StyleSheet } from 'react-native';

import { AppText } from './AppText';

import type { MyPost } from '@/src/lib/posts';
import { removalMessage } from '@/src/lib/report-reasons';
import { colors } from '@/src/theme';

export function OwnedPostText({ post, lines }: { post: MyPost; lines?: number }) {
  return (
    <>
      <AppText
        numberOfLines={lines}
        size="input"
        style={post.removedAt ? styles.struck : undefined}
      >
        {post.note}
      </AppText>
      <AppText size="small" tone="muted">
        {post.removedAt
          ? removalMessage(post.removalReason)
          : (post.kind === 'give' ? 'Give' : 'Need') +
            ' · ' +
            post.status.replace('_', ' ')}
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({
  struck: {
    color: colors.error,
    textDecorationLine: 'line-through',
    textDecorationColor: colors.error,
  },
});
