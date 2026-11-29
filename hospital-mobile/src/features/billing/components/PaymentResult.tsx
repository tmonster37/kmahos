import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatServerVnd, Transaction } from '../billing.types';
import { tokens } from '@/theme/tokens';

export interface PaymentResultProps {
  transaction: Transaction | null;
  /** Return URL hint only; the displayed lifecycle state always comes from the server transaction. */
  providerCancelled?: boolean;
  errorMessage?: string | null;
  onRefreshStatus: () => void;
  refreshing?: boolean;
  onNavigateToBills?: () => void;
  onNavigateToHistory?: () => void;
}

export function PaymentResult({
  transaction,
  errorMessage,
  onRefreshStatus,
  refreshing = false,
  onNavigateToBills,
  onNavigateToHistory,
}: PaymentResultProps) {
  if (errorMessage) {
    return (
      <View style={styles.card} testID="payment-result-error">
        <Text style={styles.errorHeading}>Không thể xác nhận giao dịch</Text>
        <Text style={styles.errorText}>{errorMessage}</Text>
        <Pressable
          testID="payment-refresh-status-button"
          style={[styles.refreshBtn, refreshing && styles.refreshBtnDisabled]}
          disabled={refreshing}
          onPress={onRefreshStatus}
          accessibilityRole="button"
          accessibilityState={{ disabled: refreshing }}
        >
          {refreshing ? (
            <ActivityIndicator color={tokens.colors.surface} size="small" />
          ) : (
            <Text style={styles.refreshBtnText}>Kiểm tra lại trạng thái</Text>
          )}
        </Pressable>

        {onNavigateToBills ? (
          <Pressable
            testID="payment-view-bills-button"
            style={styles.secondaryActionBtn}
            onPress={onNavigateToBills}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryActionBtnText}>Quay lại danh sách hóa đơn</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const serverStatus = transaction?.status ?? 'PENDING';
  const isServerConfirmedSuccess = serverStatus === 'SUCCESS';
  const isServerConfirmedCancellation = serverStatus === 'CANCELLED';

  const statusHeadline = isServerConfirmedSuccess
    ? 'Đã thanh toán'
    : isServerConfirmedCancellation
      ? 'Giao dịch đã hủy'
      : serverStatus === 'FAILED'
        ? 'Giao dịch không thành công'
        : 'Đang chờ xác nhận từ hệ thống';

  return (
    <View style={styles.card} testID="payment-result-card">
      {/* Icon & Tiêu đề trạng thái */}
      <View style={styles.statusHeader}>
        <Text style={styles.statusIcon}>
          {isServerConfirmedSuccess ? '✅' : isServerConfirmedCancellation ? '↩️' : serverStatus === 'FAILED' ? '❌' : '⏳'}
        </Text>
        <Text style={styles.statusHeadline} testID="payment-result-headline">
          {statusHeadline}
        </Text>
      </View>

      {transaction?.manualReconciliationRequired ? (
        <View style={styles.manualReconciliationNotice} testID="payment-manual-reconciliation-warning">
          <Text style={styles.manualReconciliationTitle}>Cần đối soát thủ công</Text>
          <Text style={styles.manualReconciliationText}>
            Hệ thống đã ghi nhận giao dịch này nhưng chưa thể xác minh hoặc đóng an toàn một giao dịch liên quan. Vui lòng liên hệ quầy thu ngân và không thanh toán lại hóa đơn này.
          </Text>
        </View>
      ) : null}

      <View style={styles.metaBox}>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Trạng thái hệ thống:</Text>
          <Text style={styles.metaValue} testID="payment-result-server-status">
            Trạng thái máy chủ: {serverStatus}
          </Text>
        </View>

        {transaction ? (
          <>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Số tiền giao dịch:</Text>
              <Text style={styles.metaAmount} testID="payment-result-amount">
                Số tiền giao dịch: {formatServerVnd(transaction.amount)}
              </Text>
            </View>

            {transaction.transactionId ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Mã giao dịch:</Text>
                <Text style={styles.metaValue} testID="payment-result-txn-id">
                  {transaction.transactionId}
                </Text>
              </View>
            ) : null}

            {transaction.orderCode ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Mã đơn hàng PayOS:</Text>
                <Text style={styles.metaValue} testID="payment-result-ordercode">
                  #{transaction.orderCode}
                </Text>
              </View>
            ) : null}

            {transaction.paymentMethod ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Phương thức:</Text>
                <Text style={styles.metaValue} testID="payment-result-method">
                  {transaction.paymentMethod}
                </Text>
              </View>
            ) : null}

            {transaction.createdAt ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Thời gian:</Text>
                <Text style={styles.metaValue}>{transaction.createdAt}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </View>

      {/* Hành động làm mới trạng thái nếu chưa thành công */}
      {!isServerConfirmedSuccess ? (
        <Pressable
          testID="payment-refresh-status-button"
          style={[styles.refreshBtn, refreshing && styles.refreshBtnDisabled]}
          disabled={refreshing}
          onPress={onRefreshStatus}
          accessibilityRole="button"
          accessibilityState={{ disabled: refreshing }}
        >
          {refreshing ? (
            <ActivityIndicator color={tokens.colors.surface} size="small" />
          ) : (
            <Text style={styles.refreshBtnText}>Làm mới trạng thái từ máy chủ</Text>
          )}
        </Pressable>
      ) : null}

      {/* Hành động xem lại hóa đơn hoặc xem lịch sử giao dịch */}
      <View style={styles.navActionsRow}>
        {onNavigateToBills ? (
          <Pressable
            testID="payment-view-bills-button"
            style={styles.secondaryActionBtn}
            onPress={onNavigateToBills}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryActionBtnText}>Xem danh sách hóa đơn</Text>
          </Pressable>
        ) : null}

        {onNavigateToHistory ? (
          <Pressable
            testID="payment-view-history-button"
            style={styles.secondaryActionBtn}
            onPress={onNavigateToHistory}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryActionBtnText}>Lịch sử giao dịch</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  statusHeader: {
    alignItems: 'center',
    marginBottom: tokens.spacing.md,
  },
  manualReconciliationNotice: {
    backgroundColor: tokens.colors.warningBg,
    borderColor: tokens.colors.warning,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  manualReconciliationTitle: {
    color: tokens.colors.warning,
    fontSize: tokens.typography.body,
    fontWeight: '700',
    marginBottom: tokens.spacing.xs,
  },
  manualReconciliationText: {
    color: tokens.colors.textPrimary,
    fontSize: tokens.typography.caption,
    lineHeight: 18,
  },
  statusIcon: {
    fontSize: 44,
    marginBottom: tokens.spacing.xs,
  },
  statusHeadline: {
    fontSize: tokens.typography.title,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
    textAlign: 'center',
  },
  metaBox: {
    backgroundColor: tokens.colors.hoverBg,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.lg,
    gap: tokens.spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  metaValue: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
    fontWeight: '600',
  },
  metaAmount: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  meta: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textPrimary,
    marginBottom: 4,
  },
  errorHeading: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.danger,
    marginBottom: tokens.spacing.xs,
  },
  errorText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    marginBottom: tokens.spacing.md,
  },
  refreshBtn: {
    minHeight: 44,
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.lg,
    marginBottom: tokens.spacing.sm,
  },
  refreshBtnDisabled: {
    opacity: 0.6,
  },
  refreshBtnText: {
    color: tokens.colors.surface,
    fontWeight: '700',
    fontSize: tokens.typography.body,
  },
  navActionsRow: {
    gap: tokens.spacing.xs,
    marginTop: tokens.spacing.xs,
  },
  secondaryActionBtn: {
    minHeight: 44,
    backgroundColor: tokens.colors.hoverBg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.lg,
  },
  secondaryActionBtnText: {
    color: tokens.colors.textPrimary,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
});
