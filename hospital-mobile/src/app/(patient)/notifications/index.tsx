import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenBackButton } from '@/components/common/ScreenBackButton';
import { NotificationList } from '@/features/notifications/components/NotificationList';
import {
  notificationsApi,
  NotificationsApi,
} from '@/features/notifications/notifications.api';
import { PatientNotification } from '@/features/notifications/notifications.types';
import { resolveSafeNotificationRoute } from '@/features/notifications/push-registration';
import { tokens } from '@/theme/tokens';

export interface NotificationsInboxScreenProps {
  service?: NotificationsApi;
}

export default function NotificationsInboxScreen({
  service = notificationsApi,
}: NotificationsInboxScreenProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await service.listNotifications();
      setNotifications(list);
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể tải danh sách thông báo.'
      );
    } finally {
      setLoading(false);
    }
  }, [service]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkOneRead = async (notificationId: string) => {
    setMarkingId(notificationId);
    setErrorMessage(null);
    try {
      await service.markNotificationRead(notificationId);
      await loadNotifications();
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể đánh dấu thông báo đã đọc.'
      );
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    setErrorMessage(null);
    try {
      await service.markAllNotificationsRead();
      await loadNotifications();
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể đánh dấu tất cả thông báo đã đọc.'
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemPress = (item: PatientNotification) => {
    if (!item.isRead) {
      void handleMarkOneRead(item.notificationId);
    }

    let targetRoute = '/(patient)/notifications';
    const rawTarget = (item as any).targetUrl || (item as any).deepLink;
    if (rawTarget) {
      targetRoute = resolveSafeNotificationRoute(rawTarget);
    } else {
      const type = (item.type || '').toUpperCase();
      switch (type) {
        case 'APPOINTMENT':
        case 'BOOKING':
        case 'REMINDER':
        case 'QUEUE':
        case 'QUEUE_ALERT':
          targetRoute = '/(patient)/appointments';
          break;
        case 'RECORD':
        case 'EXAM':
        case 'EXAMINATION_START':
        case 'TEST':
        case 'PRESCRIPTION':
          targetRoute = '/(patient)/records';
          break;
        case 'BILL':
        case 'PAYMENT':
        case 'INVOICE':
          targetRoute = '/(patient)/bills';
          break;
        case 'PROFILE':
          targetRoute = '/(patient)/profiles';
          break;
        default:
          targetRoute = '/(patient)/notifications';
          break;
      }
    }

    if (targetRoute && targetRoute !== '/(patient)/notifications') {
      router.push(targetRoute as any);
    }
  };

  const hasUnread = notifications.some((item) => !item.isRead);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="notifications-inbox-screen"
    >
      <ScreenBackButton fallbackHref="/(patient)" />
      <View style={styles.headerRow}>
        <Text style={styles.title}>Hộp thư thông báo</Text>
        {hasUnread ? (
          <Pressable
            testID="mark-all-notifications-read-button"
            style={styles.markAllBtn}
            disabled={markingAll}
            onPress={() => void handleMarkAllRead()}
          >
            <Text style={styles.markAllBtnText}>Đọc tất cả</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox} testID="notifications-loading">
          <ActivityIndicator color={tokens.colors.primary} />
        </View>
      ) : null}

      {!loading && errorMessage ? (
        <View style={styles.errorBox} testID="notifications-error">
          <Text style={styles.errorText}>{errorMessage}</Text>
          <Pressable
            testID="notifications-retry-button"
            style={styles.retryBtn}
            onPress={() => void loadNotifications()}
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !errorMessage && notifications.length === 0 ? (
        <View style={styles.emptyBox} testID="notifications-empty">
          <Text style={styles.emptyText}>Hiện chưa có thông báo nào.</Text>
        </View>
      ) : null}

      {!loading && notifications.length > 0 ? (
        <NotificationList
          notifications={notifications}
          onMarkRead={(id) => void handleMarkOneRead(id)}
          markingId={markingId}
          onPressItem={handleItemPress}
        />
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
  title: {
    fontSize: tokens.typography.title,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  markAllBtn: {
    backgroundColor: tokens.colors.primary,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
  },
  markAllBtnText: {
    color: tokens.colors.surface,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
  centerBox: {
    paddingVertical: tokens.spacing.xl,
    alignItems: 'center',
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  errorText: {
    color: tokens.colors.danger,
    marginBottom: tokens.spacing.sm,
  },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: tokens.colors.surface,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
  },
  retryBtnText: {
    color: tokens.colors.danger,
    fontWeight: '600',
  },
  emptyBox: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  emptyText: {
    color: tokens.colors.textSecondary,
  },
});

