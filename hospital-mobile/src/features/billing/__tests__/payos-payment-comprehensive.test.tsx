import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import PendingBillsListScreen from '@/app/(patient)/bills/index';
import BillDetailScreen from '@/app/(patient)/bills/[billId]';
import TransactionsHistoryScreen from '@/app/(patient)/transactions/index';
import { BillingApi } from '../billing.api';
import { PaymentApi } from '../payment.api';
import { PendingBill, Transaction } from '../billing.types';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({ billId: 'BILL-EXAM-001' }),
}));

describe('PayOS Comprehensive Payment & Billing Workflow', () => {
  const mockBills: PendingBill[] = [
    {
      billId: 'BILL-EXAM-001',
      bookingCode: 'BK-2026-001',
      bookingId: 'booking-uuid-001',
      category: 'EXAM',
      items: [
        {
          itemId: 'ITEM-1',
          name: 'Khám Nội khoa Tim mạch',
          quantity: 1,
          unitPrice: 150000,
          totalPrice: 150000,
          category: 'EXAM',
        },
      ],
      totalAmount: 150000,
      reconciliationStatus: 'RECONCILED',
      status: 'UNPAID',
      createdAt: '2026-11-24 09:00:00',
      patientName: 'Nguyễn Văn A',
      departmentName: 'Khoa Tim Mạch',
      doctorName: 'BS.CKII Nguyễn Văn Hoàng',
    },
    {
      billId: 'BILL-TEST-002',
      bookingCode: 'BK-2026-001',
      bookingId: 'booking-uuid-001',
      category: 'TEST',
      items: [
        {
          itemId: 'ITEM-2',
          name: 'Điện tâm đồ ECG 12 cần',
          quantity: 1,
          unitPrice: 100000,
          totalPrice: 100000,
          category: 'TEST',
        },
      ],
      totalAmount: 100000,
      reconciliationStatus: 'RECONCILED',
      status: 'UNPAID',
      createdAt: '2026-11-24 09:30:00',
      patientName: 'Nguyễn Văn A',
    },
  ];

  const mockPaidTransactions: Transaction[] = [
    {
      transactionId: 'txn-paid-001',
      amount: 250000,
      transactionType: 'PAY_BOOKING',
      paymentMethod: 'VIETQR',
      status: 'SUCCESS',
      vnpayTxnRef: 'TNT2026001',
      description: 'Thanh toán PayOS: BILL-EXAM-PREV',
      createdAt: '2026-11-20 14:00:00',
      updatedAt: '2026-11-20 14:02:00',
      orderCode: 102030,
      isVerified: true,
    },
  ];

  const mockBillingApi: BillingApi = {
    listPendingBills: jest.fn().mockResolvedValue(mockBills),
    listTransactions: jest.fn().mockResolvedValue(mockPaidTransactions),
    listPaidBills: jest.fn().mockResolvedValue(mockPaidTransactions),
  };

  const mockPaymentApi: PaymentApi = {
    createPaymentLink: jest.fn().mockResolvedValue({
      transactionId: 'txn-new-001',
      txnRef: 'TNT102030',
      paymentMethod: 'VIETQR',
      transactionType: 'PAY_BOOKING',
      amount: 150000,
      status: 'PENDING',
      qrImageUrl: 'https://img.vietqr.io/image/payos-test.png',
      qrCode: '0002010102123857',
      paymentUrl: 'https://pay.payos.vn/web/checkout-test',
      bankName: 'MBBank - Ngân hàng TMCP Quân Đội',
      bankAccountNo: '0987654321',
      accountHolder: 'BENH VIEN DA KHOA QUOC TE TNT',
      transferContent: 'TNT 102030',
      orderCode: 102030,
    }),
    checkPaymentStatus: jest.fn(),
    syncPayOS: jest.fn(),
  };

  it('1. verifies total payable summary banner and tab switching between unpaid and paid bills', async () => {
    const { findByTestId, getByTestId, queryByTestId } = render(
      <PendingBillsListScreen service={mockBillingApi} />
    );

    // Kiểm tra banner tổng viện phí (150.000 + 100.000 = 250.000 đ)
    const banner = await findByTestId('bills-summary-banner');
    expect(banner).toBeTruthy();
    const totalAmountText = getByTestId('bills-total-payable-amount');
    expect(totalAmountText.props.children).toContain('250.000');

    // Kiểm tra danh sách 2 hóa đơn chưa thanh toán
    expect(getByTestId('bill-summary-BILL-EXAM-001')).toBeTruthy();
    expect(getByTestId('bill-summary-BILL-TEST-002')).toBeTruthy();

    // Chuyển sang tab "Đã thanh toán"
    fireEvent.press(getByTestId('tab-paid-bills'));

    await waitFor(() => {
      // Tab đã thanh toán hiển thị hóa đơn thành công
      expect(getByTestId('paid-bill-item-txn-paid-001')).toBeTruthy();
      // Không còn hiển thị hóa đơn chưa thanh toán
      expect(queryByTestId('bill-summary-BILL-EXAM-001')).toBeNull();
    });

    // Quay lại tab "Chưa thanh toán"
    fireEvent.press(getByTestId('tab-unpaid-bills'));
    await waitFor(() => {
      expect(getByTestId('bill-summary-BILL-EXAM-001')).toBeTruthy();
    });
  });

  it('2. verifies BillDetailScreen renders patient name, department, doctor, item breakdown, and creates PayOS QR link', async () => {
    const { findByTestId, getByTestId } = render(
      <BillDetailScreen
        billIdOverride="BILL-EXAM-001"
        billingService={mockBillingApi}
        paymentService={mockPaymentApi}
      />
    );

    // Chờ màn hình tải thông tin chi tiết
    await findByTestId('bill-detail-screen');
    expect(getByTestId('bill-patient-BILL-EXAM-001').props.children).toBe('Nguyễn Văn A');
    expect(getByTestId('bill-dept-BILL-EXAM-001').props.children).toBe('Khoa Tim Mạch');
    expect(getByTestId('bill-doc-BILL-EXAM-001').props.children).toBe('BS.CKII Nguyễn Văn Hoàng');

    // Bấm tạo mã thanh toán VietQR / PayOS
    const payBtn = getByTestId('start-payos-checkout-button');
    fireEvent.press(payBtn);

    // Chờ gateway details trả về
    await findByTestId('checkout-gateway-details');
    expect(mockPaymentApi.createPaymentLink).toHaveBeenCalledWith('BILL-EXAM-001');

    // Kiểm tra thông tin ngân hàng và mã QR
    expect(getByTestId('checkout-gateway-bank').props.children).toContain('MBBank');
    expect(getByTestId('checkout-gateway-account-no').props.children).toContain('0987654321');
    expect(getByTestId('checkout-gateway-transfer-content').props.children).toContain('TNT 102030');
    expect(getByTestId('checkout-gateway-qr-image')).toBeTruthy();
    expect(getByTestId('open-payos-browser-button')).toBeTruthy();
  });

  it('3. verifies TransactionsHistoryScreen filtering and detail expansion', async () => {
    const multiStatusTransactions: Transaction[] = [
      {
        transactionId: 'txn-succ-1',
        amount: 150000,
        transactionType: 'PAY_BOOKING',
        paymentMethod: 'VIETQR',
        status: 'SUCCESS',
        description: 'Thanh toán tiền khám',
        createdAt: '2026-11-24 10:00:00',
        orderCode: 111,
        isVerified: true,
      },
      {
        transactionId: 'txn-pend-2',
        amount: 200000,
        transactionType: 'PAY_MEDICAL_TEST',
        paymentMethod: 'VIETQR',
        status: 'PENDING',
        description: 'Thanh toán xét nghiệm máu',
        createdAt: '2026-11-24 10:15:00',
        orderCode: 222,
        isVerified: false,
      },
      {
        transactionId: 'txn-canc-3',
        amount: 100000,
        transactionType: 'PAY_PRESCRIPTION',
        paymentMethod: 'VIETQR',
        status: 'CANCELLED',
        description: 'Thanh toán đơn thuốc',
        createdAt: '2026-11-24 10:30:00',
        orderCode: 333,
        isVerified: false,
      },
    ];

    const mockHistoryApi: BillingApi = {
      listPendingBills: jest.fn().mockResolvedValue([]),
      listTransactions: jest.fn().mockResolvedValue(multiStatusTransactions),
    };

    const { findByTestId, getByTestId, queryByTestId, getByText } = render(
      <TransactionsHistoryScreen service={mockHistoryApi} />
    );

    // Chờ màn hình tải lịch sử
    await findByTestId('transaction-item-txn-succ-1');
    expect(getByTestId('transaction-item-txn-pend-2')).toBeTruthy();
    expect(getByTestId('transaction-item-txn-canc-3')).toBeTruthy();

    // Lọc "Thành công"
    fireEvent.press(getByTestId('filter-chip-SUCCESS'));
    await waitFor(() => {
      expect(getByTestId('transaction-item-txn-succ-1')).toBeTruthy();
      expect(queryByTestId('transaction-item-txn-pend-2')).toBeNull();
      expect(queryByTestId('transaction-item-txn-canc-3')).toBeNull();
    });

    // Lọc "Đang xử lý"
    fireEvent.press(getByTestId('filter-chip-PENDING'));
    await waitFor(() => {
      expect(getByTestId('transaction-item-txn-pend-2')).toBeTruthy();
      expect(queryByTestId('transaction-item-txn-succ-1')).toBeNull();
      expect(queryByTestId('transaction-item-txn-canc-3')).toBeNull();
    });

    // Mở rộng chi tiết giao dịch
    fireEvent.press(getByTestId('transaction-item-txn-pend-2'));
    await waitFor(() => {
      expect(getByText('Thông tin chi tiết đối soát:')).toBeTruthy();
    });
  });
});
