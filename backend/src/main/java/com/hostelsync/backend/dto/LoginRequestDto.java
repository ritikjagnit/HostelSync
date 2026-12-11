package com.hostelsync.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Inbound payload for user authentication requests (accepts institutional email or student username).
 */
public record LoginRequestDto(
        @NotBlank(message = "Email or username is required")
        @Size(max = 150, message = "Email or username cannot exceed 150 characters")
        String email,

        @NotBlank(message = "Password is required")
        @Size(max = 100, message = "Password cannot exceed 100 characters")
        String password
) {}
