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
import { ScreenBackButton } from '@/components/common/ScreenBackButton';
import { recordsApi, RecordsApi } from '@/features/records/records.api';
import { MedicalRecord } from '@/features/records/records.types';
import { ApiClientError } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';

export interface MedicalRecordDetailScreenProps {
  recordIdOverride?: string;
  service?: RecordsApi;
  onBack?: () => void;
}

const MISSING_CLINICAL_TEXT = 'Chưa có dữ liệu ghi nhận';

function displayValue(value?: string | number | null): string {
  if (value === 0 || value === '0') {
    return '0';
  }
  if (value == null) {
    return MISSING_CLINICAL_TEXT;
  }
  const str = String(value).trim();
  if (!str) {
    return MISSING_CLINICAL_TEXT;
  }
  return str;
}

function formatExamState(state?: string | null): string {
  if (!state) return MISSING_CLINICAL_TEXT;
  switch (state) {
    case 'DONE':
    case 'COMPLETED':
      return 'Đã hoàn tất khám';
    case 'CALLING':
      return 'Đang gọi vào khám';
    case 'IN_PROGRESS':
    case 'DIAGNOSING':
      return 'Đang trong quá trình khám';
    case 'IN_TESTING':
    case 'PENDING_TESTS':
      return 'Chờ kết quả xét nghiệm';
    case 'WAITING':
      return 'Chờ bác sĩ khám';
    case 'SKIPPED':
      return 'Đã qua lượt khám';
    default:
      return state;
  }
}

export default function MedicalRecordDetailScreen({
  recordIdOverride,
  service = recordsApi,
  onBack,
}: MedicalRecordDetailScreenProps) {
  const router = useRouter();
  const params = useLocalSearchParams<{ recordId?: string }>();
  const recordId = recordIdOverride ?? params.recordId ?? '';

  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadRecord = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await service.getRecord(recordId);
      setRecord(data);
    } catch (err) {
      setRecord(null);
      if (err instanceof ApiClientError && (err.status === 403 || err.status === 404)) {
        setErrorMessage('Bạn không có quyền truy cập hoặc bệnh án không tồn tại.');
      } else {
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : 'Không thể tải thông tin bệnh án.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [recordId, service]);

  useEffect(() => {
    void loadRecord();
  }, [loadRecord]);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  if (loading) {
    return (
      <View style={styles.center} testID="record-detail-loading">
        <ActivityIndicator color={tokens.colors.primary} size="large" />
        <Text style={styles.loadingText}>Đang tải chi tiết bệnh án...</Text>
      </View>
    );
  }

  if (errorMessage || !record) {
    return (
      <View style={styles.center} testID="record-detail-error">
        <Text style={styles.errorText}>
          {errorMessage ?? 'Không tìm thấy bệnh án.'}
        </Text>
        <View style={styles.errorActions}>
          <Pressable
            testID="record-detail-retry-button"
            style={styles.retryBtn}
            onPress={() => void loadRecord()}
            accessibilityRole="button"
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </Pressable>
          <Pressable
            testID="record-detail-back-button"
            style={styles.backBtn}
            onPress={handleBack}
            accessibilityRole="button"
          >
            <Text style={styles.backBtnText}>Quay lại</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isPendingExam =
    record.state === 'WAITING' ||
    record.state === 'CALLING' ||
    record.state === 'IN_PROGRESS' ||
    record.state === 'IN_TESTING' ||
    record.state === 'DIAGNOSING' ||
    record.state === 'PENDING_TESTS';

  const tests = Array.isArray(record.tests) ? record.tests : [];
  const prescriptionItems =
    record.prescription && Array.isArray(record.prescription.items)
      ? record.prescription.items
      : [];

  const patientNameDisplay = displayValue(record.patientName);
  const examDateDisplay = displayValue(record.completedAt);
  const isCompleted = record.state === 'DONE' || record.state === 'COMPLETED';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="record-detail-screen"
    >
      <ScreenBackButton fallbackHref="/(patient)/records" onPress={onBack} />
      <View style={styles.header}>
        <Text style={styles.title}>Chi tiết bệnh án</Text>
        <Text style={styles.subtitle}>
          Hồ sơ điều trị &amp; kết quả khám lâm sàng, cận lâm sàng
        </Text>
      </View>

      {/* 1. Header Card: Hiển thị Người khám và Ngày khám ở ĐẦU */}
      <View style={styles.heroCard} testID="record-detail-header-card">
        <View style={styles.heroRow}>
          <View style={styles.heroMain}>
            <Text style={styles.heroCode}>
              {record.bookingCode && record.bookingCode.trim()
                ? `Phiếu khám ${record.bookingCode}`
                : `Bệnh án #${record.recordId}`}
            </Text>
          </View>
          <View
            style={[
              styles.stateBadge,
              isCompleted ? styles.stateBadgeSuccess : styles.stateBadgeWarning,
            ]}
          >
            <Text
              style={[
                styles.stateBadgeText,
                isCompleted ? styles.stateSuccessText : styles.stateWarningText,
              ]}
              testID="record-detail-state-badge"
            >
              {formatExamState(record.state)}
            </Text>
          </View>
        </View>

        <View style={styles.heroDivider} />

        <View style={styles.heroInfoRow}>
          <Text style={styles.heroLabel}>👤 Người khám:</Text>
          <Text style={styles.heroValueHighlight} testID="record-detail-patient-name">
            {patientNameDisplay}
          </Text>
        </View>

        <View style={styles.heroInfoRow}>
          <Text style={styles.heroLabel}>📅 Ngày khám:</Text>
          <Text style={styles.heroValue} testID="record-detail-exam-date">
            {examDateDisplay}
          </Text>
        </View>

        <View style={styles.heroInfoRow}>
          <Text style={styles.heroLabel}>👨‍⚕️ Bác sĩ phụ trách:</Text>
          <Text style={styles.heroValue} testID="record-detail-doctor-name">
            {displayValue(record.doctorName)}
          </Text>
        </View>
      </View>

      {/* Banner thông báo trạng thái khám đang diễn ra */}
      {isPendingExam ? (
        <View style={styles.pendingBanner} testID="record-pending-state-banner">
          <Text style={styles.pendingBannerText}>
            Hồ sơ khám đang được bác sĩ thực hiện hoặc chờ kết quả cận lâm sàng ({record.state}).
          </Text>
        </View>
      ) : null}

      {/* 2. Nhóm Thông tin khám lâm sàng & Chẩn đoán */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionIcon}>🩺</Text>
          <Text style={styles.sectionTitle}>Thông tin khám lâm sàng</Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.rowLabel}>Triệu chứng:</Text>
          <Text style={styles.rowText} testID="record-detail-symptoms">
            Triệu chứng: {displayValue(record.symptoms)}
          </Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.rowLabel}>Chẩn đoán ban đầu:</Text>
          <Text style={styles.rowText} testID="record-detail-initial-diagnosis">
            Chẩn đoán ban đầu: {displayValue(record.initialDiagnosis)}
          </Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.rowLabel}>Chẩn đoán xác định:</Text>
          <Text style={styles.rowTextHighlight} testID="record-detail-final-diagnosis">
            Chẩn đoán xác định: {displayValue(record.finalDiagnosis)}
          </Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.rowLabel}>Hướng điều trị:</Text>
          <Text style={styles.rowText} testID="record-detail-treatment-plan">
            Hướng điều trị: {displayValue(record.treatmentPlan)}
          </Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.rowLabel}>Ngày hẹn tái khám:</Text>
          <Text style={styles.rowText} testID="record-detail-reexam-date">
            Ngày hẹn tái khám: {displayValue(record.reExaminationDate)}
          </Text>
        </View>
      </View>

      {/* 3. Nhóm Kết quả cận lâm sàng / Xét nghiệm */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionIcon}>🔬</Text>
          <Text style={styles.sectionTitle}>Kết quả cận lâm sàng / Xét nghiệm</Text>
        </View>

        {tests.length === 0 ? (
          <Text style={styles.emptyText} testID="record-detail-tests-empty">
            {MISSING_CLINICAL_TEXT}
          </Text>
        ) : (
          tests.map((t) => (
            <View key={t.testId} style={styles.subItem} testID={`record-test-${t.testId}`}>
              <View style={styles.testHeaderRow}>
                <Text style={styles.subTitle}>{t.serviceName}</Text>
                <Text style={styles.testStateBadge}>{displayValue(t.state)}</Text>
              </View>

              <Text style={styles.rowText} testID={`record-test-result-${t.testId}`}>
                Kết luận: {displayValue(t.testResult)}
              </Text>

              {/* Chi tiết từng chỉ số xét nghiệm (bảo toàn đơn vị & giá trị 0) */}
              {Array.isArray(t.resultItems) && t.resultItems.length > 0 ? (
                <View style={styles.testItemsContainer}>
                  {t.resultItems.map((item, idx) => {
                    const rawVal =
                      item.resultValue ??
                      item.valueText ??
                      (item.valueNumeric != null ? String(item.valueNumeric) : null);
                    const hasValue = rawVal != null && String(rawVal).trim() !== '';
                    const valText = hasValue ? `${rawVal} ${item.unit ?? ''}`.trim() : MISSING_CLINICAL_TEXT;
                    const abnormal = Boolean(
                      item.isAbnormal || (item.flag && item.flag.toUpperCase() !== 'NORMAL')
                    );

                    return (
                      <View key={idx} style={styles.testItemRow}>
                        <Text style={styles.testItemParam}>
                          • {item.parameterName || 'Chỉ số'}:
                        </Text>
                        <Text
                          style={[
                            styles.testItemVal,
                            abnormal ? styles.testItemValAbnormal : null,
                          ]}
                        >
                          {valText}
                          {item.referenceRange ? ` (TC: ${item.referenceRange})` : ''}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ))
        )}
      </View>

      {/* 4. Nhóm Đơn thuốc & Dặn dò của bác sĩ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionIcon}>💊</Text>
          <Text style={styles.sectionTitle}>Đơn thuốc & Dặn dò của bác sĩ</Text>
        </View>

        <Text style={styles.rowText} testID="record-detail-doctor-notes">
          Lời dặn bác sĩ: {displayValue(record.prescription?.doctorNotes)}
        </Text>

        {prescriptionItems.length === 0 ? (
          <Text style={styles.emptyText} testID="record-detail-prescription-empty">
            {MISSING_CLINICAL_TEXT}
          </Text>
        ) : (
          prescriptionItems.map((item, idx) => {
            const qtyText = item.quantity != null ? String(item.quantity) : '0';
            const unitText = item.unit ? ` ${item.unit}` : '';

            const hasDosageBreakdown =
              item.morningAmount != null ||
              item.noonAmount != null ||
              item.afternoonAmount != null ||
              item.eveningAmount != null;

            return (
              <View
                key={`${item.medicineName}-${idx}`}
                style={styles.subItem}
                testID={`record-prescription-item-${idx}`}
              >
                <View style={styles.medicineHeaderRow}>
                  <Text style={styles.subTitle}>
                    {idx + 1}. {item.medicineName}
                  </Text>
                  <Text style={styles.medicineQuantity}>
                    Số lượng: {qtyText}{unitText}
                  </Text>
                </View>

                <Text style={styles.rowText}>
                  Hướng dẫn dùng: {displayValue(item.dosageInstruction)}
                </Text>

                {hasDosageBreakdown ? (
                  <View style={styles.dosageBreakdownBox}>
                    <Text style={styles.dosageBreakdownText}>
                      Liều dùng: Sáng {item.morningAmount ?? 0} | Trưa {item.noonAmount ?? 0} | Chiều {item.afternoonAmount ?? 0} | Tối {item.eveningAmount ?? 0} ({item.unit ?? 'viên'})
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
    backgroundColor: tokens.colors.background,
  },
  loadingText: {
    marginTop: tokens.spacing.md,
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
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
  heroCard: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.lg,
    borderWidth: 1.5,
    borderColor: tokens.colors.primaryBorder,
    marginBottom: tokens.spacing.md,
    shadowColor: tokens.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacing.xs,
  },
  heroMain: {
    flexShrink: 1,
  },
  heroCode: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  stateBadge: {
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 3,
    borderRadius: tokens.radius.pill,
  },
  stateBadgeSuccess: {
    backgroundColor: tokens.colors.successBg,
  },
  stateBadgeWarning: {
    backgroundColor: tokens.colors.warningBg,
  },
  stateBadgeText: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
  },
  stateSuccessText: {
    color: tokens.colors.success,
  },
  stateWarningText: {
    color: tokens.colors.warning,
  },
  heroDivider: {
    height: 1,
    backgroundColor: tokens.colors.borderLight,
    marginVertical: tokens.spacing.sm,
  },
  heroInfoRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingVertical: 2,
  },
  heroLabel: {
    width: 130,
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
  },
  heroValue: {
    flex: 1,
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
    fontWeight: '600',
  },
  heroValueHighlight: {
    flex: 1,
    fontSize: tokens.typography.body,
    color: tokens.colors.primaryDark,
    fontWeight: '700',
  },
  pendingBanner: {
    backgroundColor: tokens.colors.warningBg,
    borderColor: tokens.colors.warningBorder,
    borderWidth: 1,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.sm,
    marginBottom: tokens.spacing.md,
  },
  pendingBannerText: {
    color: tokens.colors.warning,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: tokens.spacing.sm,
    gap: tokens.spacing.xs,
  },
  sectionIcon: {
    fontSize: 18,
  },
  sectionTitle: {
    fontSize: tokens.typography.subtitle,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  dataRow: {
    marginBottom: 4,
  },
  rowLabel: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    fontWeight: '500',
    display: 'none', // hidden in favor of textID containing label
  },
  rowText: {
    fontSize: tokens.typography.body,
    color: tokens.colors.textPrimary,
    lineHeight: 22,
  },
  rowTextHighlight: {
    fontSize: tokens.typography.body,
    color: tokens.colors.primaryDark,
    fontWeight: '600',
    lineHeight: 22,
  },
  emptyText: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
    fontStyle: 'italic',
    paddingVertical: tokens.spacing.xs,
  },
  subItem: {
    borderTopWidth: 1,
    borderTopColor: tokens.colors.borderLight,
    paddingTop: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
  },
  testHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  subTitle: {
    fontSize: tokens.typography.body,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  testStateBadge: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
    backgroundColor: tokens.colors.hoverBg,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: tokens.radius.pill,
  },
  testItemsContainer: {
    backgroundColor: tokens.colors.hoverBg,
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.sm,
    marginTop: tokens.spacing.xs,
  },
  testItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  testItemParam: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textSecondary,
  },
  testItemVal: {
    fontSize: tokens.typography.caption,
    color: tokens.colors.textPrimary,
    fontWeight: '600',
  },
  testItemValAbnormal: {
    color: tokens.colors.danger,
    fontWeight: '700',
  },
  medicineHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  medicineQuantity: {
    fontSize: tokens.typography.caption,
    fontWeight: '600',
    color: tokens.colors.primaryDark,
  },
  dosageBreakdownBox: {
    marginTop: 4,
    backgroundColor: tokens.colors.hoverBg,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 4,
    borderRadius: tokens.radius.sm,
  },
  dosageBreakdownText: {
    fontSize: tokens.typography.small,
    color: tokens.colors.textSecondary,
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: tokens.typography.body,
    textAlign: 'center',
    marginBottom: tokens.spacing.md,
  },
  errorActions: {
    flexDirection: 'row',
    gap: tokens.spacing.md,
  },
  retryBtn: {
    minHeight: 44,
    backgroundColor: tokens.colors.primary,
    paddingHorizontal: tokens.spacing.lg,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    color: tokens.colors.surface,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
  backBtn: {
    minHeight: 44,
    backgroundColor: tokens.colors.hoverBg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    paddingHorizontal: tokens.spacing.lg,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: tokens.colors.textPrimary,
    fontWeight: '600',
    fontSize: tokens.typography.caption,
  },
});
