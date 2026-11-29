import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { billingApi, BillingApi } from '@/features/billing/billing.api';
import { PendingBill } from '@/features/billing/billing.types';
import { BillSummary } from '@/features/billing/components/BillSummary';
import { PaymentCheckout } from '@/features/billing/components/PaymentCheckout';
import { paymentApi, PaymentApi } from '@/features/billing/payment.api';
import { tokens } from '@/theme/tokens';

export interface BillDetailScreenProps {
  billIdOverride?: string;
  billingService?: BillingApi;
  paymentService?: PaymentApi;
}

export default function BillDetailScreen({
  billIdOverride,
  billingService = billingApi,
  paymentService = paymentApi,
}: BillDetailScreenProps) {
  const router = useRouter();
  const params = useLocalSearchParams<{ billId?: string }>();
  const billId = billIdOverride ?? params.billId ?? '';

  const [bill, setBill] = useState<PendingBill | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadBill = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await billingService.listPendingBills();
      const found = list.find((item) => item.billId === billId) ?? null;
      if (!found) {
        setErrorMessage('Không tìm thấy hóa đơn viện phí thuộc tài khoản của bạn.');
      } else {
        setBill(found);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể tải thông tin hóa đơn.'
      );
    } finally {
      setLoading(false);
    }
  }, [billId, billingService]);

  useEffect(() => {
    void loadBill();
  }, [loadBill]);

  if (loading) {
    return (
      <View style={styles.center} testID="bill-detail-loading">
        <ActivityIndicator color={tokens.colors.primary} size="large" />
        <Text style={styles.loadingText}>Đang tải chi tiết hóa đơn...</Text>
      </View>
    );
  }

  if (errorMessage || !bill) {
    return (
      <View style={styles.center} testID="bill-detail-error">
        <Text style={styles.errorText}>
          {errorMessage ?? 'Không tìm thấy hóa đơn.'}
        </Text>
        <Pressable
          testID="bill-detail-retry-button"
          style={styles.retryBtn}
          onPress={() => void loadBill()}
          accessibilityRole="button"
        >
          <Text style={styles.retryBtnText}>Thử lại</Text>
        </Pressable>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
        >
          <Text style={styles.backBtnText}>Quay lại danh sách</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="bill-detail-screen"
    >
      <View style={styles.headerRow}>
        <Pressable
          style={styles.headerBackBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Quay lại danh sách hóa đơn"
        >
          <Text style={styles.headerBackBtnText}>← Quay lại</Text>
        </Pressable>
        <Text style={styles.title}>Chi tiết hóa đơn viện phí</Text>
      </View>

      <BillSummary bill={bill} />

      <PaymentCheckout
        bill={bill}
        paymentService={paymentService}
        onNavigateToReturn={({ txnRef, orderCode }) => {
          const query = new URLSearchParams({ txnRef });
          if (orderCode != null) {
            query.set('orderCode', String(orderCode));
          }
          router.push(`/(patient)/payment/return?${query.toString()}` as never);
        }}
      />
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
    marginBottom: tokens.spacing.md,
  },
  headerBackBtn: {
    marginBottom: tokens.spacing.xs,
    alignSelf: 'flex-start',
  },
  headerBackBtnText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.primary,
    fontWeight: '600',
  },
  title: {
    fontSize: tokens.typography.title,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
    backgroundColor: tokens.colors.background,
  },
  loadingText: {
    marginTop: tokens.spacing.sm,
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.body,
    textAlign: 'center',
    marginBottom: tokens.spacing.md,
  },
  retryBtn: {
    backgroundColor: tokens.colors.primary,
    paddingVertical: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.xl,
    borderRadius: tokens.radius.sm,
    marginBottom: tokens.spacing.sm,
  },
  retryBtnText: {
    color: tokens.colors.surface,
    fontWeight: '600',
    fontSize: tokens.typography.body,
  },
  backBtn: {
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
  },
  backBtnText: {
    color: tokens.colors.textSecondary,
    fontSize: tokens.typography.caption,
  },
});
