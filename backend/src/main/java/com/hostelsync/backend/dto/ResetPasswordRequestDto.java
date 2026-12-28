package com.hostelsync.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request payload to reset account password using a verified 6-digit email OTP.
 */
public record ResetPasswordRequestDto(
        @NotBlank(message = "Username or registered email is required")
        String identifier,

        @NotBlank(message = "6-digit verification OTP is required")
        String otp,

        @NotBlank(message = "New password is required")
        @Size(min = 6, max = 100, message = "New password must be between 6 and 100 characters")
        String newPassword
) {}
