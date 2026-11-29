import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { PatientProfile } from '../profiles.types';

export interface ProfileCardProps {
  profile: PatientProfile;
  onEdit?: (profile: PatientProfile) => void;
  onDelete?: (profile: PatientProfile) => void;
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

function formatGender(gender?: string | null): string {
  if (!gender) return 'Chưa có dữ liệu';
  if (gender === 'MALE') return 'Nam';
  if (gender === 'FEMALE') return 'Nữ';
  if (gender === 'OTHER') return 'Khác';
  return gender;
}

export function ProfileCard({ profile, onEdit, onDelete }: ProfileCardProps) {
  const initial = profile.fullName ? profile.fullName.trim().charAt(0).toUpperCase() : 'P';

  return (
    <View style={styles.card} testID={`profile-card-${profile.patientProfileId}`}>
      <View style={styles.headerRow}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitial}>{initial}</Text>
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.name}>{profile.fullName}</Text>
          <View style={styles.badgeRow}>
            <Text style={styles.badge} testID={`profile-relationship-${profile.patientProfileId}`}>
              {formatRelationship(profile.relationship)}
            </Text>
            {profile.isLinked ? (
              <Text style={styles.linkedBadge}>Đã liên kết BHYT</Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.infoGrid}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>📅 Ngày sinh:</Text>
          <Text style={styles.infoValue}>{profile.dateOfBirth || 'Chưa có dữ liệu'}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>⚧ Giới tính:</Text>
          <Text style={styles.infoValue}>{formatGender(profile.gender)}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>📞 Số điện thoại:</Text>
          <Text style={styles.infoValue}>{profile.phoneNumber || 'Chưa có dữ liệu'}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>🪪 CCCD / CMND:</Text>
          <Text style={styles.infoValue}>{profile.identityNumber || 'Chưa có dữ liệu'}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>🏥 Số thẻ BHYT:</Text>
          <Text style={styles.infoValue}>{profile.healthInsuranceNumber || 'Chưa có dữ liệu'}</Text>
        </View>

        {profile.streetAddress ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>📍 Địa chỉ:</Text>
            <Text style={styles.infoValue}>{profile.streetAddress}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        {onEdit ? (
          <Pressable
            testID={`profile-edit-${profile.patientProfileId}`}
            accessibilityRole="button"
            accessibilityLabel={`Chỉnh sửa hồ sơ ${profile.fullName}`}
            style={styles.editBtn}
            onPress={() => onEdit(profile)}
          >
            <Text style={styles.editText}>✏️ Chỉnh sửa</Text>
          </Pressable>
        ) : null}
        {onDelete ? (
          <Pressable
            testID={`profile-delete-${profile.patientProfileId}`}
            accessibilityRole="button"
            accessibilityLabel={`Xóa hồ sơ ${profile.fullName}`}
            style={styles.deleteBtn}
            onPress={() => onDelete(profile)}
          >
            <Text style={styles.deleteText}>🗑️ Xóa</Text>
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
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tokens.colors.primaryLight,
    borderWidth: 1,
    borderColor: tokens.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  headerInfo: {
    flex: 1,
  },
  name: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacing.xs,
  },
  badge: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.primaryDark,
    backgroundColor: tokens.colors.primaryLight,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: tokens.radius.pill,
    overflow: 'hidden',
  },
  linkedBadge: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.success,
    backgroundColor: tokens.colors.successBg,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: tokens.radius.pill,
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.md,
  },
  infoGrid: {
    gap: tokens.spacing.xs,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  infoLabel: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
    marginRight: tokens.spacing.sm,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: tokens.colors.borderLight,
  },
  editBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: tokens.colors.primaryLight,
    borderWidth: 1,
    borderColor: tokens.colors.primaryBorder,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    color: tokens.colors.primaryDark,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
  deleteBtn: {
    minHeight: 44,
    backgroundColor: tokens.colors.dangerBg,
    borderWidth: 1,
    borderColor: tokens.colors.dangerBorder,
    paddingHorizontal: tokens.spacing.lg,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: tokens.colors.danger,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
});
