import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeFocusEffect } from '@/lib/navigation/use-safe-focus-effect';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { AppButton } from '@/components/common/AppButton';
import { AppIcon } from '@/components/common/AppIcon';
import { Card } from '@/components/common/Card';
import { SectionHeader } from '@/components/common/SectionHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { HOSPITAL_CONTACT_CONFIG } from '@/config/hospital-contact';
import { useAuth } from '@/features/auth/use-auth';
import { bookingApi, BookingApi } from '@/features/booking/booking.api';
import { mapBookingStatusToBadge } from '@/features/booking/booking-status';
import { resolveHomeBooking, ResolvedHomeBooking } from '@/features/booking/booking-utils';
import { tokens } from '@/theme/tokens';

export interface PatientHomeShellScreenProps {
  api?: BookingApi;
}

export default function PatientHomeShellScreen({
  api = bookingApi,
}: PatientHomeShellScreenProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { width, fontScale } = useWindowDimensions();

  const [homeBooking, setHomeBooking] = useState<ResolvedHomeBooking | null>(null);
  const [loadingBooking, setLoadingBooking] = useState(true);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchUpcomingBooking = useCallback(async () => {
    setBookingError(null);
    try {
      const rawList = await api.listMyBookings();
      const resolved = resolveHomeBooking(rawList);
      setHomeBooking(resolved);
    } catch (err) {
      setBookingError(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể tải lịch hẹn khám.'
      );
    } finally {
      setLoadingBooking(false);
      setRefreshing(false);
    }
  }, [api]);

  useSafeFocusEffect(fetchUpcomingBooking);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void fetchUpcomingBooking();
  }, [fetchUpcomingBooking]);

  // Phản ứng linh hoạt theo chiều rộng và cỡ chữ hệ thống:
  // Chuyển 1 cột khi màn nhỏ (< 360) hoặc khi fontScale lớn khiến 2 cột bị chật
  const isSingleColumn = width < 360 || (width < 420 && fontScale > 1.15) || fontScale >= 1.3;

  const currentBooking = homeBooking?.booking;
  const sectionTitle = homeBooking ? homeBooking.sectionTitle : 'Lịch hẹn sắp tới';

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.container}
      testID="patient-app-shell"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[tokens.colors.primary]}
          tintColor={tokens.colors.primary}
        />
      }
    >
      {/* 1. Header & Notification Bell */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <BrandLogo size={38} />
          <View style={styles.brandTextGroup}>
            <Text style={styles.brandTitle}>TNT HOSPITAL</Text>
            <Text style={styles.brandSubtitle}>Bệnh viện Đa khoa Quốc tế TNT</Text>
          </View>
        </View>
        <Pressable
          testID="nav-notifications-button"
          accessibilityRole="button"
          accessibilityLabel="Mở hộp thư thông báo"
          onPress={() => router.push('/(patient)/notifications' as never)}
          style={({ pressed }) => [styles.bellButton, pressed && styles.bellButtonPressed]}
        >
          <AppIcon name="bell" size={22} color={tokens.colors.primary} />
        </Pressable>
      </View>

      {/* 2. Welcome & Greeting */}
      <View style={styles.greetingSection}>
        <Text style={styles.welcomeSubtitle}>Cổng dịch vụ y tế trực tuyến</Text>
        <Text style={styles.welcomeTitle} testID="patient-welcome-name">
          Xin chào, {user?.fullName ?? 'Bệnh nhân'}
        </Text>
        <Text style={styles.greetingReassurance}>
          Chúc bạn một ngày nhiều năng lượng & sức khỏe!
        </Text>
      </View>

      {/* 3. Upcoming Appointment / Ongoing Visit Card */}
      <View style={styles.upcomingSection}>
        <SectionHeader
          title={sectionTitle}
          actionTitle="Xem tất cả"
          actionTestID="nav-appointments-button"
          onAction={() => router.push('/(patient)/appointments' as never)}
        />

        {loadingBooking ? (
          <Card style={styles.statusBox}>
            <ActivityIndicator size="small" color={tokens.colors.primary} />
            <Text style={styles.statusBoxText}>Đang kiểm tra lịch hẹn...</Text>
          </Card>
        ) : bookingError ? (
          <Card style={[styles.statusBox, styles.errorBox]}>
            <AppIcon name="alert" size={24} color={tokens.colors.danger} style={styles.errorIcon} />
            <Text style={styles.errorText}>{bookingError}</Text>
            <AppButton
              title="Thử lại"
              variant="outline"
              size="sm"
              onPress={() => {
                setLoadingBooking(true);
                void fetchUpcomingBooking();
              }}
              style={styles.retryBtn}
            />
          </Card>
        ) : currentBooking ? (
          <Card
            variant="primary"
            style={styles.upcomingCard}
            onPress={() =>
              router.push(`/(patient)/appointments/${currentBooking.bookingId}` as never)
            }
            accessibilityLabel={`Lịch khám ngày ${currentBooking.bookingDate} tại ${currentBooking.departmentName}`}
          >
            <View style={styles.upcomingHeaderRow}>
              <View style={styles.upcomingDateGroup}>
                <View style={styles.dateBadgeRow}>
                  <AppIcon name="appointments" size={16} color={tokens.colors.primary} />
                  <Text style={styles.upcomingDateText}>
                    {currentBooking.bookingDate}
                  </Text>
                </View>
                {currentBooking.startTime ? (
                  <Text style={styles.upcomingTimeText}>
                    {currentBooking.startTime}
                    {currentBooking.endTime ? ` - ${currentBooking.endTime}` : ''}
                  </Text>
                ) : null}
              </View>
              {(() => {
                const badge = mapBookingStatusToBadge(currentBooking.status);
                return <StatusBadge label={badge.label} variant={badge.variant} />;
              })()}
            </View>

            <View style={styles.upcomingDivider} />

            <View style={styles.upcomingDetailRow}>
              <Text style={styles.upcomingDeptTitle}>
                {currentBooking.departmentName || 'Khoa Khám Bệnh'}
              </Text>
              {currentBooking.doctorName ? (
                <View style={styles.doctorRow}>
                  <AppIcon name="doctor" size={16} color={tokens.colors.textSecondary} />
                  <Text style={styles.upcomingDoctorText}>
                    {currentBooking.doctorName}
                  </Text>
                </View>
              ) : null}
              {currentBooking.roomName ? (
                <Text style={styles.upcomingRoomText}>
                  Phòng khám: {currentBooking.roomName}
                </Text>
              ) : null}
              <Text style={styles.upcomingPatientText}>
                Người khám: {currentBooking.patientName}
              </Text>
            </View>

            <View style={styles.upcomingActionRow}>
              <Text style={styles.upcomingCodeText}>
                Mã: {currentBooking.bookingCode}
              </Text>
              <Pressable
                testID="nav-booking-detail-cta"
                accessibilityRole="button"
                accessibilityLabel="Xem chi tiết lịch hẹn"
                style={styles.viewDetailBadge}
                onPress={() =>
                  router.push(`/(patient)/appointments/${currentBooking.bookingId}` as never)
                }
              >
                <Text style={styles.viewDetailText}>Xem chi tiết</Text>
                <AppIcon name="chevron-right" size={14} color={tokens.colors.primary} />
              </Pressable>
            </View>
          </Card>
        ) : (
          <Card style={styles.emptyBookingCard}>
            <View style={styles.emptyBookingContent}>
              <View style={styles.emptyIconCircle}>
                <AppIcon name="booking" size={24} color={tokens.colors.primary} />
              </View>
              <View style={styles.emptyTextGroup}>
                <Text style={styles.emptyBookingTitle}>
                  Bạn chưa có lịch hẹn sắp tới
                </Text>
                <Text style={styles.emptyBookingDesc}>
                  Đặt lịch trước để được tiếp đón ưu tiên và không phải chờ đợi
                </Text>
              </View>
            </View>
            <AppButton
              title="Đặt lịch khám"
              variant="primary"
              size="md"
              testID="nav-booking-button"
              onPress={() => router.push('/(patient)/booking' as never)}
              style={styles.emptyBookCTA}
            />
          </Card>
        )}
      </View>

      {/* 4. Quick Service Grid (2 Columns, Accessible Touch Targets) */}
      <View style={styles.servicesSection}>
        <SectionHeader title="Dịch vụ y tế trực tuyến" />

        <View style={[styles.grid, isSingleColumn && styles.gridSingleColumn]}>
          {/* Service 1: Đặt khám */}
          <Pressable
            testID="nav-booking-button"
            accessibilityRole="button"
            accessibilityLabel="Đặt lịch khám theo chuyên khoa và bác sĩ"
            style={({ pressed }) => [
              styles.serviceCard,
              isSingleColumn && styles.serviceCardFull,
              pressed && styles.serviceCardPressed,
            ]}
            onPress={() => router.push('/(patient)/booking' as never)}
          >
            <View style={[styles.serviceIconCircle, { backgroundColor: tokens.colors.primaryLight }]}>
              <AppIcon name="booking" size={24} color={tokens.colors.primary} />
            </View>
            <Text style={styles.serviceTitle} numberOfLines={2}>
              Đặt lịch khám
            </Text>
            <Text style={styles.serviceDesc} numberOfLines={2}>
              Khám chuyên khoa, bác sĩ & chọn giờ
            </Text>
          </Pressable>

          {/* Service 2: Hồ sơ gia đình */}
          <Pressable
            testID="nav-profiles-button"
            accessibilityRole="button"
            accessibilityLabel="Quản lý hồ sơ gia đình và người thân"
            style={({ pressed }) => [
              styles.serviceCard,
              isSingleColumn && styles.serviceCardFull,
              pressed && styles.serviceCardPressed,
            ]}
            onPress={() => router.push('/(patient)/profiles' as never)}
          >
            <View style={[styles.serviceIconCircle, { backgroundColor: '#E0F2FE' }]}>
              <AppIcon name="profiles" size={24} color="#0284C7" />
            </View>
            <Text style={styles.serviceTitle} numberOfLines={2}>
              Hồ sơ gia đình
            </Text>
            <Text style={styles.serviceDesc} numberOfLines={2}>
              Quản lý hồ sơ cho bạn và người thân
            </Text>
          </Pressable>

          {/* Service 3: Bệnh án điện tử */}
          <Pressable
            testID="nav-records-button"
            accessibilityRole="button"
            accessibilityLabel="Tra cứu bệnh án điện tử và đơn thuốc"
            style={({ pressed }) => [
              styles.serviceCard,
              isSingleColumn && styles.serviceCardFull,
              pressed && styles.serviceCardPressed,
            ]}
            onPress={() => router.push('/(patient)/records' as never)}
          >
            <View style={[styles.serviceIconCircle, { backgroundColor: tokens.colors.successBg }]}>
              <AppIcon name="records" size={24} color={tokens.colors.success} />
            </View>
            <Text style={styles.serviceTitle} numberOfLines={2}>
              Bệnh án điện tử
            </Text>
            <Text style={styles.serviceDesc} numberOfLines={2}>
              Chẩn đoán, xét nghiệm & đơn thuốc
            </Text>
          </Pressable>

          {/* Service 4: Viện phí & Thanh toán */}
          <Pressable
            testID="nav-bills-button"
            accessibilityRole="button"
            accessibilityLabel="Thanh toán viện phí và hóa đơn"
            style={({ pressed }) => [
              styles.serviceCard,
              isSingleColumn && styles.serviceCardFull,
              pressed && styles.serviceCardPressed,
            ]}
            onPress={() => router.push('/(patient)/bills' as never)}
          >
            <View style={[styles.serviceIconCircle, { backgroundColor: tokens.colors.warningBg }]}>
              <AppIcon name="bills" size={24} color={tokens.colors.warning} />
            </View>
            <Text style={styles.serviceTitle} numberOfLines={2}>
              Viện phí & Hóa đơn
            </Text>
            <Text style={styles.serviceDesc} numberOfLines={2}>
              Thanh toán VietQR & xem lịch sử
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 5. Hospital Hotline Support (Hiển thị từ nguồn cấu hình chính thức đã xác minh) */}
      {HOSPITAL_CONTACT_CONFIG.isVerified && HOSPITAL_CONTACT_CONFIG.hotline ? (
        <Card style={styles.supportCard}>
          <View style={styles.supportRow}>
            <View style={styles.supportIconCircle}>
              <AppIcon name="phone" size={20} color={tokens.colors.primary} />
            </View>
            <View style={styles.supportTextGroup}>
              <Text style={styles.supportTitle}>{HOSPITAL_CONTACT_CONFIG.title}</Text>
              <Text style={styles.supportHotline}>Hotline: {HOSPITAL_CONTACT_CONFIG.hotline}</Text>
              <Text style={styles.supportHours}>{HOSPITAL_CONTACT_CONFIG.workingHours}</Text>
            </View>
          </View>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  scrollContent: {
    padding: tokens.spacing.lg,
    paddingTop: tokens.spacing.xl,
    paddingBottom: tokens.spacing.xxl + 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  brandTextGroup: {
    flexDirection: 'column',
  },
  brandTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '800',
    color: tokens.colors.primary,
    letterSpacing: 1.2,
  },
  brandSubtitle: {
    fontSize: tokens.typography.small - 1,
    color: tokens.colors.textMuted,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tokens.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  bellButtonPressed: {
    backgroundColor: tokens.colors.hoverBg,
  },
  greetingSection: {
    marginBottom: tokens.spacing.xl,
  },
  welcomeSubtitle: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
    marginBottom: 2,
  },
  welcomeTitle: {
    fontSize: tokens.typography.title,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
    letterSpacing: -0.5,
  },
  greetingReassurance: {
    marginTop: tokens.spacing.xs,
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
    lineHeight: 20,
  },
  upcomingSection: {
    marginBottom: tokens.spacing.xl,
  },
  statusBox: {
    padding: tokens.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
  },
  statusBoxText: {
    marginTop: tokens.spacing.sm,
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.dangerBorder,
  },
  errorIcon: {
    marginBottom: tokens.spacing.xs,
  },
  errorText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.danger,
    textAlign: 'center',
    marginBottom: tokens.spacing.sm,
  },
  retryBtn: {
    minWidth: 100,
  },
  upcomingCard: {
    padding: tokens.spacing.lg,
    borderWidth: 1.5,
    borderColor: tokens.colors.primary,
  },
  upcomingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  upcomingDateGroup: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  dateBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  upcomingDateText: {
    fontSize: tokens.typography.body,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
  },
  upcomingTimeText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  upcomingDivider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.md,
  },
  upcomingDetailRow: {
    marginBottom: tokens.spacing.md,
  },
  upcomingDeptTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
    marginTop: 3,
  },
  upcomingDoctorText: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
  },
  upcomingRoomText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textMuted,
    marginTop: 2,
  },
  upcomingPatientText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    marginTop: 4,
    fontWeight: '600',
  },
  upcomingActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: tokens.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: tokens.colors.borderLight,
  },
  upcomingCodeText: {
    fontSize: tokens.typography.small,
    fontWeight: '600',
    color: tokens.colors.textMuted,
  },
  viewDetailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.sm,
  },
  viewDetailText: {
    fontSize: tokens.typography.small,
    fontWeight: '700',
    color: tokens.colors.primary,
  },
  emptyBookingCard: {
    padding: tokens.spacing.lg,
  },
  emptyBookingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: tokens.spacing.md,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: tokens.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: tokens.spacing.md,
  },
  emptyTextGroup: {
    flex: 1,
  },
  emptyBookingTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  emptyBookingDesc: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    marginTop: 2,
    lineHeight: 18,
  },
  emptyBookCTA: {
    width: '100%',
  },
  servicesSection: {
    marginBottom: tokens.spacing.xl,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.md,
  },
  gridSingleColumn: {
    flexDirection: 'column',
  },
  serviceCard: {
    width: '47.5%',
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.card,
    padding: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: tokens.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    minHeight: 140,
    justifyContent: 'space-between',
  },
  serviceCardFull: {
    width: '100%',
    minHeight: 92,
  },
  serviceCardPressed: {
    backgroundColor: tokens.colors.hoverBg,
    borderColor: tokens.colors.primaryBorder,
  },
  serviceIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: tokens.spacing.sm,
  },
  serviceTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    marginBottom: 2,
    lineHeight: 20,
  },
  serviceDesc: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    lineHeight: 16,
  },
  supportCard: {
    marginBottom: tokens.spacing.xl,
    padding: tokens.spacing.lg,
    backgroundColor: tokens.colors.primaryLight,
    borderColor: tokens.colors.primaryBorder,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  supportIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tokens.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: tokens.spacing.md,
    marginTop: 2,
  },
  supportTextGroup: {
    flex: 1,
  },
  supportTitle: {
    fontSize: tokens.typography.caption,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
    textTransform: 'uppercase',
  },
  supportHotline: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '800',
    color: tokens.colors.primary,
    marginTop: 2,
  },
  supportHours: {
    fontSize: tokens.typography.caption - 1,
    color: tokens.colors.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
});
