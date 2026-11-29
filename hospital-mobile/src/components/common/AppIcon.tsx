import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '@/theme/tokens';

export type AppIconName =
  | 'home'
  | 'home-active'
  | 'appointments'
  | 'appointments-active'
  | 'records'
  | 'records-active'
  | 'account'
  | 'account-active'
  | 'bell'
  | 'booking'
  | 'profiles'
  | 'bills'
  | 'phone'
  | 'doctor'
  | 'alert'
  | 'chevron-right';

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const ICON_MAP: Record<AppIconName, keyof typeof Ionicons.glyphMap> = {
  home: 'home-outline',
  'home-active': 'home',
  appointments: 'calendar-outline',
  'appointments-active': 'calendar',
  records: 'document-text-outline',
  'records-active': 'document-text',
  account: 'person-outline',
  'account-active': 'person',
  bell: 'notifications-outline',
  booking: 'calendar-outline',
  profiles: 'people-outline',
  bills: 'card-outline',
  phone: 'call-outline',
  doctor: 'medkit-outline',
  alert: 'alert-circle-outline',
  'chevron-right': 'chevron-forward',
};

export function AppIcon({
  name,
  size = 20,
  color = tokens.colors.primary,
  style,
}: AppIconProps) {
  const ioniconName = ICON_MAP[name] || 'ellipse-outline';

  // Trong môi trường kiểm thử Jest không có native font, fallback an toàn
  if (process.env.NODE_ENV === 'test') {
    return (
      <View
        testID={`icon-${name}`}
        accessibilityRole="image"
        accessibilityLabel={`icon-${name}`}
        style={[styles.testIconContainer, { width: size, height: size }, style]}
      >
        <Text style={{ fontSize: size * 0.7, color }}>•</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <Ionicons name={ioniconName} size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  testIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AppIcon;
