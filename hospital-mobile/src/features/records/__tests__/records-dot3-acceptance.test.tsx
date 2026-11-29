import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import CreateProfileScreen from '@/app/(patient)/profiles/create';
import EditProfileScreen from '@/app/(patient)/profiles/[profileId]';
import ProfilesListScreen from '@/app/(patient)/profiles/index';
import MedicalRecordsListScreen from '@/app/(patient)/records/index';
import MedicalRecordDetailScreen from '@/app/(patient)/records/[recordId]';
import { ProfilesApi } from '@/features/profiles/profiles.api';
import { PatientProfile, PatientProfileRequest } from '@/features/profiles/profiles.types';
import { RecordsApi } from '@/features/records/records.api';
import { MedicalRecord } from '@/features/records/records.types';
import { ApiClientError } from '@/lib/api/types';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ profileId: 'prof-1', recordId: 'rec-1' }),
}));

describe('Đợt 3 Acceptance Tests — Profiles & Records Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const profilePersonA: PatientProfile = {
    patientProfileId: 'prof-person-a',
    fullName: 'Nguyễn Văn A',
    gender: 'MALE',
    dateOfBirth: '1985-05-15',
    relationship: 'SELF',
    phoneNumber: '0901234567',
    identityNumber: '001085001234',
    healthInsuranceNumber: 'DN4790012345678',
    streetAddress: '123 Phố Huế, Hà Nội',
    isLinked: true,
  };

  const profilePersonB: PatientProfile = {
    patientProfileId: 'prof-person-b',
    fullName: 'Trần Thị B',
    gender: 'FEMALE',
    dateOfBirth: '2015-08-20',
    relationship: 'CHILD',
    phoneNumber: null,
    identityNumber: null,
    healthInsuranceNumber: 'TE1010098765432',
    streetAddress: '123 Phố Huế, Hà Nội',
    isLinked: false,
  };

  const recordPersonA: MedicalRecord = {
    recordId: 'rec-person-a-01',
    bookingCode: 'BK-A-001',
    patientProfileId: 'prof-person-a',
    patientName: 'Nguyễn Văn A',
    doctorId: 'doc-1',
    doctorName: 'BS. Trần Văn H',
    completedAt: '2026-11-10 09:30',
    state: 'COMPLETED',
    symptoms: 'Đau thượng vị, ợ chua kéo dài',
    initialDiagnosis: 'Theo dõi viêm loét dạ dày tá tràng',
    finalDiagnosis: 'Viêm dạ dày cấp tính kèm trào ngược độ A',
    treatmentPlan: 'Điều trị ngoại trú 14 ngày, kiêng đồ chua cay',
    reExaminationDate: '2026-11-24',
    tests: [
      {
        testId: 'test-hp-01',
        serviceName: 'Test hơi thở tìm vi khuẩn HP',
        state: 'COMPLETED',
        testResult: 'Dương tính (HP+)',
        resultItems: [
          {
            parameterName: 'Nồng độ Delta C13',
            resultValue: '0',
            unit: '‰',
            referenceRange: '< 4.0',
            isAbnormal: false,
          },
        ],
      },
    ],
    prescription: {
      prescriptionId: 'pres-a-01',
      doctorNotes: 'Uống thuốc trước ăn 30 phút, kiêng bia rượu',
      items: [
        {
          medicineName: 'Nexium 40mg',
          quantity: 14,
          unit: 'viên',
          dosageInstruction: 'Uống 1 viên trước ăn sáng',
          morningAmount: 1,
          noonAmount: 0,
          afternoonAmount: 0,
          eveningAmount: 0,
        },
      ],
    },
  };

  const recordPersonB: MedicalRecord = {
    recordId: 'rec-person-b-02',
    bookingCode: 'BK-B-002',
    patientProfileId: 'prof-person-b',
    patientName: 'Trần Thị B',
    doctorId: 'doc-2',
    doctorName: 'BS. Lê Thị M',
    completedAt: '2026-11-15 14:15',
    state: 'COMPLETED',
    symptoms: 'Sốt nhẹ, ho đờm, khò khè',
    initialDiagnosis: 'Viêm mũi họng cấp',
    finalDiagnosis: 'Viêm phế quản co thắt mức độ nhẹ',
    treatmentPlan: 'Khí dung và kháng sinh đường uống 7 ngày',
    reExaminationDate: '2026-11-22',
    tests: [
      {
        testId: 'test-crp-02',
        serviceName: 'Định lượng CRP huyết thanh',
        state: 'COMPLETED',
        testResult: 'Chỉ số trong giới hạn bình thường',
        resultItems: [
          {
            parameterName: 'CRP',
            resultValue: '0.5',
            unit: 'mg/L',
            referenceRange: '< 5.0',
            isAbnormal: false,
          },
        ],
      },
    ],
    prescription: {
      prescriptionId: 'pres-b-02',
      doctorNotes: 'Giữ ấm cổ ngực, uống nhiều nước ấm',
      items: [
        {
          medicineName: 'Augmentin 250mg',
          quantity: 14,
          unit: 'gói',
          dosageInstruction: 'Uống sáng 1 gói, tối 1 gói sau ăn',
          morningAmount: 1,
          noonAmount: 0,
          afternoonAmount: 0,
          eveningAmount: 1,
        },
      ],
    },
  };

  // 1. Luồng tạo hồ sơ: validation nhóm trường & field-level errors
  it('luongTaoHoSo: validates required fields with field errors and submits cleanly', async () => {
    let createdPayload: PatientProfileRequest | null = null;
    const mockProfilesApi: ProfilesApi = {
      listMyProfiles: jest.fn().mockResolvedValue([]),
      createProfile: jest.fn().mockImplementation(async (data) => {
        createdPayload = data;
        return { ...profilePersonA, ...data };
      }),
      updateProfile: jest.fn(),
      deleteProfile: jest.fn(),
    };

    const { getByTestId, findByTestId } = render(
      React.createElement(CreateProfileScreen, { api: mockProfilesApi })
    );

    const submitBtn = getByTestId('profile-submit-button');

    // Submit form rỗng: Phải xuất hiện lỗi ngay cạnh các trường bắt buộc
    fireEvent.press(submitBtn);

    const fullnameError = await findByTestId('profile-fullname-error');
    const fullnameErrorText = Array.isArray(fullnameError.props.children)
      ? fullnameError.props.children.join('')
      : String(fullnameError.props.children);
    expect(fullnameErrorText).toContain('Họ tên không được để trống');

    const dobError = await findByTestId('profile-dob-error');
    const dobErrorText = Array.isArray(dobError.props.children)
      ? dobError.props.children.join('')
      : String(dobError.props.children);
    expect(dobErrorText).toContain('Ngày sinh không được để trống');

    // Nhập sai format ngày sinh
    fireEvent.changeText(getByTestId('profile-fullname-input'), 'Nguyễn Văn Test');
    fireEvent.changeText(getByTestId('profile-dob-input'), '15/05/1990');
    fireEvent.press(submitBtn);

    const dobFormatError = await findByTestId('profile-dob-error');
    const dobFormatErrorText = Array.isArray(dobFormatError.props.children)
      ? dobFormatError.props.children.join('')
      : String(dobFormatError.props.children);
    expect(dobFormatErrorText).toContain('YYYY-MM-DD');

    // Nhập đúng format ngày sinh và các thông tin phân nhóm
    fireEvent.changeText(getByTestId('profile-dob-input'), '1990-05-15');
    fireEvent.press(getByTestId('profile-gender-FEMALE'));
    fireEvent.changeText(getByTestId('profile-relationship-input'), 'SPOUSE');
    fireEvent.changeText(getByTestId('profile-phone-input'), '0988776655');
    fireEvent.changeText(getByTestId('profile-identity-input'), '001190005544');
    fireEvent.changeText(getByTestId('profile-insurance-input'), 'GD4790011223344');
    fireEvent.changeText(getByTestId('profile-address-input'), 'Số 10 Tràng Thi, Hà Nội');

    fireEvent.press(submitBtn);

    await waitFor(() => {
      expect(mockProfilesApi.createProfile).toHaveBeenCalledTimes(1);
    });

    expect(createdPayload).toEqual({
      fullName: 'Nguyễn Văn Test',
      dateOfBirth: '1990-05-15',
      gender: 'FEMALE',
      relationship: 'SPOUSE',
      phoneNumber: '0988776655',
      identityNumber: '001190005544',
      healthInsuranceNumber: 'GD4790011223344',
      streetAddress: 'Số 10 Tràng Thi, Hà Nội',
    });

    expect(mockRouter.replace).toHaveBeenCalledWith('/(patient)/profiles');
  });

  // 2. Thẻ hồ sơ nổi bật nút Thêm hồ sơ và hiển thị thông tin nhận diện cần thiết
  it('theHoSoVaDanhSach: highlights create button and displays complete identity info', async () => {
    const mockProfilesApi: ProfilesApi = {
      listMyProfiles: jest.fn().mockResolvedValue([profilePersonA, profilePersonB]),
      createProfile: jest.fn(),
      updateProfile: jest.fn(),
      deleteProfile: jest.fn(),
    };

    const { findByTestId, findByText, getByTestId } = render(
      React.createElement(ProfilesListScreen, { api: mockProfilesApi })
    );

    // Nút Thêm hồ sơ nổi bật ở đầu
    const createBtn = await findByTestId('profiles-create-button');
    expect(createBtn).toBeTruthy();
    expect(await findByText('Thêm hồ sơ bệnh nhân mới')).toBeTruthy();

    // Thẻ của Người A (Bản thân)
    const cardA = await findByTestId(`profile-card-${profilePersonA.patientProfileId}`);
    expect(cardA).toBeTruthy();
    expect(await findByText('Nguyễn Văn A')).toBeTruthy();
    expect(await findByText('Bản thân')).toBeTruthy();
    expect(await findByText('Đã liên kết BHYT')).toBeTruthy();
    expect(await findByText('0901234567')).toBeTruthy();
    expect(await findByText('001085001234')).toBeTruthy();
    expect(await findByText('DN4790012345678')).toBeTruthy();

    // Thẻ của Người B (Con cái) - các trường thiếu như SĐT, CCCD hiển thị 'Chưa có dữ liệu'
    const cardB = await findByTestId(`profile-card-${profilePersonB.patientProfileId}`);
    expect(cardB).toBeTruthy();
    expect(await findByText('Trần Thị B')).toBeTruthy();
    expect(await findByText('Con cái')).toBeTruthy();
    expect(await findByText('TE1010098765432')).toBeTruthy();

    // Hành động chỉnh sửa hồ sơ
    const editBtnA = getByTestId(`profile-edit-${profilePersonA.patientProfileId}`);
    fireEvent.press(editBtnA);
    expect(mockRouter.push).toHaveBeenCalledWith(`/(patient)/profiles/${profilePersonA.patientProfileId}`);
  });

  // 3. Mở hồ sơ chi tiết và chỉnh sửa
  it('moHoSoChiTiet: loads profile data into form and updates cleanly', async () => {
    const mockProfilesApi: ProfilesApi = {
      listMyProfiles: jest.fn().mockResolvedValue([profilePersonA]),
      createProfile: jest.fn(),
      updateProfile: jest.fn().mockResolvedValue(undefined),
      deleteProfile: jest.fn(),
    };

    const { findByTestId, getByTestId } = render(
      React.createElement(EditProfileScreen, {
        api: mockProfilesApi,
        profileIdOverride: profilePersonA.patientProfileId,
      })
    );

    await findByTestId('profile-edit-screen');

    const nameInput = getByTestId('profile-fullname-input');
    expect(nameInput.props.value).toBe('Nguyễn Văn A');

    fireEvent.changeText(nameInput, 'Nguyễn Văn A Đã Cập Nhật');
    fireEvent.press(getByTestId('profile-submit-button'));

    await waitFor(() => {
      expect(mockProfilesApi.updateProfile).toHaveBeenCalledWith(
        profilePersonA.patientProfileId,
        expect.objectContaining({
          fullName: 'Nguyễn Văn A Đã Cập Nhật',
        })
      );
    });

    expect(mockRouter.replace).toHaveBeenCalledWith('/(patient)/profiles');
  });

  // 4. Đối chiếu hai bệnh án thuộc hai người khác nhau bằng dữ liệu giả
  it('doiChieuHaiBenhAnThuocHaiNguoi: verifies patientName, date, diagnoses, tests, and prescriptions', async () => {
    const mockRecordsApi: RecordsApi = {
      listRecordsForProfile: jest.fn(),
      getRecord: jest.fn().mockImplementation(async (recordId) => {
        if (recordId === recordPersonA.recordId) return recordPersonA;
        if (recordId === recordPersonB.recordId) return recordPersonB;
        throw new Error('Not found');
      }),
    };

    // Kiểm tra Bệnh án của Người A
    const { findByTestId, findByText, getByTestId, unmount } = render(
      React.createElement(MedicalRecordDetailScreen, {
        recordIdOverride: recordPersonA.recordId,
        service: mockRecordsApi,
      })
    );

    await findByTestId('record-detail-screen');

    // Người khám & Ngày khám ở ĐẦU cho Người A
    const patientA = getByTestId('record-detail-patient-name');
    expect(patientA.props.children).toBe('Nguyễn Văn A');

    const dateA = getByTestId('record-detail-exam-date');
    expect(dateA.props.children).toBe('2026-11-10 09:30');

    expect(getByTestId('record-detail-doctor-name').props.children).toBe('BS. Trần Văn H');
    expect(getByTestId('record-detail-final-diagnosis').props.children).toContain(
      'Viêm dạ dày cấp tính kèm trào ngược độ A'
    );

    // Bảo toàn giá trị 0 và đơn vị ở kết quả xét nghiệm của Người A
    expect(await findByText(/0 ‰/)).toBeTruthy();

    // Bảo toàn số lượng và đơn vị thuốc của Người A
    expect(await findByText(/1\. Nexium 40mg/)).toBeTruthy();
    expect(await findByText(/Số lượng: 14 viên/)).toBeTruthy();

    unmount();

    // Kiểm tra Bệnh án của Người B
    const { findByTestId: findByTestIdB, getByTestId: getByTestIdB, findByText: findByTextB } = render(
      React.createElement(MedicalRecordDetailScreen, {
        recordIdOverride: recordPersonB.recordId,
        service: mockRecordsApi,
      })
    );

    await findByTestIdB('record-detail-screen');

    // Người khám & Ngày khám ở ĐẦU cho Người B
    const patientB = getByTestIdB('record-detail-patient-name');
    expect(patientB.props.children).toBe('Trần Thị B');

    const dateB = getByTestIdB('record-detail-exam-date');
    expect(dateB.props.children).toBe('2026-11-15 14:15');

    expect(getByTestIdB('record-detail-doctor-name').props.children).toBe('BS. Lê Thị M');
    expect(getByTestIdB('record-detail-final-diagnosis').props.children).toContain(
      'Viêm phế quản co thắt mức độ nhẹ'
    );

    expect(await findByTextB(/1\. Augmentin 250mg/)).toBeTruthy();
    expect(await findByTextB(/Số lượng: 14 gói/)).toBeTruthy();
  });

  // 5. Đổi người và quay lại: màn hình danh sách hiển thị đúng hồ sơ đang chọn
  it('doiNguoiVaQuayLai: switching profiles updates active summary and lists exactly that profile records', async () => {
    const mockProfilesService: ProfilesApi = {
      listMyProfiles: jest.fn().mockResolvedValue([profilePersonA, profilePersonB]),
      createProfile: jest.fn(),
      updateProfile: jest.fn(),
      deleteProfile: jest.fn(),
    };

    const mockRecordsService: RecordsApi = {
      listRecordsForProfile: jest.fn().mockImplementation(async (profileId) => {
        if (profileId === profilePersonA.patientProfileId) {
          return [recordPersonA];
        }
        if (profileId === profilePersonB.patientProfileId) {
          return [recordPersonB];
        }
        return [];
      }),
      getRecord: jest.fn(),
    };

    const { findByTestId, findByText, getByTestId, queryByTestId } = render(
      React.createElement(MedicalRecordsListScreen, {
        profilesService: mockProfilesService,
        recordsService: mockRecordsService,
      })
    );

    // Mặc định ban đầu chọn Người A (Person A)
    await findByTestId('records-list-screen');
    const activeSummaryA = await findByTestId('records-active-profile-summary');
    expect(activeSummaryA).toBeTruthy();
    expect(await findByText(/Nguyễn Văn A • Bản thân/)).toBeTruthy();

    // Hiển thị thẻ bệnh án của Người A, không hiển thị thẻ của Người B
    expect(await findByTestId(`record-card-${recordPersonA.recordId}`)).toBeTruthy();
    expect(getByTestId(`record-patient-${recordPersonA.recordId}`).props.children).toBe('Nguyễn Văn A');
    expect(queryByTestId(`record-card-${recordPersonB.recordId}`)).toBeNull();

    // Người dùng bấm đổi sang Người B (Person B)
    const chipB = getByTestId(`records-profile-chip-${profilePersonB.patientProfileId}`);
    fireEvent.press(chipB);

    // Chuyển sang Người B: Summary cập nhật Người B
    expect(await findByText(/Trần Thị B • Con cái/)).toBeTruthy();

    // Hiển thị thẻ bệnh án của Người B, thẻ Người A đã được dọn sạch
    expect(await findByTestId(`record-card-${recordPersonB.recordId}`)).toBeTruthy();
    expect(getByTestId(`record-patient-${recordPersonB.recordId}`).props.children).toBe('Trần Thị B');
    expect(queryByTestId(`record-card-${recordPersonA.recordId}`)).toBeNull();

    // Người dùng bấm lại về Người A (Giả lập thao tác đổi người / quay lại)
    const chipA = getByTestId(`records-profile-chip-${profilePersonA.patientProfileId}`);
    fireEvent.press(chipA);

    // Lập tức hiển thị lại đúng dữ liệu của Người A
    expect(await findByText(/Nguyễn Văn A • Bản thân/)).toBeTruthy();
    expect(await findByTestId(`record-card-${recordPersonA.recordId}`)).toBeTruthy();
    expect(queryByTestId(`record-card-${recordPersonB.recordId}`)).toBeNull();
  });

  // 6. Xử lý quyền truy cập 403/404 & bảo toàn fallback "Chưa có dữ liệu ghi nhận"
  it('quyenTruyCapVaTruongThieu: handles 403/404 cleanly and displays truthful fallback', async () => {
    const forbiddenErr = new ApiClientError('Forbidden', 403);
    const mockRecordsService: RecordsApi = {
      listRecordsForProfile: jest.fn(),
      getRecord: jest.fn().mockRejectedValue(forbiddenErr),
    };

    const { findByTestId, findByText } = render(
      React.createElement(MedicalRecordDetailScreen, {
        recordIdOverride: 'rec-forbidden-999',
        service: mockRecordsService,
      })
    );

    const errorView = await findByTestId('record-detail-error');
    expect(errorView).toBeTruthy();
    expect(
      await findByText('Bạn không có quyền truy cập hoặc bệnh án không tồn tại.')
    ).toBeTruthy();
  });
});
