package com.hostelsync.backend.service;

import com.hostelsync.backend.dto.*;
import com.hostelsync.backend.entity.User;
import com.hostelsync.backend.repository.UserRepository;
import com.hostelsync.backend.security.JwtTokenProvider;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

/**
 * Service managing user authentication, credential validation, password updates,
 * and email OTP password recovery.
 */
@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long OTP_TTL_MINUTES = 15;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final CredentialEmailService credentialEmailService;
    private final PortalNotificationService notificationService;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider tokenProvider,
                       CredentialEmailService credentialEmailService,
                       PortalNotificationService notificationService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
        this.credentialEmailService = credentialEmailService;
        this.notificationService = notificationService;
    }

    /**
     * Authenticates credentials, checks account active status, and returns signed JWT token.
     */
    @Transactional(readOnly = true)
    public AuthResponseDto login(LoginRequestDto loginRequest) {
        String identifier = loginRequest.email().trim();
        User user = userRepository.findByEmailIgnoreCase(identifier)
                .or(() -> userRepository.findByUsernameIgnoreCase(identifier))
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!user.isActive()) {
            throw new DisabledException("User account is inactive. Please contact administration.");
        }

        if (!passwordEncoder.matches(loginRequest.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        String token = tokenProvider.generateToken(user);
        UserSummaryDto userSummary = UserSummaryDto.fromEntity(user);

        return AuthResponseDto.of(token, tokenProvider.getExpirationMs(), userSummary);
    }

    /**
     * Fetches current authenticated user profile by email.
     */
    @Transactional(readOnly = true)
    public UserSummaryDto getCurrentUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

        return UserSummaryDto.fromEntity(user);
    }

    /**
     * Allows a signed-in user to change their own password after verifying their current password.
     */
    @Transactional
    public void changePassword(String userEmail, ChangePasswordRequestDto request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User account not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be different from your current password.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setResetOtpHash(null);
        user.setResetOtpExpiresAt(null);
        userRepository.save(user);

        notificationService.notifyUser(
                user,
                "SECURITY",
                "NORMAL",
                "Portal Password Updated",
                "Your HostelSync account password was changed successfully.",
                "/login",
                user.getFullName()
        );
    }

    /**
     * Issues a 6-digit password-reset OTP valid for 15 minutes and emails it to the user.
     */
    @Transactional
    public Map<String, Object> requestPasswordResetOtp(ForgotPasswordRequestDto request) {
        String identifier = request.identifier().trim();
        User user = userRepository.findByEmailIgnoreCase(identifier)
                .or(() -> userRepository.findByUsernameIgnoreCase(identifier))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No active account found with that username or registered email."
                ));

        if (!user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This hostel account is inactive. Please contact Hostel Administration."
            );
        }

        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        user.setResetOtpHash(passwordEncoder.encode(otp));
        user.setResetOtpExpiresAt(Instant.now().plus(OTP_TTL_MINUTES, ChronoUnit.MINUTES));
        userRepository.save(user);

        CredentialEmailService.EmailDispatchResult emailResult = credentialEmailService.sendPasswordResetOtp(
                user.getEmail(),
                user.getFullName(),
                user.getUsername(),
                otp
        );

        return Map.of(
                "emailSent", emailResult.sent(),
                "maskedEmail", maskEmail(user.getEmail()),
                "message", emailResult.sent()
                        ? "6-digit verification OTP sent to " + maskEmail(user.getEmail()) + " (valid for 15 minutes)."
                        : emailResult.message()
        );
    }

    /**
     * Verifies a 6-digit OTP and resets the user's password cleanly.
     */
    @Transactional
    public void resetPasswordWithOtp(ResetPasswordRequestDto request) {
        String identifier = request.identifier().trim();
        User user = userRepository.findByEmailIgnoreCase(identifier)
                .or(() -> userRepository.findByUsernameIgnoreCase(identifier))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No account found with that username or registered email."
                ));

        if (user.getResetOtpHash() == null || user.getResetOtpExpiresAt() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No active reset code found. Please request a new OTP first."
            );
        }

        if (Instant.now().isAfter(user.getResetOtpExpiresAt())) {
            user.setResetOtpHash(null);
            user.setResetOtpExpiresAt(null);
            userRepository.save(user);
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Your verification OTP has expired. Please request a new 6-digit OTP."
            );
        }

        if (!passwordEncoder.matches(request.otp().trim(), user.getResetOtpHash())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid 6-digit OTP. Please check your email and try again."
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setResetOtpHash(null);
        user.setResetOtpExpiresAt(null);
        userRepository.save(user);

        notificationService.notifyUser(
                user,
                "SECURITY",
                "IMPORTANT",
                "Password Reset Completed",
                "Your HostelSync password was reset via email verification OTP.",
                "/login",
                user.getFullName()
        );
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "registered email";
        int atIdx = email.indexOf('@');
        String local = email.substring(0, atIdx);
        String domain = email.substring(atIdx);
        if (local.length() <= 2) return local.charAt(0) + "***" + domain;
        return local.substring(0, 2) + "***" + local.charAt(local.length() - 1) + domain;
    }
}
