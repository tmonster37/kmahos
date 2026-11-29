import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { BrandHeader } from '@/components/brand/BrandHeader';
import {
  googleAuthService,
  GoogleSignInCancelledError,
  GoogleSignInInProgressError,
} from '@/features/auth/google-auth.service';
import { useAuth } from '@/features/auth/use-auth';
import { tokens } from '@/theme/tokens';

export default function LoginScreen() {
  const router = useRouter();
  const { login, loginWithGoogle } = useAuth();

  const passwordInputRef = useRef<any>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // State xác nhận liên kết tài khoản Google qua Email OTP (khi email đã tồn tại)
  const [linkModalVisible, setLinkModalVisible] = useState(false);
  const [linkPendingIdToken, setLinkPendingIdToken] = useState<string | null>(null);
  const [linkOtpCode, setLinkOtpCode] = useState('');
  const [linkSubmitting, setLinkSubmitting] = useState(false);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [linkErrorMessage, setLinkErrorMessage] = useState<string | null>(null);

  const isBusy = submitting || googleSubmitting || linkSubmitting;

  const handleSubmit = async () => {
    if (isBusy) return;

    const trimmedPhone = phoneNumber.trim();
    if (!trimmedPhone) {
      setErrorMessage('Vui lòng nhập số điện thoại hoặc email.');
      return;
    }
    if (!password) {
      setErrorMessage('Vui lòng nhập mật khẩu.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await login({ phoneNumber: trimmedPhone, password });
      router.replace('/(patient)');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Đăng nhập không thành công. Vui lòng thử lại.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isBusy) return;

    setErrorMessage(null);
    setGoogleSubmitting(true);
    let acquiredIdToken: string | null = null;

    try {
      const { idToken } = await googleAuthService.signIn();
      acquiredIdToken = idToken;
      await loginWithGoogle({ idToken });
      router.replace('/(patient)');
    } catch (err) {
      if (err instanceof GoogleSignInCancelledError || err instanceof GoogleSignInInProgressError) {
        return;
      }

      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Đăng nhập Google không thành công. Vui lòng thử lại.';

      if (
        acquiredIdToken &&
        (msg.includes('NEEDS_LINK_CONFIRM') || msg.includes('Mã OTP xác nhận liên kết'))
      ) {
        setLinkPendingIdToken(acquiredIdToken);
        setLinkNotice(msg.replace('NEEDS_LINK_CONFIRM:', '').trim());
        setLinkOtpCode('');
        setLinkErrorMessage(null);
        setLinkModalVisible(true);
        return;
      }

      setErrorMessage(msg);
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleCancelGoogleLink = () => {
    if (linkSubmitting) return;
    setLinkModalVisible(false);
    setLinkPendingIdToken(null);
    setLinkOtpCode('');
    setLinkNotice(null);
    setLinkErrorMessage(null);
  };

  const handleConfirmGoogleLink = async () => {
    const trimmedOtp = linkOtpCode.trim();
    if (!/^\d{6}$/.test(trimmedOtp)) {
      setLinkErrorMessage('Vui lòng nhập đủ 6 chữ số mã OTP đã gửi về email.');
      return;
    }
    if (!linkPendingIdToken) {
      setLinkErrorMessage('Phiên liên kết Google đã hết hạn. Vui lòng đăng nhập Google lại.');
      return;
    }

    setLinkErrorMessage(null);
    setLinkSubmitting(true);
    try {
      await loginWithGoogle({ idToken: linkPendingIdToken, otpCode: trimmedOtp });
      setLinkModalVisible(false);
      setLinkPendingIdToken(null);
      setLinkOtpCode('');
      setLinkNotice(null);
      router.replace('/(patient)');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Mã OTP không chính xác hoặc đã hết hạn. Vui lòng thử lại.';
      setLinkErrorMessage(msg);
    } finally {
      setLinkSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.keyboardContainer} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        testID="login-screen"
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <BrandHeader
            title="Cổng Bệnh Nhân"
            subtitle="Đăng nhập bằng tài khoản bệnh nhân để quản lý hồ sơ, lịch khám và viện phí"
            logoSize={56}
            align="center"
          />

          {errorMessage ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorText} testID="login-error">
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Số điện thoại hoặc Email</Text>
            <TextInput
              testID="login-identifier-input"
              accessibilityLabel="Số điện thoại hoặc Email"
              style={[styles.input, errorMessage?.includes('số điện thoại') && styles.inputError]}
              value={phoneNumber}
              onChangeText={(text) => {
                setPhoneNumber(text);
                if (errorMessage) setErrorMessage(null);
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordInputRef.current?.focus()}
              blurOnSubmit={false}
              placeholder="Nhập số điện thoại hoặc email"
              placeholderTextColor={tokens.colors.textMuted}
              editable={!isBusy}
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.passwordHeader}>
              <Text style={styles.label}>Mật khẩu</Text>
              <Pressable
                testID="login-forgot-password-link"
                onPress={() => router.push('/(auth)/forgot-password' as any)}
                disabled={isBusy}
                style={styles.minTouchTarget}
                accessibilityRole="button"
                accessibilityLabel="Quên mật khẩu"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
              </Pressable>
            </View>
            <TextInput
              ref={passwordInputRef}
              testID="login-password-input"
              accessibilityLabel="Mật khẩu"
              style={[styles.input, errorMessage?.includes('mật khẩu') && styles.inputError]}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={() => void handleSubmit()}
              placeholder="Nhập mật khẩu"
              placeholderTextColor={tokens.colors.textMuted}
              editable={!isBusy}
            />
          </View>

          <Pressable
            testID="login-submit-button"
            accessibilityRole="button"
            accessibilityLabel="Đăng nhập tài khoản"
            style={[styles.button, isBusy && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={isBusy}
          >
            {submitting ? (
              <ActivityIndicator color={tokens.colors.surface} />
            ) : (
              <Text style={styles.buttonText}>Đăng nhập</Text>
            )}
          </Pressable>

          <View style={styles.dividerRow} testID="login-divider">
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>Hoặc</Text>
            <View style={styles.dividerLine} />
          </View>

          <GoogleSignInButton
            onPress={handleGoogleLogin}
            loading={googleSubmitting}
            disabled={isBusy}
            testID="google-signin-button"
          />

          <Pressable
            testID="login-register-link"
            style={styles.registerLink}
            onPress={() => router.push('/(auth)/register' as any)}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel="Chưa có tài khoản? Đăng ký ngay"
          >
            <Text style={styles.registerLinkText}>
              Chưa có tài khoản? <Text style={styles.linkHighlight}>Đăng ký ngay</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={linkModalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCancelGoogleLink}
        testID="google-link-otp-modal"
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Xác nhận liên kết Google</Text>
            <Text style={styles.modalSubtitle}>
              Bảo vệ hồ sơ y tế chống truy cập trái phép
            </Text>

            <View style={styles.modalNoticeBox}>
              <Text style={styles.modalNoticeText}>
                {linkNotice ||
                  'Email của bạn đã tồn tại trong hệ thống. Vui lòng nhập mã OTP gửi về email để xác nhận liên kết tài khoản Google.'}
              </Text>
            </View>

            {linkErrorMessage ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText} testID="google-link-otp-error">
                  {linkErrorMessage}
                </Text>
              </View>
            ) : null}

            <Text style={styles.label}>Mã xác thực OTP (6 chữ số)</Text>
            <TextInput
              testID="google-link-otp-input"
              accessibilityLabel="Mã OTP liên kết tài khoản Google"
              style={styles.otpInput}
              value={linkOtpCode}
              onChangeText={(text) => {
                setLinkOtpCode(text.replace(/[^0-9]/g, '').slice(0, 6));
                if (linkErrorMessage) setLinkErrorMessage(null);
              }}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="123456"
              placeholderTextColor={tokens.colors.textMuted}
              editable={!linkSubmitting}
              returnKeyType="done"
              onSubmitEditing={() => void handleConfirmGoogleLink()}
            />

            <View style={styles.modalActions}>
              <Pressable
                testID="google-link-otp-cancel"
                accessibilityRole="button"
                accessibilityLabel="Hủy liên kết Google"
                style={[styles.modalCancelButton, linkSubmitting && styles.buttonDisabled]}
                onPress={handleCancelGoogleLink}
                disabled={linkSubmitting}
              >
                <Text style={styles.modalCancelText}>Hủy bỏ</Text>
              </Pressable>

              <Pressable
                testID="google-link-otp-submit"
                accessibilityRole="button"
                accessibilityLabel="Xác nhận liên kết Google"
                style={[styles.modalConfirmButton, linkSubmitting && styles.buttonDisabled]}
                onPress={handleConfirmGoogleLink}
                disabled={linkSubmitting}
              >
                {linkSubmitting ? (
                  <ActivityIndicator color={tokens.colors.surface} size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>Xác nhận</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: tokens.spacing.xl,
  },
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.card,
    padding: tokens.spacing.xl,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    shadowColor: tokens.colors.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    borderRadius: tokens.radius.sm,
    borderColor: tokens.colors.dangerBorder,
    borderWidth: 1,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.caption,
    fontWeight: '500',
  },
  fieldGroup: {
    marginBottom: tokens.spacing.md,
  },
  label: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.input,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.md,
    fontSize: tokens.typography.body,
    color: tokens.colors.textPrimary,
    backgroundColor: tokens.colors.surface,
    minHeight: 48,
  },
  inputError: {
    borderColor: tokens.colors.danger,
  },
  button: {
    marginTop: tokens.spacing.sm,
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radius.button,
    paddingVertical: tokens.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: tokens.colors.surface,
    fontSize: tokens.typography.body,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: tokens.spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: tokens.colors.border,
  },
  dividerText: {
    marginHorizontal: tokens.spacing.md,
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    fontWeight: '600',
  },
  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: tokens.spacing.xs,
  },
  minTouchTarget: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  forgotPasswordText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.primary,
    fontWeight: '600',
  },
  registerLink: {
    marginTop: tokens.spacing.lg,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  registerLinkText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  linkHighlight: {
    color: tokens.colors.primary,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
  },
  modalCard: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.card,
    padding: tokens.spacing.xl,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  modalTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textMuted,
    textAlign: 'center',
    marginBottom: tokens.spacing.md,
  },
  modalNoticeBox: {
    backgroundColor: tokens.colors.infoBg,
    borderColor: tokens.colors.infoBorder,
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  modalNoticeText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.info,
    lineHeight: 18,
  },
  otpInput: {
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.input,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.md,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 6,
    textAlign: 'center',
    color: tokens.colors.primaryDark,
    backgroundColor: tokens.colors.surface,
    minHeight: 50,
    marginBottom: tokens.spacing.lg,
  },
  modalActions: {
    flexDirection: 'row',
    gap: tokens.spacing.md,
  },
  modalCancelButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: tokens.radius.button,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: tokens.typography.body,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
  },
  modalConfirmButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: tokens.radius.button,
    backgroundColor: tokens.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.surface,
  },
});
