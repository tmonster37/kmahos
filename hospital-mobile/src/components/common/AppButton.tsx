import React from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { tokens } from '@/theme/tokens';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  title: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  testID,
  style,
  textStyle,
  accessibilityLabel,
}: AppButtonProps) {
  const isInteractive = !disabled && !loading;

  const handlePress = (event: GestureResponderEvent) => {
    if (!isInteractive || !onPress) {
      return;
    }
    onPress(event);
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      disabled={!isInteractive}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        pressed && isInteractive && styles[`${variant}_pressed`],
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? '#FFFFFF' : tokens.colors.primary}
          style={styles.spinner}
        />
      ) : null}
      {!loading && icon ? <View style={styles.iconContainer}>{icon}</View> : null}
      <Text
        style={[
          styles.textBase,
          styles[`text_${variant}`],
          styles[`textSize_${size}`],
          disabled && styles.textDisabled,
          textStyle,
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.button,
    paddingHorizontal: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  size_sm: {
    minHeight: 38,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
  },
  size_md: {
    minHeight: 48,
    paddingVertical: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.lg,
  },
  size_lg: {
    minHeight: 54,
    paddingVertical: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.xl,
  },
  // Variants
  primary: {
    backgroundColor: tokens.colors.primary,
    borderColor: tokens.colors.primary,
    shadowColor: tokens.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  primary_pressed: {
    backgroundColor: tokens.colors.primaryDark,
    borderColor: tokens.colors.primaryDark,
  },
  secondary: {
    backgroundColor: tokens.colors.primaryLight,
    borderColor: tokens.colors.primaryBorder,
  },
  secondary_pressed: {
    backgroundColor: '#CCFBF1',
  },
  outline: {
    backgroundColor: 'transparent',
    borderColor: tokens.colors.primary,
  },
  outline_pressed: {
    backgroundColor: tokens.colors.primaryLight,
  },
  danger: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.dangerBorder,
  },
  danger_pressed: {
    backgroundColor: '#FCDEDE',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  ghost_pressed: {
    backgroundColor: tokens.colors.hoverBg,
  },
  disabled: {
    opacity: 0.5,
    elevation: 0,
    shadowOpacity: 0,
  },
  // Typography
  textBase: {
    fontWeight: '700',
    textAlign: 'center',
  },
  text_primary: {
    color: '#FFFFFF',
  },
  text_secondary: {
    color: tokens.colors.primaryDark,
  },
  text_outline: {
    color: tokens.colors.primary,
  },
  text_danger: {
    color: tokens.colors.danger,
  },
  text_ghost: {
    color: tokens.colors.textSecondary,
  },
  textDisabled: {
    color: tokens.colors.textMuted,
  },
  textSize_sm: {
    fontSize: tokens.typography.small,
  },
  textSize_md: {
    fontSize: tokens.typography.body,
  },
  textSize_lg: {
    fontSize: tokens.typography.subtitle,
  },
  iconContainer: {
    marginRight: tokens.spacing.sm,
  },
  spinner: {
    marginRight: tokens.spacing.sm,
  },
});

export default AppButton;

