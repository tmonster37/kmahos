import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Gender, PatientProfileRequest } from '../profiles.types';

export interface ProfileFormProps {
  initialValues?: Partial<PatientProfileRequest>;
  submitLabel?: string;
  onSubmit: (values: PatientProfileRequest) => Promise<void>;
}

export function ProfileForm({
  initialValues,
  submitLabel = 'Lưu hồ sơ',
  onSubmit,
}: ProfileFormProps) {
  const [fullName, setFullName] = useState(initialValues?.fullName ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(initialValues?.dateOfBirth ?? '');
  const [gender, setGender] = useState<Gender>(initialValues?.gender ?? 'MALE');
  const [relationship, setRelationship] = useState(initialValues?.relationship ?? 'SELF');
  const [phoneNumber, setPhoneNumber] = useState(initialValues?.phoneNumber ?? '');
  const [identityNumber, setIdentityNumber] = useState(initialValues?.identityNumber ?? '');
  const [healthInsuranceNumber, setHealthInsuranceNumber] = useState(
    initialValues?.healthInsuranceNumber ?? ''
  );
  const [streetAddress, setStreetAddress] = useState(initialValues?.streetAddress ?? '');
  const [province, setProvince] = useState(initialValues?.province ?? '');
  const [district, setDistrict] = useState(initialValues?.district ?? '');
  const [ward, setWard] = useState(initialValues?.ward ?? '');

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    dateOfBirth?: string;
    phoneNumber?: string;
    identityNumber?: string;
    healthInsuranceNumber?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePress = async () => {
    const trimmedName = fullName.trim();
    const trimmedDob = dateOfBirth.trim();
    const trimmedPhone = phoneNumber.trim();

    const errors: {
      fullName?: string;
      dateOfBirth?: string;
      phoneNumber?: string;
      identityNumber?: string;
      healthInsuranceNumber?: string;
    } = {};

    if (!trimmedName) {
      errors.fullName = 'Họ tên không được để trống';
    }

    if (!trimmedDob) {
      errors.dateOfBirth = 'Ngày sinh không được để trống';
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDob)) {
      errors.dateOfBirth = 'Ngày sinh phải theo định dạng YYYY-MM-DD';
    }

    if (trimmedPhone && !/^[0-9]{9,11}$/.test(trimmedPhone)) {
      errors.phoneNumber = 'Số điện thoại không hợp lệ (9 - 11 chữ số)';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage(errors.fullName || errors.dateOfBirth || errors.phoneNumber || 'Vui lòng kiểm tra lại thông tin.');
      return;
    }

    setFieldErrors({});
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await onSubmit({
        fullName: trimmedName,
        dateOfBirth: trimmedDob,
        gender,
        relationship: relationship.trim() || 'SELF',
        phoneNumber: trimmedPhone || undefined,
        identityNumber: identityNumber.trim() || undefined,
        healthInsuranceNumber: healthInsuranceNumber.trim() || undefined,
        streetAddress: streetAddress.trim() || undefined,
        ...(province.trim() ? { province: province.trim() } : {}),
        ...(district.trim() ? { district: district.trim() } : {}),
        ...(ward.trim() ? { ward: ward.trim() } : {}),
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message ? err.message : 'Không thể lưu hồ sơ bệnh nhân.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.form} testID="profile-form">
      {errorMessage ? (
        <View style={styles.bannerErrorBox}>
          <Text style={styles.errorText} testID="profile-form-error">
            {errorMessage}
          </Text>
        </View>
      ) : null}

      {/* Nhóm 1: Thông tin cá nhân cơ bản */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Thông tin cá nhân cơ bản</Text>

        <Text style={styles.label}>Họ và tên *</Text>
        <TextInput
          testID="profile-fullname-input"
          style={[styles.input, fieldErrors.fullName ? styles.inputError : null]}
          value={fullName}
          onChangeText={(val) => {
            setFullName(val);
            if (fieldErrors.fullName) {
              setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
            }
          }}
          placeholder="Ví dụ: Nguyễn Văn A"
          placeholderTextColor={tokens.colors.textMuted}
        />
        {fieldErrors.fullName ? (
          <Text style={styles.fieldError} testID="profile-fullname-error">
            ⚠️ {fieldErrors.fullName}
          </Text>
        ) : null}

        <Text style={styles.label}>Ngày sinh (YYYY-MM-DD) *</Text>
        <TextInput
          testID="profile-dob-input"
          style={[styles.input, fieldErrors.dateOfBirth ? styles.inputError : null]}
          value={dateOfBirth}
          onChangeText={(val) => {
            setDateOfBirth(val);
            if (fieldErrors.dateOfBirth) {
              setFieldErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
            }
          }}
          placeholder="1990-05-15"
          placeholderTextColor={tokens.colors.textMuted}
        />
        {fieldErrors.dateOfBirth ? (
          <Text style={styles.fieldError} testID="profile-dob-error">
            ⚠️ {fieldErrors.dateOfBirth}
          </Text>
        ) : null}

        <Text style={styles.label}>Giới tính *</Text>
        <View style={styles.genderRow}>
          {(['MALE', 'FEMALE', 'OTHER'] as const).map((option) => (
            <Pressable
              key={option}
              testID={`profile-gender-${option}`}
              style={[styles.genderChip, gender === option && styles.genderChipActive]}
              onPress={() => setGender(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected: gender === option }}
            >
              <Text style={[styles.genderText, gender === option && styles.genderTextActive]}>
                {option === 'MALE' ? 'Nam' : option === 'FEMALE' ? 'Nữ' : 'Khác'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Nhóm 2: Mối quan hệ & Liên hệ */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. Mối quan hệ & Liên hệ</Text>

        <Text style={styles.label}>Mối quan hệ với chủ tài khoản</Text>
        <TextInput
          testID="profile-relationship-input"
          style={styles.input}
          value={relationship}
          onChangeText={setRelationship}
          placeholder="SELF / CHILD / PARENT / SPOUSE"
          placeholderTextColor={tokens.colors.textMuted}
        />
        <Text style={styles.helperText}>
          Gợi ý: SELF (Bản thân), CHILD (Con cái), PARENT (Bố mẹ), SPOUSE (Vợ/Chồng)
        </Text>

        <Text style={styles.label}>Số điện thoại liên lạc</Text>
        <TextInput
          testID="profile-phone-input"
          style={[styles.input, fieldErrors.phoneNumber ? styles.inputError : null]}
          value={phoneNumber}
          onChangeText={(val) => {
            setPhoneNumber(val);
            if (fieldErrors.phoneNumber) {
              setFieldErrors((prev) => ({ ...prev, phoneNumber: undefined }));
            }
          }}
          placeholder="0901234567"
          placeholderTextColor={tokens.colors.textMuted}
          keyboardType="phone-pad"
        />
        {fieldErrors.phoneNumber ? (
          <Text style={styles.fieldError} testID="profile-phone-error">
            ⚠️ {fieldErrors.phoneNumber}
          </Text>
        ) : null}
      </View>

      {/* Nhóm 3: Giấy tờ & Bảo hiểm y tế */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. Giấy tờ định danh & BHYT</Text>

        <Text style={styles.label}>Số CCCD / CMND / Mã định danh</Text>
        <TextInput
          testID="profile-identity-input"
          style={styles.input}
          value={identityNumber}
          onChangeText={setIdentityNumber}
          placeholder="12 chữ số CCCD gắn chip"
          placeholderTextColor={tokens.colors.textMuted}
        />

        <Text style={styles.label}>Số thẻ Bảo hiểm y tế (BHYT)</Text>
        <TextInput
          testID="profile-insurance-input"
          style={styles.input}
          value={healthInsuranceNumber}
          onChangeText={setHealthInsuranceNumber}
          placeholder="Mã thẻ BHYT (ví dụ: DN4790012345678)"
          placeholderTextColor={tokens.colors.textMuted}
        />
      </View>

      {/* Nhóm 4: Địa chỉ cư trú */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>4. Địa chỉ cư trú</Text>

        <Text style={styles.label}>Địa chỉ thường trú / tạm trú</Text>
        <TextInput
          testID="profile-address-input"
          style={styles.input}
          value={streetAddress}
          onChangeText={setStreetAddress}
          placeholder="Số nhà, tên đường"
          placeholderTextColor={tokens.colors.textMuted}
        />

        <Text style={styles.label}>Tỉnh / Thành phố</Text>
        <TextInput
          testID="profile-province-input"
          style={styles.input}
          value={province}
          onChangeText={setProvince}
          placeholder="Ví dụ: TP. Hồ Chí Minh"
          placeholderTextColor={tokens.colors.textMuted}
        />

        <Text style={styles.label}>Quận / Huyện</Text>
        <TextInput
          testID="profile-district-input"
          style={styles.input}
          value={district}
          onChangeText={setDistrict}
          placeholder="Ví dụ: Quận 1"
          placeholderTextColor={tokens.colors.textMuted}
        />

        <Text style={styles.label}>Phường / Xã</Text>
        <TextInput
          testID="profile-ward-input"
          style={styles.input}
          value={ward}
          onChangeText={setWard}
          placeholder="Ví dụ: Phường Bến Nghé"
          placeholderTextColor={tokens.colors.textMuted}
        />
      </View>

      <Pressable
        testID="profile-submit-button"
        style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
        onPress={handlePress}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityState={{ disabled: submitting }}
      >
        <Text style={styles.submitText}>
          {submitting ? 'Đang lưu...' : submitLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    backgroundColor: tokens.colors.surface,
    padding: tokens.spacing.lg,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  bannerErrorBox: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.dangerBorder,
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.caption,
    fontWeight: '600',
  },
  section: {
    marginBottom: tokens.spacing.lg,
    paddingBottom: tokens.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: tokens.colors.borderLight,
  },
  sectionTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
    marginBottom: tokens.spacing.xs,
  },
  label: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
    marginTop: tokens.spacing.sm,
    marginBottom: 4,
  },
  helperText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textMuted,
    marginTop: 2,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
    fontSize: tokens.typography.body,
    color: tokens.colors.textPrimary,
    backgroundColor: tokens.colors.surface,
  },
  inputError: {
    borderColor: tokens.colors.danger,
    backgroundColor: tokens.colors.dangerBg,
  },
  fieldError: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.caption,
    fontWeight: '500',
    marginTop: 4,
  },
  genderRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: 4,
  },
  genderChip: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.colors.surface,
  },
  genderChipActive: {
    backgroundColor: tokens.colors.primaryLight,
    borderColor: tokens.colors.primary,
  },
  genderText: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
  },
  genderTextActive: {
    color: tokens.colors.primaryDark,
    fontWeight: '700',
  },
  submitBtn: {
    marginTop: tokens.spacing.md,
    minHeight: 48,
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: tokens.colors.surface,
    fontWeight: '700',
    fontSize: tokens.typography.body,
  },
});
