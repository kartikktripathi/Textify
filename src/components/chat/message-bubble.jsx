import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { formatMessageTime } from '@/utils/format-time';

const STATUS_LABELS = {
  sending: 'Sending...',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Failed · Tap to retry',
};

const MEDIA_STATUS_LABELS = {
  uploaded: 'Synced media',
  failed: 'Local only · Upload failed',
  uploading: 'Uploading local photo...',
};

export function MessageBubble({ message, isMine, onRetry }) {
  const theme = useTheme();
  const isFailed = message.status === 'failed';
  const mediaUri = message.media?.localUri || message.media?.remoteUrl;
  const mediaStatusLabel = message.media?.uploadStatus
    ? MEDIA_STATUS_LABELS[message.media.uploadStatus] ?? ''
    : '';
  const metaColor = isMine ? 'rgba(255,255,255,0.78)' : theme.textSecondary;

  return (
    <View
      style={[
        styles.row,
        isMine ? styles.rowMine : styles.rowTheirs,
      ]}>
      <Pressable
        disabled={!isFailed}
        onPress={onRetry}
        accessibilityRole={isFailed ? 'button' : undefined}
        accessibilityLabel={isFailed ? 'Retry sending failed message' : undefined}
        style={[
          styles.bubble,
          isMine
            ? { backgroundColor: theme.bubbleOutgoing, borderBottomRightRadius: 4 }
            : { backgroundColor: theme.bubbleIncoming, borderBottomLeftRadius: 4 },
          isFailed && { borderWidth: 1, borderColor: theme.danger },
        ]}>
        {mediaUri && (
          <View style={styles.mediaWrapper}>
            <Image
              source={{ uri: mediaUri }}
              style={styles.messageImage}
              contentFit="cover"
            />
            {Boolean(mediaStatusLabel) && (
              <ThemedText style={[styles.mediaTag, { color: metaColor }]}>
                {mediaStatusLabel}
              </ThemedText>
            )}
          </View>
        )}

        {Boolean(message.text) && (
          <ThemedText
            type="default"
            style={[
              styles.bubbleText,
              { color: isMine ? theme.primaryText : theme.text },
            ]}>
            {message.text}
          </ThemedText>
        )}

        <View style={styles.bubbleMeta}>
          <ThemedText style={[styles.timestamp, { color: metaColor }]}>
            {formatMessageTime(message.createdAt)}
          </ThemedText>
          {isMine && (
            <ThemedText
              style={[
                styles.statusText,
                { color: isFailed ? theme.danger : metaColor },
              ]}>
              {STATUS_LABELS[message.status] ?? ''}
            </ThemedText>
          )}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 2,
  },
  rowMine: {
    justifyContent: 'flex-end',
  },
  rowTheirs: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    gap: 4,
  },
  mediaWrapper: {
    gap: 4,
  },
  messageImage: {
    width: 210,
    height: 150,
    borderRadius: 12,
  },
  mediaTag: {
    fontSize: 11,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
  },
  bubbleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  timestamp: {
    fontSize: 11,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
