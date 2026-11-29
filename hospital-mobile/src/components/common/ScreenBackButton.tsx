import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { tokens } from '@/theme/tokens';

export interface ScreenBackButtonProps {
  fallbackHref?: string;
  label?: string;
  onPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

/**
 * Nút quay lại dùng chung cho các màn hình con (khi header mặc định đang ẩn).
 */
export function ScreenBackButton({
  fallbackHref = '/(patient)',
  label = '← Quay lại',
  onPress,
  testID = 'screen-back-button',
  accessibilityLabel = 'Quay lại màn hình trước',
  style,
}: ScreenBackButtonProps) {
  const router = useRouter();

  const handlePress = () => {
    if (onPress) {
      onPress();
      return;
    }
    const canGoBack =
      typeof router.canGoBack === 'function' ? router.canGoBack() : true;
    if (canGoBack) {
      router.back();
    } else {
      router.replace(fallbackHref as never);
    }
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      onPress={handlePress}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, style]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingRight: tokens.spacing.sm,
    marginBottom: tokens.spacing.xs,
    minHeight: 32,
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.7,
  },
  label: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.primary,
    fontWeight: '600',
  },
});

export default ScreenBackButton;
