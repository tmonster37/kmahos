import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenBackButton } from '@/components/common/ScreenBackButton';
import { useSafeFocusEffect } from '@/lib/navigation/use-safe-focus-effect';
import { ProfileCard } from '@/features/profiles/components/ProfileCard';
import { profilesApi, ProfilesApi } from '@/features/profiles/profiles.api';
import { PatientProfile } from '@/features/profiles/profiles.types';
import { tokens } from '@/theme/tokens';

export interface ProfilesListScreenProps {
  api?: ProfilesApi;
}

export default function ProfilesListScreen({ api = profilesApi }: ProfilesListScreenProps) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await api.listMyProfiles();
      setProfiles(list);
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message ? err.message : 'Không thể tải danh sách hồ sơ.'
      );
    } finally {
      setLoading(false);
    }
  }, [api]);

  useSafeFocusEffect(loadProfiles);

  const handleConfirmDelete = async (profileId: string) => {
    setErrorMessage(null);
    try {
      await api.deleteProfile(profileId);
      setConfirmDeleteId(null);
      await loadProfiles();
    } catch (err) {
      setConfirmDeleteId(null);
      setErrorMessage(
        err instanceof Error && err.message ? err.message : 'Không thể xóa hồ sơ bệnh nhân.'
      );
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="profiles-list-screen"
    >
      <ScreenBackButton fallbackHref="/(patient)/account" />
      <View style={styles.header}>
        <Text style={styles.title}>Hồ sơ gia đình</Text>
        <Text style={styles.subtitle}>
          Quản lý thông tin khám bệnh cho bản thân và người thân trong gia đình
        </Text>
      </View>

      {/* Nổi bật hành động Thêm hồ sơ */}
      <Pressable
        testID="profiles-create-button"
        style={styles.createBannerBtn}
        onPress={() => router.push('/(patient)/profiles/create' as never)}
        accessibilityRole="button"
        accessibilityLabel="Thêm hồ sơ người bệnh mới"
      >
        <View style={styles.createIconCircle}>
          <Text style={styles.createIconText}>＋</Text>
        </View>
        <View style={styles.createTextContainer}>
          <Text style={styles.createTitle}>Thêm hồ sơ bệnh nhân mới</Text>
          <Text style={styles.createDescription}>
            Thêm người thân để dễ dàng đặt lịch và theo dõi bệnh án
          </Text>
        </View>
      </Pressable>

      {loading ? (
        <View style={styles.stateBox} testID="profiles-loading">
          <ActivityIndicator color={tokens.colors.primary} size="large" />
          <Text style={styles.stateText}>Đang tải danh sách hồ sơ...</Text>
        </View>
      ) : null}

      {errorMessage ? (
        <View style={styles.errorBox} testID="profiles-error">
          <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
          <Pressable
            testID="profiles-retry-button"
            style={styles.retryBtn}
            onPress={() => void loadProfiles()}
            accessibilityRole="button"
          >
            <Text style={styles.retryText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !errorMessage && profiles.length === 0 ? (
        <View style={styles.stateBox} testID="profiles-empty">
          <Text style={styles.emptyIcon}>📂</Text>
          <Text style={styles.emptyTitle}>Chưa có hồ sơ bệnh nhân nào</Text>
          <Text style={styles.stateText}>
            Quý khách hãy tạo hồ sơ cho bản thân hoặc người thân để bắt đầu đặt khám trực tuyến.
          </Text>
        </View>
      ) : null}

      {!loading &&
        profiles.map((profile) => (
          <View key={profile.patientProfileId}>
            <ProfileCard
              profile={profile}
              onEdit={(item) =>
                router.push(`/(patient)/profiles/${item.patientProfileId}` as never)
              }
              onDelete={(item) => setConfirmDeleteId(item.patientProfileId)}
            />
            {confirmDeleteId === profile.patientProfileId ? (
              <View
                style={styles.confirmBox}
                testID={`profile-confirm-delete-${profile.patientProfileId}`}
              >
                <Text style={styles.confirmTitle}>⚠️ Xác nhận xóa hồ sơ</Text>
                <Text style={styles.confirmText}>
                  Bạn có chắc chắn muốn xóa hồ sơ &quot;{profile.fullName}&quot;? Thao tác này không thể hoàn tác.
                </Text>
                <View style={styles.confirmActions}>
                  <Pressable
                    testID={`profile-confirm-yes-${profile.patientProfileId}`}
                    style={styles.confirmDangerBtn}
                    onPress={() => void handleConfirmDelete(profile.patientProfileId)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.confirmDangerText}>Xác nhận xóa</Text>
                  </Pressable>
                  <Pressable
                    testID={`profile-confirm-no-${profile.patientProfileId}`}
                    style={styles.confirmCancelBtn}
                    onPress={() => setConfirmDeleteId(null)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.confirmCancelText}>Hủy</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ))}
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
  createBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: tokens.colors.primary,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.lg,
    minHeight: 56,
    shadowColor: tokens.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  createIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: tokens.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: tokens.spacing.md,
  },
  createIconText: {
    fontSize: 20,
    color: tokens.colors.surface,
    fontWeight: '700',
    lineHeight: 22,
  },
  createTextContainer: {
    flex: 1,
  },
  createTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  createDescription: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    marginTop: 2,
  },
  stateBox: {
    backgroundColor: tokens.colors.surface,
    padding: tokens.spacing.xl,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.colors.border,
    marginVertical: tokens.spacing.md,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: tokens.spacing.sm,
  },
  emptyTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.xs,
  },
  stateText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center',
    marginTop: tokens.spacing.xs,
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.dangerBorder,
    borderWidth: 1,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    marginBottom: tokens.spacing.md,
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    marginBottom: tokens.spacing.sm,
  },
  retryBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: tokens.spacing.lg,
    backgroundColor: tokens.colors.danger,
    borderRadius: tokens.radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryText: {
    color: tokens.colors.surface,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
  confirmBox: {
    backgroundColor: tokens.colors.surface,
    borderWidth: 1.5,
    borderColor: tokens.colors.danger,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
  },
  confirmTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.danger,
    marginBottom: 4,
  },
  confirmText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.md,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  confirmDangerBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: tokens.colors.danger,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDangerText: {
    color: tokens.colors.surface,
    fontWeight: '700',
    fontSize: tokens.typography.caption,
  },
  confirmCancelBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: tokens.colors.hoverBg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelText: {
    color: tokens.colors.textPrimary,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
});
