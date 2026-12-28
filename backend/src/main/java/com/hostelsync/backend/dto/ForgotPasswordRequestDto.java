package com.hostelsync.backend.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request payload to send a password-reset verification OTP to a user's email.
 */
public record ForgotPasswordRequestDto(
        @NotBlank(message = "Username or registered email is required")
        String identifier
) {}
