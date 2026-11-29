import { Platform } from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

export const DEFAULT_GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '1038814592004-8fua2p0vpn2988932qe6jnhef73drop2.apps.googleusercontent.com';

export const DEFAULT_GOOGLE_IOS_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined;

export class GoogleSignInCancelledError extends Error {
  constructor(message = 'Người dùng đã hủy đăng nhập Google.') {
    super(message);
    this.name = 'GoogleSignInCancelledError';
  }
}

export class GoogleSignInInProgressError extends Error {
  constructor(message = 'Đang trong quá trình xử lý đăng nhập Google.') {
    super(message);
    this.name = 'GoogleSignInInProgressError';
  }
}

export class GooglePlayServicesUnavailableError extends Error {
  constructor(message = 'Google Play Services không khả dụng hoặc cần cập nhật.') {
    super(message);
    this.name = 'GooglePlayServicesUnavailableError';
  }
}

export interface GoogleAuthService {
  configure(config?: { webClientId?: string; iosClientId?: string }): void;
  signIn(): Promise<{ idToken: string }>;
  signOut(): Promise<void>;
  isSignedIn(): Promise<boolean>;
}

class GoogleAuthServiceImpl implements GoogleAuthService {
  private configured = false;

  configure(config?: { webClientId?: string; iosClientId?: string }): void {
    if (this.configured || Platform.OS === 'web') return;
    try {
      GoogleSignin.configure({
        webClientId: config?.webClientId || DEFAULT_GOOGLE_WEB_CLIENT_ID,
        iosClientId: config?.iosClientId || DEFAULT_GOOGLE_IOS_CLIENT_ID,
        offlineAccess: false,
        scopes: ['profile', 'email'],
      });
      this.configured = true;
    } catch (err) {
      // Configuration fallback for environments without Play Services
      console.warn('GoogleSignin configure notice:', err);
    }
  }

  async signIn(): Promise<{ idToken: string }> {
    if (Platform.OS === 'web') {
      throw new Error(
        'Đăng nhập Google trên ứng dụng chỉ hỗ trợ thiết bị Android và iOS. Vui lòng dùng phiên bản Web hoặc đăng nhập bằng số điện thoại.'
      );
    }

    this.configure();
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();

      if (response && typeof response === 'object' && 'type' in response && response.type === 'cancelled') {
        throw new GoogleSignInCancelledError();
      }

      // Handle both modern (response.data.idToken) and legacy (response.idToken) formats
      const rawData = response as unknown as {
        type?: string;
        idToken?: string;
        data?: { idToken?: string | null; user?: { idToken?: string | null } };
      };
      const idToken =
        rawData?.data?.idToken ||
        rawData?.idToken ||
        rawData?.data?.user?.idToken;

      if (!idToken || typeof idToken !== 'string') {
        throw new Error('Không nhận được Google ID Token từ phiên đăng nhập.');
      }

      return { idToken };
    } catch (error: unknown) {
      if (
        error instanceof GoogleSignInCancelledError ||
        error instanceof GoogleSignInInProgressError ||
        error instanceof GooglePlayServicesUnavailableError
      ) {
        throw error;
      }

      const code = (error as { code?: string })?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        throw new GoogleSignInCancelledError();
      }
      if (code === statusCodes.IN_PROGRESS) {
        throw new GoogleSignInInProgressError();
      }
      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new GooglePlayServicesUnavailableError();
      }
      throw error;
    }
  }

  async signOut(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      this.configure();
      await GoogleSignin.signOut();
    } catch (err) {
      // Best-effort sign-out
      console.warn('GoogleSignin signOut notice:', err);
    }
  }

  async isSignedIn(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      this.configure();
      if (typeof GoogleSignin.hasPreviousSignIn === 'function') {
        return GoogleSignin.hasPreviousSignIn();
      }
      return GoogleSignin.getCurrentUser() !== null;
    } catch {
      return false;
    }
  }
}

export const googleAuthService: GoogleAuthService = new GoogleAuthServiceImpl();
