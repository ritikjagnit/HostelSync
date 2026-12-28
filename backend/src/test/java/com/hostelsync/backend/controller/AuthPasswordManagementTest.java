package com.hostelsync.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hostelsync.backend.dto.ChangePasswordRequestDto;
import com.hostelsync.backend.dto.ForgotPasswordRequestDto;
import com.hostelsync.backend.dto.LoginRequestDto;
import com.hostelsync.backend.dto.ResetPasswordRequestDto;
import com.hostelsync.backend.entity.Role;
import com.hostelsync.backend.entity.User;
import com.hostelsync.backend.repository.UserRepository;
import com.hostelsync.backend.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
public class AuthPasswordManagementTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;

    private User testUser;
    private String token;

    @BeforeEach
    void setUp() {
        testUser = new User("Ritik Test", "ritik.pwdtest@gpsakoli.ac.in",
                passwordEncoder.encode("Temp@123"), Role.STUDENT, true);
        testUser.setUsername("ritik.9901");
        testUser = userRepository.save(testUser);
        token = jwtTokenProvider.generateToken(testUser);
    }

    @Test
    @DisplayName("Authenticated user can change password and log in with new password")
    void testChangePasswordSuccessAndValidation() throws Exception {
        mockMvc.perform(post("/api/auth/change-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequestDto("Temp@123", "NewPass@999"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequestDto("WrongPass", "NewPass@999"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Current password is incorrect")));

        mockMvc.perform(post("/api/auth/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequestDto("Temp@123", "NewPass@999"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", containsString("Password updated successfully")));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequestDto("ritik.9901", "NewPass@999"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", not(emptyString())));
    }

    @Test
    @DisplayName("Forgot password issues OTP hash and reset-password validates & clears OTP")
    void testForgotAndResetPasswordWithOtp() throws Exception {
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ForgotPasswordRequestDto("ritik.9901"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maskedEmail", containsString("@gpsakoli.ac.in")));

        User reloaded = userRepository.findById(testUser.getId()).orElseThrow();
        assertNotNull(reloaded.getResetOtpHash());
        assertNotNull(reloaded.getResetOtpExpiresAt());

        reloaded.setResetOtpHash(passwordEncoder.encode("482913"));
        reloaded.setResetOtpExpiresAt(Instant.now().plus(10, ChronoUnit.MINUTES));
        userRepository.saveAndFlush(reloaded);

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequestDto("ritik.9901", "000000", "Reset@777"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Invalid 6-digit OTP")));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequestDto("ritik.9901", "482913", "Reset@777"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", containsString("Password reset successfully")));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequestDto("ritik.9901", "482913", "Reset@888"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequestDto("ritik.pwdtest@gpsakoli.ac.in", "Reset@777"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", not(emptyString())));
    }
}
