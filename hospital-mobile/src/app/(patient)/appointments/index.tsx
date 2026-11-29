import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeFocusEffect } from '@/lib/navigation/use-safe-focus-effect';
import { AppIcon } from '@/components/common/AppIcon';
import { Card } from '@/components/common/Card';
import { SectionHeader } from '@/components/common/SectionHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { bookingApi, BookingApi } from '@/features/booking/booking.api';
import { mapBookingStatusToBadge } from '@/features/booking/booking-status';
import { Booking } from '@/features/booking/booking.types';
import { tokens } from '@/theme/tokens';

export interface AppointmentsListScreenProps {
  api?: BookingApi;
}

export default function AppointmentsListScreen({
  api = bookingApi,
}: AppointmentsListScreenProps) {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await api.listMyBookings();
      setBookings(list);
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message ? err.message : 'Không thể tải lịch sử đặt khám.'
      );
    } finally {
      setLoading(false);
    }
  }, [api]);

  useSafeFocusEffect(loadBookings);

  const openBooking = () => router.push('/(patient)/booking' as never);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="appointments-list-screen"
    >
      <SectionHeader
        title="Lịch hẹn"
        actionTitle={bookings.length > 0 ? 'Đặt lịch khám' : undefined}
        onAction={openBooking}
      />

      {loading ? (
        <LoadingState testID="appointments-loading" message="Đang tải lịch hẹn..." />
      ) : null}

      {errorMessage ? (
        <ErrorState
          testID="appointments-error"
          retryTestID="appointments-retry-button"
          message={errorMessage}
          onRetry={() => void loadBookings()}
        />
      ) : null}

      {!loading && !errorMessage && bookings.length === 0 ? (
        <Card>
          <EmptyState
            testID="appointments-empty"
            title="Chưa có lịch đặt khám nào."
            actionTitle="Đặt lịch khám"
            actionTestID="appointments-booking-button"
            onAction={openBooking}
          />
        </Card>
      ) : null}

      {!loading &&
        bookings.map((item) => (
          <Card
            key={item.bookingId}
            testID={`appointment-card-${item.bookingId}`}
            style={styles.card}
            onPress={() => router.push(`/(patient)/appointments/${item.bookingId}` as never)}
          >
            <View style={styles.row}>
              <Text style={styles.code}>{item.bookingCode}</Text>
              <StatusBadge {...mapBookingStatusToBadge(item.status)} style={styles.badge} />
            </View>
            <Text style={styles.department}>{item.departmentName}</Text>
            {item.doctorName ? <Text style={styles.meta}>{item.doctorName}</Text> : null}
            {item.patientName ? (
              <Text style={styles.patientMeta} testID={`appointment-patient-${item.bookingId}`}>
                Người khám: {item.patientName}
              </Text>
            ) : null}
            <View style={styles.dateRow}>
              <AppIcon name="appointments" size={18} color={tokens.colors.primary} />
              <Text style={styles.date}>
                {item.bookingDate}
                {item.startTime ? ` · ${item.startTime.slice(0, 5)}` : ''}
              </Text>
              <AppIcon name="chevron-right" size={16} color={tokens.colors.textMuted} />
            </View>
          </Card>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  content: {
    padding: tokens.spacing.lg,
    paddingBottom: tokens.spacing.xl,
  },
  card: {
    marginTop: tokens.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  code: {
    flexShrink: 1,
    fontWeight: '700',
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  badge: {
    maxWidth: '100%',
  },
  department: {
    fontSize: tokens.typography.subtitle,
    color: tokens.colors.textPrimary,
    fontWeight: '700',
  },
  meta: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
    marginTop: tokens.spacing.xs,
  },
  patientMeta: {
    fontSize: tokens.typography.body,
    fontWeight: '600',
    color: tokens.colors.primaryDark,
    marginTop: tokens.spacing.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: tokens.colors.borderLight,
  },
  date: {
    flex: 1,
    fontSize: tokens.typography.body,
    color: tokens.colors.primaryDark,
    fontWeight: '600',
  },
});

