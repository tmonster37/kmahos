import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import PatientProfilesPage from "../pages/patient/PatientProfilesPage";
import { processPatientLookupResults, normalizeStaffLookupProfile } from "../pages/nurse/NurseReceptionPage";
import {
    unwrapApiData,
    getPatientCodeDisplay,
    parseBirthDateOrYearInput,
    isStrictPastIsoDate
} from "../utils/apiResponse";

vi.mock("../context/AuthContext", () => ({
    useAuth: () => ({
        user: { userId: "patient-1", fullName: "Nguyễn Văn Test", phoneNumber: "0987654321", role: "ROLE_PATIENT" },
        isAuthenticated: true,
        role: "ROLE_PATIENT"
    })
}));

vi.mock("../services/AxiosInstance", () => ({
    default: {
        get: vi.fn(() => Promise.resolve({ success: true, data: [] })),
        post: vi.fn(() => Promise.resolve({ success: true, data: {} })),
        put: vi.fn(() => Promise.resolve({ success: true, data: {} })),
        delete: vi.fn(() => Promise.resolve({ success: true, data: null }))
    }
}));

vi.mock("../services/bookingApi", () => ({
    bookingApi: {
        getMyProfiles: vi.fn(() => Promise.resolve({ success: true, data: [] })),
        getMyBookings: vi.fn(() => Promise.resolve({ success: true, data: [] })),
        deleteProfile: vi.fn(() => Promise.resolve({ success: true, data: null }))
    }
}));

vi.mock("../services/clinicalApi", () => ({
    clinicalApi: {
        getRecordByBookingCode: vi.fn(() => Promise.resolve({ success: true, data: null }))
    }
}));

vi.mock("../services/voiceService", () => ({
    playChime: vi.fn(() => Promise.resolve()),
    speakPatientCall: vi.fn(() => Promise.resolve()),
    speakCounterCall: vi.fn(() => Promise.resolve()),
    speakCashierCall: vi.fn(() => Promise.resolve()),
    getVietnameseVoice: vi.fn(() => null)
}));

describe("Patient Profile Web Bug-Fix Regressions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("unwrapApiData extracts payload cleanly from real AxiosInstance ApiResponse without double-.data undefined bugs", () => {
        const apiResponseObj = {
            success: true,
            message: "Tìm thấy thông tin hồ sơ bệnh nhân",
            data: { patientProfileId: "2eaae2dd-1111-1111-1111-111111111111", fullName: "NGUYỄN VĂN A" }
        };
        expect(unwrapApiData(apiResponseObj)).toEqual(apiResponseObj.data);

        const apiResponseList = {
            success: true,
            message: "OK",
            data: [{ patientProfileId: "p-1" }]
        };
        expect(unwrapApiData(apiResponseList, [])).toEqual([{ patientProfileId: "p-1" }]);

        // Tương thích ngược với các mock trả về { data: { data } } hoặc { data }
        expect(unwrapApiData({ data: { data: { recordId: "r-1" } } })).toEqual({ recordId: "r-1" });
        expect(unwrapApiData({ data: [{ id: 1 }] })).toEqual([{ id: 1 }]);
        expect(unwrapApiData(null, [])).toEqual([]);
    });

    it("getPatientCodeDisplay derives deterministic BN-XXXXXX code without fake constants", () => {
        expect(getPatientCodeDisplay({ patientCode: "BN-CUSTOM" })).toBe("BN-CUSTOM");
        expect(getPatientCodeDisplay({ patientProfileId: "2eaae2dd-1111-1111-1111-111111111111" })).toBe("BN-2EAAE2");
        expect(getPatientCodeDisplay({})).toBe("Chưa cấp mã");
        expect(getPatientCodeDisplay({}, "---")).toBe("---");
    });

    it("parseBirthDateOrYearInput parses 4-digit year, DD/MM/YYYY, and ISO YYYY-MM-DD cleanly", () => {
        expect(parseBirthDateOrYearInput("1995")).toEqual({ dateOfBirth: null, birthYear: 1995 });
        expect(parseBirthDateOrYearInput("10/12/1993")).toEqual({ dateOfBirth: "1993-12-10", birthYear: null });
        expect(parseBirthDateOrYearInput("1993-12-10")).toEqual({ dateOfBirth: "1993-12-10", birthYear: null });
        expect(parseBirthDateOrYearInput("31/02/1995").error).toBeDefined();
        expect(parseBirthDateOrYearInput("abc").error).toBeDefined();
    });

    it("isStrictPastIsoDate rejects today and future dates to stay aligned with backend @Past validation", () => {
        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        expect(isStrictPastIsoDate(todayIso)).toEqual({ valid: false, reason: "NOT_PAST" });
        expect(isStrictPastIsoDate("2099-01-01")).toEqual({ valid: false, reason: "NOT_PAST" });
        expect(isStrictPastIsoDate("1993-12-10")).toEqual({ valid: true });
    });

    it("normalizeStaffLookupProfile and processPatientLookupResults support real backend identityNumber & composite address fields", () => {
        const backendProfile = normalizeStaffLookupProfile({
            patientProfileId: "p-101",
            fullName: "Trần Thị Hoa",
            phoneNumber: "0911222333",
            identityNumber: "001195009988",
            streetAddress: "12 Giải Phóng",
            ward: "Phương Mai",
            district: "Đống Đa",
            province: "Thành phố Hà Nội",
            allergies: "Không",
            medicalHistory: "Viêm mũi dị ứng"
        });

        expect(backendProfile.identityCard).toBe("001195009988");
        expect(backendProfile.address).toBe("12 Giải Phóng, Phương Mai, Đống Đa, Thành phố Hà Nội");

        const lookupResult = processPatientLookupResults("001195009988", [backendProfile]);
        expect(lookupResult.foundPatient).not.toBeNull();
        expect(lookupResult.foundPatient.fullName).toBe("Trần Thị Hoa");
    });

    it("PatientProfilesPage Tab 1 boarding pass never fabricates Khu B, B1-202, Khoa tim mạch, 10/12/1993, or BN2EAAE2DD when fields are null", () => {
        const sparseTicket = {
            bookingId: "b-999",
            bookingCode: "BK-20261127-99",
            rawBookingCode: "BK-20261127-99",
            patientProfileId: "2eaae2dd-1111-1111-1111-111111111111",
            patientName: "Lê Văn Thật",
            patientDob: null,
            patientCode: null,
            areaName: null,
            roomName: null,
            departmentName: null,
            doctorName: null,
            bookingDate: "2026-11-27",
            status: "CONFIRMED",
            price: 150000,
            isPaid: false
        };

        const html = renderToStaticMarkup(
            <MemoryRouter initialEntries={["/profiles?tab=ticket"]}>
                <PatientProfilesPage
                    initialActiveTab={1}
                    initialSelectedTicketDetail={sparseTicket}
                />
            </MemoryRouter>
        );

        expect(html).not.toContain("Khu B, lầu 2");
        expect(html).not.toContain("B1-202");
        expect(html).not.toContain("Khoa tim mạch");
        expect(html).not.toContain("10/12/1993");
        expect(html).not.toContain("BN2EAAE2DD");
        expect(html).toContain("Chưa xếp phòng");
        expect(html).toContain("BN-2EAAE2");
        expect(html).toContain("Chưa cập nhật");
    });
});
