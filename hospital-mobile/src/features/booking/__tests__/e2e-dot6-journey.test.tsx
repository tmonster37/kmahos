import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LoginScreen from '@/app/(auth)/login';
import SlotReservationScreen from '@/app/(patient)/booking/slot/[timeSlotId]';
import AppointmentsListScreen from '@/app/(patient)/appointments/index';
import MedicalRecordDetailScreen from '@/app/(patient)/records/[recordId]';
import PendingBillsListScreen from '@/app/(patient)/bills/index';
import PaymentReturnScreen from '@/app/(patient)/payment/return';
import TransactionsHistoryScreen from '@/app/(patient)/transactions/index';
import { AuthProvider } from '@/features/auth/auth.context';
import { AuthRepository } from '@/features/auth/auth.repository';
import { ReservationsApi } from '@/features/booking/reservations.api';
import { BookingApi } from '@/features/booking/booking.api';
import { Booking, SlotReservation } from '@/features/booking/booking.types';
import { ProfilesApi } from '@/features/profiles/profiles.api';
import { PatientProfile } from '@/features/profiles/profiles.types';
import { RecordsApi } from '@/features/records/records.api';
import { MedicalRecord } from '@/features/records/records.types';
import { BillingApi } from '@/features/billing/billing.api';
import { PaymentApi } from '@/features/billing/payment.api';
import { PendingBill, Transaction } from '@/features/billing/billing.types';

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

describe('Đợt 6 E2E Integration Journey: Đăng nhập → Đặt khám người thân → Lịch hẹn → Bệnh án → Hóa đơn → Sandbox', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = {};
  });

  const mockAuthRepo: AuthRepository = {
    login: jest.fn(async () => ({
      userId: 'user-patient-001',
      fullName: 'Nguyễn Văn Chủ Hộ',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    loginWithGoogle: jest.fn(async () => ({
      userId: 'user-patient-001',
      fullName: 'Nguyễn Văn Google',
      phoneNumber: null,
      email: 'patient.demo@gmail.com',
      role: 'ROLE_PATIENT',
    })),
    restoreSession: jest.fn(async () => ({
      userId: 'user-patient-001',
      fullName: 'Nguyễn Văn Chủ Hộ',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    logout: jest.fn(async () => undefined),
    sendOtp: jest.fn(async () => ({ message: 'ok' })),
    verifyOtp: jest.fn(async () => true),
    register: jest.fn(async () => ({
      userId: 'user-patient-001',
      fullName: 'Nguyễn Văn Chủ Hộ',
      phoneNumber: '0901234567',
      role: 'ROLE_PATIENT',
    })),
    forgotPassword: jest.fn(async () => undefined),
  };

  const relativeProfile: PatientProfile = {
    patientProfileId: 'prof-child-002',
    fullName: 'Nguyễn Bé Con',
    gender: 'FEMALE',
    dateOfBirth: '2019-06-01',
    relationship: 'CHILD',
    phoneNumber: '0901234567',
    identityNumber: null,
    healthInsuranceNumber: 'TE1012345678901',
    streetAddress: '123 Đường Giải Phóng, Hà Nội',
    isLinked: false,
  };

  const mockProfilesApi: ProfilesApi = {
    listMyProfiles: jest.fn(async () => [relativeProfile]),
    createProfile: jest.fn(),
    updateProfile: jest.fn(),
    deleteProfile: jest.fn(),
  };

  const mockCreatedBooking: Booking = {
    bookingId: 'book-e2e-001',
    bookingCode: 'BK-E2E-20261120',
    bookingDate: '2026-11-20',
    startTime: '09:00',
    endTime: '09:30',
    patientName: 'Nguyễn Bé Con',
    doctorName: 'BS. Lê Thị Nhi',
    departmentName: 'Khoa Nhi',
    roomName: 'P.102',
    status: 'CONFIRMED',
  };

  const mockBookingApi: BookingApi = {
    createBooking: jest.fn(async () => mockCreatedBooking),
    listMyBookings: jest.fn(async () => [mockCreatedBooking]),
    cancelBooking: jest.fn(),
  };

  const mockReservation: SlotReservation = {
    reservationId: 'res-e2e-01',
    timeSlotId: 'slot-ped-01',
    expiresAt: new Date(Date.now() + 600000).toISOString(),
    ttlSeconds: 600,
    message: 'Giữ chỗ thành công',
  };

  const mockReservationsApi: ReservationsApi = {
    reserveSlot: jest.fn(async () => mockReservation),
    releaseSlot: jest.fn(async () => undefined),
  };

  const mockMedicalRecord: MedicalRecord = {
    recordId: 'rec-child-001',
    bookingCode: 'BK-E2E-20261120',
    patientProfileId: 'prof-child-002',
    patientName: 'Nguyễn Bé Con',
    doctorId: 'doc-ped-01',
    doctorName: 'BS. Lê Thị Nhi',
    completedAt: '2026-11-20 10:00',
    state: 'COMPLETED',
    symptoms: 'Sốt nhẹ, ho khan 2 ngày',
    initialDiagnosis: 'Viêm đường hô hấp trên',
    finalDiagnosis: 'Viêm mũi họng cấp tính',
    treatmentPlan: 'Vệ sinh mũi họng, hạ sốt khi > 38.5 độ',
    reExaminationDate: '2026-11-27',
    tests: [
      {
        testId: 'test-01',
        serviceName: 'Công thức máu',
        testResult: 'Bạch cầu bình thường',
        state: 'COMPLETED',
      },
    ],
    prescription: {
      prescriptionId: 'presc-01',
      items: [
        {
          medicineName: 'Paracetamol 250mg',
          quantity: 10,
          unit: 'Gói',
          dosageInstruction: '1 gói khi sốt',
        },
      ],
    },
  };

  const mockRecordsApi: RecordsApi = {
    listRecordsForProfile: jest.fn(async () => [mockMedicalRecord]),
    getRecord: jest.fn(async () => mockMedicalRecord),
  };

  const mockPendingBill: PendingBill = {
    billId: 'BILL-E2E-001',
    bookingCode: 'BK-E2E-20261120',
    bookingId: 'book-e2e-001',
    patientName: 'Nguyễn Bé Con',
    category: 'EXAM',
    createdAt: '2026-11-20T10:15:00Z',
    items: [
      {
        itemId: 'EXAM-PED-1',
        name: 'Khám chuyên khoa Nhi',
        quantity: 1,
        unitPrice: 200000,
        totalPrice: 200000,
        category: 'EXAM',
      },
    ],
    totalAmount: 200000,
    reconciliationStatus: 'RECONCILED',
    status: 'UNPAID',
  };

  const mockTransaction: Transaction = {
    transactionId: 'TX-SANDBOX-999',
    amount: 200000,
    transactionType: 'PAYMENT',
    paymentMethod: 'PAYOS_VIETQR',
    status: 'SUCCESS',
    createdAt: '2026-11-20T10:20:00Z',
    orderCode: 1728999901,
  };

  const mockBillingApi: BillingApi = {
    listPendingBills: jest.fn(async () => [mockPendingBill]),
    listTransactions: jest.fn(async () => [mockTransaction]),
  };

  const mockPaymentApi: PaymentApi = {
    createPaymentLink: jest.fn(async () => ({
      transactionId: 'TX-SANDBOX-999',
      txnRef: 'TXN-REF-999',
      paymentMethod: 'PAYOS_VIETQR',
      transactionType: 'PAYMENT',
      amount: 200000,
      status: 'PENDING',
      paymentUrl: 'https://sandbox.payos.vn/checkout/xyz',
    })),
    checkPaymentStatus: jest.fn(async () => mockTransaction),
    syncPayOS: jest.fn(async () => mockTransaction),
  };

  it('Thực hiện chuỗi luồng hoàn chỉnh: Đăng nhập → Đặt khám người thân → Lịch hẹn → Bệnh án → Hóa đơn → Sandbox', async () => {
    // ----------------------------------------------------
    // BƯỚC 1: ĐĂNG NHẬP (Login Screen)
    // ----------------------------------------------------
    const { getByTestId, unmount: unmountLogin } = render(
      <AuthProvider repository={mockAuthRepo}>
        <LoginScreen />
      </AuthProvider>
    );

    fireEvent.changeText(getByTestId('login-identifier-input'), '0901234567');
    fireEvent.changeText(getByTestId('login-password-input'), 'SecretPass123!');
    fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(mockAuthRepo.login).toHaveBeenCalledWith({
        phoneNumber: '0901234567',
        password: 'SecretPass123!',
      });
      expect(mockReplace).toHaveBeenCalledWith('/(patient)');
    });
    unmountLogin();

    // ----------------------------------------------------
    // BƯỚC 2: ĐẶT KHÁM CHO NGƯỜI THÂN (Booking Step 3)
    // ----------------------------------------------------
    const {
      findByTestId,
      getByTestId: getBookingNode,
      unmount: unmountBooking,
    } = render(
      <SlotReservationScreen
        profilesService={mockProfilesApi}
        reservationsService={mockReservationsApi}
        bookingService={mockBookingApi}
        timeSlotIdOverride="slot-ped-01"
        bookingContextOverride={{
          departmentName: 'Khoa Nhi',
          doctorName: 'BS. Lê Thị Nhi',
          scheduleDate: '2026-11-20',
          slotTime: '09:00 - 09:30',
          roomName: 'P.102',
        }}
      />
    );

    await findByTestId('selected-patient-summary');
    expect(getBookingNode('selected-patient-name').props.children).toBe('Nguyễn Bé Con');

    // Chọn hồ sơ người thân (CHILD)
    fireEvent.press(getBookingNode('select-profile-prof-child-002'));

    // Giữ chỗ khung giờ
    fireEvent.press(getBookingNode('reserve-slot-button'));

    await waitFor(() => {
      expect(mockReservationsApi.reserveSlot).toHaveBeenCalledWith(
        'slot-ped-01',
        'prof-child-002'
      );
    });

    await findByTestId('active-reservation-box');

    // Nhập triệu chứng ban đầu
    fireEvent.changeText(getBookingNode('booking-symptoms-input'), 'Sốt nhẹ và ho 2 ngày');

    // Bấm xác nhận đặt khám
    const confirmBtn = await findByTestId('confirm-booking-button');
    fireEvent.press(confirmBtn);

    await waitFor(() => {
      expect(mockBookingApi.createBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          timeSlotId: 'slot-ped-01',
          patientProfileId: 'prof-child-002',
          reservationId: 'res-e2e-01',
          symptoms: 'Sốt nhẹ và ho 2 ngày',
        })
      );
      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('/(patient)/appointments')
      );
    });
    unmountBooking();

    // ----------------------------------------------------
    // BƯỚC 3: XEM LỊCH HẸN VỪA ĐẶT (Appointments List)
    // ----------------------------------------------------
    const {
      findByText: findApptText,
      getByText: getApptText,
      unmount: unmountAppointments,
    } = render(
      <AppointmentsListScreen api={mockBookingApi} />
    );

    await findApptText(/Khoa Nhi/);
    expect(getApptText(/BS. Lê Thị Nhi/)).toBeTruthy();
    expect(getApptText(/Nguyễn Bé Con/)).toBeTruthy();
    unmountAppointments();

    // ----------------------------------------------------
    // BƯỚC 4: MỞ BỆNH ÁN CÓ SẴN CỦA NGƯỜI THÂN (Records Detail)
    // ----------------------------------------------------
    const {
      findByText: findRecordText,
      getByText: getRecordText,
      unmount: unmountRecord,
    } = render(
      <MedicalRecordDetailScreen
        recordIdOverride="rec-child-001"
        service={mockRecordsApi}
      />
    );

    await findRecordText(/Nguyễn Bé Con/);
    expect(getRecordText(/Viêm mũi họng cấp tính/)).toBeTruthy();
    expect(getRecordText(/Paracetamol 250mg/)).toBeTruthy();
    expect(getRecordText(/2026-11-27/)).toBeTruthy(); // Lịch tái khám
    unmountRecord();

    // ----------------------------------------------------
    // BƯỚC 5: MỞ HÓA ĐƠN & VIỆN PHÍ (Bills List)
    // ----------------------------------------------------
    const {
      findByTestId: findBillNode,
      getByTestId: getBillNode,
      unmount: unmountBills,
    } = render(
      <PendingBillsListScreen service={mockBillingApi} />
    );

    await findBillNode('bill-summary-BILL-E2E-001');
    expect(getBillNode('bill-total-BILL-E2E-001').props.children).toBe('200.000 đ');
    expect(getBillNode('bill-patient-BILL-E2E-001').props.children).toBe('Nguyễn Bé Con');

    // Chạm thanh toán hóa đơn
    fireEvent.press(getBillNode('bill-checkout-action-BILL-E2E-001'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/bills/BILL-E2E-001');
    unmountBills();

    // ----------------------------------------------------
    // BƯỚC 6: KIỂM TRA GIAO DỊCH SANDBOX (Payment Return & Transactions)
    // ----------------------------------------------------
    const {
      findByTestId: findReturnNode,
      getByTestId: getReturnNode,
      unmount: unmountReturn,
    } = render(
      <PaymentReturnScreen
        paramsOverride={{
          orderCode: '1728999901',
          status: 'PAID',
          code: '00',
        }}
        service={mockPaymentApi}
      />
    );

    await findReturnNode('payment-result-card');
    expect(getReturnNode('payment-result-headline').props.children).toBe('Đã thanh toán');
    expect(getReturnNode('payment-result-amount').props.children).toContain('200.000 đ');
    unmountReturn();

    // Xem lịch sử giao dịch (Transactions)
    const {
      findByTestId: findTxNode,
      getByTestId: getTxNode,
      unmount: unmountTx,
    } = render(
      <TransactionsHistoryScreen service={mockBillingApi} />
    );

    await findTxNode('transaction-item-TX-SANDBOX-999');
    expect(getTxNode('transaction-status-TX-SANDBOX-999').props.children).toBe('Thành công');
    expect(getTxNode('transaction-amount-TX-SANDBOX-999').props.children).toBe('200.000 đ');
    unmountTx();
  });
});
