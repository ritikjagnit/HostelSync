package com.hostelsync.backend.controller;

import com.hostelsync.backend.dto.*;
import com.hostelsync.backend.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * REST controller managing authentication, password updates, OTP recovery, and current user retrieval.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /**
     * Authenticates credentials and returns a signed JWT token.
     */
    @PostMapping("/login")
    public ResponseEntity<AuthResponseDto> login(@Valid @RequestBody LoginRequestDto loginRequest) {
        AuthResponseDto response = authService.login(loginRequest);
        return ResponseEntity.ok(response);
    }

    /**
     * Retrieves authenticated user summary from the active security context.
     */
    @GetMapping("/me")
    public ResponseEntity<UserSummaryDto> getCurrentUser(Authentication authentication) {
        UserSummaryDto userSummary = authService.getCurrentUser(authentication.getName());
        return ResponseEntity.ok(userSummary);
    }

    /**
     * Changes password for the currently authenticated Student, Warden, or Admin user.
     */
    @PostMapping("/change-password")
    public ResponseEntity<Map<String, String>> changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequestDto request) {
        authService.changePassword(authentication.getName(), request);
        return ResponseEntity.ok(Map.of(
                "message", "Password updated successfully! Use your new password next time you sign in."
        ));
    }

    /**
     * Public endpoint: sends a 6-digit password reset OTP to the user's registered email.
     */
    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequestDto request) {
        return ResponseEntity.ok(authService.requestPasswordResetOtp(request));
    }

    /**
     * Public endpoint: resets user password after verifying 6-digit email OTP.
     */
    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, String>> resetPassword(
            @Valid @RequestBody ResetPasswordRequestDto request) {
        authService.resetPasswordWithOtp(request);
        return ResponseEntity.ok(Map.of(
                "message", "Password reset successfully! You can now sign in with your new password."
        ));
    }
}
