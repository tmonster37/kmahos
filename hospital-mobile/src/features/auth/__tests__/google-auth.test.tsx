import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { AxiosHeaders } from 'axios';
import LoginScreen from '@/app/(auth)/login';
import PatientAccountScreen from '@/app/(patient)/account';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { createApiClient } from '@/lib/api/client';
import { ApiClientError } from '@/lib/api/types';
import { createAuthApi } from '../auth.api';
import { AuthProvider } from '../auth.context';
import { AuthRepository, createAuthRepository, NonPatientRoleError } from '../auth.repository';
import {
  googleAuthService,
  GooglePlayServicesUnavailableError,
  GoogleSignInCancelledError,
  GoogleSignInInProgressError,
} from '../google-auth.service';
import { ACCESS_TOKEN_STORAGE_KEY, createSessionStorage } from '../session.storage';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  Redirect: () => null,
  Slot: () => null,
  Stack: () => null,
}));

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwYXRpZW50QGV4YW1wbGUuY29tIiwicm9sZSI6IlJPTEVfUEFUSUVOVCJ9.sig123456';

function createMemorySecureStore(initialValue: string | null = null) {
  let current = initialValue;
  return {
    getValue: () => current,
    getItemAsync: jest.fn(async (key: string) => (key === ACCESS_TOKEN_STORAGE_KEY ? current : null)),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      if (key === ACCESS_TOKEN_STORAGE_KEY) {
        current = value;
      }
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      if (key === ACCESS_TOKEN_STORAGE_KEY) {
        current = null;
      }
    }),
  };
}

function createMockRepo(overrides: Partial<AuthRepository> = {}): AuthRepository {
  return {
    login: jest.fn(async () => ({
      userId: '11111111-1111-1111-1111-111111111111',
      fullName: 'Nguyễn Văn Bệnh Nhân',
      phoneNumber: '0901112222',
      role: 'ROLE_PATIENT',
    })),
    loginWithGoogle: jest.fn(async () => ({
      userId: '22222222-2222-2222-2222-222222222222',
      fullName: 'Bệnh Nhân Google',
      phoneNumber: null,
      email: 'patient.demo@gmail.com',
      role: 'ROLE_PATIENT',
    })),
    restoreSession: jest.fn(async () => null),
    logout: jest.fn(async () => undefined),
    sendOtp: jest.fn(async () => ({ message: 'ok' })),
    verifyOtp: jest.fn(async () => true),
    register: jest.fn(async () => ({
      userId: '11111111-1111-1111-1111-111111111111',
      fullName: 'Nguyễn Văn Bệnh Nhân',
      phoneNumber: '0901112222',
      role: 'ROLE_PATIENT',
    })),
    forgotPassword: jest.fn(async () => undefined),
    ...overrides,
  };
}

describe('Google Sign-In Integration (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (GoogleSignin.hasPlayServices as jest.Mock).mockResolvedValue(true);
    (GoogleSignin.signIn as jest.Mock).mockResolvedValue({
      type: 'success',
      data: {
        idToken: 'mock-google-id-token-abc-123',
        user: {
          id: 'google-sub-1',
          email: 'patient.demo@gmail.com',
          name: 'Bệnh Nhân Google',
          photo: null,
        },
      },
    });
    (GoogleSignin.signOut as jest.Mock).mockResolvedValue(null);
    (GoogleSignin.hasPreviousSignIn as jest.Mock).mockReturnValue(false);
  });

  describe('1. GoogleAuthService', () => {
    it('lấy được ID Token từ response v17 chuẩn và từ định dạng legacy', async () => {
      const modern = await googleAuthService.signIn();
      expect(modern.idToken).toBe('mock-google-id-token-abc-123');

      (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({
        idToken: 'legacy-google-id-token-xyz',
      });
      const legacy = await googleAuthService.signIn();
      expect(legacy.idToken).toBe('legacy-google-id-token-xyz');
    });

    it('chuẩn hóa trường hợp người dùng hủy cả khi trả về { type: "cancelled" } lẫn khi ném SIGN_IN_CANCELLED', async () => {
      (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({
        type: 'cancelled',
        data: null,
      });
      await expect(googleAuthService.signIn()).rejects.toThrow(GoogleSignInCancelledError);

      (GoogleSignin.signIn as jest.Mock).mockRejectedValueOnce({
        code: statusCodes.SIGN_IN_CANCELLED,
      });
      await expect(googleAuthService.signIn()).rejects.toThrow(GoogleSignInCancelledError);
    });

    it('ném đúng loại lỗi khi đang xử lý hoặc thiếu Google Play Services', async () => {
      (GoogleSignin.signIn as jest.Mock).mockRejectedValueOnce({
        code: statusCodes.IN_PROGRESS,
      });
      await expect(googleAuthService.signIn()).rejects.toThrow(GoogleSignInInProgressError);

      (GoogleSignin.hasPlayServices as jest.Mock).mockRejectedValueOnce({
        code: statusCodes.PLAY_SERVICES_NOT_AVAILABLE,
      });
      await expect(googleAuthService.signIn()).rejects.toThrow(GooglePlayServicesUnavailableError);
    });

    it('gọi signOut và isSignedIn an toàn theo API v17', async () => {
      (GoogleSignin.hasPreviousSignIn as jest.Mock).mockReturnValueOnce(true);
      await expect(googleAuthService.isSignedIn()).resolves.toBe(true);

      await expect(googleAuthService.signOut()).resolves.toBeUndefined();
      expect(GoogleSignin.signOut).toHaveBeenCalledTimes(1);
    });
  });

  describe('2. AuthRepository.loginWithGoogle & Logout', () => {
    it('gửi idToken lên /api/auth/google, lưu JWT vào SecureStore và trả về AccountInfoResponse', async () => {
      const store = createMemorySecureStore();
      const storage = createSessionStorage(store);
      let postedBody: unknown = null;

      const client = createApiClient({
        baseUrl: 'http://192.168.1.100:8080',
        storage,
        adapter: async (config) => {
          postedBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
          return {
            data: {
              code: 200,
              message: 'Đăng nhập Google thành công',
              data: {
                accessToken: SAMPLE_JWT,
                tokenType: 'Bearer',
                userId: '22222222-2222-2222-2222-222222222222',
                fullName: 'Bệnh Nhân Google',
                phoneNumber: null,
                role: 'ROLE_PATIENT',
              },
            },
            status: 200,
            statusText: 'OK',
            headers: new AxiosHeaders(),
            config,
          };
        },
      });

      const repo = createAuthRepository(createAuthApi(client), storage);
      const account = await repo.loginWithGoogle({ idToken: 'valid-google-token' });

      expect(postedBody).toEqual({ idToken: 'valid-google-token' });
      expect(account.role).toBe('ROLE_PATIENT');
      expect(account.phoneNumber).toBeNull();
      expect(store.getValue()).toBe(SAMPLE_JWT);
    });

    it('từ chối tài khoản không phải ROLE_PATIENT khi đăng nhập Google và dọn SecureStore', async () => {
      const store = createMemorySecureStore();
      const storage = createSessionStorage(store);

      const client = createApiClient({
        baseUrl: 'http://192.168.1.100:8080',
        storage,
        adapter: async (config) => ({
          data: {
            code: 200,
            data: {
              accessToken: SAMPLE_JWT,
              tokenType: 'Bearer',
              userId: 'doc-uuid-1',
              fullName: 'Bác sĩ Google',
              phoneNumber: '0908887777',
              role: 'ROLE_DOCTOR',
            },
          },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        }),
      });

      const repo = createAuthRepository(createAuthApi(client), storage);
      await expect(repo.loginWithGoogle({ idToken: 'doctor-google-token' })).rejects.toThrow(
        NonPatientRoleError
      );
      expect(store.getValue()).toBeNull();
    });

    it('logout xóa đồng thời phiên Google Sign-In và token SecureStore (kể cả khi Google signOut lỗi)', async () => {
      const store = createMemorySecureStore(SAMPLE_JWT);
      const storage = createSessionStorage(store);
      const mockPushManager = {
        getOrCreateDeviceInstallId: jest.fn(),
        isPushOptedIn: jest.fn(),
        setPushOptedIn: jest.fn(),
        registerPushNotifications: jest.fn(),
        revokePushRegistration: jest.fn().mockResolvedValue(undefined),
      };
      const mockGoogleAuth = {
        configure: jest.fn(),
        signIn: jest.fn(),
        signOut: jest.fn().mockRejectedValue(new Error('Google signOut transient error')),
        isSignedIn: jest.fn().mockResolvedValue(true),
      };
      const mockApi = {
        login: jest.fn(),
        loginWithGoogle: jest.fn(),
        getCurrentUser: jest.fn(),
        logout: jest.fn().mockResolvedValue(undefined),
        sendOtp: jest.fn(),
        verifyOtp: jest.fn(),
        register: jest.fn(),
        forgotPassword: jest.fn(),
      };

      const repo = createAuthRepository(mockApi, storage, mockPushManager, mockGoogleAuth);
      await repo.logout();

      expect(mockGoogleAuth.signOut).toHaveBeenCalledTimes(1);
      expect(mockApi.logout).toHaveBeenCalledTimes(1);
      expect(store.getValue()).toBeNull();
    });
  });

  describe('3. LoginScreen & AccountScreen UI Flow', () => {
    it('hiển thị đường phân cách Hoặc và nút Tiếp tục với Google bên dưới biểu mẫu đăng nhập', () => {
      const repo = createMockRepo();
      const { getByTestId, getByText } = render(
        <AuthProvider repository={repo}>
          <LoginScreen />
        </AuthProvider>
      );

      expect(getByTestId('login-submit-button')).toBeTruthy();
      expect(getByTestId('login-divider')).toBeTruthy();
      expect(getByText('Hoặc')).toBeTruthy();
      expect(getByTestId('google-signin-button')).toBeTruthy();
      expect(getByText('Tiếp tục với Google')).toBeTruthy();
    });

    it('đăng nhập Google thành công điều hướng sang /(patient)', async () => {
      const repo = createMockRepo();
      const { getByTestId } = render(
        <AuthProvider repository={repo}>
          <LoginScreen />
        </AuthProvider>
      );

      fireEvent.press(getByTestId('google-signin-button'));

      await waitFor(() => {
        expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
        expect(repo.loginWithGoogle).toHaveBeenCalledWith({
          idToken: 'mock-google-id-token-abc-123',
        });
        expect(mockReplace).toHaveBeenCalledWith('/(patient)');
      });
    });

    it('người dùng hủy chọn tài khoản Google thì không hiện thông báo lỗi', async () => {
      (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({
        type: 'cancelled',
        data: null,
      });

      const repo = createMockRepo();
      const { getByTestId, queryByTestId } = render(
        <AuthProvider repository={repo}>
          <LoginScreen />
        </AuthProvider>
      );

      fireEvent.press(getByTestId('google-signin-button'));

      await waitFor(() => {
        expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
      });
      expect(repo.loginWithGoogle).not.toHaveBeenCalled();
      expect(queryByTestId('login-error')).toBeNull();
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it('xử lý yêu cầu liên kết OTP (428 NEEDS_LINK_CONFIRM) qua modal và đăng nhập thành công sau khi nhập OTP', async () => {
      const loginWithGoogleMock = jest
        .fn()
        .mockRejectedValueOnce(
          new ApiClientError(
            'NEEDS_LINK_CONFIRM: Tài khoản với email này đã tồn tại. Mã OTP xác nhận liên kết đã được gửi tới email của bạn.',
            428
          )
        )
        .mockResolvedValueOnce({
          userId: 'existing-patient-uuid',
          fullName: 'Bệnh Nhân Đã Có Email',
          phoneNumber: '0987654321',
          role: 'ROLE_PATIENT',
        });

      const repo = createMockRepo({ loginWithGoogle: loginWithGoogleMock });
      const { getByTestId, findByTestId } = render(
        <AuthProvider repository={repo}>
          <LoginScreen />
        </AuthProvider>
      );

      fireEvent.press(getByTestId('google-signin-button'));

      const otpInput = await findByTestId('google-link-otp-input');
      expect(otpInput).toBeTruthy();

      fireEvent.changeText(otpInput, '123456');
      fireEvent.press(getByTestId('google-link-otp-submit'));

      await waitFor(() => {
        expect(loginWithGoogleMock).toHaveBeenNthCalledWith(2, {
          idToken: 'mock-google-id-token-abc-123',
          otpCode: '123456',
        });
        expect(mockReplace).toHaveBeenCalledWith('/(patient)');
      });
    });

    it('hiển thị lỗi rõ ràng khi tài khoản Google thuộc vai trò nhân viên (không phải ROLE_PATIENT)', async () => {
      const repo = createMockRepo({
        loginWithGoogle: jest.fn(async () => {
          throw new NonPatientRoleError();
        }),
      });

      const { getByTestId, findByTestId } = render(
        <AuthProvider repository={repo}>
          <LoginScreen />
        </AuthProvider>
      );

      fireEvent.press(getByTestId('google-signin-button'));

      const errorNode = await findByTestId('login-error');
      expect(errorNode.props.children).toContain('ROLE_PATIENT');
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it('màn Tài khoản hiển thị email cho tài khoản Google chưa có SĐT và gọi logout', async () => {
      const repo = createMockRepo({
        restoreSession: jest.fn(async () => ({
          userId: 'google-patient-uuid',
          fullName: 'Bệnh Nhân Google',
          phoneNumber: null,
          email: 'patient.demo@gmail.com',
          role: 'ROLE_PATIENT',
        })),
      });

      const { getByTestId, getByText } = render(
        <AuthProvider repository={repo}>
          <PatientAccountScreen />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(getByText('Bệnh Nhân Google')).toBeTruthy();
        expect(getByText('patient.demo@gmail.com')).toBeTruthy();
      });

      fireEvent.press(getByTestId('patient-logout-button'));
      await waitFor(() => {
        expect(repo.logout).toHaveBeenCalledTimes(1);
      });
    });
  });
});
