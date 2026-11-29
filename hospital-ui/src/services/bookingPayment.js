import { unwrapApiData } from "../utils/apiResponse";

const payload = (response) => unwrapApiData(response, null);

export async function createBookingPayment(http, booking) {
  if (!booking?.bookingCode || !Number.isFinite(Number(booking.price)) || Number(booking.price) <= 0) {
    throw new Error('Chưa có mã lịch khám hoặc viện phí hợp lệ từ máy chủ.');
  }
  return payload(await http.post('/api/payment/vietqr/create', null, {
    params: { bookingCode: booking.bookingCode, amount: booking.price, type: 'PAY_BOOKING' }
  }));
}

export async function getVerifiedPayment(http, order) {
  if (!order?.orderCode) return null;
  const payment = payload(await http.post(`/api/payment/payos/sync/${order.orderCode}`));
  return payment?.status === 'SUCCESS' && payment.isVerified === true
    && payment.orderCode === order.orderCode ? payment : null;
}

export async function createKioskBookingPayment(http, booking) {
  if (!booking?.bookingCode || !Number.isFinite(Number(booking.price)) || Number(booking.price) <= 0) {
    throw new Error('Chưa có mã lịch khám hoặc viện phí hợp lệ từ máy chủ.');
  }
  return payload(await http.post('/api/payment/kiosk/vietqr', null, {
    params: { bookingCode: booking.bookingCode }
  }));
}

export async function getVerifiedKioskPayment(http, bookingCode, order) {
  if (!bookingCode || !order?.orderCode) return null;
  const payment = payload(await http.post(`/api/payment/kiosk/sync/${encodeURIComponent(bookingCode)}`));
  return payment?.status === 'SUCCESS' && payment.isVerified === true
    && (payment.orderCode == null || payment.orderCode === order.orderCode) ? payment : null;
}
