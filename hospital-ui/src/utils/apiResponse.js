/**
 * Mở gói dữ liệu trả về từ axiosInstance (đã unwrap HTTP response -> ApiResponse { success, message, data })
 * đồng thời giữ tương thích ngược với các mock trả về { data } hoặc { data: { data } }.
 */
export function unwrapApiData(res, fallback = null) {
    if (res === null || res === undefined) return fallback;
    if (typeof res === "object" && ("success" in res || "message" in res) && "data" in res) {
        return res.data !== undefined ? res.data : fallback;
    }
    if (res?.data && typeof res.data === "object" && ("success" in res.data || "message" in res.data) && "data" in res.data) {
        return res.data.data !== undefined ? res.data.data : fallback;
    }
    if (res?.data?.data !== undefined) {
        return res.data.data;
    }
    if (res?.data !== undefined) {
        return res.data;
    }
    return res;
}

/**
 * Chuẩn hóa hiển thị mã bệnh nhân từ DTO hoặc UUID (BN-XXXXXX).
 */
export function getPatientCodeDisplay(patient, fallback = "Chưa cấp mã") {
    if (!patient) return fallback;
    if (patient.patientCode && String(patient.patientCode).trim()) {
        return String(patient.patientCode).trim();
    }
    if (patient.patientProfileId) {
        const clean = String(patient.patientProfileId).replace(/-/g, "").toUpperCase();
        if (clean.length >= 6) {
            return `BN-${clean.slice(0, 6)}`;
        }
    }
    return fallback;
}

/**
 * Chuẩn hóa ngày sinh / năm sinh người dùng nhập ở form tra cứu ("1995", "10/12/1993", "1993-12-10").
 */
export function parseBirthDateOrYearInput(rawInput) {
    const clean = String(rawInput || "").trim();
    if (!clean) {
        return { error: "Vui lòng nhập ngày sinh hoặc năm sinh của bệnh nhân!" };
    }

    const currentYear = new Date().getFullYear();

    if (/^\d{4}$/.test(clean)) {
        const year = Number(clean);
        if (year < 1900 || year > currentYear) {
            return { error: `Năm sinh phải nằm trong khoảng 1900 - ${currentYear}!` };
        }
        return { dateOfBirth: null, birthYear: year };
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
        const [y, m, d] = clean.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
            return { error: "Ngày sinh không hợp lệ!" };
        }
        return { dateOfBirth: clean, birthYear: null };
    }

    const dmyMatch = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]);
        const year = Number(dmyMatch[3]);
        const dt = new Date(year, month - 1, day);
        if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
            return { error: "Ngày sinh không hợp lệ (định dạng DD/MM/YYYY)!" };
        }
        const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        return { dateOfBirth: iso, birthYear: null };
    }

    return { error: "Định dạng ngày/năm sinh chưa hợp lệ (VD: 1995, 10/12/1993 hoặc 1993-12-10)!" };
}

/**
 * Kiểm tra chuỗi YYYY-MM-DD có phải ngày hợp lệ và nằm nghiêm ngặt trong quá khứ (< hôm nay) hay không.
 */
export function isStrictPastIsoDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate).trim())) {
        return { valid: false, reason: "INVALID_FORMAT" };
    }
    const [y, m, d] = String(isoDate).trim().split("-").map(Number);
    const dob = new Date(y, m - 1, d);
    if (dob.getFullYear() !== y || dob.getMonth() !== m - 1 || dob.getDate() !== d) {
        return { valid: false, reason: "INVALID_DATE" };
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (dob >= today) {
        return { valid: false, reason: "NOT_PAST" };
    }
    if (now.getFullYear() - y > 130) {
        return { valid: false, reason: "TOO_OLD" };
    }
    return { valid: true };
}
