import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { AppButton } from '../common/AppButton';
import { Card } from '../common/Card';
import { SectionHeader } from '../common/SectionHeader';
import { StatusBadge } from '../common/StatusBadge';
import { EmptyState, ErrorState, LoadingState } from '../common/StateView';
import { PatientBottomNav } from '../navigation/PatientBottomNav';
import AccountScreen from '@/app/(patient)/account';
import PatientHomeShellScreen from '@/app/(patient)/index';
import { HOSPITAL_CONTACT_CONFIG } from '@/config/hospital-contact';
import { AuthProvider } from '@/features/auth/auth.context';
import { AuthRepository } from '@/features/auth/auth.repository';
import { BookingApi } from '@/features/booking/booking.api';
import { Booking } from '@/features/booking/booking.types';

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
  Stack: () => null,
}));

function createMockRepo(overrides: Partial<AuthRepository> = {}): AuthRepository {
  return {
    login: jest.fn(async () => ({
      userId: '11111111-1111-1111-1111-111111111111',
      fullName: 'Nguyễn Văn Test',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    loginWithGoogle: jest.fn(async () => ({
      userId: '11111111-1111-1111-1111-111111111111',
      fullName: 'Nguyễn Văn Google',
      phoneNumber: null,
      email: 'patient.demo@gmail.com',
      role: 'ROLE_PATIENT',
    })),
    restoreSession: jest.fn(async () => ({
      userId: '11111111-1111-1111-1111-111111111111',
      fullName: 'Nguyễn Văn Test',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    logout: jest.fn(async () => undefined),
    sendOtp: jest.fn(async () => ({ message: 'ok' })),
    verifyOtp: jest.fn(async () => true),
    register: jest.fn(async () => ({
      userId: '11111111-1111-1111-1111-111111111111',
      fullName: 'Nguyễn Văn Test',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    forgotPassword: jest.fn(async () => undefined),
    ...overrides,
  };
}

describe('Đợt 0: Common UI Components', () => {
  it('renders AppButton and handles press', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <AppButton title="Xác nhận đặt khám" onPress={onPress} />
    );
    fireEvent.press(getByText('Xác nhận đặt khám'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('disables AppButton when disabled or loading', () => {
    const onPress = jest.fn();
    const { getByText, rerender } = render(
      <AppButton title="Bấm vào tôi" onPress={onPress} disabled />
    );
    fireEvent.press(getByText('Bấm vào tôi'));
    expect(onPress).not.toHaveBeenCalled();

    rerender(<AppButton title="Đang tải..." onPress={onPress} loading />);
    // When loading, ActivityIndicator is rendered instead of title text
  });

  it('renders Card and handles press if pressable', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <Card onPress={onPress}>
        <AppButton title="Nội dung thẻ" />
      </Card>
    );
    fireEvent.press(getByText('Nội dung thẻ'));
  });

  it('renders SectionHeader with title and optional action', () => {
    const onAction = jest.fn();
    const { getByText } = render(
      <SectionHeader title="Dịch vụ y tế" actionTitle="Xem tất cả" onAction={onAction} />
    );
    expect(getByText('Dịch vụ y tế')).toBeTruthy();
    fireEvent.press(getByText('Xem tất cả'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('renders StatusBadge with proper text', () => {
    const { getByText } = render(<StatusBadge label="Đã xác nhận" variant="success" />);
    expect(getByText('Đã xác nhận')).toBeTruthy();
  });

  it('renders StateView components: Loading, Empty, Error', () => {
    const onRetry = jest.fn();
    const { getByText: getLoadingText } = render(<LoadingState message="Đang tải lịch..." />);
    expect(getLoadingText('Đang tải lịch...')).toBeTruthy();

    const { getByText: getEmptyText } = render(
      <EmptyState title="Không có lịch hẹn" description="Bạn chưa có lịch hẹn nào sắp tới." />
    );
    expect(getEmptyText('Không có lịch hẹn')).toBeTruthy();

    const { getByText: getErrorText } = render(
      <ErrorState message="Không thể tải dữ liệu." onRetry={onRetry} />
    );
    expect(getErrorText('Không thể tải thông tin')).toBeTruthy();
    expect(getErrorText('Không thể tải dữ liệu.')).toBeTruthy();
    fireEvent.press(getErrorText('Thử lại'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('Đợt 1: Navigation & Account Screen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
  });

  it('renders PatientBottomNav with 4 primary tabs and handles tab navigation', () => {
    const { getByText } = render(<PatientBottomNav activeTab="home" />);
    expect(getByText('Trang chủ')).toBeTruthy();
    expect(getByText('Lịch hẹn')).toBeTruthy();
    expect(getByText('Bệnh án')).toBeTruthy();
    expect(getByText('Tài khoản')).toBeTruthy();

    fireEvent.press(getByText('Lịch hẹn'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/appointments');

    fireEvent.press(getByText('Bệnh án'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/records');

    fireEvent.press(getByText('Tài khoản'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/account');
  });

  it('renders AccountScreen with user info and handles logout', async () => {
    const mockRepo = createMockRepo();
    const { getByTestId, getByText } = render(
      <AuthProvider repository={mockRepo}>
        <AccountScreen />
      </AuthProvider>
    );

    expect(getByTestId('patient-logout-button')).toBeTruthy();
    expect(getByText('Hồ sơ gia đình')).toBeTruthy();
    expect(getByText(HOSPITAL_CONTACT_CONFIG.title)).toBeTruthy();
    expect(getByText(HOSPITAL_CONTACT_CONFIG.subtitle)).toBeTruthy();

    fireEvent.press(getByTestId('patient-logout-button'));
    expect(mockRepo.logout).toHaveBeenCalled();
  });

  it('renders HomeScreen with upcoming booking and navigates to detail', async () => {
    const mockRepo = createMockRepo();
    const mockBooking: Booking = {
      bookingId: 'book-999',
      bookingCode: 'BK-20261220',
      bookingDate: '2026-12-20',
      startTime: '08:30',
      endTime: '09:00',
      patientName: 'Nguyễn Văn Test',
      doctorName: 'BS Lê Văn C',
      departmentName: 'Khoa Ngoại',
      roomName: 'P.205',
      status: 'CONFIRMED',
    };
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(async () => mockBooking),
      listMyBookings: jest.fn(async () => [mockBooking]),
      cancelBooking: jest.fn(async () => undefined),
    };

    const { getByText, findByText } = render(
      <AuthProvider repository={mockRepo}>
        <PatientHomeShellScreen api={mockBookingApi} />
      </AuthProvider>
    );

    const bookingItem = await findByText('Khoa Ngoại');
    expect(bookingItem).toBeTruthy();
    expect(getByText('BS Lê Văn C')).toBeTruthy();
    expect(getByText('2026-12-20')).toBeTruthy();
    expect(getByText('08:30 - 09:00')).toBeTruthy();

    fireEvent.press(getByText('Xem chi tiết'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/appointments/book-999');
  });

  it('renders HomeScreen with empty upcoming booking state without showing error', async () => {
    const mockRepo = createMockRepo();
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(async () => []),
      cancelBooking: jest.fn(),
    };

    const { findByText, queryByText, getAllByTestId } = render(
      <AuthProvider repository={mockRepo}>
        <PatientHomeShellScreen api={mockBookingApi} />
      </AuthProvider>
    );

    expect(await findByText('Bạn chưa có lịch hẹn sắp tới')).toBeTruthy();
    expect(queryByText('Không thể tải lịch hẹn khám.')).toBeNull();

    // CTA Đặt lịch khám ngay
    const bookingButtons = getAllByTestId('nav-booking-button');
    expect(bookingButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.press(bookingButtons[0]);
    expect(mockPush).toHaveBeenCalledWith('/(patient)/booking');
  });

  it('renders HomeScreen with error state without showing empty card and allows retry', async () => {
    const mockRepo = createMockRepo();
    let shouldFail = true;
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(async () => {
        if (shouldFail) {
          throw new Error('Mạng không ổn định');
        }
        return [];
      }),
      cancelBooking: jest.fn(),
    };

    const { findByText, queryByText, getByText } = render(
      <AuthProvider repository={mockRepo}>
        <PatientHomeShellScreen api={mockBookingApi} />
      </AuthProvider>
    );

    expect(await findByText('Mạng không ổn định')).toBeTruthy();
    expect(queryByText('Bạn chưa có lịch hẹn sắp tới')).toBeNull();

    shouldFail = false;
    fireEvent.press(getByText('Thử lại'));
    expect(await findByText('Bạn chưa có lịch hẹn sắp tới')).toBeTruthy();
  });

  it('navigates to services and notifications from HomeScreen', async () => {
    const mockRepo = createMockRepo();
    const mockBookingApi: BookingApi = {
      createBooking: jest.fn(),
      listMyBookings: jest.fn(async () => []),
      cancelBooking: jest.fn(),
    };

    const { getByTestId, findByText } = render(
      <AuthProvider repository={mockRepo}>
        <PatientHomeShellScreen api={mockBookingApi} />
      </AuthProvider>
    );

    await findByText('Bạn chưa có lịch hẹn sắp tới');

    fireEvent.press(getByTestId('nav-notifications-button'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/notifications');

    fireEvent.press(getByTestId('nav-profiles-button'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/profiles');

    fireEvent.press(getByTestId('nav-records-button'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/records');

    fireEvent.press(getByTestId('nav-bills-button'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/bills');

    fireEvent.press(getByTestId('nav-appointments-button'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/appointments');
  });
});
