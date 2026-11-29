import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { tokens } from '@/theme/tokens';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionTitle?: string;
  onAction?: () => void;
  actionTestID?: string;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({
  title,
  subtitle,
  actionTitle,
  onAction,
  actionTestID,
  style,
}: SectionHeaderProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.titleGroup}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionTitle && onAction ? (
        <Pressable
          testID={actionTestID}
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
        >
          <Text style={styles.actionText}>{actionTitle}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.md,
  },
  titleGroup: {
    flex: 1,
    marginRight: tokens.spacing.md,
  },
  title: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    marginTop: 2,
  },
  actionButton: {
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.sm,
  },
  actionButtonPressed: {
    backgroundColor: tokens.colors.primaryLight,
  },
  actionText: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.primary,
  },
});

export default SectionHeader;

