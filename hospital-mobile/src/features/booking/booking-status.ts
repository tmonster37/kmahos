import type { StatusBadgeVariant } from '@/components/common/StatusBadge';

export function mapBookingStatusToBadge(status: string): { label: string; variant: StatusBadgeVariant } {
  switch (status.trim().toUpperCase()) {
    case 'CONFIRMED':
      return { label: 'Đã xác nhận', variant: 'success' };
    case 'CHECKED_IN':
      return { label: 'Đã tiếp đón', variant: 'info' };
    case 'WAITING_EXAM':
      return { label: 'Chờ vào khám', variant: 'warning' };
    case 'IN_PROGRESS':
      return { label: 'Đang khám', variant: 'info' };
    case 'PENDING_PAYMENT':
      return { label: 'Chờ thanh toán', variant: 'warning' };
    case 'COMPLETED':
      return { label: 'Đã hoàn thành', variant: 'neutral' };
    case 'CANCELLED':
      return { label: 'Đã hủy', variant: 'danger' };
    default:
      return { label: 'Chưa rõ trạng thái', variant: 'neutral' };
  }
}
