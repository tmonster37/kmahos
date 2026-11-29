package com.hospital.api.service;

import com.hospital.api.constant.BookingStatus;
import com.hospital.api.constant.Gender;
import com.hospital.api.constant.Role;
import com.hospital.api.controller.PatientAdminController;
import com.hospital.api.dto.request.AdminSavePatientRequest;
import com.hospital.api.dto.request.FindPatientByInfoRequest;
import com.hospital.api.dto.response.BookingResponse;
import com.hospital.api.dto.response.PatientAdminResponse;
import com.hospital.api.dto.response.PatientLinkSummaryResponse;
import com.hospital.api.dto.response.PatientProfileResponse;
import com.hospital.api.entity.Account;
import com.hospital.api.entity.Booking;
import com.hospital.api.entity.PatientProfile;
import com.hospital.api.exception.AppException;
import com.hospital.api.repository.*;
import com.hospital.api.service.impl.PatientProfileServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PatientProfileBugFixTest {

    @Mock private PatientProfileRepository patientProfileRepository;
    @Mock private AccountRepository accountRepository;
    @Mock private MedicalExaminationRecordRepository recordRepository;
    @Mock private BookingRepository bookingRepository;
    @Mock private DoctorRepository doctorRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuditLogService auditLogService;

    private PatientProfileServiceImpl profileService;
    private PatientAdminController adminController;

    @BeforeEach
    void setUp() {
        profileService = new PatientProfileServiceImpl(
                patientProfileRepository,
                accountRepository,
                recordRepository,
                bookingRepository
        );
        adminController = new PatientAdminController(
                patientProfileRepository,
                accountRepository,
                recordRepository,
                doctorRepository,
                passwordEncoder,
                auditLogService
        );
    }

    @Test
    void getMyProfiles_ordersNewestFirstAndIncludesPatientCodeAndClinicalMetadata() {
        UUID accountId = UUID.randomUUID();
        Account account = Account.builder()
                .userId(accountId)
                .fullName("Chủ Tài Khoản")
                .phoneNumber("0901234567")
                .email("patient@tnt.vn")
                .balance(BigDecimal.valueOf(250000))
                .role(Role.ROLE_PATIENT)
                .build();

        UUID olderId = UUID.fromString("aaaaaaaa-1111-1111-1111-111111111111");
        PatientProfile older = PatientProfile.builder()
                .patientProfileId(olderId)
                .account(account)
                .fullName("Hồ Sơ Cũ")
                .phoneNumber("0901234567")
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(1990, 1, 1))
                .relationship("SELF")
                .build();
        older.setCreatedAt(Instant.parse("2026-01-01T00:00:00Z"));

        UUID newerId = UUID.fromString("bbbbbbbb-2222-2222-2222-222222222222");
        PatientProfile newer = PatientProfile.builder()
                .patientProfileId(newerId)
                .account(account)
                .fullName("Hồ Sơ Mới")
                .phoneNumber("0909888777")
                .gender(Gender.FEMALE)
                .dateOfBirth(LocalDate.of(2018, 6, 15))
                .allergies("Penicillin")
                .medicalHistory("Hen suyễn")
                .relationship("CHILD")
                .build();
        newer.setCreatedAt(Instant.parse("2026-11-20T00:00:00Z"));

        when(patientProfileRepository.findAllByAccount_UserIdAndDeletedFalse(accountId))
                .thenReturn(List.of(older, newer));

        List<PatientProfileResponse> responses = profileService.getMyProfiles(accountId);

        assertEquals(2, responses.size());
        assertEquals(newerId, responses.get(0).patientProfileId());
        assertEquals("BN-BBBBBB", responses.get(0).patientCode());
        assertEquals("Penicillin", responses.get(0).allergies());
        assertEquals("Hen suyễn", responses.get(0).medicalHistory());
        assertEquals("patient@tnt.vn", responses.get(0).email());
        assertEquals(BigDecimal.valueOf(250000), responses.get(0).balance());
    }

    @Test
    void bookingResponse_populatesPatientCodeAndMasksItOnPublicEndpoints() {
        UUID profileId = UUID.fromString("2eaae2dd-1111-1111-1111-111111111111");
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId(profileId)
                .fullName("Nguyễn Văn A")
                .phoneNumber("0988776655")
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(1993, 12, 10))
                .build();
        Booking booking = Booking.builder()
                .bookingId(UUID.randomUUID())
                .bookingCode("BK-20261127-01")
                .patientProfile(profile)
                .queueNumber(3)
                .status(BookingStatus.CONFIRMED)
                .price(BigDecimal.valueOf(150000))
                .isPaid(true)
                .build();

        BookingResponse privateDto = BookingResponse.fromEntity(booking);
        assertEquals("BN-2EAAE2", privateDto.patientCode());

        BookingResponse maskedDto = privateDto.withMaskedPatientInfo("N*** A", "098****655");
        assertNull(maskedDto.patientCode());
        assertNull(maskedDto.patientProfileId());
    }

    @Test
    void findProfileByCode_rejectsShortWildcardMatchAndMatchesExplicitPrefix() {
        UUID profileId = UUID.fromString("99991234-abcd-ef00-1111-222233334444");
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId(profileId)
                .fullName("Lê Thị Hoa")
                .gender(Gender.FEMALE)
                .dateOfBirth(LocalDate.of(1995, 3, 20))
                .build();
        when(patientProfileRepository.findAllByDeletedFalseOrderByCreatedAtDesc())
                .thenReturn(List.of(profile));

        // Chuỗi quá ngắn không được phép khớp ngẫu nhiên UUID substring ("12")
        AppException shortEx = assertThrows(AppException.class,
                () -> profileService.findProfileByCode(UUID.randomUUID(), "BN-12"));
        assertEquals(HttpStatus.NOT_FOUND, shortEx.getStatus());

        // Mã hợp lệ (BN-999912) phải khớp chính xác
        when(recordRepository.findAllByPatientProfile_PatientProfileIdAndDeletedFalseOrderByCreatedAtDesc(profileId))
                .thenReturn(List.of());
        PatientLinkSummaryResponse found = profileService.findProfileByCode(UUID.randomUUID(), "BN-999912");
        assertEquals(profileId, found.patientProfileId());
        assertEquals("BN-999912", found.patientCode());
    }

    @Test
    void findProfilesByInfo_supportsBirthYearAndRequiresProvinceMatchWhenProvided() {
        UUID accountId = UUID.randomUUID();
        PatientProfile matchingProvince = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID())
                .fullName("Trần Văn Minh")
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(1995, 8, 12))
                .province("Thành phố Hà Nội")
                .build();
        PatientProfile nullProvince = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID())
                .fullName("Trần Văn Minh")
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(1995, 2, 1))
                .province(null)
                .build();

        when(patientProfileRepository.findCandidateProfilesByDobRange(
                eq("Trần Văn Minh"),
                eq(LocalDate.of(1995, 1, 1)),
                eq(LocalDate.of(1995, 12, 31)),
                eq(Gender.MALE)
        )).thenReturn(List.of(matchingProvince, nullProvince));
        when(recordRepository.findAllByPatientProfile_PatientProfileIdAndDeletedFalseOrderByCreatedAtDesc(any()))
                .thenReturn(List.of());

        FindPatientByInfoRequest request = new FindPatientByInfoRequest(
                "Trần Văn Minh",
                null,
                Gender.MALE,
                null,
                "Hà Nội",
                1995
        );

        List<PatientLinkSummaryResponse> results = profileService.findProfilesByInfo(accountId, request);
        assertEquals(1, results.size());
        assertEquals(matchingProvince.getPatientProfileId(), results.get(0).patientProfileId());
    }

    @Test
    void deleteProfile_blocksDeletionWhenActiveBookingsExist() {
        UUID accountId = UUID.randomUUID();
        UUID profileId = UUID.randomUUID();
        Account account = Account.builder().userId(accountId).build();
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId(profileId)
                .account(account)
                .build();

        when(patientProfileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(bookingRepository.existsByPatientProfile_PatientProfileIdAndDeletedFalseAndStatusIn(eq(profileId), any()))
                .thenReturn(true);

        AppException ex = assertThrows(AppException.class,
                () -> profileService.deleteProfile(accountId, profileId));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(patientProfileRepository, never()).save(any());
    }

    @Test
    void searchPatientsForStaff_returnsRecentProfilesWhenBlankAndFiltersShortInput() {
        PatientProfile sample = PatientProfile.builder()
                .patientProfileId(UUID.fromString("12345678-1111-1111-1111-111111111111"))
                .fullName("Phạm Thị Lan")
                .phoneNumber("0912345678")
                .identityNumber("001195012345")
                .gender(Gender.FEMALE)
                .dateOfBirth(LocalDate.of(1995, 5, 1))
                .allergies("Hải sản")
                .build();

        when(patientProfileRepository.findTop50ByDeletedFalseOrderByCreatedAtDesc())
                .thenReturn(List.of(sample));

        List<PatientProfileResponse> recent = profileService.searchPatientsForStaff("");
        assertEquals(1, recent.size());
        assertEquals("001195012345", recent.get(0).identityNumber());
        assertEquals("Hải sản", recent.get(0).allergies());

        List<PatientProfileResponse> tooShort = profileService.searchPatientsForStaff("a");
        assertTrue(tooShort.isEmpty());
    }

    @Test
    void adminUpdatePatient_doesNotOverwriteAccountWhenUpdatingDependentProfileAndOmitsLiteralPlaceholders() {
        UUID accountId = UUID.randomUUID();
        UUID childProfileId = UUID.randomUUID();
        Account parentAccount = Account.builder()
                .userId(accountId)
                .fullName("Nguyễn Văn Cha")
                .phoneNumber("0901112222")
                .email("cha@tnt.vn")
                .role(Role.ROLE_PATIENT)
                .isActive(true)
                .build();
        PatientProfile childProfile = PatientProfile.builder()
                .patientProfileId(childProfileId)
                .account(parentAccount)
                .fullName("Nguyễn Bé Con")
                .phoneNumber("0903334444")
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(2019, 4, 10))
                .relationship("CHILD")
                .build();
        PatientProfile selfProfile = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID())
                .account(parentAccount)
                .fullName("Nguyễn Văn Cha")
                .relationship("SELF")
                .build();

        when(patientProfileRepository.findById(childProfileId)).thenReturn(Optional.of(childProfile));
        when(patientProfileRepository.findAllByAccount_UserIdAndDeletedFalse(accountId))
                .thenReturn(List.of(selfProfile, childProfile));
        when(patientProfileRepository.save(any(PatientProfile.class))).thenAnswer(i -> i.getArgument(0));
        when(recordRepository.findAllByPatientProfile_PatientProfileIdAndDeletedFalseOrderByCreatedAtDesc(childProfileId))
                .thenReturn(List.of());

        AdminSavePatientRequest req = new AdminSavePatientRequest(
                "Nguyễn Bé Con Đã Sửa",
                "0905556666",
                null,
                null,
                Gender.MALE,
                LocalDate.of(2019, 4, 10),
                "12 Lý Thường Kiệt",
                "Thành phố Hà Nội",
                "Hoàn Kiếm",
                "Trần Hưng Đạo",
                "child@tnt.vn"
        );

        var response = adminController.updatePatient(childProfileId, req, null, null);
        PatientAdminResponse body = response.getBody().getData();

        // Tài khoản chính của phụ huynh không bị ghi đè tên/SĐT/email của hồ sơ con
        assertEquals("Nguyễn Văn Cha", parentAccount.getFullName());
        assertEquals("0901112222", parentAccount.getPhoneNumber());
        assertEquals("cha@tnt.vn", parentAccount.getEmail());
        verify(accountRepository, never()).save(any());

        // Không trả literal "Chưa cập nhật" vào field dữ liệu identityNumber
        assertNull(body.identityNumber());
        assertEquals("0905556666", body.phoneNumber());
    }
}
