import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Transaction } from '@/features/billing/billing.types';
import { PaymentResult } from '@/features/billing/components/PaymentResult';
import {
  parsePaymentReturnParams,
  paymentApi,
  PaymentApi,
} from '@/features/billing/payment.api';
import { ApiClientError } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';

export interface PaymentReturnScreenProps {
  paramsOverride?: Record<string, string | string[] | undefined>;
  service?: PaymentApi;
}

export default function PaymentReturnScreen({
  paramsOverride,
  service = paymentApi,
}: PaymentReturnScreenProps) {
  const router = useRouter();
  const routerParams = useLocalSearchParams<Record<string, string | string[]>>();
  const parsed = parsePaymentReturnParams(paramsOverride ?? routerParams);

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightCheckRef = useRef(false);

  const verifyWithBackend = useCallback(async () => {
    if (inFlightCheckRef.current) {
      return;
    }
    inFlightCheckRef.current = true;
    setLoading(true);
    setErrorMessage(null);

    if (!parsed.txnRef && !parsed.orderCode) {
      setErrorMessage('Thiếu mã tham chiếu giao dịch để kiểm tra trạng thái.');
      setLoading(false);
      inFlightCheckRef.current = false;
      return;
    }

    try {
      let currentTxn: Transaction | null = null;
      if (parsed.orderCode != null) {
        currentTxn = await service.syncPayOS(parsed.orderCode);
      }
      if (parsed.txnRef && (!currentTxn || currentTxn.status !== 'SUCCESS')) {
        currentTxn = await service.checkPaymentStatus(parsed.txnRef);
      }
      setTransaction(currentTxn);
    } catch (err) {
      setTransaction(null);
      if (err instanceof ApiClientError && (err.status === 403 || err.status === 404)) {
        setErrorMessage('Bạn không có quyền truy cập giao dịch này hoặc giao dịch không tồn tại.');
      } else {
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : 'Không thể xác minh trạng thái thanh toán từ máy chủ.'
        );
      }
    } finally {
      setLoading(false);
      inFlightCheckRef.current = false;
    }
  }, [parsed.orderCode, parsed.txnRef, service]);

  useEffect(() => {
    void verifyWithBackend();
  }, [verifyWithBackend]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="payment-return-screen"
    >
      <View style={styles.header}>
        <Text style={styles.title}>Kết quả thanh toán viện phí</Text>
        <Text style={styles.subtitle}>
          Thông tin xác nhận giao dịch qua cổng thanh toán trực tuyến
        </Text>
      </View>

      {loading ? (
        <View style={styles.center} testID="payment-return-loading">
          <ActivityIndicator color={tokens.colors.primary} size="large" />
          <Text style={styles.loadingText} testID="payment-verifying-text">
            Đang xác minh giao dịch với hệ thống...
          </Text>
        </View>
      ) : (
        <PaymentResult
          transaction={transaction}
          providerCancelled={parsed.providerCancelled}
          errorMessage={errorMessage}
          onRefreshStatus={() => void verifyWithBackend()}
          refreshing={loading}
          onNavigateToBills={() => router.replace('/(patient)/bills' as never)}
          onNavigateToHistory={() => router.push('/(patient)/transactions' as never)}
        />
      )}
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
  center: {
    paddingVertical: tokens.spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  loadingText: {
    marginTop: tokens.spacing.md,
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
  },
});
