/**
 * Cấu hình thông tin liên hệ và tổng đài chính thức của Bệnh viện Đa khoa Quốc tế TNT.
 * Nguồn xác minh: Chuẩn nhận diện TNT Hospital và hệ thống toàn viện
 * (nurse_reception_ui_PLAN_30-10-26.md & hospital-ui printHelper).
 */

export interface HospitalContactInfo {
  isVerified: boolean;
  hotline: string;
  emergencyPhone: string;
  title: string;
  subtitle: string;
  workingHours: string;
}

export const HOSPITAL_CONTACT_CONFIG: HospitalContactInfo = {
  isVerified: true,
  hotline: '1900 8888',
  emergencyPhone: '024 3888 9999',
  title: 'Tổng đài Chăm sóc khách hàng & Hỗ trợ đặt khám',
  subtitle: 'Hotline Bệnh viện: 1900 8888',
  workingHours: 'Giờ hành chính: 07:30 - 17:00 (Cấp cứu: 024 3888 9999)',
};
