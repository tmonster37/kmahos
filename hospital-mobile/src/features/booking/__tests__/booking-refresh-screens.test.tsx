import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import DepartmentSchedulesScreen from '@/app/(patient)/booking/[departmentId]';
import SlotReservationScreen from '@/app/(patient)/booking/slot/[timeSlotId]';
import AppointmentsListScreen from '@/app/(patient)/appointments/index';
import AppointmentDetailScreen from '@/app/(patient)/appointments/[bookingId]';
import { BookingJourney } from '@/features/booking/components/BookingJourney';
import { Booking } from '@/features/booking/booking.types';
import { SchedulesApi } from '@/features/booking/schedules.api';
import { ReservationsApi } from '@/features/booking/reservations.api';
import { BookingApi } from '@/features/booking/booking.api';
import { ProfilesApi } from '@/features/profiles/profiles.api';
import { ApiClientError } from '@/lib/api/types';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ departmentId: '1', timeSlotId: 'slot-100', bookingId: 'book-001' }),
}));

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Phase 2 — Patient Mobile Booking Refresh', () => {
  const sampleProfiles = [
    {
      patientProfileId: 'prof-1',
      fullName: 'Nguyễn Văn A',
      gender: 'MALE',
      dateOfBirth: '1985-05-15',
      relationship: 'SELF',
      isLinked: false,
    },
    {
      patientProfileId: 'prof-2',
      fullName: 'Nguyễn Thị B',
      gender: 'FEMALE',
      dateOfBirth: '1990-10-20',
      relationship: 'SPOUSE',
      isLinked: false,
    },
  ];

  const mockProfilesService: ProfilesApi = {
    listMyProfiles: jest.fn().mockResolvedValue(sampleProfiles),
    createProfile: jest.fn(),
    updateProfile: jest.fn(),
    deleteProfile: jest.fn(),
  };

  afterEach(() => {
    jest.useRealTimers();
  });

  // Test 1: defaultsToDeviceLocalToday
  it('defaultsToDeviceLocalToday: uses device local date when no initialDate override is provided', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-04-15T08:30:00Z'));

    const mockSchedulesApi: SchedulesApi = {
      listSchedules: jest.fn().mockResolvedValue([]),
    };

    const { getByTestId } = render(
      React.createElement(DepartmentSchedulesScreen, {
        api: mockSchedulesApi,
        departmentIdOverride: 1,
      })
    );

    const dateInput = getByTestId('schedule-date-input');
    expect(dateInput.props.value).toBe('2027-04-15');
    expect(mockSchedulesApi.listSchedules).toHaveBeenCalledWith(1, '2027-04-15');
  });

  // Test 2: showsScheduleErrorDistinctFromEmpty
  it('showsScheduleErrorDistinctFromEmpty: error message view is distinct from empty schedules view', async () => {
    const errorSchedulesApi: SchedulesApi = {
      listSchedules: jest.fn().mockRejectedValue(new Error('Lỗi kết nối máy chủ lịch khám.')),
    };

    const { findByTestId, queryByTestId, rerender } = render(
      React.createElement(DepartmentSchedulesScreen, {
        api: errorSchedulesApi,
        departmentIdOverride: 1,
        initialDate: '2026-11-09',
      })
    );

    const errorBox = await findByTestId('schedules-error');
    expect(errorBox).toBeTruthy();
    expect(queryByTestId('schedules-empty')).toBeNull();

    // Rerender with empty data
    const emptySchedulesApi: SchedulesApi = {
      listSchedules: jest.fn().mockResolvedValue([]),
    };

    rerender(
      React.createElement(DepartmentSchedulesScreen, {
        api: emptySchedulesApi,
        departmentIdOverride: 1,
        initialDate: '2026-11-09',
      })
    );

    const emptyBox = await findByTestId('schedules-empty');
    expect(emptyBox).toBeTruthy();
    expect(queryByTestId('schedules-error')).toBeNull();
  });

  // Test 3: keepsSelectedProfileIdentity
  it('keepsSelectedProfileIdentity: binds reservation to profile and changing profile releases hold', async () => {
    const releaseSlotMock = jest.fn().mockResolvedValue(undefined);
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockResolvedValue({
        reservationId: 'res-prof-1',
        timeSlotId: 'slot-100',
        expiresAt: '2026-11-09T10:10:00',
        ttlSeconds: 600,
      }),
      releaseSlot: releaseSlotMock,
    };
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const { findByTestId, getByTestId, queryByTestId } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingService: mockBookingApi,
      })
    );

    // Profile 1 is default selected
    await findByTestId('select-profile-prof-1');
    fireEvent.press(getByTestId('reserve-slot-button'));

    await findByTestId('active-reservation-box');
    expect(mockReservationsApi.reserveSlot).toHaveBeenCalledWith('slot-100', 'prof-1');

    // User switches to Profile 2
    fireEvent.press(getByTestId('select-profile-prof-2'));

    // Old reservation for Profile 1 must be released immediately!
    expect(releaseSlotMock).toHaveBeenCalledWith('res-prof-1');
    // Active reservation box must be cleared, requiring user to re-reserve for Profile 2
    expect(queryByTestId('active-reservation-box')).toBeNull();
    expect(getByTestId('reserve-slot-button')).toBeTruthy();
  });

  // Test 4: disablesDuplicateSubmitWhilePending
  it('disablesDuplicateSubmitWhilePending: prevents duplicate booking creation requests', async () => {
    const deferredBooking = createDeferred<Booking>();
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn().mockReturnValue(deferredBooking.promise),
      listMyBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockResolvedValue({
        reservationId: 'res-abc',
        timeSlotId: 'slot-100',
        expiresAt: '2026-11-09T10:10:00',
        ttlSeconds: 600,
      }),
      releaseSlot: jest.fn().mockResolvedValue(undefined),
    };

    const { findByTestId, getByTestId } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingService: mockBookingApi,
      })
    );

    await findByTestId('select-profile-prof-1');
    fireEvent.press(getByTestId('reserve-slot-button'));
    await findByTestId('active-reservation-box');

    // Fill symptoms
    fireEvent.changeText(getByTestId('booking-symptoms-input'), 'Đau đầu, sốt nhẹ');

    const confirmBtn = getByTestId('confirm-booking-button');
    // First press
    fireEvent.press(confirmBtn);
    expect(mockBookingApi.createBooking).toHaveBeenCalledTimes(1);

    // Button should be disabled during flight
    expect(confirmBtn.props.accessibilityState?.disabled || confirmBtn.props.disabled).toBe(true);

    // Second press while still pending
    fireEvent.press(confirmBtn);
    expect(mockBookingApi.createBooking).toHaveBeenCalledTimes(1); // Still 1, no duplicate!

    // Resolve deferred
    deferredBooking.resolve({
      bookingId: 'book-new-123',
      bookingCode: 'BK-20261109-123',
      bookingDate: '2026-11-09',
      patientName: 'Nguyễn Văn A',
      doctorName: 'BS. Test',
      departmentName: 'Khoa Nội',
      status: 'CONFIRMED',
    });
  });

  // Test 5: shows409WithoutSuccess
  it('shows409WithoutSuccess: 409 conflict renders conflict banner and calls onConflictRefresh', async () => {
    const onConflictRefresh = jest.fn().mockResolvedValue(undefined);
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockRejectedValue(new ApiClientError('Khung giờ vừa hết chỗ.', 409)),
      releaseSlot: jest.fn().mockResolvedValue(undefined),
    };
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const { findByTestId, getByTestId, queryByTestId } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingService: mockBookingApi,
        onConflictRefresh,
      })
    );

    await findByTestId('select-profile-prof-1');
    fireEvent.press(getByTestId('reserve-slot-button'));

    const banner = await findByTestId('slot-conflict-banner');
    expect(banner).toBeTruthy();
    expect(onConflictRefresh).toHaveBeenCalledTimes(1);
    expect(queryByTestId('active-reservation-box')).toBeNull();
  });

  // Test 6: orphanedReservationReleasedIfUnmountedDuringFlight
  it('orphanedReservationReleasedIfUnmountedDuringFlight: releases slot if unmounted while reserve is pending', async () => {
    const deferredReserve = createDeferred<{
      reservationId: string;
      timeSlotId: string;
      expiresAt: string;
      ttlSeconds: number;
    }>();
    const releaseSlotMock = jest.fn().mockResolvedValue(undefined);
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockReturnValue(deferredReserve.promise),
      releaseSlot: releaseSlotMock,
    };
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const { findByTestId, getByTestId, unmount } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingService: mockBookingApi,
      })
    );

    await findByTestId('select-profile-prof-1');
    // Start reserve
    fireEvent.press(getByTestId('reserve-slot-button'));

    // User navigates back / unmounts before response returns!
    unmount();

    // Now response arrives late
    deferredReserve.resolve({
      reservationId: 'res-orphaned-888',
      timeSlotId: 'slot-100',
      expiresAt: '2026-11-09T10:15:00',
      ttlSeconds: 600,
    });

    await waitFor(() => {
      expect(releaseSlotMock).toHaveBeenCalledWith('res-orphaned-888');
    });
  });

  // Test 7: doesNotInferMissingJourneyFields
  it('doesNotInferMissingJourneyFields: displays "Chưa có dữ liệu" for omitted nullable fields', () => {
    const minimalBooking: Booking = {
      bookingId: 'book-min',
      bookingCode: 'BK-MIN-001',
      bookingDate: '2026-11-09',
      patientName: 'Bệnh nhân Test',
      doctorName: 'Bác sĩ Test',
      departmentName: 'Khoa Ngoại',
      status: 'CONFIRMED',
      isPaid: null,
      queueNumber: null,
      queueCode: null,
      counterTicketCode: null,
      checkedInAt: null,
      dispatchedAt: null,
      roomName: null,
    };

    const { getByTestId } = render(
      React.createElement(BookingJourney, { booking: minimalBooking })
    );

    expect(getByTestId('journey-payment-status').props.children).toBe('Chưa có dữ liệu');
    expect(getByTestId('journey-queue-code').props.children).toBe('Chưa có dữ liệu');
    expect(getByTestId('journey-counter-ticket').props.children).toBe('Chưa có dữ liệu');
    expect(getByTestId('journey-checked-in-at').props.children).toBe('Chưa có dữ liệu');
    expect(getByTestId('journey-dispatched-at').props.children).toBe('Chưa có dữ liệu');
    expect(getByTestId('journey-room-name').props.children).toBe('Chưa có dữ liệu');
  });

  // Test 8: cancelFailureDoesNotRemoveAppointment
  it('cancelFailureDoesNotRemoveAppointment: appointment remains displayed when cancel API fails', async () => {
    const sampleBooking: Booking = {
      bookingId: 'book-cancel-fail',
      bookingCode: 'BK-CF-001',
      bookingDate: '2026-11-09',
      patientName: 'Lê Văn C',
      doctorName: 'BS. Chuyên Khoa',
      departmentName: 'Khoa Mắt',
      status: 'CONFIRMED',
    };

    const mockBookingApi: BookingApi = {
      listMyBookings: jest.fn().mockResolvedValue([sampleBooking]),
      createBooking: jest.fn(),
      cancelBooking: jest.fn().mockRejectedValue(new Error('Hủy lịch thất bại do lỗi mạng.')),
    };

    const { findByTestId, getByTestId, findByText } = render(
      React.createElement(AppointmentDetailScreen, {
        api: mockBookingApi,
        bookingIdOverride: 'book-cancel-fail',
      })
    );

    await findByTestId('appointment-detail-screen');
    const cancelTrigger = getByTestId('appointment-cancel-trigger');
    fireEvent.press(cancelTrigger);

    const confirmYesBtn = await findByTestId('appointment-cancel-confirm-yes');
    fireEvent.press(confirmYesBtn);

    // Error banner shown
    const errorBox = await findByTestId('appointment-cancel-error');
    expect(errorBox).toBeTruthy();

    // Booking details still visible on screen!
    expect(await findByText('Người bệnh: Lê Văn C')).toBeTruthy();
  });

  // Test 9: wrapsLongJourneyAndPatientLabels
  it('wrapsLongJourneyAndPatientLabels: handles long strings without crashing or throwing', () => {
    const longBooking: Booking = {
      bookingId: 'book-long',
      bookingCode: 'BK-LONG-999999999999999999999999999999',
      bookingDate: '2026-11-09',
      patientName: 'Nguyễn Thị Hoàng Kim Phượng Hoàng Kim Cương Đệ Nhất Mỹ Nữ Thần Tượng Dài Dằng Dặc',
      doctorName: 'Giáo Sư Tiến Sĩ Bác Sĩ Chuyên Khoa II Nguyễn Văn Nghiên Cứu Y Khoa Xuất Sắc',
      departmentName: 'Khoa Phẫu Thuật Tim Mạch Can Thiệp Lồng Ngực Và Hồi Sức Tích Cực Đặc Biệt Cao Cấp',
      roomName: 'Phòng Khám Đa Chuyên Khoa Số 999 Tòa Nhà Điều Trị Kỹ Thuật Cao',
      status: 'WAITING_EXAM',
      queueCode: 'KB-TIMMACH-CANTHIEP-SO-999-DAI',
      counterTicketCode: 'QUAY-TIEP-DON-SANH-CHINH-A-TANG-1-SO-12345',
      counterName: 'Quầy Tiếp Đón Ưu Tiên Người Cao Tuổi Và Bệnh Nhân Nặng',
    };

    const { getByTestId } = render(
      React.createElement(BookingJourney, { booking: longBooking })
    );

    expect(getByTestId('booking-journey')).toBeTruthy();
  });

  // Test 10: profileChangeDuringPendingReserveReleasesLateResponse
  it('profileChangeDuringPendingReserveReleasesLateResponse: releases slot if response is stale due to sequence or profile change', async () => {
    const deferredReserve = createDeferred<{
      reservationId: string;
      timeSlotId: string;
      expiresAt: string;
      ttlSeconds: number;
    }>();
    const releaseSlotMock = jest.fn().mockResolvedValue(undefined);
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockReturnValue(deferredReserve.promise),
      releaseSlot: releaseSlotMock,
    };
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const { findByTestId, getByTestId, queryByTestId } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingService: mockBookingApi,
      })
    );

    await findByTestId('select-profile-prof-1');
    fireEvent.press(getByTestId('reserve-slot-button'));
    expect(mockReservationsApi.reserveSlot).toHaveBeenCalledWith('slot-100', 'prof-1');

    // While reserve is pending, verify prof-2 chip is marked disabled
    const prof2Chip = getByTestId('select-profile-prof-2');
    expect(prof2Chip.props.accessibilityState?.disabled || prof2Chip.props.disabled).toBe(true);

    // When the deferred reserve resolves:
    deferredReserve.resolve({
      reservationId: 'res-prof1-done',
      timeSlotId: 'slot-100',
      expiresAt: '2026-11-09T10:15:00',
      ttlSeconds: 600,
    });

    await findByTestId('active-reservation-box');

    // Now switch to profile 2: active reservation for profile 1 must be released!
    fireEvent.press(getByTestId('select-profile-prof-2'));
    expect(releaseSlotMock).toHaveBeenCalledWith('res-prof1-done');
    expect(queryByTestId('active-reservation-box')).toBeNull();
  });

  // Test 11: profileChangeDisabledDuringPendingCreateBooking
  it('profileChangeDisabledDuringPendingCreateBooking: locks profile selection and preserves reservation during booking creation', async () => {
    const deferredBooking = createDeferred<Booking>();
    const releaseSlotMock = jest.fn().mockResolvedValue(undefined);
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn().mockReturnValue(deferredBooking.promise),
      listMyBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockResolvedValue({
        reservationId: 'res-bound-prof1',
        timeSlotId: 'slot-100',
        expiresAt: '2026-11-09T10:10:00',
        ttlSeconds: 600,
      }),
      releaseSlot: releaseSlotMock,
    };

    const { findByTestId, getByTestId } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingService: mockBookingApi,
      })
    );

    await findByTestId('select-profile-prof-1');
    fireEvent.press(getByTestId('reserve-slot-button'));
    await findByTestId('active-reservation-box');

    fireEvent.changeText(getByTestId('booking-symptoms-input'), 'Khám định kỳ');
    const confirmBtn = getByTestId('confirm-booking-button');
    fireEvent.press(confirmBtn);

    // createBooking is now pending!
    expect(mockBookingApi.createBooking).toHaveBeenCalledTimes(1);

    // Profile chip for prof-2 should be disabled
    const prof2Chip = getByTestId('select-profile-prof-2');
    expect(prof2Chip.props.accessibilityState?.disabled || prof2Chip.props.disabled).toBe(true);

    // Attempting to press prof-2 chip must NOT release reservation while booking is pending
    fireEvent.press(prof2Chip);
    expect(releaseSlotMock).not.toHaveBeenCalled();

    // Resolve booking
    deferredBooking.resolve({
      bookingId: 'book-success-prof1',
      bookingCode: 'BK-BOUND-001',
      bookingDate: '2026-11-09',
      patientName: 'Nguyễn Văn A',
      doctorName: 'BS. Test',
      departmentName: 'Khoa Nội',
      status: 'CONFIRMED',
    });

    // Ensure createBooking was called with prof-1 (matching reservation)
    expect(mockBookingApi.createBooking).toHaveBeenCalledWith(
      expect.objectContaining({
        patientProfileId: 'prof-1',
        reservationId: 'res-bound-prof1',
      })
    );
  });

  // Test 12: showsErrorAndAllowsRetryAndBackWhenDetailLoadFails
  it('showsErrorAndAllowsRetryAndBackWhenDetailLoadFails: renders error view with retry and back buttons', async () => {
    const onBackMock = jest.fn();
    const mockBookingApi: BookingApi = {
      listMyBookings: jest.fn().mockRejectedValueOnce(new Error('Lỗi kết nối máy chủ chi tiết lịch.')),
      createBooking: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const { findByTestId, getByTestId, findByText } = render(
      React.createElement(AppointmentDetailScreen, {
        api: mockBookingApi,
        bookingIdOverride: 'book-err-001',
        onBack: onBackMock,
      })
    );

    const errorView = await findByTestId('appointment-detail-error');
    expect(errorView).toBeTruthy();
    expect(await findByText('Lỗi kết nối máy chủ chi tiết lịch.')).toBeTruthy();

    const backBtn = getByTestId('appointment-detail-back-button');
    const retryBtn = getByTestId('appointment-detail-retry-button');

    // Back button triggers onBack
    fireEvent.press(backBtn);
    expect(onBackMock).toHaveBeenCalledTimes(1);

    // Now mock recovery on retry
    (mockBookingApi.listMyBookings as jest.Mock).mockResolvedValueOnce([
      {
        bookingId: 'book-err-001',
        bookingCode: 'BK-RECOVERED-001',
        bookingDate: '2026-11-09',
        patientName: 'Bệnh nhân Phục Hồi',
        doctorName: 'BS. Chuyên Khoa',
        departmentName: 'Khoa Ngoại',
        status: 'CONFIRMED',
      },
    ]);

    fireEvent.press(retryBtn);

    // Screen recovers and displays booking details!
    expect(await findByTestId('appointment-detail-screen')).toBeTruthy();
    expect(await findByText('Người bệnh: Bệnh nhân Phục Hồi')).toBeTruthy();
  });

  // Test 13: displaysChosenDepartmentInStep2
  it('displaysChosenDepartmentInStep2: renders chosen department banner in Step 2', async () => {
    const mockSchedulesApi: SchedulesApi = {
      listSchedules: jest.fn().mockResolvedValue([]),
    };

    const { findByTestId, findByText } = render(
      React.createElement(DepartmentSchedulesScreen, {
        api: mockSchedulesApi,
        departmentIdOverride: 5,
        departmentNameOverride: 'Khoa Tim Mạch',
        initialDate: '2026-11-20',
      })
    );

    const banner = await findByTestId('chosen-department-banner');
    expect(banner).toBeTruthy();
    expect(await findByText('🏥 Khoa Tim Mạch')).toBeTruthy();
  });

  // Test 14: displaysAppointmentSelectionSummaryAndPatientSummaryInStep3
  it('displaysAppointmentSelectionSummaryAndPatientSummaryInStep3: renders appointment context and patient summary for self & relative', async () => {
    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockResolvedValue({
        reservationId: 'res-summary-001',
        timeSlotId: 'slot-100',
        expiresAt: '2026-11-20T10:00:00Z',
      }),
      releaseSlot: jest.fn().mockResolvedValue(undefined),
    };

    const { findByTestId, getByTestId, findByText } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-100',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
        bookingContextOverride: {
          departmentName: 'Khoa Ngoại',
          doctorName: 'BS. Lê Văn C',
          scheduleDate: '2026-11-20',
          slotTime: '09:00 - 09:30',
          roomName: 'Phòng 204',
        },
      })
    );

    // Verify selection summary
    const summaryCard = await findByTestId('booking-selection-summary');
    expect(summaryCard).toBeTruthy();
    expect(await findByText('🏥 Chuyên khoa: Khoa Ngoại')).toBeTruthy();
    expect(await findByText('👨‍⚕️ Bác sĩ: BS. Lê Văn C')).toBeTruthy();
    expect(await findByText('📅 Ngày khám: 2026-11-20')).toBeTruthy();
    expect(await findByText('⏱️ Khung giờ: 09:00 - 09:30')).toBeTruthy();
    expect(await findByText('🚪 Phòng khám: Phòng 204')).toBeTruthy();

    // Verify patient summary for self (default first profile prof-1)
    const patientSummary = await findByTestId('selected-patient-summary');
    expect(patientSummary).toBeTruthy();
    expect(getByTestId('selected-patient-name').props.children).toBe('Nguyễn Văn A');
    const selfDetail = Array.isArray(getByTestId('selected-patient-detail').props.children)
      ? getByTestId('selected-patient-detail').props.children.join('')
      : String(getByTestId('selected-patient-detail').props.children);
    expect(selfDetail).toContain('Bản thân');

    // Select relative profile prof-2
    const profile2Btn = getByTestId('select-profile-prof-2');
    fireEvent.press(profile2Btn);

    // Verify patient summary updates for relative (prof-2)
    expect(getByTestId('selected-patient-name').props.children).toBe('Nguyễn Thị B');
    const relDetail = Array.isArray(getByTestId('selected-patient-detail').props.children)
      ? getByTestId('selected-patient-detail').props.children.join('')
      : String(getByTestId('selected-patient-detail').props.children);
    expect(relDetail).toContain('Người thân (SPOUSE)');
    expect(relDetail).toContain('Ngày sinh: 1990-10-20');
    expect(relDetail).toContain('Giới tính: Nữ');
  });

  // Test 15: displaysConflictGuidanceAndBackButtonOnHoldExpiration
  it('displaysConflictGuidanceAndBackButtonOnHoldExpiration: shows conflict explanation and back button on 409', async () => {
    mockRouter.back.mockClear();

    const conflictErr = new ApiClientError(
      'Khung giờ khám đã có người giữ chỗ hoặc vừa hết hạn giữ chỗ.',
      409
    );

    const mockReservationsApi: ReservationsApi = {
      reserveSlot: jest.fn().mockRejectedValue(conflictErr),
      releaseSlot: jest.fn().mockResolvedValue(undefined),
    };

    const { findByTestId, getByTestId, findByText } = render(
      React.createElement(SlotReservationScreen, {
        timeSlotIdOverride: 'slot-conflict-999',
        profilesService: mockProfilesService,
        reservationsService: mockReservationsApi,
      })
    );

    // Wait for profiles to load
    await findByTestId('select-profile-prof-1');

    const reserveBtn = getByTestId('reserve-slot-button');
    fireEvent.press(reserveBtn);

    // Conflict banner appears with guidance
    const conflictBanner = await findByTestId('slot-conflict-banner');
    expect(conflictBanner).toBeTruthy();
    expect(await findByText(/Khung giờ này vừa có người đặt hoặc phiên giữ chỗ đã hết hiệu lực/)).toBeTruthy();

    // Press back button to return to slot list
    const backBtn = getByTestId('slot-conflict-back-button');
    fireEvent.press(backBtn);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  // Test 16: appointmentsListDisplaysPatientName
  it('appointmentsListDisplaysPatientName: displays patient name label on cards to distinguish self vs relative', async () => {
    const mockBookings: Booking[] = [
      {
        bookingId: 'bk-self-1',
        bookingCode: 'BK-SELF-01',
        bookingDate: '2026-11-20',
        startTime: '09:30:00',
        patientName: 'Nguyễn Văn A',
        doctorName: 'BS. Tuấn',
        departmentName: 'Khoa Nội',
        status: 'CONFIRMED',
      },
      {
        bookingId: 'bk-rel-2',
        bookingCode: 'BK-REL-02',
        bookingDate: '2026-11-22',
        patientName: 'Nguyễn Thị B (Vợ)',
        doctorName: 'BS. Lan',
        departmentName: 'Khoa Phụ Sản',
        status: 'COMPLETED',
      },
    ];

    const mockBookingApi: BookingApi = {
      listMyBookings: jest.fn().mockResolvedValue(mockBookings),
      createBooking: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const { findByTestId, findByText } = render(
      React.createElement(AppointmentsListScreen, {
        api: mockBookingApi,
      })
    );

    const patientLabel1 = await findByTestId('appointment-patient-bk-self-1');
    expect(patientLabel1).toBeTruthy();
    expect(await findByText('Người khám: Nguyễn Văn A')).toBeTruthy();
    expect(await findByText('Đã xác nhận')).toBeTruthy();
    expect(await findByText('2026-11-20 · 09:30')).toBeTruthy();

    const patientLabel2 = await findByTestId('appointment-patient-bk-rel-2');
    expect(patientLabel2).toBeTruthy();
    expect(await findByText('Người khám: Nguyễn Thị B (Vợ)')).toBeTruthy();
    expect(await findByText('Đã hoàn thành')).toBeTruthy();
  });
});

