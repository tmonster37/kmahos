import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import PendingBillsListScreen from '@/app/(patient)/bills/index';
import PaymentReturnScreen from '@/app/(patient)/payment/return';
import TransactionsHistoryScreen from '@/app/(patient)/transactions/index';
import { BillingApi } from '../billing.api';
import { PaymentApi } from '../payment.api';
import { PendingBill, Transaction } from '../billing.types';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
  useLocalSearchParams: () => ({}),
}));

describe('Đợt 4 Acceptance Tests: Bills, Payment Return & Transactions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Bills Presentation & Payability', () => {
    const mockReconciledBill: PendingBill = {
      billId: 'BILL-EXAM-001',
      bookingCode: 'BK-2026-001',
      bookingId: 'book-001',
      patientName: 'Nguyễn Văn An',
      category: 'EXAM',
      createdAt: '2026-11-18T08:30:00Z',
      items: [
        {
          itemId: 'EXAM-1',
          name: 'Khám Nội Tim Mạch',
          quantity: 1,
          unitPrice: 150000,
          totalPrice: 150000,
          category: 'EXAM',
        },
      ],
      totalAmount: 150000,
      reconciliationStatus: 'RECONCILED',
      status: 'UNPAID',
    };

    const mockUnreconciledBill: PendingBill = {
      billId: 'BILL-MED-002',
      bookingCode: 'BK-2026-002',
      bookingId: 'book-002',
      category: 'PRESCRIPTION',
      createdAt: '2026-11-18T09:00:00Z',
      items: [
        {
          itemId: 'MED-1',
          name: 'Đơn thuốc cao huyết áp',
          quantity: 1,
          unitPrice: 240000,
          totalPrice: 240000,
          category: 'PRESCRIPTION',
        },
      ],
      totalAmount: null,
      reconciliationStatus: 'UNRECONCILED',
      status: 'UNRECONCILED',
    };

    it('renders bill details including billId, patientName, date, total amount and active payment CTA for payable bill', async () => {
      const mockBillingApi: BillingApi = {
        listPendingBills: jest.fn().mockResolvedValue([mockReconciledBill]),
        listTransactions: jest.fn().mockResolvedValue([]),
      };

      const { findByTestId, getByTestId, queryByTestId } = render(
        <PendingBillsListScreen service={mockBillingApi} />
      );

      // Verify bill ID
      const billIdNode = await findByTestId('bill-id-BILL-EXAM-001');
      expect(billIdNode.props.children).toContain('BILL-EXAM-001');

      // Verify patient name
      const patientNode = getByTestId('bill-patient-BILL-EXAM-001');
      expect(patientNode.props.children).toContain('Nguyễn Văn An');

      // Verify created date
      const createdNode = getByTestId('bill-created-BILL-EXAM-001');
      expect(createdNode.props.children).toContain('2026-11-18');

      // Verify total amount formatted with VND
      const totalNode = getByTestId('bill-total-BILL-EXAM-001');
      expect(String(totalNode.props.children)).toContain('150.000 đ');

      // Verify payment CTA is present and enabled
      const ctaBtn = getByTestId('bill-checkout-action-BILL-EXAM-001');
      expect(ctaBtn.props.disabled).toBeFalsy();

      // No unreconciled notice should be present
      expect(queryByTestId('bill-unreconciled-notice-BILL-EXAM-001')).toBeNull();
    });

    it('displays fallback text when patientName is missing and disables CTA for unreconciled bill', async () => {
      const mockBillingApi: BillingApi = {
        listPendingBills: jest.fn().mockResolvedValue([mockUnreconciledBill]),
        listTransactions: jest.fn().mockResolvedValue([]),
      };

      const { findByTestId, getByTestId, queryByTestId } = render(
        <PendingBillsListScreen service={mockBillingApi} />
      );

      // Verify patient fallback
      const patientNode = await findByTestId('bill-patient-BILL-MED-002');
      expect(patientNode.props.children).toContain('Chưa có dữ liệu');

      // Verify unreconciled notice
      const noticeNode = getByTestId('bill-unreconciled-notice-BILL-MED-002');
      expect(noticeNode.props.children).toContain('Đang đối soát; chưa thể thanh toán');

      // Total amount should NOT be displayed
      expect(queryByTestId('bill-total-BILL-MED-002')).toBeNull();

      // CTA button should be disabled
      const ctaBtn = getByTestId('bill-checkout-action-BILL-MED-002');
      expect(ctaBtn.props.disabled).toBe(true);
    });
  });

  describe('2. Payment Return Screen Lifecycle & State Distinctions', () => {
    it('displays verifying loading indicator while checking payment status', async () => {
      let resolveCheck: (val: any) => void = () => {};
      const pendingPromise = new Promise((resolve) => {
        resolveCheck = resolve;
      });

      const mockPaymentService: PaymentApi = {
        createPaymentLink: jest.fn(),
        checkPaymentStatus: jest.fn().mockReturnValue(pendingPromise),
        syncPayOS: jest.fn(),
      };

      const { findByTestId } = render(
        <PaymentReturnScreen
          paramsOverride={{ txnRef: 'TXN-LOAD-01', orderCode: '1001' }}
          service={mockPaymentService}
        />
      );

      const verifyingText = await findByTestId('payment-verifying-text');
      expect(verifyingText.props.children).toContain('Đang xác minh giao dịch với hệ thống...');

      // Resolve and complete
      resolveCheck({
        transactionId: 'txn-load-01',
        txnRef: 'TXN-LOAD-01',
        status: 'SUCCESS',
        amount: 150000,
        paymentMethod: 'PAYOS',
        orderCode: 1001,
      });

      const successHeadline = await findByTestId('payment-result-headline');
      expect(successHeadline.props.children).toBe('Đã thanh toán');
    });

    it('displays PENDING state with refresh button when server confirms pending', async () => {
      const mockPaymentService: PaymentApi = {
        createPaymentLink: jest.fn(),
        checkPaymentStatus: jest.fn().mockResolvedValue({
          transactionId: 'txn-pending-01',
          txnRef: 'TXN-PENDING-01',
          status: 'PENDING',
          amount: 200000,
          paymentMethod: 'PAYOS',
          orderCode: 1002,
        }),
        syncPayOS: jest.fn(),
      };

      const { findByTestId, getByTestId } = render(
        <PaymentReturnScreen
          paramsOverride={{ txnRef: 'TXN-PENDING-01', orderCode: '1002' }}
          service={mockPaymentService}
        />
      );

      const headline = await findByTestId('payment-result-headline');
      expect(headline.props.children).toBe('Đang chờ xác nhận từ hệ thống');

      const serverStatus = getByTestId('payment-result-server-status');
      expect(serverStatus.props.children).toContain('PENDING');

      // Refresh button should exist
      const refreshBtn = getByTestId('payment-refresh-status-button');
      expect(refreshBtn).toBeTruthy();
    });

    it('displays SUCCESS ONLY when server status is confirmed SUCCESS', async () => {
      const mockPaymentService: PaymentApi = {
        createPaymentLink: jest.fn(),
        checkPaymentStatus: jest.fn().mockResolvedValue({
          transactionId: 'txn-success-01',
          txnRef: 'TXN-SUCCESS-01',
          status: 'SUCCESS',
          amount: 350000,
          paymentMethod: 'PAYOS',
          orderCode: 1003,
        }),
        syncPayOS: jest.fn(),
      };

      const { findByTestId, getByTestId } = render(
        <PaymentReturnScreen
          paramsOverride={{ txnRef: 'TXN-SUCCESS-01', orderCode: '1003' }}
          service={mockPaymentService}
        />
      );

      const headline = await findByTestId('payment-result-headline');
      expect(headline.props.children).toBe('Đã thanh toán');

      const amountNode = getByTestId('payment-result-amount');
      expect(String(amountNode.props.children)).toContain('350.000 đ');

      const orderCodeNode = getByTestId('payment-result-ordercode');
      expect(String(orderCodeNode.props.children)).toContain('1003');
    });

    it('keeps PENDING when the client return URL claims cancellation but server still says pending', async () => {
      const mockPaymentService: PaymentApi = {
        createPaymentLink: jest.fn(),
        checkPaymentStatus: jest.fn().mockResolvedValue({
          transactionId: 'txn-cancel-01',
          txnRef: 'TXN-CANCEL-01',
          status: 'PENDING',
          amount: 120000,
          paymentMethod: 'PAYOS',
          orderCode: 1004,
        }),
        syncPayOS: jest.fn(),
      };

      const { findByTestId } = render(
        <PaymentReturnScreen
          paramsOverride={{ txnRef: 'TXN-CANCEL-01', cancel: 'true', orderCode: '1004' }}
          service={mockPaymentService}
        />
      );

      const headline = await findByTestId('payment-result-headline');
      expect(headline.props.children).toBe('Đang chờ xác nhận từ hệ thống');
    });

    it('prevents double-click / duplicate refresh requests with debounce protection', async () => {
      let checkCount = 0;
      const mockPaymentService: PaymentApi = {
        createPaymentLink: jest.fn(),
        checkPaymentStatus: jest.fn().mockImplementation(() => {
          checkCount++;
          return new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                transactionId: 'txn-debounce-01',
                txnRef: 'TXN-DEBOUNCE-01',
                status: 'PENDING',
                amount: 150000,
                paymentMethod: 'PAYOS',
                orderCode: 1005,
              });
            }, 50);
          });
        }),
        syncPayOS: jest.fn(),
      };

      const { findByTestId, getByTestId } = render(
        <PaymentReturnScreen
          paramsOverride={{ txnRef: 'TXN-DEBOUNCE-01', orderCode: '1005' }}
          service={mockPaymentService}
        />
      );

      await findByTestId('payment-refresh-status-button');
      expect(checkCount).toBe(1);

      const refreshBtn = getByTestId('payment-refresh-status-button');

      // Click rapidly twice
      fireEvent.press(refreshBtn);
      fireEvent.press(refreshBtn);

      await waitFor(() => {
        // Because of inFlightCheckRef and disabled={refreshing}, duplicate clicks while in-flight are prevented
        expect(checkCount).toBe(2);
      });
    });

    it('navigates to bills list and transactions history on button press', async () => {
      const mockPaymentService: PaymentApi = {
        createPaymentLink: jest.fn(),
        checkPaymentStatus: jest.fn().mockResolvedValue({
          transactionId: 'txn-nav-01',
          txnRef: 'TXN-NAV-01',
          status: 'SUCCESS',
          amount: 100000,
          paymentMethod: 'PAYOS',
          orderCode: 1006,
        }),
        syncPayOS: jest.fn(),
      };

      const { findByTestId, getByTestId } = render(
        <PaymentReturnScreen
          paramsOverride={{ txnRef: 'TXN-NAV-01', orderCode: '1006' }}
          service={mockPaymentService}
        />
      );

      await findByTestId('payment-view-bills-button');

      fireEvent.press(getByTestId('payment-view-bills-button'));
      expect(mockReplace).toHaveBeenCalledWith('/(patient)/bills');

      fireEvent.press(getByTestId('payment-view-history-button'));
      expect(mockPush).toHaveBeenCalledWith('/(patient)/transactions');
    });
  });

  describe('3. Transactions History Screen', () => {
    const mockTransactions: Transaction[] = [
      {
        transactionId: 'TXN-HIST-001',
        transactionType: 'BOOKING_PAYMENT',
        vnpayTxnRef: 'PAYOS-TXN-101',
        paymentMethod: 'PAYOS',
        orderCode: 888101,
        amount: 250000,
        status: 'SUCCESS',
        createdAt: '2026-11-18T10:00:00Z',
      },
      {
        transactionId: 'TXN-HIST-002',
        transactionType: 'BOOKING_PAYMENT',
        vnpayTxnRef: 'PAYOS-TXN-102',
        paymentMethod: 'VNPAY',
        orderCode: 888102,
        amount: 150000,
        status: 'FAILED',
        createdAt: '2026-11-18T11:00:00Z',
      },
    ];

    it('renders transaction details with aligned currency, date and status badges', async () => {
      const mockBillingApi: BillingApi = {
        listPendingBills: jest.fn().mockResolvedValue([]),
        listTransactions: jest.fn().mockResolvedValue(mockTransactions),
      };

      const { findByTestId, getByTestId } = render(
        <TransactionsHistoryScreen service={mockBillingApi} />
      );

      // Verify transaction 1
      const txn1Id = await findByTestId('transaction-id-TXN-HIST-001');
      expect(txn1Id.props.children).toContain('TXN-HIST-001');

      const txn1Amount = getByTestId('transaction-amount-TXN-HIST-001');
      expect(String(txn1Amount.props.children)).toContain('250.000 đ');

      const txn1OrderCode = getByTestId('transaction-ordercode-TXN-HIST-001');
      expect(String(txn1OrderCode.props.children)).toContain('888101');

      const txn1Status = getByTestId('transaction-status-TXN-HIST-001');
      expect(txn1Status.props.children).toBe('Thành công');

      // Verify transaction 2
      const txn2Status = getByTestId('transaction-status-TXN-HIST-002');
      expect(txn2Status.props.children).toBe('Thất bại');
    });

    it('keeps manual reconciliation guidance visible in transaction history', async () => {
      const flaggedTransaction = {
        ...mockTransactions[0],
        manualReconciliationRequired: true,
      };
      const mockBillingApi: BillingApi = {
        listPendingBills: jest.fn().mockResolvedValue([]),
        listTransactions: jest.fn().mockResolvedValue([flaggedTransaction]),
      };

      const { findByTestId, findByText } = render(
        <TransactionsHistoryScreen service={mockBillingApi} />
      );

      expect(await findByTestId('transaction-manual-reconciliation-TXN-HIST-001')).toBeTruthy();
      expect(await findByText('Cần đối soát thủ công')).toBeTruthy();
      expect(await findByText(/Không thanh toán lại hóa đơn này/)).toBeTruthy();
    });

    it('renders empty state when transaction list is empty', async () => {
      const mockBillingApi: BillingApi = {
        listPendingBills: jest.fn().mockResolvedValue([]),
        listTransactions: jest.fn().mockResolvedValue([]),
      };

      const { findByTestId } = render(
        <TransactionsHistoryScreen service={mockBillingApi} />
      );

      const emptyNode = await findByTestId('transactions-empty');
      expect(emptyNode).toBeTruthy();
    });

    it('renders error state and supports retry on API failure', async () => {
      const mockBillingApi: BillingApi = {
        listPendingBills: jest.fn().mockResolvedValue([]),
        listTransactions: jest
          .fn()
          .mockRejectedValueOnce(new Error('Lỗi kết nối máy chủ viện phí'))
          .mockResolvedValueOnce(mockTransactions),
      };

      const { findByTestId, getByTestId, queryByTestId } = render(
        <TransactionsHistoryScreen service={mockBillingApi} />
      );

      const errorNode = await findByTestId('transactions-error');
      expect(errorNode).toBeTruthy();

      const retryBtn = getByTestId('transactions-retry-button');
      fireEvent.press(retryBtn);

      const txn1Id = await findByTestId('transaction-id-TXN-HIST-001');
      expect(txn1Id).toBeTruthy();
      expect(queryByTestId('transactions-error')).toBeNull();
    });
  });
});
