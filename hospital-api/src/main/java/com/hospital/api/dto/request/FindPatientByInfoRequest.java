package com.hospital.api.dto.request;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.hospital.api.common.FlexibleLocalDateDeserializer;
import com.hospital.api.constant.Gender;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record FindPatientByInfoRequest(
        @NotBlank(message = "Họ và tên không được để trống")
        String fullName,

        @JsonDeserialize(using = FlexibleLocalDateDeserializer.class)
        LocalDate dateOfBirth,

        @NotNull(message = "Giới tính không được để trống")
        Gender gender,

        String identityNumber, // Số CCCD / CMND (tùy chọn)
        String province,       // Tỉnh / Thành phố (tùy chọn)
        Integer birthYear      // Năm sinh (tùy chọn thay thế khi chỉ nhớ năm sinh)
) {
    public FindPatientByInfoRequest(
            String fullName,
            LocalDate dateOfBirth,
            Gender gender,
            String identityNumber,
            String province
    ) {
        this(fullName, dateOfBirth, gender, identityNumber, province, null);
    }
}
