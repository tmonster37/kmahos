import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import PendingBillsListScreen from '@/app/(patient)/bills/index';
import BillDetailScreen from '@/app/(patient)/bills/[billId]';
import PaymentReturnScreen from '@/app/(patient)/payment/return';
import { BillingApi } from '@/features/billing/billing.api';
import { PaymentGatewayResponse, PendingBill, Transaction } from '@/features/billing/billing.types';
import { PaymentCheckout } from '@/features/billing/components/PaymentCheckout';
import { PaymentApi } from '@/features/billing/payment.api';
import { ApiClientError } from '@/lib/api/types';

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

function buildBill(overrides: Partial<PendingBill> = {}): PendingBill {
  return {
    billId: 'BILL-BK20261127-EXAM',
    bookingCode: 'BK20261127',
    bookingId: 'booking-uuid-001',
    patientName: 'Chưa có dữ liệu',
    category: 'EXAM',
    createdAt: '2026-11-27T08:00:00',
    items: [
      {
        itemId: 'EXAM-01',
        name: 'Khám chuyên khoa Nội tổng quát',
        quantity: 1,
        unitPrice: 150000,
        totalPrice: 150000,
        category: 'EXAM',
      },
    ],
    totalAmount: 150000,
    reconciliationStatus: 'RECONCILED',
    status: 'UNPAID',
    ...overrides,
  };
}

function buildGateway(overrides: Partial<PaymentGatewayResponse> = {}): PaymentGatewayResponse {
  return {
    transactionId: 'tx-qa-001',
    txnRef: 'PAYOS-REF-001',
    paymentMethod: 'VIETQR',
    transactionType: 'PAY_BOOKING',
    amount: 150000,
    status: 'PENDING',
    orderCode: 99887766,
    paymentUrl: 'https://pay.payos.vn/web/qa-001',
    qrCode: '00020101021238570010A00000072701270006970422011001234567890208QRIBFTTA530370454061500005802VN6304ABCD',
    bankName: 'MBBank',
    bankAccountNo: '0123456789',
    transferContent: 'TT BK20261127',
    ...overrides,
  };
}

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    transactionId: 'tx-qa-001',
    orderCode: 99887766,
    amount: 150000,
    transactionType: 'PAY_BOOKING',
    paymentMethod: 'VIETQR',
    status: 'SUCCESS',
    isVerified: true,
    createdAt: '2026-11-27T08:05:00',
    description: 'Thanh toán PayOS: BILL-BK20261127-EXAM',
    ...overrides,
  };
}

describe('PayOS Mobile E2E QA Scenarios (TC03-TC07, TC10-TC12)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = {};
  });

  it('TC04: PaymentCheckout handles network failure on createPaymentLink and recovers on retry', async () => {
    const createPaymentLink = jest
      .fn<Promise<PaymentGatewayResponse>, [string]>()
      .mockRejectedValueOnce(new ApiClientError('Không thể kết nối tới máy chủ bệnh viện. Vui lòng thử lại.', 0))
      .mockResolvedValueOnce(buildGateway());

    const paymentService: PaymentApi = {
      createPaymentLink,
      checkPaymentStatus: jest.fn(),
      syncPayOS: jest.fn(),
    };

    const { getByTestId, findByTestId, findByText, queryByTestId } = render(
      <PaymentCheckout bill={buildBill()} paymentService={paymentService} />
    );

    fireEvent.press(getByTestId('start-payos-checkout-button'));

    const banner = await findByTestId('checkout-error-banner');
    expect(banner).toBeTruthy();
    await findByText(/Không thể kết nối tới máy chủ bệnh viện/);

    fireEvent.press(getByTestId('start-payos-checkout-button'));

    await waitFor(() => {
      expect(createPaymentLink).toHaveBeenCalledTimes(2);
      expect(queryByTestId('checkout-error-banner')).toBeNull();
    });
  });

  it('TC06: PaymentCheckout blocks duplicate rapid taps while createPaymentLink is in flight', async () => {
    let resolveLink!: (value: PaymentGatewayResponse) => void;
    const inFlightPromise = new Promise<PaymentGatewayResponse>((resolve) => {
      resolveLink = resolve;
    });

    const createPaymentLink = jest.fn(() => inFlightPromise);
    const paymentService: PaymentApi = {
      createPaymentLink,
      checkPaymentStatus: jest.fn(),
      syncPayOS: jest.fn(),
    };

    const { getByTestId } = render(
      <PaymentCheckout bill={buildBill()} paymentService={paymentService} />
    );

    const button = getByTestId('start-payos-checkout-button');
    fireEvent.press(button);
    fireEvent.press(button);
    fireEvent.press(button);

    expect(createPaymentLink).toHaveBeenCalledTimes(1);

    resolveLink(buildGateway());
    await waitFor(() => {
      expect(createPaymentLink).toHaveBeenCalledTimes(1);
    });
  });

  it('TC10: PaymentCheckout shows server 409 Conflict message when bill is already paid or pending', async () => {
    const createPaymentLink = jest.fn(async () => {
      throw new ApiClientError('Hóa đơn này đã được thanh toán hoàn tất', 409);
    });

    const paymentService: PaymentApi = {
      createPaymentLink,
      checkPaymentStatus: jest.fn(),
      syncPayOS: jest.fn(),
    };

    const { getByTestId, findByTestId, findByText } = render(
      <PaymentCheckout bill={buildBill()} paymentService={paymentService} />
    );

    fireEvent.press(getByTestId('start-payos-checkout-button'));

    expect(await findByTestId('checkout-error-banner')).toBeTruthy();
    await findByText(/Hóa đơn này đã được thanh toán hoàn tất/);
  });

  it('TC02 & TC03 & TC14: PaymentReturnScreen strictly respects backend status and never renders false success', async () => {
    const cancelledService: PaymentApi = {
      createPaymentLink: jest.fn(),
      checkPaymentStatus: jest.fn(async () => buildTransaction({ status: 'CANCELLED', isVerified: false })),
      syncPayOS: jest.fn(async () => buildTransaction({ status: 'CANCELLED', isVerified: false })),
    };
    const cancelledView = render(
      <PaymentReturnScreen
        paramsOverride={{ txnRef: 'PAYOS-REF-001', orderCode: '99887766', status: 'PAID' }}
        service={cancelledService}
      />
    );
    await waitFor(() => {
      expect(cancelledView.getByTestId('payment-result-headline').props.children).toBe('Giao dịch đã hủy');
    });
    cancelledView.unmount();

    const failedService: PaymentApi = {
      createPaymentLink: jest.fn(),
      checkPaymentStatus: jest.fn(async () => buildTransaction({ status: 'FAILED', isVerified: false })),
      syncPayOS: jest.fn(async () => buildTransaction({ status: 'FAILED', isVerified: false })),
    };
    const failedView = render(
      <PaymentReturnScreen
        paramsOverride={{ txnRef: 'PAYOS-REF-001', orderCode: '99887766', status: 'PAID' }}
        service={failedService}
      />
    );
    await waitFor(() => {
      expect(failedView.getByTestId('payment-result-headline').props.children).toBe('Giao dịch không thành công');
    });
    failedView.unmount();

    const pendingService: PaymentApi = {
      createPaymentLink: jest.fn(),
      checkPaymentStatus: jest.fn(async () => buildTransaction({ status: 'PENDING', isVerified: false })),
      syncPayOS: jest.fn(async () => buildTransaction({ status: 'PENDING', isVerified: false })),
    };
    const pendingView = render(
      <PaymentReturnScreen
        paramsOverride={{ txnRef: 'PAYOS-REF-001', orderCode: '99887766', status: 'PAID' }}
        service={pendingService}
      />
    );
    await waitFor(() => {
      expect(pendingView.getByTestId('payment-result-headline').props.children).toBe(
        'Đang chờ xác nhận từ hệ thống'
      );
    });
    pendingView.unmount();

    const expiredService: PaymentApi = {
      createPaymentLink: jest.fn(),
      checkPaymentStatus: jest.fn(async () => buildTransaction({ status: 'EXPIRED', isVerified: false })),
      syncPayOS: jest.fn(async () => buildTransaction({ status: 'EXPIRED', isVerified: false })),
    };
    const expiredView = render(
      <PaymentReturnScreen
        paramsOverride={{ txnRef: 'PAYOS-REF-001', orderCode: '99887766', status: 'EXPIRED' }}
        service={expiredService}
      />
    );
    await waitFor(() => {
      expect(expiredView.getByTestId('payment-result-headline').props.children).not.toBe('Đã thanh toán');
    });
    expiredView.unmount();
  });

  it('TC05 & TC07: PaymentReturnScreen shows error on network loss after payment and recovers on refresh', async () => {
    const syncPayOS = jest
      .fn<Promise<Transaction>, [number]>()
      .mockRejectedValueOnce(new ApiClientError('Mất kết nối mạng', 0))
      .mockResolvedValueOnce(buildTransaction({ status: 'SUCCESS', isVerified: true }));

    const paymentService: PaymentApi = {
      createPaymentLink: jest.fn(),
      checkPaymentStatus: jest.fn(),
      syncPayOS,
    };

    const { findByTestId, getByTestId, queryByText } = render(
      <PaymentReturnScreen
        paramsOverride={{ orderCode: '99887766', status: 'PAID', code: '00' }}
        service={paymentService}
      />
    );

    expect(await findByTestId('payment-result-error')).toBeTruthy();
    expect(queryByText('Đã thanh toán')).toBeNull();

    fireEvent.press(getByTestId('payment-refresh-status-button'));

    await waitFor(() => {
      expect(syncPayOS).toHaveBeenCalledWith(99887766);
      expect(syncPayOS).toHaveBeenCalledTimes(2);
      expect(getByTestId('payment-result-headline').props.children).toBe('Đã thanh toán');
    });
  });

  it('TC14: PaymentReturnScreen falls back to checkPaymentStatus when syncPayOS returns PENDING and txnRef exists', async () => {
    const syncPayOS = jest.fn(async () => buildTransaction({ status: 'PENDING', isVerified: false }));
    const checkPaymentStatus = jest.fn(async () => buildTransaction({ status: 'SUCCESS', isVerified: true }));

    const paymentService: PaymentApi = {
      createPaymentLink: jest.fn(),
      checkPaymentStatus,
      syncPayOS,
    };

    const { getByTestId } = render(
      <PaymentReturnScreen
        paramsOverride={{ txnRef: 'PAYOS-REF-001', orderCode: '99887766', status: 'PAID' }}
        service={paymentService}
      />
    );

    await waitFor(() => {
      expect(syncPayOS).toHaveBeenCalledWith(99887766);
      expect(checkPaymentStatus).toHaveBeenCalledWith('PAYOS-REF-001');
      expect(getByTestId('payment-result-headline').props.children).toBe('Đã thanh toán');
    });
  });

  it('TC11: PendingBillsListScreen totals only RECONCILED bills across multiple items and navigates on tap', async () => {
    const bills: PendingBill[] = [
      buildBill({ billId: 'BILL-P1-EXAM', totalAmount: 150000, reconciliationStatus: 'RECONCILED' }),
      buildBill({
        billId: 'BILL-P2-TEST',
        category: 'TEST',
        totalAmount: 200000,
        reconciliationStatus: 'RECONCILED',
      }),
      buildBill({
        billId: 'BILL-P3-LOCKED',
        category: 'PRESCRIPTION',
        totalAmount: 500000,
        reconciliationStatus: 'UNRECONCILED',
      }),
    ];

    const billingService: BillingApi = {
      listPendingBills: jest.fn(async () => bills),
      listTransactions: jest.fn(async () => []),
      listPaidBills: jest.fn(async () => []),
    };

    const { findByTestId, findByText, getByTestId } = render(
      <PendingBillsListScreen service={billingService} />
    );

    await findByTestId('bill-summary-BILL-P1-EXAM');
    await findByTestId('bill-summary-BILL-P2-TEST');
    await findByTestId('bill-summary-BILL-P3-LOCKED');
    await findByText(/350\.000\s*đ/);

    fireEvent.press(getByTestId('bill-checkout-action-BILL-P2-TEST'));
    expect(mockPush).toHaveBeenCalledWith('/(patient)/bills/BILL-P2-TEST');
  });

  it('TC12: BillDetailScreen shows error rather than stale checkout if bill was already paid on Web', async () => {
    const billingService: BillingApi = {
      listPendingBills: jest.fn(async () => []),
      listTransactions: jest.fn(async () => []),
      listPaidBills: jest.fn(async () => []),
    };

    const { findByText, queryByTestId } = render(
      <BillDetailScreen billIdOverride="BILL-PAID-ON-WEB" billingService={billingService} />
    );

    await findByText(/Không tìm thấy hóa đơn viện phí thuộc tài khoản của bạn/);
    expect(queryByTestId('start-payos-checkout-button')).toBeNull();
  });
});
