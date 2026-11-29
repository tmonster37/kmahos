import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { tokens } from '@/theme/tokens';

export type StatusBadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export interface StatusBadgeProps {
  label: string;
  variant?: StatusBadgeVariant;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export function StatusBadge({
  label,
  variant = 'neutral',
  style,
  textStyle,
  testID,
}: StatusBadgeProps) {
  return (
    <View testID={testID} style={[styles.badge, styles[variant], style]}>
      <Text style={[styles.text, styles[`text_${variant}`], textStyle]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: tokens.spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  success: {
    backgroundColor: tokens.colors.successBg,
    borderColor: tokens.colors.successBorder,
  },
  warning: {
    backgroundColor: tokens.colors.warningBg,
    borderColor: tokens.colors.warningBorder,
  },
  danger: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.dangerBorder,
  },
  info: {
    backgroundColor: tokens.colors.infoBg,
    borderColor: tokens.colors.infoBorder,
  },
  neutral: {
    backgroundColor: tokens.colors.hoverBg,
    borderColor: tokens.colors.border,
  },
  primary: {
    backgroundColor: tokens.colors.primaryLight,
    borderColor: tokens.colors.primaryBorder,
  },
  // Text colors
  text: {
    fontSize: tokens.typography.small,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  text_success: {
    color: tokens.colors.success,
  },
  text_warning: {
    color: tokens.colors.warning,
  },
  text_danger: {
    color: tokens.colors.danger,
  },
  text_info: {
    color: tokens.colors.info,
  },
  text_neutral: {
    color: tokens.colors.textSecondary,
  },
  text_primary: {
    color: tokens.colors.primaryDark,
  },
});

export default StatusBadge;

