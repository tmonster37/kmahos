import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MedicalRecord } from '../records.types';
import { tokens } from '@/theme/tokens';

export interface RecordSummaryCardProps {
  record: MedicalRecord;
  onPress: (recordId: string) => void;
}

const MISSING_CLINICAL_TEXT = 'Chưa có dữ liệu ghi nhận';

export function RecordSummaryCard({ record, onPress }: RecordSummaryCardProps) {
  const diagnosisText =
    record.finalDiagnosis && record.finalDiagnosis.trim()
      ? record.finalDiagnosis.trim()
      : record.initialDiagnosis && record.initialDiagnosis.trim()
        ? record.initialDiagnosis.trim()
        : MISSING_CLINICAL_TEXT;

  const stateLabel =
    record.state === 'COMPLETED'
      ? 'Đã hoàn tất khám'
      : record.state === 'IN_PROGRESS' || record.state === 'PENDING_TESTS'
        ? 'Đang trong quá trình khám / chờ kết quả'
        : record.state || MISSING_CLINICAL_TEXT;

  const isCompleted = record.state === 'COMPLETED';

  return (
    <Pressable
      testID={`record-card-${record.recordId}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => onPress(record.recordId)}
      accessibilityRole="button"
      accessibilityLabel={`Xem chi tiết bệnh án ${record.bookingCode || record.recordId}`}
    >
      <View style={styles.headerRow}>
        <View style={styles.codeContainer}>
          <Text style={styles.code}>
            {record.bookingCode && record.bookingCode.trim()
              ? `Phiếu khám ${record.bookingCode}`
              : `Bệnh án #${record.recordId}`}
          </Text>
        </View>
        <View style={[styles.badge, isCompleted ? styles.badgeSuccess : styles.badgeWarning]}>
          <Text
            style={[styles.state, isCompleted ? styles.stateSuccess : styles.stateWarning]}
            testID={`record-state-${record.recordId}`}
          >
            {stateLabel}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>👤 Người khám:</Text>
        <Text
          style={styles.metaValue}
          testID={`record-patient-${record.recordId}`}
        >
          {record.patientName && record.patientName.trim() ? record.patientName : MISSING_CLINICAL_TEXT}
        </Text>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>📅 Ngày khám:</Text>
        <Text
          style={styles.metaValue}
          testID={`record-date-${record.recordId}`}
        >
          {record.completedAt && record.completedAt.trim() ? record.completedAt : MISSING_CLINICAL_TEXT}
        </Text>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>👨‍⚕️ Bác sĩ:</Text>
        <Text style={styles.metaValue}>
          {record.doctorName && record.doctorName.trim() ? record.doctorName : MISSING_CLINICAL_TEXT}
        </Text>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>🩺 Chẩn đoán:</Text>
        <Text
          style={styles.diagnosisValue}
          testID={`record-diagnosis-${record.recordId}`}
          numberOfLines={2}
        >
          {diagnosisText}
        </Text>
      </View>
    </Pressable>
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
  cardPressed: {
    backgroundColor: tokens.colors.hoverBg,
    borderColor: tokens.colors.primary,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: tokens.spacing.sm,
    flexWrap: 'wrap',
    gap: tokens.spacing.xs,
  },
  codeContainer: {
    flexShrink: 1,
  },
  code: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  badge: {
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: tokens.radius.pill,
  },
  badgeSuccess: {
    backgroundColor: tokens.colors.successBg,
  },
  badgeWarning: {
    backgroundColor: tokens.colors.warningBg,
  },
  state: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
  },
  stateSuccess: {
    color: tokens.colors.success,
  },
  stateWarning: {
    color: tokens.colors.warning,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  metaLabel: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
    width: 105,
  },
  metaValue: {
    flex: 1,
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
    fontWeight: '600',
  },
  diagnosisValue: {
    flex: 1,
    fontSize: tokens.typography.caption,
    color: tokens.colors.primaryDark,
    fontWeight: '600',
  },
});
