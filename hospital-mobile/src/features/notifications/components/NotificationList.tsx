import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PatientNotification } from '../notifications.types';
import { tokens } from '@/theme/tokens';

export interface NotificationListProps {
  notifications: PatientNotification[];
  onMarkRead: (notificationId: string) => void;
  markingId?: string | null;
  onPressItem?: (item: PatientNotification) => void;
}

export function NotificationList({
  notifications,
  onMarkRead,
  markingId,
  onPressItem,
}: NotificationListProps) {
  return (
    <View testID="notification-list">
      {notifications.map((item) => (
        <Pressable
          key={item.notificationId}
          testID={`notification-item-${item.notificationId}`}
          accessibilityRole="button"
          accessibilityLabel={`Thông báo: ${item.title}`}
          onPress={() => onPressItem?.(item)}
          style={({ pressed }) => [
            styles.card,
            !item.isRead && styles.cardUnread,
            pressed && styles.cardPressed,
          ]}
        >
          <View style={styles.headerRow}>
            <Text
              style={styles.title}
              testID={`notification-title-${item.notificationId}`}
            >
              {item.title}
            </Text>
            <View
              style={[
                styles.badge,
                item.isRead ? styles.badgeRead : styles.badgeUnread,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  item.isRead ? styles.badgeReadText : styles.badgeUnreadText,
                ]}
                testID={`notification-status-${item.notificationId}`}
              >
                {item.isRead ? 'Đã đọc' : 'Chưa đọc'}
              </Text>
            </View>
          </View>

          <Text
            style={styles.content}
            testID={`notification-content-${item.notificationId}`}
          >
            {item.content}
          </Text>

          {item.createdAt ? (
            <Text
              style={styles.timestamp}
              testID={`notification-time-${item.notificationId}`}
            >
              {item.createdAt}
            </Text>
          ) : null}

          {!item.isRead ? (
            <Pressable
              testID={`mark-read-button-${item.notificationId}`}
              style={styles.markReadBtn}
              disabled={markingId === item.notificationId}
              onPress={(e) => {
                // Prevent bubbling to outer card press if event has stopPropagation
                (e as any)?.stopPropagation?.();
                onMarkRead(item.notificationId);
              }}
              accessibilityRole="button"
              accessibilityLabel="Đánh dấu thông báo đã đọc"
            >
              <Text style={styles.markReadBtnText}>Đánh dấu đã đọc</Text>
            </Pressable>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.card,
    padding: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginBottom: tokens.spacing.md,
    minHeight: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  cardUnread: {
    borderColor: tokens.colors.primary,
    backgroundColor: tokens.colors.primaryLight,
  },
  cardPressed: {
    opacity: 0.85,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: tokens.spacing.xs,
    gap: tokens.spacing.xs,
  },
  title: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    flex: 1,
  },
  badge: {
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 3,
    borderRadius: tokens.radius.pill,
  },
  badgeUnread: {
    backgroundColor: tokens.colors.primary,
  },
  badgeRead: {
    backgroundColor: tokens.colors.borderLight,
  },
  badgeText: {
    fontSize: tokens.typography.caption,
    fontWeight: '700',
  },
  badgeUnreadText: {
    color: tokens.colors.surface,
  },
  badgeReadText: {
    color: tokens.colors.textMuted,
  },
  content: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    marginBottom: tokens.spacing.xs,
    lineHeight: 18,
  },
  timestamp: {
    fontSize: 12,
    color: tokens.colors.textMuted,
    marginBottom: tokens.spacing.xs,
  },
  markReadBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    marginTop: tokens.spacing.xs,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.button,
    backgroundColor: tokens.colors.primary,
  },
  markReadBtnText: {
    color: tokens.colors.surface,
    fontSize: tokens.typography.caption,
    fontWeight: '600',
  },
});

