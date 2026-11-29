import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LoginScreen from '@/app/(auth)/login';
import RegisterScreen from '@/app/(auth)/register';
import VerifyOtpScreen from '@/app/(auth)/verify-otp';
import ForgotPasswordScreen from '@/app/(auth)/forgot-password';
import AccountScreen from '@/app/(patient)/account';
import NotificationsInboxScreen from '@/app/(patient)/notifications/index';
import NotificationSettingsScreen from '@/app/(patient)/settings/notifications';
import { AuthProvider } from '../auth.context';
import { authRepository } from '../auth.repository';
import { authFlowStore } from '../registration.store';
import { NotificationsApi } from '@/features/notifications/notifications.api';
import { PatientNotification } from '@/features/notifications/notifications.types';
import {
  PushRegistrationManager,
  resolveSafeNotificationRoute,
} from '@/features/notifications/push-registration';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

let mockSearchParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
  useLocalSearchParams: () => mockSearchParams,
  Redirect: () => null,
  Slot: () => null,
  Stack: () => null,
}));

jest.mock('../auth.repository', () => ({
  authRepository: {
    login: jest.fn(),
    loginWithGoogle: jest.fn(),
    restoreSession: jest.fn(),
    logout: jest.fn(),
    sendOtp: jest.fn(),
    verifyOtp: jest.fn(),
    register: jest.fn(),
    forgotPassword: jest.fn(),
  },
  NonPatientRoleError: class NonPatientRoleError extends Error {
    constructor() {
      super('ROLE_PATIENT');
      this.name = 'NonPatientRoleError';
    }
  },
}));

describe('Đợt 5 Acceptance Test: Auth, Account, Notifications & Push', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = {};
    authFlowStore.clear();

    (authRepository.restoreSession as jest.Mock).mockResolvedValue({
      userId: 'patient-uuid-1234',
      fullName: 'Nguyễn Văn Bệnh Nhân',
      phoneNumber: '0912345678',
      role: 'ROLE_PATIENT',
    });
    (authRepository.login as jest.Mock).mockResolvedValue({
      userId: 'patient-uuid-1234',
      fullName: 'Nguyễn Văn Bệnh Nhân',
      phoneNumber: '0912345678',
      role: 'ROLE_PATIENT',
    });
    (authRepository.logout as jest.Mock).mockResolvedValue(undefined);
    (authRepository.sendOtp as jest.Mock).mockResolvedValue({
      message: 'Mã xác thực đã được gửi tới số điện thoại/email.',
    });
    (authRepository.verifyOtp as jest.Mock).mockResolvedValue(true);
    (authRepository.register as jest.Mock).mockResolvedValue({
      userId: 'patient-uuid-1234',
      fullName: 'Nguyễn Văn Bệnh Nhân',
      phoneNumber: '0912345678',
      role: 'ROLE_PATIENT',
    });
    (authRepository.forgotPassword as jest.Mock).mockResolvedValue(undefined);
  });

  describe('1. Luồng Đăng ký → OTP → Đăng nhập → Đăng xuất', () => {
    it('Đăng ký gửi OTP thành công và chuyển sang màn xác minh OTP', async () => {
      const { getByTestId } = render(
        <AuthProvider>
          <RegisterScreen />
        </AuthProvider>
      );

      fireEvent.changeText(getByTestId('register-fullname-input'), 'Nguyễn Văn Bệnh Nhân');
      fireEvent.changeText(getByTestId('register-phone-input'), '0912345678');
      fireEvent.changeText(getByTestId('register-email-input'), 'patient@tnt.vn');
      fireEvent.changeText(getByTestId('register-password-input'), 'Password123!');
      fireEvent.changeText(getByTestId('register-confirm-password-input'), 'Password123!');

      fireEvent.press(getByTestId('register-submit-button'));

      await waitFor(() => {
        expect(authRepository.sendOtp).toHaveBeenCalledWith({
          phoneNumber: '0912345678',
          email: 'patient@tnt.vn',
          purpose: 'ACCOUNT_RECOVERY',
        });
        expect(mockPush).toHaveBeenCalledWith(
          expect.objectContaining({
            pathname: '/(auth)/verify-otp',
          })
        );
      });
    });

    it('Xác minh OTP thành công gọi register và chuyển hướng vào /(patient)', async () => {
      mockSearchParams = { flow: 'register' };
      authFlowStore.setPendingRegistration({
        fullName: 'Nguyễn Văn Bệnh Nhân',
        phoneNumber: '0912345678',
        email: 'patient@tnt.vn',
        password: 'Password123!',
      });

      const { getByTestId } = render(
        <AuthProvider>
          <VerifyOtpScreen />
        </AuthProvider>
      );

      fireEvent.changeText(getByTestId('otp-code-input'), '123456');
      fireEvent.press(getByTestId('verify-otp-submit-button'));

      await waitFor(() => {
        expect(authRepository.verifyOtp).toHaveBeenCalledWith({
          phoneNumber: '0912345678',
          email: 'patient@tnt.vn',
          otpCode: '123456',
          purpose: 'ACCOUNT_RECOVERY',
        });
        expect(authRepository.register).toHaveBeenCalledWith({
          fullName: 'Nguyễn Văn Bệnh Nhân',
          phoneNumber: '0912345678',
          email: 'patient@tnt.vn',
          password: 'Password123!',
        });
        expect(mockReplace).toHaveBeenCalledWith('/(patient)');
      });
    });

    it('Đăng nhập thành công chuyển hướng vào khu vực bệnh nhân /(patient)', async () => {
      const { getByTestId } = render(
        <AuthProvider>
          <LoginScreen />
        </AuthProvider>
      );

      fireEvent.changeText(getByTestId('login-identifier-input'), '0912345678');
      fireEvent.changeText(getByTestId('login-password-input'), 'Password123!');
      fireEvent.press(getByTestId('login-submit-button'));

      await waitFor(() => {
        expect(authRepository.login).toHaveBeenCalledWith({
          phoneNumber: '0912345678',
          password: 'Password123!',
        });
        expect(mockReplace).toHaveBeenCalledWith('/(patient)');
      });
    });

    it('Màn Tài khoản hiển thị thông tin người dùng và kích hoạt đăng xuất dọn dẹp phiên', async () => {
      const { getByTestId, getByText } = render(
        <AuthProvider>
          <AccountScreen />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(getByTestId('account-screen')).toBeTruthy();
        expect(getByTestId('account-user-name')).toBeTruthy();
        expect(getByText('Nguyễn Văn Bệnh Nhân')).toBeTruthy();
        expect(getByText('0912345678')).toBeTruthy();
      });

      // Điều hướng Hồ sơ gia đình & Cài đặt thông báo
      fireEvent.press(getByTestId('account-nav-profiles'));
      expect(mockPush).toHaveBeenCalledWith('/(patient)/profiles');

      fireEvent.press(getByTestId('account-nav-notifications'));
      expect(mockPush).toHaveBeenCalledWith('/(patient)/settings/notifications');

      // Đăng xuất
      fireEvent.press(getByTestId('patient-logout-button'));
      await waitFor(() => {
        expect(authRepository.logout).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('2. Luồng Quên mật khẩu', () => {
    it('Yêu cầu gửi OTP khôi phục mật khẩu', async () => {
      const { getByTestId } = render(
        <AuthProvider>
          <ForgotPasswordScreen />
        </AuthProvider>
      );

      fireEvent.changeText(getByTestId('recovery-identifier-input'), '0912345678');
      fireEvent.press(getByTestId('recovery-request-otp-button'));

      await waitFor(() => {
        expect(authRepository.sendOtp).toHaveBeenCalledWith({
          phoneNumber: '0912345678',
          email: undefined,
          purpose: 'ACCOUNT_RECOVERY',
        });
        expect(getByTestId('recovery-otp-input')).toBeTruthy();
      });
    });

    it('Nhập OTP và mật khẩu mới xác nhận đổi mật khẩu thành công', async () => {
      mockSearchParams = {
        step: 'newPassword',
        phoneNumber: '0912345678',
      };

      const { getByTestId, getByText } = render(
        <AuthProvider>
          <ForgotPasswordScreen />
        </AuthProvider>
      );

      fireEvent.changeText(getByTestId('recovery-otp-input'), '654321');
      fireEvent.changeText(getByTestId('recovery-new-password-input'), 'NewSecret123!');
      fireEvent.changeText(getByTestId('recovery-confirm-password-input'), 'NewSecret123!');

      fireEvent.press(getByTestId('recovery-submit-button'));

      await waitFor(() => {
        expect(authRepository.forgotPassword).toHaveBeenCalledWith({
          phoneNumber: '0912345678',
          email: undefined,
          otpCode: '654321',
          newPassword: 'NewSecret123!',
        });
        expect(getByText(/Đổi mật khẩu thành công/i)).toBeTruthy();
      });
    });
  });

  describe('3. Thông báo và Deep Link Routing', () => {
    it('Danh sách thông báo hiển thị đầy đủ tiêu đề, thời điểm và trạng thái đọc', async () => {
      const notificationsData: PatientNotification[] = [
        {
          notificationId: 'notif-dot5-1',
          title: 'Nhắc lịch tái khám',
          content: 'Lịch tái khám Tim mạch lúc 08:30 ngày mai.',
          type: 'REMINDER',
          isRead: false,
          createdAt: '2026-11-18T08:00:00',
        },
        {
          notificationId: 'notif-dot5-2',
          title: 'Hóa đơn viện phí mới',
          content: 'Hóa đơn khám số INV-1002 cần thanh toán.',
          type: 'INVOICE',
          isRead: true,
          createdAt: '2026-11-17T14:20:00',
        },
      ];

      const mockApi: NotificationsApi = {
        listNotifications: jest.fn().mockResolvedValue(notificationsData),
        markNotificationRead: jest.fn().mockResolvedValue(undefined),
        markAllNotificationsRead: jest.fn().mockResolvedValue(undefined),
      };

      const { getByTestId, findByText } = render(
        <NotificationsInboxScreen service={mockApi} />
      );

      await findByText('Nhắc lịch tái khám');
      expect(getByTestId('notification-title-notif-dot5-1')).toBeTruthy();
      expect(getByTestId('notification-time-notif-dot5-1')).toBeTruthy();
      expect(getByTestId('notification-status-notif-dot5-1').props.children).toBe('Chưa đọc');

      expect(getByTestId('notification-title-notif-dot5-2')).toBeTruthy();
      expect(getByTestId('notification-status-notif-dot5-2').props.children).toBe('Đã đọc');

      // Nhấn vào thông báo REMINDER mở đúng /(patient)/appointments
      fireEvent.press(getByTestId('notification-item-notif-dot5-1'));
      expect(mockPush).toHaveBeenCalledWith('/(patient)/appointments');
    });

    it('resolveSafeNotificationRoute dẫn tới đúng màn hình an toàn và chặn open redirect', () => {
      expect(resolveSafeNotificationRoute('/(patient)/appointments')).toBe('/(patient)/appointments');
      expect(resolveSafeNotificationRoute('/(patient)/records')).toBe('/(patient)/records');
      expect(resolveSafeNotificationRoute('/(patient)/bills')).toBe('/(patient)/bills');
      expect(resolveSafeNotificationRoute('/(patient)/profiles')).toBe('/(patient)/profiles');
      expect(resolveSafeNotificationRoute({ deepLink: '/(patient)/settings/notifications' })).toBe(
        '/(patient)/settings/notifications'
      );

      // Chặn đường dẫn độc hại ngoài allowlist và fallback an toàn
      expect(resolveSafeNotificationRoute('https://malicious-phishing.com')).toBe(
        '/(patient)/notifications'
      );
      expect(resolveSafeNotificationRoute({ deepLink: '/admin/delete-database' })).toBe(
        '/(patient)/notifications'
      );
    });
  });

  describe('4. Cài đặt thông báo & Bảo vệ quyền riêng tư', () => {
    it('Bật và tắt push notification an toàn, hiển thị nguyên tắc bảo mật thông tin', async () => {
      const mockManager: PushRegistrationManager = {
        getOrCreateDeviceInstallId: jest.fn().mockResolvedValue('test-install-id'),
        isPushOptedIn: jest.fn().mockResolvedValue(false),
        setPushOptedIn: jest.fn().mockResolvedValue(undefined),
        registerPushNotifications: jest.fn().mockResolvedValue(true),
        revokePushRegistration: jest.fn().mockResolvedValue(undefined),
      };

      const { getByTestId, findByText } = render(
        <NotificationSettingsScreen manager={mockManager} />
      );

      await findByText('Cài Đặt Thông Báo');
      expect(getByTestId('notification-toggle-switch')).toBeTruthy();
      expect(findByText(/Bảo Vệ Quyền Riêng Tư Y Tế/i)).toBeTruthy();

      // Bật toggle
      fireEvent(getByTestId('notification-toggle-switch'), 'valueChange', true);
      await waitFor(() => {
        expect(mockManager.registerPushNotifications).toHaveBeenCalledTimes(1);
      });

      // Tắt toggle
      fireEvent(getByTestId('notification-toggle-switch'), 'valueChange', false);
      await waitFor(() => {
        expect(mockManager.revokePushRegistration).toHaveBeenCalledTimes(1);
      });
    });
  });
});
