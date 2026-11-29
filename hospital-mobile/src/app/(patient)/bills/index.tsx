import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenBackButton } from '@/components/common/ScreenBackButton';
import { useSafeFocusEffect } from '@/lib/navigation/use-safe-focus-effect';
import { billingApi, BillingApi } from '@/features/billing/billing.api';
import {
  calculateTotalPayableAmount,
  formatServerVnd,
  isBillPayable,
  PendingBill,
  Transaction,
} from '@/features/billing/billing.types';
import { BillSummary } from '@/features/billing/components/BillSummary';
import { tokens } from '@/theme/tokens';

export interface PendingBillsListScreenProps {
  service?: BillingApi;
}

export type BillTab = 'unpaid' | 'paid';

export default function PendingBillsListScreen({
  service = billingApi,
}: PendingBillsListScreenProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<BillTab>('unpaid');
  const [bills, setBills] = useState<PendingBill[]>([]);
  const [paidTransactions, setPaidTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [pendingList, historyList] = await Promise.all([
        service.listPendingBills(),
        service.listPaidBills
          ? service.listPaidBills()
          : service.listTransactions(0, 50).then((txns) => txns.filter((t) => t.status === 'SUCCESS')),
      ]);
      setBills(pendingList);
      setPaidTransactions(historyList);
    } catch (err) {
      setBills([]);
      setPaidTransactions([]);
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể tải danh sách hóa đơn viện phí.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [service]);

  useSafeFocusEffect(loadData);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadData();
  }, [loadData]);

  const payableBills = bills.filter(isBillPayable);
  const totalPayable = calculateTotalPayableAmount(bills);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="pending-bills-screen"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[tokens.colors.primary]}
          tintColor={tokens.colors.primary}
        />
      }
    >
      <ScreenBackButton fallbackHref="/(patient)" />
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Hóa đơn viện phí</Text>
          <Text style={styles.subtitle}>Quản lý và thanh toán viện phí trực tuyến</Text>
        </View>
        <Pressable
          testID="open-transactions-history-button"
          style={styles.historyBtn}
          onPress={() => router.push('/(patient)/transactions' as never)}
          accessibilityRole="button"
          accessibilityLabel="Mở lịch sử giao dịch"
        >
          <Text style={styles.historyBtnText}>Lịch sử GD</Text>
        </Pressable>
      </View>

      {/* Tabs Phân loại Hóa đơn */}
      <View style={styles.tabContainer} testID="bills-tab-bar">
        <Pressable
          testID="tab-unpaid-bills"
          style={[styles.tabButton, activeTab === 'unpaid' && styles.tabButtonActive]}
          onPress={() => setActiveTab('unpaid')}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'unpaid' }}
        >
          <Text style={[styles.tabText, activeTab === 'unpaid' && styles.tabTextActive]}>
            Chưa thanh toán ({bills.length})
          </Text>
        </Pressable>
        <Pressable
          testID="tab-paid-bills"
          style={[styles.tabButton, activeTab === 'paid' && styles.tabButtonActive]}
          onPress={() => setActiveTab('paid')}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'paid' }}
        >
          <Text style={[styles.tabText, activeTab === 'paid' && styles.tabTextActive]}>
            Đã thanh toán ({paidTransactions.length})
          </Text>
        </Pressable>
      </View>

      {/* Loading state */}
      {loading ? (
        <View style={styles.stateBox} testID="bills-loading">
          <ActivityIndicator color={tokens.colors.primary} size="large" />
          <Text style={styles.loadingText}>Đang tải danh sách hóa đơn viện phí...</Text>
        </View>
      ) : null}

      {/* Error state */}
      {!loading && errorMessage ? (
        <View style={styles.errorBox} testID="bills-error">
          <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
          <Pressable
            testID="bills-retry-button"
            style={styles.retryBtn}
            onPress={() => void loadData()}
            accessibilityRole="button"
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {/* TAB 1: CHƯA THANH TOÁN */}
      {!loading && !errorMessage && activeTab === 'unpaid' ? (
        <>
          {/* Banner Tổng viện phí cần thanh toán */}
          {payableBills.length > 0 ? (
            <View style={styles.summaryBanner} testID="bills-summary-banner">
              <View style={styles.summaryTopRow}>
                <Text style={styles.summaryLabel}>Tổng viện phí cần thanh toán</Text>
                <View style={styles.summaryBadge}>
                  <Text style={styles.summaryBadgeText}>{payableBills.length} khoản</Text>
                </View>
              </View>
              <Text style={styles.summaryTotal} testID="bills-total-payable-amount">
                {formatServerVnd(totalPayable)}
              </Text>
              <Text style={styles.summaryNote}>
                Chọn hóa đơn bên dưới để xem chi tiết và thanh toán tức thì qua VietQR / PayOS.
              </Text>
            </View>
          ) : null}

          {/* Empty state cho hóa đơn chưa thanh toán */}
          {bills.length === 0 ? (
            <View style={styles.stateBox} testID="bills-empty">
              <Text style={styles.emptyIcon}>🎉</Text>
              <Text style={styles.emptyTitle}>Không có khoản nợ</Text>
              <Text style={styles.stateText}>
                Hiện không có khoản viện phí nào cần thanh toán.
              </Text>
            </View>
          ) : (
            bills.map((bill) => (
              <BillSummary
                key={bill.billId}
                bill={bill}
                onSelect={(billId) =>
                  router.push(`/(patient)/bills/${encodeURIComponent(billId)}` as never)
                }
              />
            ))
          )}
        </>
      ) : null}

      {/* TAB 2: ĐÃ THANH TOÁN */}
      {!loading && !errorMessage && activeTab === 'paid' ? (
        <>
          {paidTransactions.length === 0 ? (
            <View style={styles.stateBox} testID="paid-bills-empty">
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>Chưa có hóa đơn đã nộp</Text>
              <Text style={styles.stateText}>
                Bạn chưa có giao dịch thanh toán viện phí nào thành công.
              </Text>
            </View>
          ) : (
            paidTransactions.map((txn) => (
              <View
                key={txn.transactionId}
                style={styles.paidCard}
                testID={`paid-bill-item-${txn.transactionId}`}
              >
                <View style={styles.paidCardHeader}>
                  <View style={styles.paidCardTitleBox}>
                    <Text style={styles.paidCardTitle}>
                      {txn.description || 'Thanh toán viện phí'}
                    </Text>
                    <Text style={styles.paidCardSub}>
                      Mã GD: {txn.vnpayTxnRef || txn.transactionId.substring(0, 8)}
                    </Text>
                  </View>
                  <View style={styles.paidBadge}>
                    <Text style={styles.paidBadgeText}>✓ Đã thanh toán</Text>
                  </View>
                </View>

                <View style={styles.paidCardDivider} />

                <View style={styles.paidCardMeta}>
                  <View style={styles.paidMetaRow}>
                    <Text style={styles.paidMetaLabel}>Số tiền:</Text>
                    <Text style={styles.paidMetaAmount}>{formatServerVnd(txn.amount)}</Text>
                  </View>
                  {txn.createdAt ? (
                    <View style={styles.paidMetaRow}>
                      <Text style={styles.paidMetaLabel}>Thời gian:</Text>
                      <Text style={styles.paidMetaDate}>{txn.createdAt}</Text>
                    </View>
                  ) : null}
                  {txn.paymentMethod ? (
                    <View style={styles.paidMetaRow}>
                      <Text style={styles.paidMetaLabel}>Phương thức:</Text>
                      <Text style={styles.paidMetaValue}>{txn.paymentMethod}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  content: {
    padding: tokens.spacing.lg,
    paddingBottom: tokens.spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: tokens.spacing.md,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: tokens.typography.title,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  subtitle: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    marginTop: 2,
  },
  historyBtn: {
    backgroundColor: tokens.colors.primaryLight,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
  },
  historyBtnText: {
    color: tokens.colors.primaryDark,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.sm,
    padding: 3,
    marginBottom: tokens.spacing.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  tabButton: {
    flex: 1,
    paddingVertical: tokens.spacing.sm,
    alignItems: 'center',
    borderRadius: tokens.radius.sm,
  },
  tabButtonActive: {
    backgroundColor: tokens.colors.primary,
  },
  tabText: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
  },
  tabTextActive: {
    color: tokens.colors.surface,
  },
  summaryBanner: {
    backgroundColor: tokens.colors.primaryDark,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.lg,
    marginBottom: tokens.spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: tokens.typography.caption,
    color: '#E0F2FE',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: tokens.radius.pill,
  },
  summaryBadgeText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.surface,
    fontWeight: '700',
  },
  summaryTotal: {
    fontSize: 26,
    fontWeight: '800',
    color: tokens.colors.surface,
    marginTop: tokens.spacing.xs,
    marginBottom: tokens.spacing.xs,
  },
  summaryNote: {
    fontSize: tokens.typography.small,
    color: '#BAE6FD',
    lineHeight: 18,
  },
  stateBox: {
    backgroundColor: tokens.colors.surface,
    padding: tokens.spacing.xl,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginVertical: tokens.spacing.md,
  },
  loadingText: {
    marginTop: tokens.spacing.sm,
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: tokens.spacing.xs,
  },
  emptyTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    marginBottom: 4,
  },
  stateText: {
    color: tokens.colors.textSecondary,
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    marginBottom: tokens.spacing.md,
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.body,
    marginBottom: tokens.spacing.xs,
  },
  retryBtn: {
    backgroundColor: tokens.colors.danger,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    alignSelf: 'flex-start',
    marginTop: tokens.spacing.xs,
  },
  retryBtnText: {
    color: tokens.colors.surface,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
  paidCard: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginBottom: tokens.spacing.sm,
  },
  paidCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  paidCardTitleBox: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  paidCardTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  paidCardSub: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    marginTop: 2,
  },
  paidBadge: {
    backgroundColor: tokens.colors.successBg,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 3,
    borderRadius: tokens.radius.pill,
  },
  paidBadgeText: {
    color: tokens.colors.success,
    fontSize: tokens.typography.small,
    fontWeight: '700',
  },
  paidCardDivider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.sm,
  },
  paidCardMeta: {
    gap: 4,
  },
  paidMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paidMetaLabel: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  paidMetaAmount: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.success,
  },
  paidMetaDate: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
  },
  paidMetaValue: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
});
