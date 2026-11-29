import { Booking } from './booking.types';

export interface ResolvedHomeBooking {
  booking: Booking;
  isOngoing: boolean;
  sectionTitle: 'Lượt khám đang diễn ra' | 'Lịch hẹn sắp tới';
}

/**
 * Trả về các thành phần ngày giờ tại múi giờ Việt Nam (Asia/Ho_Chi_Minh - GMT+7).
 */
export function getVietnamDateParts(date: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  let year = '';
  let month = '';
  let day = '';
  let hour = '00';
  let minute = '00';

  for (const p of parts) {
    if (p.type === 'year') year = p.value;
    else if (p.type === 'month') month = p.value;
    else if (p.type === 'day') day = p.value;
    else if (p.type === 'hour') hour = p.value === '24' ? '00' : p.value;
    else if (p.type === 'minute') minute = p.value;
  }

  const todayStr = `${year}-${month}-${day}`;
  const currentMinutes = parseInt(hour, 10) * 60 + parseInt(minute, 10);

  return { todayStr, currentMinutes, timeStr: `${hour}:${minute}` };
}

/**
 * Chuyển đổi chuỗi giờ "HH:mm" hoặc "HH:mm:ss" thành số phút trong ngày (0 - 1439).
 * Trả về null nếu định dạng không hợp lệ hoặc thiếu dữ liệu.
 */
export function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Kiểm tra xem lượt khám có thuộc trạng thái đang diễn ra hay không.
 */
export function isOngoingBookingStatus(status?: string | null): boolean {
  if (!status) return false;
  const s = status.toUpperCase();
  return s === 'CHECKED_IN' || s === 'WAITING_EXAM' || s === 'IN_PROGRESS';
}

/**
 * Lọc và chọn lịch hẹn / lượt khám phù hợp nhất để hiển thị trên Trang chủ:
 * 1. Ưu tiên "Lượt khám đang diễn ra" (Đã tiếp đón / Đang chờ / Đang khám) trong ngày hôm nay.
 * 2. Chọn "Lịch hẹn sắp tới" gần nhất từ dữ liệu hợp lệ (loại bỏ lịch đã qua giờ, đã hủy hoặc hoàn tất).
 * 3. Nếu thiếu giờ khám (startTime), không mặc định thành 00:00 mà giữ giá trị hợp lệ cho cả ngày.
 */
export function resolveHomeBooking(
  rawList: Booking[] | null | undefined,
  nowDate: Date = new Date()
): ResolvedHomeBooking | null {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return null;
  }

  const { todayStr, currentMinutes } = getVietnamDateParts(nowDate);

  // 1. Loại bỏ lịch đã hủy hoặc hoàn thành
  const validList = rawList.filter((b) => {
    if (!b || !b.bookingDate) return false;
    const st = (b.status || '').toUpperCase();
    return st !== 'CANCELLED' && st !== 'COMPLETED';
  });

  if (validList.length === 0) return null;

  // 2. Tìm lượt khám đang diễn ra trong ngày hôm nay
  const ongoingBookings = validList.filter(
    (b) => isOngoingBookingStatus(b.status) && b.bookingDate === todayStr
  );

  if (ongoingBookings.length > 0) {
    // Sắp xếp lượt khám đang diễn ra theo thời gian
    ongoingBookings.sort((a, b) => {
      const minA = parseTimeToMinutes(a.startTime) ?? 0;
      const minB = parseTimeToMinutes(b.startTime) ?? 0;
      return minA - minB;
    });

    return {
      booking: ongoingBookings[0],
      isOngoing: true,
      sectionTitle: 'Lượt khám đang diễn ra',
    };
  }

  // 3. Lọc danh sách lịch hẹn sắp tới chưa qua giờ
  const upcomingBookings: Booking[] = [];

  for (const b of validList) {
    const dateComp = b.bookingDate.localeCompare(todayStr);

    // Ngày trong quá khứ -> Đã qua giờ
    if (dateComp < 0) {
      continue;
    }

    // Ngày trong tương lai -> Hợp lệ
    if (dateComp > 0) {
      upcomingBookings.push(b);
      continue;
    }

    // Ngày hôm nay: Kiểm tra thời gian
    const endMinutes = parseTimeToMinutes(b.endTime);
    const startMinutes = parseTimeToMinutes(b.startTime);

    if (endMinutes !== null) {
      // Nếu có endTime, chỉ coi là đã qua giờ khi thời gian hiện tại vượt quá endTime
      if (currentMinutes > endMinutes) {
        continue;
      }
    } else if (startMinutes !== null) {
      // Nếu chỉ có startTime, chỉ coi là đã qua giờ khi thời gian hiện tại vượt quá startTime
      if (currentMinutes > startMinutes) {
        continue;
      }
    }
    // Nếu cả startTime và endTime đều thiếu: Tránh mặc định 00:00 -> giữ lịch hẹn cho cả ngày

    upcomingBookings.push(b);
  }

  if (upcomingBookings.length === 0) {
    return null;
  }

  // Sắp xếp: Ưu tiên ngày gần nhất, sau đó đến giờ bắt đầu sớm nhất
  upcomingBookings.sort((a, b) => {
    const dateDiff = a.bookingDate.localeCompare(b.bookingDate);
    if (dateDiff !== 0) return dateDiff;

    const startA = parseTimeToMinutes(a.startTime);
    const startB = parseTimeToMinutes(b.startTime);

    // Nếu cả hai đều có giờ bắt đầu
    if (startA !== null && startB !== null) {
      return startA - startB;
    }
    // Lịch có giờ cụ thể được ưu tiên xếp trước lịch không có giờ cụ thể trong cùng ngày
    if (startA !== null) return -1;
    if (startB !== null) return 1;

    return 0;
  });

  return {
    booking: upcomingBookings[0],
    isOngoing: false,
    sectionTitle: 'Lịch hẹn sắp tới',
  };
}
