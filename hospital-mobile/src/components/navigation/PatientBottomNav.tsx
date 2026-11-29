import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, AppIconName } from '@/components/common/AppIcon';
import { tokens } from '@/theme/tokens';

export type PatientTabKey = 'home' | 'appointments' | 'records' | 'account';

export interface PatientBottomNavProps {
  currentPath?: string;
  activeTab?: PatientTabKey;
}

interface TabItemConfig {
  key: PatientTabKey;
  label: string;
  iconName: AppIconName;
  activeIconName: AppIconName;
  route: string;
  testID: string;
}

const TABS: TabItemConfig[] = [
  {
    key: 'home',
    label: 'Trang chủ',
    iconName: 'home',
    activeIconName: 'home-active',
    route: '/(patient)',
    testID: 'tab-home-button',
  },
  {
    key: 'appointments',
    label: 'Lịch hẹn',
    iconName: 'appointments',
    activeIconName: 'appointments-active',
    route: '/(patient)/appointments',
    testID: 'tab-appointments-button',
  },
  {
    key: 'records',
    label: 'Bệnh án',
    iconName: 'records',
    activeIconName: 'records-active',
    route: '/(patient)/records',
    testID: 'tab-records-button',
  },
  {
    key: 'account',
    label: 'Tài khoản',
    iconName: 'account',
    activeIconName: 'account-active',
    route: '/(patient)/account',
    testID: 'tab-account-button',
  },
];

export function resolveActiveTab(pathname?: string): PatientTabKey {
  if (!pathname) return 'home';
  const clean = pathname.toLowerCase();
  if (clean.includes('/appointments')) return 'appointments';
  if (clean.includes('/records')) return 'records';
  if (clean.includes('/account')) return 'account';
  return 'home';
}

export function PatientBottomNav({ currentPath, activeTab }: PatientBottomNavProps) {
  const router = useRouter();
  const currentActiveKey = activeTab ?? resolveActiveTab(currentPath);

  let bottomInset = 8;
  try {
    const insets = useSafeAreaInsets();
    if (insets && typeof insets.bottom === 'number') {
      bottomInset = Math.max(insets.bottom, 8);
    }
  } catch {
    bottomInset = 8;
  }

  const handleTabPress = (route: string) => {
    router.push(route as never);
  };

  return (
    <View style={[styles.container, { paddingBottom: bottomInset }]} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const isActive = currentActiveKey === tab.key;
        const iconName = isActive ? tab.activeIconName : tab.iconName;
        const iconColor = isActive ? tokens.colors.primary : tokens.colors.textMuted;

        return (
          <Pressable
            key={tab.key}
            testID={tab.testID}
            accessibilityRole="tab"
            accessibilityLabel={`Chuyển sang tab ${tab.label}`}
            accessibilityState={{ selected: isActive }}
            onPress={() => handleTabPress(tab.route)}
            style={({ pressed }) => [
              styles.tabItem,
              pressed && styles.tabItemPressed,
            ]}
          >
            {isActive ? <View style={styles.activeIndicator} /> : null}
            <View style={[styles.iconWrapper, isActive && styles.iconWrapperActive]}>
              <AppIcon name={iconName} size={22} color={iconColor} />
            </View>
            <Text
              style={[styles.label, isActive ? styles.labelActive : styles.labelInactive]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: tokens.colors.surface,
    borderTopWidth: 1,
    borderTopColor: tokens.colors.borderLight,
    paddingTop: tokens.spacing.xs,
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    minHeight: 48,
    position: 'relative',
  },
  tabItemPressed: {
    opacity: 0.7,
  },
  activeIndicator: {
    position: 'absolute',
    top: -4,
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: tokens.colors.primary,
  },
  iconWrapper: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  iconWrapperActive: {
    transform: [{ scale: 1.05 }],
  },
  label: {
    fontSize: tokens.typography.small,
    letterSpacing: -0.1,
  },
  labelActive: {
    color: tokens.colors.primary,
    fontWeight: '800',
  },
  labelInactive: {
    color: tokens.colors.textMuted,
    fontWeight: '500',
  },
});

export default PatientBottomNav;
