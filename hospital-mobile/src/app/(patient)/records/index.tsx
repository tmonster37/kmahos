import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { profilesApi, ProfilesApi } from '@/features/profiles/profiles.api';
import { PatientProfile } from '@/features/profiles/profiles.types';
import { RecordSummaryCard } from '@/features/records/components/RecordSummaryCard';
import { recordsApi, RecordsApi } from '@/features/records/records.api';
import { MedicalRecord } from '@/features/records/records.types';
import { ApiClientError } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';

export interface MedicalRecordsListScreenProps {
  profilesService?: ProfilesApi;
  recordsService?: RecordsApi;
  initialProfileId?: string;
}

function formatRelationship(rel?: string | null): string {
  if (!rel) return 'Bản thân';
  const upper = rel.toUpperCase().trim();
  switch (upper) {
    case 'SELF':
      return 'Bản thân';
    case 'SPOUSE':
      return 'Vợ / Chồng';
    case 'CHILD':
      return 'Con cái';
    case 'PARENT':
      return 'Bố / Mẹ';
    case 'SIBLING':
      return 'Anh / Chị / Em';
    default:
      return rel;
  }
}

export default function MedicalRecordsListScreen({
  profilesService = profilesApi,
  recordsService = recordsApi,
  initialProfileId,
}: MedicalRecordsListScreenProps) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeProfileIdRef = useRef<string>('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadRecordsForProfile = useCallback(
    async (profileId: string) => {
      if (!profileId) {
        setRecords([]);
        setLoading(false);
        return;
      }

      activeProfileIdRef.current = profileId;
      setLoading(true);
      setErrorMessage(null);
      // Xóa records cũ ngay khi đổi người để tránh hiển thị nhầm lẫn giữa 2 hồ sơ
      setRecords([]);

      try {
        const list = await recordsService.listRecordsForProfile(profileId);
        // Nếu người dùng đã chuyển sang hồ sơ khác trong lúc chờ kết quả, bỏ qua dữ liệu cũ
        if (activeProfileIdRef.current !== profileId || !isMountedRef.current) {
          return;
        }
        setRecords(list);
      } catch (err) {
        if (activeProfileIdRef.current !== profileId || !isMountedRef.current) {
          return;
        }
        setRecords([]);
        if (err instanceof ApiClientError && (err.status === 403 || err.status === 404)) {
          setErrorMessage('Bạn không có quyền truy cập hoặc hồ sơ bệnh án không tồn tại.');
        } else {
          setErrorMessage(
            err instanceof Error && err.message
              ? err.message
              : 'Không thể tải lịch sử bệnh án.'
          );
        }
      } finally {
        if (activeProfileIdRef.current === profileId && isMountedRef.current) {
          setLoading(false);
        }
      }
    },
    [recordsService]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const ownedProfiles = await profilesService.listMyProfiles();
        if (!active) return;
        setProfiles(ownedProfiles);

        if (ownedProfiles.length > 0) {
          const targetId =
            initialProfileId && ownedProfiles.some((p) => p.patientProfileId === initialProfileId)
              ? initialProfileId
              : ownedProfiles[0].patientProfileId;

          setSelectedProfileId(targetId);
          await loadRecordsForProfile(targetId);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : 'Không thể tải danh sách hồ sơ bệnh nhân.'
        );
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [profilesService, loadRecordsForProfile, initialProfileId]);

  const handleSelectProfile = (profileId: string) => {
    if (selectedProfileId === profileId) return;
    setSelectedProfileId(profileId);
    void loadRecordsForProfile(profileId);
  };

  const selectedProfile = profiles.find((p) => p.patientProfileId === selectedProfileId);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="records-list-screen"
    >
      <View style={styles.header}>
        <Text style={styles.title}>Hồ sơ bệnh án điện tử</Text>
        <Text style={styles.subtitle}>
          Tra cứu kết quả khám ngoại trú, chẩn đoán và đơn thuốc theo người bệnh
        </Text>
      </View>

      {/* Bộ chọn hồ sơ bệnh nhân */}
      <View style={styles.profileSection}>
        <Text style={styles.sectionLabel}>Chọn thành viên gia đình:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.profileChips}>
          {profiles.map((p) => {
            const isSelected = selectedProfileId === p.patientProfileId;
            return (
              <Pressable
                key={p.patientProfileId}
                testID={`records-profile-chip-${p.patientProfileId}`}
                style={[styles.chip, isSelected && styles.chipActive]}
                onPress={() => handleSelectProfile(p.patientProfileId)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                  {p.fullName} ({formatRelationship(p.relationship)})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Thanh tóm tắt hồ sơ đang chọn */}
      {selectedProfile ? (
        <View style={styles.activeProfileBox} testID="records-active-profile-summary">
          <Text style={styles.activeProfileLabel}>Đang xem bệnh án của:</Text>
          <Text style={styles.activeProfileName}>
            👤 {selectedProfile.fullName} • {formatRelationship(selectedProfile.relationship)}
            {selectedProfile.dateOfBirth ? ` (Sinh năm ${selectedProfile.dateOfBirth.slice(0, 4)})` : ''}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.stateBox} testID="records-loading">
          <ActivityIndicator color={tokens.colors.primary} size="large" />
          <Text style={styles.stateLoadingText}>Đang tải lịch sử bệnh án...</Text>
        </View>
      ) : null}

      {!loading && errorMessage ? (
        <View style={styles.errorBox} testID="records-error">
          <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
          <Pressable
            testID="records-retry-button"
            style={styles.retryBtn}
            onPress={() => void loadRecordsForProfile(selectedProfileId)}
            accessibilityRole="button"
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !errorMessage && records.length === 0 ? (
        <View style={styles.stateBox} testID="records-empty">
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>Chưa có bệnh án</Text>
          <Text style={styles.stateText}>Chưa có dữ liệu ghi nhận bệnh án cho hồ sơ này.</Text>
        </View>
      ) : null}

      {!loading &&
        !errorMessage &&
        records.map((rec) => (
          <RecordSummaryCard
            key={rec.recordId}
            record={rec}
            onPress={(recordId) =>
              router.push(`/(patient)/records/${recordId}` as never)
            }
          />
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
  profileSection: {
    marginBottom: tokens.spacing.sm,
  },
  sectionLabel: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
    marginBottom: tokens.spacing.xs,
  },
  profileChips: {
    flexDirection: 'row',
    marginBottom: tokens.spacing.xs,
  },
  chip: {
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.pill,
    paddingVertical: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.md,
    marginRight: tokens.spacing.xs,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: tokens.colors.primaryLight,
    borderColor: tokens.colors.primary,
  },
  chipText: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
  },
  chipTextActive: {
    color: tokens.colors.primaryDark,
    fontWeight: '700',
  },
  activeProfileBox: {
    backgroundColor: tokens.colors.primaryLight,
    borderColor: tokens.colors.primaryBorder,
    borderWidth: 1,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
    marginBottom: tokens.spacing.md,
  },
  activeProfileLabel: {
    fontSize: tokens.typography.small,
    color: tokens.colors.primaryDark,
    fontWeight: '500',
  },
  activeProfileName: {
    fontSize: tokens.typography.body,
    color: tokens.colors.primaryDark,
    fontWeight: '700',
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
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center',
  },
  stateLoadingText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    marginTop: tokens.spacing.sm,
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
    minHeight: 40,
    paddingHorizontal: tokens.spacing.lg,
    backgroundColor: tokens.colors.danger,
    borderRadius: tokens.radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryBtnText: {
    color: tokens.colors.surface,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
});
