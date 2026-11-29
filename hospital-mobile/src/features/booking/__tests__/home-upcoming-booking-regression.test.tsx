import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import PatientHomeShellScreen from '@/app/(patient)/index';
import { AuthProvider } from '@/features/auth/auth.context';
import { AuthRepository } from '@/features/auth/auth.repository';
import { BookingApi } from '@/features/booking/booking.api';
import { Booking } from '@/features/booking/booking.types';
import {
  getVietnamDateParts,
  resolveHomeBooking,
} from '@/features/booking/booking-utils';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  usePathname: () => '/(patient)',
  Redirect: () => null,
  Slot: () => null,
}));

function createMockAuthRepo(): AuthRepository {
  return {
    login: jest.fn(),
    loginWithGoogle: jest.fn(),
    restoreSession: jest.fn(async () => ({
      userId: 'user-patient-001',
      fullName: 'Trần Thị Bệnh Nhân',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    logout: jest.fn(),
    sendOtp: jest.fn(),
    verifyOtp: jest.fn(),
    register: jest.fn(),
    forgotPassword: jest.fn(),
  };
}

describe('Mục 1 Regression Tests: Thẻ “Lịch hẹn sắp tới” / “Lượt khám đang diễn ra” trên Trang chủ', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Thuật toán lọc và giải quyết lịch hẹn (resolveHomeBooking)', () => {
    // Giả lập mốc thời gian kiểm thử: 2026-11-20 lúc 14:00 (840 phút) tại Việt Nam (UTC+7)
    // 14:00 UTC+7 tương đương 07:00 UTC
    const mockNow = new Date('2026-11-20T07:00:00.000Z');

    it('loại bỏ lịch trong quá khứ dù trạng thái vẫn còn CONFIRMED', () => {
      const pastConfirmedBooking: Booking = {
        bookingId: 'bk-past-confirmed',
        bookingCode: 'BK-PAST',
        bookingDate: '2026-11-19', // Hôm qua
        startTime: '10:00',
        endTime: '10:30',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ A',
        departmentName: 'Khoa Nội',
        status: 'CONFIRMED',
      };

      const result = resolveHomeBooking([pastConfirmedBooking], mockNow);
      expect(result).toBeNull();
    });

    it('loại bỏ lịch hôm nay có khung giờ đã qua so với giờ hiện tại (ở phía trước giờ hiện tại)', () => {
      // Giờ hiện tại là 14:00. Lịch này kết thúc lúc 10:30
      const todayPastSlot: Booking = {
        bookingId: 'bk-today-past',
        bookingCode: 'BK-TODAY-0800',
        bookingDate: '2026-11-20',
        startTime: '08:00',
        endTime: '08:30',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ A',
        departmentName: 'Khoa Nội',
        status: 'CONFIRMED',
      };

      const result = resolveHomeBooking([todayPastSlot], mockNow);
      expect(result).toBeNull();
    });

    it('chọn lịch hôm nay có khung giờ chưa qua (ở phía sau giờ hiện tại)', () => {
      // Giờ hiện tại là 14:00. Lịch này bắt đầu lúc 15:00
      const todayFutureSlot: Booking = {
        bookingId: 'bk-today-upcoming',
        bookingCode: 'BK-TODAY-1500',
        bookingDate: '2026-11-20',
        startTime: '15:00',
        endTime: '15:30',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ Khám Buổi Chiều',
        departmentName: 'Khoa Tim Mạch',
        status: 'CONFIRMED',
      };

      const result = resolveHomeBooking([todayFutureSlot], mockNow);
      expect(result).not.toBeNull();
      expect(result?.booking.bookingId).toBe('bk-today-upcoming');
      expect(result?.isOngoing).toBe(false);
      expect(result?.sectionTitle).toBe('Lịch hẹn sắp tới');
    });

    it('không mặc định giờ thiếu thành 00:00 (giữ lịch hôm nay thiếu startTime hợp lệ cho cả ngày)', () => {
      // Giờ hiện tại là 14:00. Nếu mặc định 00:00 thì sẽ bị coi là đã qua từ nửa đêm.
      const todayNoStartTime: Booking = {
        bookingId: 'bk-today-no-time',
        bookingCode: 'BK-NO-TIME',
        bookingDate: '2026-11-20',
        startTime: null,
        endTime: null,
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ Đa Khoa',
        departmentName: 'Khoa Khám Bệnh',
        status: 'CONFIRMED',
      };

      const result = resolveHomeBooking([todayNoStartTime], mockNow);
      expect(result).not.toBeNull();
      expect(result?.booking.bookingId).toBe('bk-today-no-time');
    });

    it('loại bỏ lịch đã hủy (CANCELLED) hoặc đã hoàn tất (COMPLETED)', () => {
      const cancelledBooking: Booking = {
        bookingId: 'bk-cancelled',
        bookingCode: 'BK-CANC',
        bookingDate: '2026-11-25', // Ngày tương lai
        startTime: '09:00',
        status: 'CANCELLED',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ B',
        departmentName: 'Khoa Ngoại',
      };
      const completedBooking: Booking = {
        bookingId: 'bk-completed',
        bookingCode: 'BK-COMP',
        bookingDate: '2026-11-25',
        startTime: '10:00',
        status: 'COMPLETED',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ B',
        departmentName: 'Khoa Ngoại',
      };

      const result = resolveHomeBooking([cancelledBooking, completedBooking], mockNow);
      expect(result).toBeNull();
    });

    it('chọn lịch tương lai gần nhất khi có nhiều lịch tương lai hợp lệ', () => {
      const futureDay1: Booking = {
        bookingId: 'bk-future-day1',
        bookingCode: 'BK-FUT-1',
        bookingDate: '2026-11-22',
        startTime: '10:00',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ 1',
        departmentName: 'Khoa Nhi',
        status: 'CONFIRMED',
      };
      const futureDay2: Booking = {
        bookingId: 'bk-future-day2',
        bookingCode: 'BK-FUT-2',
        bookingDate: '2026-11-25',
        startTime: '08:00',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ 2',
        departmentName: 'Khoa Nhi',
        status: 'CONFIRMED',
      };

      const result = resolveHomeBooking([futureDay2, futureDay1], mockNow);
      expect(result).not.toBeNull();
      expect(result?.booking.bookingId).toBe('bk-future-day1');
    });

    it('ưu tiên hiển thị “Lượt khám đang diễn ra” khi bệnh nhân đã tiếp đón hoặc đang khám hôm nay', () => {
      const ongoingBooking: Booking = {
        bookingId: 'bk-ongoing-now',
        bookingCode: 'BK-ONGOING',
        bookingDate: '2026-11-20',
        startTime: '08:30',
        endTime: '09:00',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ Tiếp Đón',
        departmentName: 'Khoa Cấp Cứu - Khám Bệnh',
        status: 'IN_PROGRESS', // Đang khám
      };

      const futureBooking: Booking = {
        bookingId: 'bk-future-slot',
        bookingCode: 'BK-FUTURE',
        bookingDate: '2026-11-20',
        startTime: '16:00',
        status: 'CONFIRMED',
        patientName: 'Người Khám',
        doctorName: 'Bác sĩ Ca Sau',
        departmentName: 'Khoa Mắt',
      };

      const result = resolveHomeBooking([futureBooking, ongoingBooking], mockNow);
      expect(result).not.toBeNull();
      expect(result?.booking.bookingId).toBe('bk-ongoing-now');
      expect(result?.isOngoing).toBe(true);
      expect(result?.sectionTitle).toBe('Lượt khám đang diễn ra');
    });
  });

  describe('2. Kiểm thử Render HomeScreen & Tương tác giao diện', () => {
    it('hiển thị thẻ “Lịch hẹn sắp tới”, ngày giờ, bác sĩ và nút chi tiết mở đúng bookingId', async () => {
      // Mock một lịch hẹn ở tương lai xa để test render luôn hợp lệ
      const targetBooking: Booking = {
        bookingId: 'bk-target-999',
        bookingCode: 'BK-TARGET-999',
        bookingDate: '2099-01-15',
        startTime: '09:00',
        endTime: '09:30',
        patientName: 'Trần Thị Bệnh Nhân',
        doctorName: 'ThS. BS Nguyễn Văn An',
        departmentName: 'Khoa Cơ Xương Khớp',
        roomName: 'P.302',
        status: 'CONFIRMED',
      };

      const mockApi: BookingApi = {
        createBooking: jest.fn(),
        listMyBookings: jest.fn(async () => [targetBooking]),
        cancelBooking: jest.fn(),
      };

      const { findByText, getByTestId, getByText } = render(
        <AuthProvider repository={createMockAuthRepo()}>
          <PatientHomeShellScreen api={mockApi} />
        </AuthProvider>
      );

      // Chờ tải xong và hiển thị thông tin
      expect(await findByText('Lịch hẹn sắp tới')).toBeTruthy();
      expect(getByText('Khoa Cơ Xương Khớp')).toBeTruthy();
      expect(getByText('ThS. BS Nguyễn Văn An')).toBeTruthy();
      expect(getByText('2099-01-15')).toBeTruthy();
      expect(getByText('09:00 - 09:30')).toBeTruthy();
      expect(getByText('Đã xác nhận')).toBeTruthy();

      // Kiểm tra bấm nút chi tiết mở đúng bookingId
      const detailCta = getByTestId('nav-booking-detail-cta');
      fireEvent.press(detailCta);
      expect(mockPush).toHaveBeenCalledWith('/(patient)/appointments/bk-target-999');
    });

    it('hiển thị thẻ “Lượt khám đang diễn ra” khi có lượt khám IN_PROGRESS hôm nay', async () => {
      const { todayStr } = getVietnamDateParts();
      const inProgressBooking: Booking = {
        bookingId: 'bk-inprog-101',
        bookingCode: 'BK-INPROG-101',
        bookingDate: todayStr,
        startTime: '08:00',
        patientName: 'Trần Thị Bệnh Nhân',
        doctorName: 'BS. Lê Thị Nhi',
        departmentName: 'Khoa Nhi',
        status: 'IN_PROGRESS',
      };

      const mockApi: BookingApi = {
        createBooking: jest.fn(),
        listMyBookings: jest.fn(async () => [inProgressBooking]),
        cancelBooking: jest.fn(),
      };

      const { findByText, getByText } = render(
        <AuthProvider repository={createMockAuthRepo()}>
          <PatientHomeShellScreen api={mockApi} />
        </AuthProvider>
      );

      expect(await findByText('Lượt khám đang diễn ra')).toBeTruthy();
      expect(getByText('Đang khám')).toBeTruthy();
      expect(getByText('Khoa Nhi')).toBeTruthy();
    });

    it('khi không có lịch phù hợp, hiển thị nút “Đặt lịch khám” và chuyển hướng đúng', async () => {
      // Danh sách chỉ có lịch cũ và lịch đã hủy -> Không có lịch phù hợp
      const expiredBooking: Booking = {
        bookingId: 'bk-old',
        bookingCode: 'BK-OLD',
        bookingDate: '2020-01-01',
        startTime: '08:00',
        patientName: 'Người Khám',
        doctorName: 'BS Cũ',
        departmentName: 'Khoa Cũ',
        status: 'CONFIRMED',
      };

      const mockApi: BookingApi = {
        createBooking: jest.fn(),
        listMyBookings: jest.fn(async () => [expiredBooking]),
        cancelBooking: jest.fn(),
      };

      const { findByText, getByText, getAllByTestId } = render(
        <AuthProvider repository={createMockAuthRepo()}>
          <PatientHomeShellScreen api={mockApi} />
        </AuthProvider>
      );

      expect(await findByText('Bạn chưa có lịch hẹn sắp tới')).toBeTruthy();
      expect(getByText('Đặt lịch trước để được tiếp đón ưu tiên và không phải chờ đợi')).toBeTruthy();

      const bookingButtons = getAllByTestId('nav-booking-button');
      expect(bookingButtons.length).toBeGreaterThanOrEqual(1);
      fireEvent.press(bookingButtons[0]);
      expect(mockPush).toHaveBeenCalledWith('/(patient)/booking');
    });
  });
});
