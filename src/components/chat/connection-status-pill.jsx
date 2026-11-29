import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function ConnectionStatusPill({ connectionStatus, onToggle }) {
  const theme = useTheme();
  const isConnected = connectionStatus === 'connected';

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel="Toggle online or offline mode"
      style={[
        styles.pill,
        { backgroundColor: theme.backgroundElement },
      ]}>
      <View
        style={[
          styles.dot,
          { backgroundColor: isConnected ? theme.online : theme.danger },
        ]}
      />
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.label}>
        {isConnected ? 'Online' : 'Offline'}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 11,
  },
});
