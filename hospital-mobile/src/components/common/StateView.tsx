import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { tokens } from '@/theme/tokens';
import { AppButton } from './AppButton';

// ------------------------------------------------------------------------------
// 1. Loading State
// ------------------------------------------------------------------------------
export interface LoadingStateProps {
  message?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function LoadingState({
  message = 'Đang tải dữ liệu...',
  testID = 'state-loading',
  style,
}: LoadingStateProps) {
  return (
    <View testID={testID} style={[styles.container, style]}>
      <ActivityIndicator size="large" color={tokens.colors.primary} />
      {message ? <Text style={styles.loadingText}>{message}</Text> : null}
    </View>
  );
}

// ------------------------------------------------------------------------------
// 2. Empty State
// ------------------------------------------------------------------------------
export interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
  actionTestID?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  icon = '📋',
  title,
  description,
  actionTitle,
  onAction,
  actionTestID,
  testID = 'state-empty',
  style,
}: EmptyStateProps) {
  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.iconCircle}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.emptyDesc}>{description}</Text> : null}
      {actionTitle && onAction ? (
        <AppButton
          title={actionTitle}
          onPress={onAction}
          testID={actionTestID}
          variant="primary"
          size="md"
          style={styles.actionButton}
        />
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------------------------
// 3. Error State
// ------------------------------------------------------------------------------
export interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
  retryTitle?: string;
  retryTestID?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function ErrorState({
  message = 'Đã có lỗi xảy ra khi tải dữ liệu.',
  onRetry,
  retryTitle = 'Thử lại',
  retryTestID = 'state-retry-button',
  testID = 'state-error',
  style,
}: ErrorStateProps) {
  return (
    <View testID={testID} style={[styles.container, styles.errorContainer, style]}>
      <View style={[styles.iconCircle, styles.errorIconCircle]}>
        <Text style={styles.iconText}>⚠️</Text>
      </View>
      <Text style={styles.errorTitle}>Không thể tải thông tin</Text>
      <Text style={styles.errorDesc}>{message}</Text>
      {onRetry ? (
        <AppButton
          title={retryTitle}
          onPress={onRetry}
          testID={retryTestID}
          variant="outline"
          size="sm"
          style={styles.retryButton}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
  },
  errorContainer: {
    backgroundColor: tokens.colors.dangerBg,
    borderRadius: tokens.radius.card,
    borderWidth: 1,
    borderColor: tokens.colors.dangerBorder,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: tokens.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: tokens.spacing.md,
  },
  errorIconCircle: {
    backgroundColor: '#FEE2E2',
  },
  iconText: {
    fontSize: 26,
  },
  loadingText: {
    marginTop: tokens.spacing.md,
    fontSize: tokens.typography.body,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
  },
  emptyTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
    textAlign: 'center',
    marginBottom: tokens.spacing.xs,
  },
  emptyDesc: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: tokens.spacing.lg,
  },
  actionButton: {
    minWidth: 160,
  },
  errorTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.danger,
    textAlign: 'center',
    marginBottom: tokens.spacing.xs,
  },
  errorDesc: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center',
    marginBottom: tokens.spacing.md,
  },
  retryButton: {
    minWidth: 120,
  },
});

