import React from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { AppIcon } from '@/components/common/AppIcon';
import { Card } from '@/components/common/Card';
import { StatusBadge } from '@/components/common/StatusBadge';
import { HOSPITAL_CONTACT_CONFIG } from '@/config/hospital-contact';
import { useAuth } from '@/features/auth/use-auth';
import { tokens } from '@/theme/tokens';

interface AccountMenuItemProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  badge?: string;
  testID?: string;
}

function AccountMenuItem({
  icon,
  title,
  subtitle,
  onPress,
  badge,
  testID,
}: AccountMenuItemProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
    >
      <View style={styles.menuIconContainer}>{icon}</View>
      <View style={styles.menuTextGroup}>
        <Text style={styles.menuTitle}>{title}</Text>
        {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
      </View>
      {badge ? (
        <View style={styles.badgeWrapper}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : (
        <AppIcon name="chevron-right" size={16} color={tokens.colors.textMuted} />
      )}
    </Pressable>
  );
}

export default function AccountScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      testID="account-screen"
    >
      {/* Top Brand Header */}
      <View style={styles.brandHeader}>
        <BrandLogo size={40} />
        <View style={styles.brandTitleGroup}>
          <Text style={styles.brandTitle}>TNT HOSPITAL</Text>
          <Text style={styles.brandSubtitle}>Tài khoản bệnh nhân</Text>
        </View>
      </View>

      {/* User Information Card */}
      <Card style={styles.userCard}>
        <View style={styles.userRow}>
          <View style={styles.avatarCircle} testID="account-user-avatar">
            <Text style={styles.avatarText}>
              {user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'BN'}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1} testID="account-user-name">
              {user?.fullName ?? 'Bệnh nhân'}
            </Text>
            <Text style={styles.userPhone} testID="account-user-phone">
              {user?.phoneNumber || user?.email || 'Chưa liên kết số điện thoại'}
            </Text>
            <View style={styles.roleBadgeRow}>
              <StatusBadge label="Bệnh nhân" variant="primary" />
            </View>
          </View>
        </View>
      </Card>

      {/* Group 1: Dịch vụ & Y tế cá nhân */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dịch vụ & Hồ sơ sức khỏe</Text>
        <Card style={styles.groupCard}>
          <AccountMenuItem
            icon={<AppIcon name="profiles" size={20} color={tokens.colors.primary} />}
            title="Hồ sơ gia đình"
            subtitle="Quản lý hồ sơ khám của bạn và người thân"
            onPress={() => router.push('/(patient)/profiles' as never)}
            testID="account-nav-profiles"
          />
          <View style={styles.divider} />
          <AccountMenuItem
            icon={<AppIcon name="appointments" size={20} color={tokens.colors.primary} />}
            title="Lịch sử đặt khám"
            subtitle="Xem các lượt khám, số thứ tự và phiếu khám"
            onPress={() => router.push('/(patient)/appointments' as never)}
            testID="account-nav-appointments"
          />
          <View style={styles.divider} />
          <AccountMenuItem
            icon={<AppIcon name="records" size={20} color={tokens.colors.primary} />}
            title="Bệnh án điện tử"
            subtitle="Kết quả cận lâm sàng, chẩn đoán & đơn thuốc"
            onPress={() => router.push('/(patient)/records' as never)}
            testID="account-nav-records"
          />
          <View style={styles.divider} />
          <AccountMenuItem
            icon={<AppIcon name="bills" size={20} color={tokens.colors.primary} />}
            title="Viện phí & Hóa đơn"
            subtitle="Thanh toán trực tuyến & lịch sử chi phí"
            onPress={() => router.push('/(patient)/bills' as never)}
            testID="account-nav-bills"
          />
        </Card>
      </View>

      {/* Group 2: Cài đặt & Hỗ trợ */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cài đặt & Hỗ trợ</Text>
        <Card style={styles.groupCard}>
          <AccountMenuItem
            icon={<AppIcon name="bell" size={20} color={tokens.colors.primary} />}
            title="Cài đặt thông báo"
            subtitle="Tùy chỉnh thông báo nhắc lịch và viện phí"
            onPress={() => router.push('/(patient)/settings/notifications' as never)}
            testID="account-nav-notifications"
          />
          <View style={styles.divider} />
          <AccountMenuItem
            icon={<AppIcon name="bills" size={20} color={tokens.colors.primary} />}
            title="Lịch sử giao dịch"
            subtitle="Chi tiết các khoản thanh toán VietQR / PayOS"
            onPress={() => router.push('/(patient)/transactions' as never)}
            testID="account-nav-transactions"
          />
          {HOSPITAL_CONTACT_CONFIG.isVerified && HOSPITAL_CONTACT_CONFIG.hotline ? (
            <>
              <View style={styles.divider} />
              <AccountMenuItem
                icon={<AppIcon name="phone" size={20} color={tokens.colors.primary} />}
                title={HOSPITAL_CONTACT_CONFIG.title}
                subtitle={HOSPITAL_CONTACT_CONFIG.subtitle}
                onPress={() => {
                  const message = `${HOSPITAL_CONTACT_CONFIG.subtitle}\n${HOSPITAL_CONTACT_CONFIG.workingHours}`;
                  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
                    window.alert(`${HOSPITAL_CONTACT_CONFIG.title}\n\n${message}`);
                  } else {
                    Alert.alert(HOSPITAL_CONTACT_CONFIG.title, message);
                  }
                }}
                testID="account-nav-hotline"
              />
            </>
          ) : null}
        </Card>
      </View>

      {/* Group 3: Thông tin ứng dụng */}
      <View style={styles.appInfoSection}>
        <Text style={styles.appInfoText}>Bệnh viện Đa khoa Quốc tế TNT</Text>
        <Text style={styles.appVersionText}>Phiên bản 1.0.0 (Expo React Native)</Text>
      </View>

      {/* Logout Action Button (Duy nhất tại màn Tài khoản) */}
      <Pressable
        testID="patient-logout-button"
        accessibilityRole="button"
        accessibilityLabel="Đăng xuất khỏi tài khoản"
        style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutButtonPressed]}
        onPress={() => {
          void logout();
        }}
      >
        <Text style={styles.logoutButtonText}>Đăng xuất tài khoản</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  scrollContent: {
    padding: tokens.spacing.lg,
    paddingTop: tokens.spacing.xl,
    paddingBottom: tokens.spacing.xxl + 24,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.lg,
  },
  brandTitleGroup: {
    flexDirection: 'column',
  },
  brandTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '800',
    color: tokens.colors.primary,
    letterSpacing: 1.2,
  },
  brandSubtitle: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
  },
  userCard: {
    padding: tokens.spacing.lg,
    marginBottom: tokens.spacing.xl,
    backgroundColor: tokens.colors.surface,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: tokens.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: tokens.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: tokens.typography.title,
    fontWeight: '800',
    color: tokens.colors.primary,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
    marginBottom: 2,
  },
  userPhone: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textMuted,
    marginBottom: 6,
  },
  roleBadgeRow: {
    flexDirection: 'row',
  },
  section: {
    marginBottom: tokens.spacing.xl,
  },
  sectionTitle: {
    fontSize: tokens.typography.caption,
    fontWeight: '700',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: tokens.spacing.sm,
    marginLeft: 4,
  },
  groupCard: {
    paddingVertical: 4,
    paddingHorizontal: tokens.spacing.sm,
    backgroundColor: tokens.colors.surface,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.sm,
    minHeight: 52,
    borderRadius: tokens.radius.sm,
  },
  menuItemPressed: {
    backgroundColor: tokens.colors.hoverBg,
  },
  menuIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: tokens.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: tokens.spacing.md,
  },
  menuTextGroup: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  menuTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
  menuSubtitle: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    marginTop: 2,
  },
  badgeWrapper: {
    backgroundColor: tokens.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: tokens.typography.small,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginLeft: 52,
  },
  appInfoSection: {
    alignItems: 'center',
    marginVertical: tokens.spacing.lg,
  },
  appInfoText: {
    fontSize: tokens.typography.small,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
  },
  appVersionText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    marginTop: 2,
  },
  logoutButton: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: tokens.radius.button,
    paddingVertical: tokens.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: tokens.spacing.sm,
  },
  logoutButtonPressed: {
    backgroundColor: '#FECACA',
  },
  logoutButtonText: {
    color: tokens.colors.danger,
    fontWeight: '700',
    fontSize: tokens.typography.body,
  },
});
