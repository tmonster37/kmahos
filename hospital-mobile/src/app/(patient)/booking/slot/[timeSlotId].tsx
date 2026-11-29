import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenBackButton } from '@/components/common/ScreenBackButton';
import { bookingApi, BookingApi } from '@/features/booking/booking.api';
import { SlotReservation } from '@/features/booking/booking.types';
import { reservationsApi, ReservationsApi } from '@/features/booking/reservations.api';
import { profilesApi, ProfilesApi } from '@/features/profiles/profiles.api';
import { PatientProfile } from '@/features/profiles/profiles.types';
import { ApiClientError } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';

export interface SlotReservationScreenProps {
  timeSlotIdOverride?: string;
  profilesService?: ProfilesApi;
  reservationsService?: ReservationsApi;
  bookingService?: BookingApi;
  onConflictRefresh?: () => Promise<void> | void;
  bookingContextOverride?: {
    departmentName?: string;
    doctorName?: string;
    scheduleDate?: string;
    slotTime?: string;
    roomName?: string;
  };
}

export default function SlotReservationScreen({
  timeSlotIdOverride,
  profilesService = profilesApi,
  reservationsService = reservationsApi,
  bookingService = bookingApi,
  onConflictRefresh,
  bookingContextOverride,
}: SlotReservationScreenProps) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    timeSlotId?: string;
    departmentName?: string;
    doctorName?: string;
    scheduleDate?: string;
    slotTime?: string;
    roomName?: string;
  }>();
  const timeSlotId = timeSlotIdOverride ?? params.timeSlotId ?? '';
  const bookingContext = {
    departmentName: bookingContextOverride?.departmentName ?? params.departmentName,
    doctorName: bookingContextOverride?.doctorName ?? params.doctorName,
    scheduleDate: bookingContextOverride?.scheduleDate ?? params.scheduleDate,
    slotTime: bookingContextOverride?.slotTime ?? params.slotTime,
    roomName: bookingContextOverride?.roomName ?? params.roomName,
  };

  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [reservation, setReservation] = useState<SlotReservation | null>(null);
  const [symptoms, setSymptoms] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeReservationIdRef = useRef<string | null>(null);
  const activeReservationProfileIdRef = useRef<string | null>(null);
  const reservationSeqRef = useRef(0);
  const selectedProfileIdRef = useRef('');
  const bookingConfirmedRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await profilesService.listMyProfiles();
        if (!active) return;
        setProfiles(list);
        if (list.length > 0) {
          setSelectedProfileId(list[0].patientProfileId);
          selectedProfileIdRef.current = list[0].patientProfileId;
        }
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error && err.message ? err.message : 'Không thể tải danh sách hồ sơ.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (activeReservationIdRef.current && !bookingConfirmedRef.current) {
        void reservationsService.releaseSlot(activeReservationIdRef.current).catch(() => undefined);
      }
    };
  }, [profilesService, reservationsService]);

  const handleSelectProfile = (profileId: string) => {
    if (submitting) return;
    if (profileId === selectedProfileId) return;

    reservationSeqRef.current += 1;

    const currentResId = activeReservationIdRef.current;
    if (currentResId) {
      activeReservationIdRef.current = null;
      activeReservationProfileIdRef.current = null;
      setReservation(null);
      void reservationsService.releaseSlot(currentResId).catch(() => undefined);
    }
    setSelectedProfileId(profileId);
    selectedProfileIdRef.current = profileId;
  };

  const handleReserveSlot = async () => {
    if (submitting) return;
    if (!selectedProfileId) {
      setErrorMessage('Vui lòng chọn hồ sơ bệnh nhân.');
      return;
    }
    const requestedProfileId = selectedProfileId;
    const requestSeq = ++reservationSeqRef.current;
    setErrorMessage(null);
    setConflictMessage(null);
    setSubmitting(true);
    try {
      const held = await reservationsService.reserveSlot(timeSlotId, requestedProfileId);
      const isStale =
        !isMountedRef.current ||
        requestSeq !== reservationSeqRef.current ||
        requestedProfileId !== selectedProfileIdRef.current;

      if (isStale) {
        void reservationsService.releaseSlot(held.reservationId).catch(() => undefined);
        return;
      }
      activeReservationIdRef.current = held.reservationId;
      activeReservationProfileIdRef.current = requestedProfileId;
      setReservation(held);
    } catch (err) {
      if (!isMountedRef.current || requestSeq !== reservationSeqRef.current) return;
      if (err instanceof ApiClientError && (err.status === 409 || err.status === 400)) {
        setConflictMessage(
          err.message || 'Khung giờ vừa được đặt đầy hoặc hết hạn. Đang cập nhật lại lịch khám.'
        );
        await onConflictRefresh?.();
      } else {
        setErrorMessage(
          err instanceof Error && err.message ? err.message : 'Không thể giữ chỗ khung giờ.'
        );
      }
    } finally {
      if (isMountedRef.current && requestSeq === reservationSeqRef.current) {
        setSubmitting(false);
      }
    }
  };

  const handleCancelAndRelease = async () => {
    if (submitting) return;
    const currentResId = activeReservationIdRef.current;
    if (currentResId) {
      activeReservationIdRef.current = null;
      activeReservationProfileIdRef.current = null;
      setReservation(null);
      await reservationsService.releaseSlot(currentResId).catch(() => undefined);
    }
    router.back();
  };

  const handleCreateBooking = async () => {
    if (submitting) return;
    if (!reservation) {
      setErrorMessage('Vui lòng giữ chỗ khung giờ trước khi xác nhận đặt khám.');
      return;
    }
    const bookingProfileId = activeReservationProfileIdRef.current ?? selectedProfileId;
    if (!bookingProfileId || bookingProfileId !== selectedProfileId) {
      setErrorMessage('Hồ sơ bệnh nhân không khớp với phiên giữ chỗ. Vui lòng giữ chỗ lại.');
      return;
    }
    if (!symptoms.trim()) {
      setErrorMessage('Vui lòng nhập triệu chứng ban đầu.');
      return;
    }
    setErrorMessage(null);
    setConflictMessage(null);
    setSubmitting(true);
    try {
      const created = await bookingService.createBooking({
        patientProfileId: bookingProfileId,
        timeSlotId,
        symptoms: symptoms.trim(),
        reservationId: reservation.reservationId,
      });
      if (!isMountedRef.current) return;
      bookingConfirmedRef.current = true;
      activeReservationIdRef.current = null;
      activeReservationProfileIdRef.current = null;
      router.replace(`/(patient)/appointments/${created.bookingId}` as never);
    } catch (err) {
      if (!isMountedRef.current) return;
      if (activeReservationIdRef.current) {
        const toRelease = activeReservationIdRef.current;
        activeReservationIdRef.current = null;
        activeReservationProfileIdRef.current = null;
        setReservation(null);
        await reservationsService.releaseSlot(toRelease).catch(() => undefined);
      }
      if (err instanceof ApiClientError && err.status === 409) {
        setConflictMessage(err.message || 'Khung giờ đã hết chỗ hoặc phiên giữ chỗ đã hết hạn.');
        await onConflictRefresh?.();
      } else {
        setErrorMessage(
          err instanceof Error && err.message ? err.message : 'Đặt lịch khám không thành công.'
        );
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const selectedProfile = profiles.find((p) => p.patientProfileId === selectedProfileId);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="slot-reservation-screen"
    >
      <ScreenBackButton
        fallbackHref="/(patient)/booking"
        onPress={() => void handleCancelAndRelease()}
      />
      <View style={styles.stepHeader}>
        <Text style={styles.stepBadge}>Bước 3 / 3</Text>
        <Text style={styles.stepSubtext}>Quy trình đặt khám</Text>
      </View>
      <Text style={styles.title}>Giữ chỗ & Xác nhận đặt khám</Text>

      {/* Hiển thị tóm tắt lựa chọn đã có từ Bước 1 & Bước 2 */}
      {(bookingContext.departmentName || bookingContext.doctorName || bookingContext.scheduleDate || bookingContext.slotTime) ? (
        <View style={styles.summaryCard} testID="booking-selection-summary">
          <Text style={styles.summaryTitle}>Lịch khám đã chọn</Text>
          {bookingContext.departmentName ? (
            <Text style={styles.summaryMeta}>🏥 Chuyên khoa: {bookingContext.departmentName}</Text>
          ) : null}
          {bookingContext.doctorName ? (
            <Text style={styles.summaryMeta}>👨‍⚕️ Bác sĩ: {bookingContext.doctorName}</Text>
          ) : null}
          {bookingContext.scheduleDate ? (
            <Text style={styles.summaryMeta}>📅 Ngày khám: {bookingContext.scheduleDate}</Text>
          ) : null}
          {bookingContext.slotTime ? (
            <Text style={styles.summaryMeta}>⏱️ Khung giờ: {bookingContext.slotTime}</Text>
          ) : null}
          {bookingContext.roomName ? (
            <Text style={styles.summaryMeta}>🚪 Phòng khám: {bookingContext.roomName}</Text>
          ) : null}
        </View>
      ) : null}

      {loading ? <ActivityIndicator color={tokens.colors.primary} /> : null}

      {conflictMessage ? (
        <View style={styles.conflictBox} testID="slot-conflict-banner">
          <Text style={styles.conflictTitle}>⚠️ Thông báo giữ chỗ</Text>
          <Text style={styles.conflictText}>{conflictMessage}</Text>
          <Text style={styles.conflictHint}>
            Khung giờ này vừa có người đặt hoặc phiên giữ chỗ đã hết hiệu lực. Quý khách vui lòng quay lại chọn khung giờ hoặc ngày khám khác.
          </Text>
          <Pressable
            testID="slot-conflict-back-button"
            style={styles.conflictBackBtn}
            onPress={() => router.back()}
          >
            <Text style={styles.conflictBackBtnText}>Quay lại chọn khung giờ khác</Text>
          </Pressable>
        </View>
      ) : null}

      {errorMessage ? (
        <View style={styles.errorBox} testID="slot-error-banner">
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>Chọn hồ sơ bệnh nhân khám:</Text>
      <View style={styles.profilesGrid}>
        {profiles.map((p) => (
          <Pressable
            key={p.patientProfileId}
            testID={`select-profile-${p.patientProfileId}`}
            style={[
              styles.profileChip,
              selectedProfileId === p.patientProfileId && styles.profileChipActive,
              submitting && styles.profileChipDisabled,
            ]}
            onPress={() => handleSelectProfile(p.patientProfileId)}
            disabled={submitting}
            accessibilityState={{ disabled: submitting }}
          >
            <Text style={styles.profileName}>{p.fullName}</Text>
            <Text style={styles.profileRelation}>
              {p.relationship === 'SELF' ? 'Bản thân' : p.relationship || 'Người thân'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Tóm tắt đúng người khám trước khi gửi */}
      {selectedProfile ? (
        <View style={styles.patientSummaryBox} testID="selected-patient-summary">
          <Text style={styles.patientSummaryHeader}>Tóm tắt người được khám:</Text>
          <Text style={styles.patientSummaryName} testID="selected-patient-name">{selectedProfile.fullName}</Text>
          <Text style={styles.patientSummaryDetail} testID="selected-patient-detail">
            Mối quan hệ: {selectedProfile.relationship === 'SELF' ? 'Bản thân' : `Người thân (${selectedProfile.relationship})`}
            {selectedProfile.dateOfBirth ? ` • Ngày sinh: ${selectedProfile.dateOfBirth}` : ''}
            {selectedProfile.gender ? ` • Giới tính: ${selectedProfile.gender === 'MALE' ? 'Nam' : selectedProfile.gender === 'FEMALE' ? 'Nữ' : selectedProfile.gender}` : ''}
          </Text>
        </View>
      ) : null}

      {!reservation ? (
        <Pressable
          testID="reserve-slot-button"
          style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
          onPress={() => void handleReserveSlot()}
          disabled={submitting}
          accessibilityState={{ disabled: submitting }}
        >
          <Text style={styles.primaryBtnText}>
            {submitting ? 'Đang giữ chỗ...' : 'Giữ chỗ khung giờ'}
          </Text>
        </Pressable>
      ) : (
        <View testID="active-reservation-box" style={styles.reservationBox}>
          <Text style={styles.reservationInfo}>
            Đã giữ chỗ (Mã: {reservation.reservationId})
          </Text>
          <TextInput
            testID="booking-symptoms-input"
            style={styles.input}
            value={symptoms}
            onChangeText={setSymptoms}
            placeholder="Nhập triệu chứng ban đầu"
          />
          <Pressable
            testID="confirm-booking-button"
            style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
            onPress={() => void handleCreateBooking()}
            disabled={submitting}
            accessibilityState={{ disabled: submitting }}
          >
            <Text style={styles.primaryBtnText}>
              {submitting ? 'Đang xử lý đặt khám...' : 'Xác nhận đặt khám'}
            </Text>
          </Pressable>
        </View>
      )}

      <Pressable
        testID="abandon-reservation-button"
        style={[styles.cancelBtn, submitting && styles.cancelBtnDisabled]}
        onPress={() => void handleCancelAndRelease()}
        disabled={submitting}
        accessibilityState={{ disabled: submitting }}
      >
        <Text style={styles.cancelBtnText}>Quay lại / Hủy giữ chỗ</Text>
      </Pressable>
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
    paddingBottom: tokens.spacing.xxl,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
    marginBottom: tokens.spacing.xs,
  },
  stepBadge: {
    fontSize: tokens.typography.caption,
    fontWeight: '700',
    color: tokens.colors.primary,
    backgroundColor: tokens.colors.primaryLight,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: tokens.radius.pill,
  },
  stepSubtext: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
  },
  title: {
    fontSize: tokens.typography.title,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
    marginBottom: tokens.spacing.md,
  },
  summaryCard: {
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.primaryBorder,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  summaryTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.primary,
    marginBottom: tokens.spacing.xs,
  },
  summaryMeta: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    marginBottom: 2,
  },
  conflictBox: {
    backgroundColor: tokens.colors.warningBg,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    borderColor: tokens.colors.warningBorder,
    marginBottom: tokens.spacing.md,
  },
  conflictTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.warning,
    marginBottom: tokens.spacing.xs,
  },
  conflictText: {
    color: tokens.colors.warning,
    fontWeight: '600',
    marginBottom: tokens.spacing.xs,
  },
  conflictHint: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    marginBottom: tokens.spacing.sm,
  },
  conflictBackBtn: {
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.warning,
    borderRadius: tokens.radius.sm,
    paddingVertical: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  conflictBackBtnText: {
    color: tokens.colors.warning,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.xs,
    marginTop: tokens.spacing.xs,
  },
  profilesGrid: {
    marginBottom: tokens.spacing.sm,
  },
  profileRelation: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textMuted,
    marginTop: 2,
  },
  patientSummaryBox: {
    backgroundColor: tokens.colors.primaryLight,
    borderWidth: 1,
    borderColor: tokens.colors.primaryBorder,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  patientSummaryHeader: {
    fontSize: tokens.typography.small,
    fontWeight: '700',
    color: tokens.colors.primary,
    marginBottom: 2,
  },
  patientSummaryName: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
    marginBottom: 2,
  },
  patientSummaryDetail: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    marginBottom: tokens.spacing.md,
  },
  errorText: {
    color: tokens.colors.danger,
  },
  profileChip: {
    backgroundColor: tokens.colors.surface,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginBottom: tokens.spacing.xs,
    minHeight: 48,
    justifyContent: 'center',
  },
  profileChipActive: {
    borderColor: tokens.colors.primary,
    backgroundColor: tokens.colors.primaryLight,
  },
  profileChipDisabled: {
    opacity: 0.6,
  },
  profileName: {
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
  reservationBox: {
    marginTop: tokens.spacing.md,
  },
  reservationInfo: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.success,
    marginBottom: tokens.spacing.sm,
    fontWeight: '600',
  },
  input: {
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.sm,
  },
  primaryBtn: {
    backgroundColor: tokens.colors.primary,
    paddingVertical: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    marginTop: tokens.spacing.sm,
    minHeight: 48,
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: tokens.colors.surface,
    fontWeight: '600',
  },
  cancelBtn: {
    marginTop: tokens.spacing.md,
    paddingVertical: tokens.spacing.md,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  cancelBtnDisabled: {
    opacity: 0.5,
  },
  cancelBtnText: {
    color: tokens.colors.textSecondary,
    fontWeight: '600',
  },
});

