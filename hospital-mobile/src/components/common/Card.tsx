import React from 'react';
import {
  GestureResponderEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { tokens } from '@/theme/tokens';

export type CardVariant = 'default' | 'primary' | 'accent' | 'outlined';

export interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  onPress?: (event: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

export function Card({
  children,
  variant = 'default',
  onPress,
  style,
  testID,
  accessibilityLabel,
}: CardProps) {
  const isPressable = typeof onPress === 'function';

  if (isPressable) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [
          styles.base,
          styles[variant],
          pressed && styles.pressed,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.base, styles[variant], style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.card,
    padding: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: tokens.colors.borderLight,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  default: {
    borderColor: tokens.colors.borderLight,
  },
  primary: {
    borderColor: tokens.colors.primaryBorder,
    borderWidth: 1.5,
  },
  accent: {
    borderColor: tokens.colors.accentBorder,
    borderWidth: 1.5,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderColor: tokens.colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  pressed: {
    backgroundColor: tokens.colors.hoverBg,
    borderColor: tokens.colors.primary,
  },
});

export default Card;

