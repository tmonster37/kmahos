package com.hospital.api.dto.request;

import com.hospital.api.constant.OtpPurpose;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record VerifyOtpRequest(
        String email,

        String phoneNumber,

        @NotBlank(message = "Mã OTP không được để trống")
        String otpCode,

        @NotNull(message = "Mục đích xác thực mã OTP không được để trống")
        OtpPurpose purpose
) {
    public VerifyOtpRequest(String email, String otpCode, OtpPurpose purpose) {
        this(email, null, otpCode, purpose);
    }
}
