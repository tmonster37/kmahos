package com.hospital.api.dto.response;

import com.hospital.api.constant.Gender;
import com.hospital.api.entity.Account;
import com.hospital.api.entity.PatientProfile;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record PatientProfileResponse(
        UUID patientProfileId,
        String patientCode,
        String fullName,
        String phoneNumber,
        String identityNumber,
        String healthInsuranceNumber,
        Gender gender,
        LocalDate dateOfBirth,
        String streetAddress,
        String province,
        String district,
        String ward,
        boolean isLinked,
        String relationship,
        String email,
        BigDecimal balance,
        String allergies,
        String medicalHistory,
        Instant createdAt
) {
    public PatientProfileResponse(
            UUID patientProfileId, String fullName, String phoneNumber,
            String identityNumber, String healthInsuranceNumber, Gender gender,
            LocalDate dateOfBirth, String streetAddress, String province,
            String district, String ward, boolean isLinked
    ) {
        this(patientProfileId, buildPatientCode(patientProfileId), fullName, phoneNumber, identityNumber,
                healthInsuranceNumber, gender, dateOfBirth, streetAddress, province, district, ward,
                isLinked, "SELF", null, BigDecimal.ZERO, null, null, null);
    }

    public PatientProfileResponse(
            UUID patientProfileId, String fullName, String phoneNumber,
            String identityNumber, String healthInsuranceNumber, Gender gender,
            LocalDate dateOfBirth, String streetAddress, String province,
            String district, String ward, boolean isLinked, String relationship
    ) {
        this(patientProfileId, buildPatientCode(patientProfileId), fullName, phoneNumber, identityNumber,
                healthInsuranceNumber, gender, dateOfBirth, streetAddress, province, district, ward,
                isLinked, relationship, null, BigDecimal.ZERO, null, null, null);
    }

    public static String buildPatientCode(UUID profileId) {
        if (profileId == null) return null;
        String idStr = profileId.toString().replace("-", "").toUpperCase();
        return "BN-" + idStr.substring(0, 6);
    }

    public static PatientProfileResponse fromEntity(PatientProfile p) {
        if (p == null) return null;
        Account acc = p.getAccount();
        return new PatientProfileResponse(
                p.getPatientProfileId(),
                buildPatientCode(p.getPatientProfileId()),
                p.getFullName(),
                p.getPhoneNumber(),
                p.getIdentityNumber(),
                p.getHealthInsuranceNumber(),
                p.getGender(),
                p.getDateOfBirth(),
                p.getStreetAddress(),
                p.getProvince(),
                p.getDistrict(),
                p.getWard(),
                p.isLinked(),
                p.getRelationship() != null ? p.getRelationship() : "SELF",
                acc != null ? acc.getEmail() : null,
                acc != null && acc.getBalance() != null ? acc.getBalance() : BigDecimal.ZERO,
                p.getAllergies(),
                p.getMedicalHistory(),
                p.getCreatedAt()
        );
    }
}
