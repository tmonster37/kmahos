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
import { useSafeFocusEffect } from '@/lib/navigation/use-safe-focus-effect';
import { billingApi, BillingApi } from '@/features/billing/billing.api';
import { formatServerVnd, Transaction } from '@/features/billing/billing.types';
import { tokens } from '@/theme/tokens';

export interface TransactionsHistoryScreenProps {
  service?: BillingApi;
}

export type TxnFilter = 'ALL' | 'SUCCESS' | 'PENDING' | 'CANCELLED';

function formatStatus(status: string): { label: string; style: 'success' | 'warning' | 'danger' } {
  const upper = (status || '').toUpperCase();
  switch (upper) {
    case 'SUCCESS':
      return { label: 'Thành công', style: 'success' };
    case 'PENDING':
      return { label: 'Đang xử lý', style: 'warning' };
    case 'CANCELLED':
      return { label: 'Đã hủy', style: 'danger' };
    case 'FAILED':
      return { label: 'Thất bại', style: 'danger' };
    default:
      return { label: status, style: 'warning' };
  }
}

function formatType(type: string): string {
  switch (type) {
    case 'BOOKING_PAYMENT':
    case 'PAY_BOOKING':
      return 'Thanh toán đặt khám';
    case 'PAY_MEDICAL_TEST':
      return 'Thanh toán cận lâm sàng';
    case 'PAY_PRESCRIPTION':
      return 'Thanh toán đơn thuốc';
    case 'DEPOSIT_WALLET':
      return 'Nạp ví viện phí';
    case 'REFUND':
      return 'Hoàn tiền viện phí';
    default:
      return type || 'Thanh toán viện phí';
  }
}

export default function TransactionsHistoryScreen({
  service = billingApi,
}: TransactionsHistoryScreenProps) {
  const router = useRouter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<TxnFilter>('ALL');
  const [expandedTxnId, setExpandedTxnId] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await service.listTransactions(0, 50);
      setTransactions(list);
    } catch (err) {
      setTransactions([]);
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể tải lịch sử giao dịch.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [service]);

  useSafeFocusEffect(loadTransactions);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadTransactions();
  }, [loadTransactions]);

  const filteredTransactions = transactions.filter((txn) => {
    if (filter === 'ALL') return true;
    const upper = (txn.status || '').toUpperCase();
    if (filter === 'SUCCESS') return upper === 'SUCCESS';
    if (filter === 'PENDING') return upper === 'PENDING';
    if (filter === 'CANCELLED') return upper === 'CANCELLED' || upper === 'FAILED';
    return true;
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="transactions-history-screen"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[tokens.colors.primary]}
          tintColor={tokens.colors.primary}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.headerBackBtn}
            onPress={() => router.back()}
            accessibilityRole="button"
          >
            <Text style={styles.headerBackBtnText}>← Quay lại</Text>
          </Pressable>
          <Pressable
            style={styles.billsShortcutBtn}
            onPress={() => router.push('/(patient)/bills' as never)}
            accessibilityRole="button"
          >
            <Text style={styles.billsShortcutBtnText}>Xem hóa đơn</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>Lịch sử giao dịch viện phí</Text>
        <Text style={styles.subtitle}>
          Chi tiết các đợt thanh toán viện phí trực tuyến qua cổng thanh toán
        </Text>
      </View>

      {/* Bộ lọc trạng thái */}
      <View style={styles.filterBar} testID="transactions-filter-bar">
        {(
          [
            { key: 'ALL', label: 'Tất cả' },
            { key: 'SUCCESS', label: 'Thành công' },
            { key: 'PENDING', label: 'Đang xử lý' },
            { key: 'CANCELLED', label: 'Đã hủy / Lỗi' },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.key}
            testID={`filter-chip-${item.key}`}
            style={[styles.filterChip, filter === item.key && styles.filterChipActive]}
            onPress={() => setFilter(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === item.key }}
          >
            <Text
              style={[styles.filterChipText, filter === item.key && styles.filterChipTextActive]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.stateBox} testID="transactions-loading">
          <ActivityIndicator color={tokens.colors.primary} size="large" />
          <Text style={styles.loadingText}>Đang tải lịch sử giao dịch...</Text>
        </View>
      ) : null}

      {!loading && errorMessage ? (
        <View style={styles.errorBox} testID="transactions-error">
          <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
          <Pressable
            testID="transactions-retry-button"
            style={styles.retryBtn}
            onPress={() => void loadTransactions()}
            accessibilityRole="button"
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !errorMessage && filteredTransactions.length === 0 ? (
        <View style={styles.stateBox} testID="transactions-empty">
          <Text style={styles.emptyIcon}>💳</Text>
          <Text style={styles.emptyTitle}>Chưa có giao dịch</Text>
          <Text style={styles.stateText}>
            {filter === 'ALL'
              ? 'Chưa có giao dịch viện phí nào được ghi nhận trên tài khoản này.'
              : 'Không có giao dịch nào phù hợp với bộ lọc đã chọn.'}
          </Text>
        </View>
      ) : null}

      {!loading &&
        !errorMessage &&
        filteredTransactions.map((txn) => {
          const statusInfo = formatStatus(txn.status);
          const isSuccess = statusInfo.style === 'success';
          const isWarning = statusInfo.style === 'warning';
          const isExpanded = expandedTxnId === txn.transactionId;

          return (
            <Pressable
              key={txn.transactionId}
              style={[styles.card, isExpanded && styles.cardExpanded]}
              testID={`transaction-item-${txn.transactionId}`}
              onPress={() =>
                setExpandedTxnId((prev) => (prev === txn.transactionId ? null : txn.transactionId))
              }
              accessibilityRole="button"
              accessibilityLabel={`Giao dịch ${txn.transactionId}`}
            >
              <View style={styles.row}>
                <View style={styles.typeContainer}>
                  <Text style={styles.type}>{formatType(txn.transactionType)}</Text>
                  {txn.paymentMethod ? (
                    <Text style={styles.method}>Phương thức: {txn.paymentMethod}</Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.badge,
                    isSuccess
                      ? styles.badgeSuccess
                      : isWarning
                        ? styles.badgeWarning
                        : styles.badgeDanger,
                  ]}
                >
                  <Text
                    style={[
                      styles.status,
                      isSuccess
                        ? styles.statusSuccess
                        : isWarning
                          ? styles.statusWarning
                          : styles.statusDanger,
                    ]}
                    testID={`transaction-status-${txn.transactionId}`}
                  >
                    {statusInfo.label}
                  </Text>
                </View>
              </View>

              {txn.manualReconciliationRequired ? (
                <View style={styles.manualReconciliationNotice} testID={`transaction-manual-reconciliation-${txn.transactionId}`}>
                  <Text style={styles.manualReconciliationTitle}>Cần đối soát thủ công</Text>
                  <Text style={styles.manualReconciliationText}>
                    Không thanh toán lại hóa đơn này. Vui lòng liên hệ quầy thu ngân để kiểm tra giao dịch liên quan.
                  </Text>
                </View>
              ) : null}

              <View style={styles.divider} />

              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>Số tiền:</Text>
                <Text
                  style={styles.amount}
                  testID={`transaction-amount-${txn.transactionId}`}
                >
                  {formatServerVnd(txn.amount)}
                </Text>
              </View>

              {txn.transactionId ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Mã GD:</Text>
                  <Text style={styles.infoValue} testID={`transaction-id-${txn.transactionId}`}>
                    {txn.transactionId}
                  </Text>
                </View>
              ) : null}

              {txn.orderCode != null ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Mã đơn hàng PayOS:</Text>
                  <Text
                    style={styles.infoValue}
                    testID={`transaction-ordercode-${txn.transactionId}`}
                  >
                    #{txn.orderCode}
                  </Text>
                </View>
              ) : null}

              {txn.createdAt ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Thời gian:</Text>
                  <Text style={styles.infoValue}>{txn.createdAt}</Text>
                </View>
              ) : null}

              {txn.description ? (
                <Text style={styles.desc}>{txn.description}</Text>
              ) : null}

              {/* Chi tiết mở rộng khi nhấn */}
              {isExpanded ? (
                <View style={styles.expandedSection}>
                  <View style={styles.dividerLight} />
                  <Text style={styles.expandedTitle}>Thông tin chi tiết đối soát:</Text>
                  {txn.vnpayTxnRef ? (
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>Mã tham chiếu:</Text>
                      <Text style={styles.infoValue}>{txn.vnpayTxnRef}</Text>
                    </View>
                  ) : null}
                  {txn.updatedAt ? (
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>Cập nhật lần cuối:</Text>
                      <Text style={styles.infoValue}>{txn.updatedAt}</Text>
                    </View>
                  ) : null}
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Xác thực hệ thống:</Text>
                    <Text
                      style={[
                        styles.infoValue,
                        { color: txn.isVerified ? tokens.colors.success : tokens.colors.textSecondary },
                      ]}
                    >
                      {txn.isVerified ? '✓ Đã đối soát máy chủ' : 'Chờ đối soát'}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.tapToExpandHint}>Chạm để xem thêm chi tiết đối soát ↓</Text>
              )}
            </Pressable>
          );
        })}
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
  header: {
    marginBottom: tokens.spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: tokens.spacing.xs,
  },
  headerBackBtn: {
    paddingVertical: 2,
  },
  headerBackBtnText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.primary,
    fontWeight: '600',
  },
  billsShortcutBtn: {
    backgroundColor: tokens.colors.primaryLight,
    paddingVertical: 3,
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.sm,
  },
  billsShortcutBtnText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.primaryDark,
    fontWeight: '700',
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
  filterBar: {
    flexDirection: 'row',
    gap: tokens.spacing.xs,
    marginBottom: tokens.spacing.md,
  },
  filterChip: {
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  filterChipActive: {
    backgroundColor: tokens.colors.primary,
    borderColor: tokens.colors.primary,
  },
  filterChipText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: tokens.colors.surface,
    fontWeight: '700',
  },
  stateBox: {
    backgroundColor: tokens.colors.surface,
    padding: tokens.spacing.xl,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginTop: tokens.spacing.md,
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
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginBottom: tokens.spacing.sm,
  },
  cardExpanded: {
    borderColor: tokens.colors.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  manualReconciliationNotice: {
    backgroundColor: tokens.colors.warningBg,
    borderColor: tokens.colors.warning,
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
  },
  manualReconciliationTitle: {
    color: tokens.colors.warning,
    fontSize: tokens.typography.small,
    fontWeight: '700',
    marginBottom: 2,
  },
  manualReconciliationText: {
    color: tokens.colors.textPrimary,
    fontSize: tokens.typography.small,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  typeContainer: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  type: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  method: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 3,
    borderRadius: tokens.radius.pill,
  },
  badgeSuccess: {
    backgroundColor: tokens.colors.successBg,
  },
  badgeWarning: {
    backgroundColor: tokens.colors.warningBg,
  },
  badgeDanger: {
    backgroundColor: tokens.colors.dangerBg,
  },
  status: {
    fontSize: tokens.typography.small,
    fontWeight: '700',
  },
  statusSuccess: {
    color: tokens.colors.success,
  },
  statusWarning: {
    color: tokens.colors.warning,
  },
  statusDanger: {
    color: tokens.colors.danger,
  },
  divider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.sm,
  },
  dividerLight: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.xs,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  amountLabel: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  amount: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  infoLabel: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
  },
  infoValue: {
    fontSize: tokens.typography.small,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
  desc: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    fontStyle: 'italic',
    marginTop: 4,
  },
  expandedSection: {
    marginTop: tokens.spacing.xs,
    paddingTop: tokens.spacing.xs,
    gap: 2,
  },
  expandedTitle: {
    fontSize: tokens.typography.small,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
    marginBottom: 2,
  },
  tapToExpandHint: {
    fontSize: 11,
    color: tokens.colors.primary,
    marginTop: tokens.spacing.xs,
    textAlign: 'right',
  },
});
