import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatServerVnd, isBillPayable, PendingBill } from '../billing.types';
import { tokens } from '@/theme/tokens';

export interface BillSummaryProps {
  bill: PendingBill;
  onSelect?: (billId: string) => void;
}

function formatCategory(cat?: string): string {
  if (!cat) return 'Viện phí';
  switch (cat.toUpperCase()) {
    case 'EXAM':
      return 'Khám bệnh';
    case 'TEST':
      return 'Cận lâm sàng & Xét nghiệm';
    case 'PRESCRIPTION':
      return 'Thuốc & Vật tư y tế';
    default:
      return cat;
  }
}

export function BillSummary({ bill, onSelect }: BillSummaryProps) {
  const isUnreconciled =
    bill.reconciliationStatus === 'UNRECONCILED' || bill.totalAmount === null;
  const payable = isBillPayable(bill);

  return (
    <View style={styles.card} testID={`bill-summary-${bill.billId}`}>
      {/* Header Hóa đơn */}
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            Hóa đơn {bill.category} — {bill.bookingCode}
          </Text>
          <Text style={styles.categorySub}>Danh mục: {formatCategory(bill.category)}</Text>
        </View>
        <View
          style={[
            styles.badge,
            isUnreconciled
              ? styles.badgeWarning
              : bill.status === 'PAID'
                ? styles.badgeSuccess
                : styles.badgePrimary,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              isUnreconciled
                ? styles.badgeWarningText
                : bill.status === 'PAID'
                  ? styles.badgeSuccessText
                  : styles.badgePrimaryText,
            ]}
            testID={`bill-status-${bill.billId}`}
          >
            {isUnreconciled ? 'UNRECONCILED' : bill.status}
          </Text>
        </View>
      </View>

      {/* Thông tin định danh: Mã hóa đơn, Người khám, Ngày tạo */}
      <View style={styles.metaBox}>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Mã hóa đơn:</Text>
          <Text style={styles.metaValue} testID={`bill-id-${bill.billId}`}>
            {bill.billId}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>👤 Người khám:</Text>
          <Text style={styles.metaValue} testID={`bill-patient-${bill.billId}`}>
            {bill.patientName && bill.patientName.trim() ? bill.patientName : 'Chưa có dữ liệu'}
          </Text>
        </View>

        {bill.departmentName ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>🏥 Chuyên khoa:</Text>
            <Text style={styles.metaValue} testID={`bill-dept-${bill.billId}`}>
              {bill.departmentName}
            </Text>
          </View>
        ) : null}

        {bill.doctorName ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>👨‍⚕️ Bác sĩ:</Text>
            <Text style={styles.metaValue} testID={`bill-doc-${bill.billId}`}>
              {bill.doctorName}
            </Text>
          </View>
        ) : null}

        {bill.createdAt ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>📅 Ngày tạo:</Text>
            <Text style={styles.metaValue} testID={`bill-created-${bill.billId}`}>
              {bill.createdAt}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.divider} />

      {/* Danh sách các khoản chi phí */}
      <Text style={styles.itemsHeader}>Chi tiết các khoản mục:</Text>
      {bill.items.map((item) => (
        <View
          key={item.itemId}
          style={styles.itemRow}
          testID={`bill-item-${bill.billId}-${item.itemId}`}
        >
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>
              • {item.name}
            </Text>
            <Text style={styles.itemQty}>
              Số lượng: {item.quantity} × {formatServerVnd(item.unitPrice)}
            </Text>
          </View>
          <Text style={styles.itemPrice}>{formatServerVnd(item.totalPrice)}</Text>
        </View>
      ))}

      <View style={styles.divider} />

      {/* Footer: Tổng tiền & Nút thanh toán */}
      <View style={styles.footerRow}>
        {isUnreconciled ? (
          <View style={styles.unreconciledContainer}>
            <Text
              style={styles.unreconciledNotice}
              testID={`bill-unreconciled-notice-${bill.billId}`}
            >
              Đang đối soát; chưa thể thanh toán
            </Text>
            <Text style={styles.unreconciledSub}>
              Khoản viện phí đang được phòng tài chính bệnh viện đối soát. Vui lòng thanh toán sau khi có số dư chính thức.
            </Text>
          </View>
        ) : (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Số dư cần thanh toán:</Text>
            <Text style={styles.totalAmount} testID={`bill-total-${bill.billId}`}>
              {formatServerVnd(bill.totalAmount)}
            </Text>
          </View>
        )}

        {onSelect ? (
          <Pressable
            testID={`bill-checkout-action-${bill.billId}`}
            style={[styles.actionBtn, !payable && styles.actionBtnDisabled]}
            disabled={!payable}
            onPress={() => {
              if (payable) {
                onSelect(bill.billId);
              }
            }}
            accessibilityRole="button"
            accessibilityState={{ disabled: !payable }}
            accessibilityLabel={`Thanh toán hóa đơn ${bill.bookingCode}`}
          >
            <Text style={styles.actionBtnText}>
              {payable ? 'Thanh toán' : 'Không thể thanh toán'}
            </Text>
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
    marginBottom: tokens.spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: tokens.spacing.xs,
    gap: tokens.spacing.xs,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  categorySub: {
    fontSize: tokens.typography.small,
    color: tokens.colors.primaryDark,
    fontWeight: '500',
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 3,
    borderRadius: tokens.radius.pill,
  },
  badgePrimary: {
    backgroundColor: tokens.colors.primaryLight,
  },
  badgeWarning: {
    backgroundColor: tokens.colors.warningBg,
  },
  badgeSuccess: {
    backgroundColor: tokens.colors.successBg,
  },
  badgeText: {
    fontSize: tokens.typography.caption,
    fontWeight: '700',
  },
  badgePrimaryText: {
    color: tokens.colors.primaryDark,
  },
  badgeWarningText: {
    color: tokens.colors.warning,
  },
  badgeSuccessText: {
    color: tokens.colors.success,
  },
  metaBox: {
    backgroundColor: tokens.colors.hoverBg,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.sm,
    marginVertical: tokens.spacing.xs,
    gap: 3,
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
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.sm,
  },
  itemsHeader: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
    marginBottom: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  itemInfo: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  itemName: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textPrimary,
  },
  itemQty: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: tokens.typography.body,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
  footerRow: {
    marginTop: tokens.spacing.xs,
  },
  unreconciledContainer: {
    marginBottom: tokens.spacing.sm,
  },
  unreconciledNotice: {
    color: tokens.colors.warning,
    fontWeight: '700',
    fontSize: tokens.typography.body,
  },
  unreconciledSub: {
    color: tokens.colors.textSecondary,
    fontSize: tokens.typography.small,
    marginTop: 2,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: tokens.spacing.sm,
  },
  totalLabel: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '800',
    color: tokens.colors.primaryDark,
  },
  actionBtn: {
    minHeight: 44,
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.lg,
  },
  actionBtnDisabled: {
    backgroundColor: tokens.colors.border,
    opacity: 0.6,
  },
  actionBtnText: {
    color: tokens.colors.surface,
    fontWeight: '700',
    fontSize: tokens.typography.body,
  },
});
