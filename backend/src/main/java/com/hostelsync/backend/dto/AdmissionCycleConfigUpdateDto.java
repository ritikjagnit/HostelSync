package com.hostelsync.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;

public record AdmissionCycleConfigUpdateDto(
        @NotBlank(message = "Academic year is required")
        String academicYear,
        boolean admissionsOpen,
        LocalDate admissionStartDate,
        LocalDate admissionLastDate,
        @Min(value = 0, message = "Boys seat limit cannot be negative")
        Integer boysSeatLimit,
        @Min(value = 0, message = "Girls seat limit cannot be negative")
        Integer girlsSeatLimit,
        @Min(0) @Max(100) int openQuotaPct,
        @Min(0) @Max(100) int obcQuotaPct,
        @Min(0) @Max(100) int scQuotaPct,
        @Min(0) @Max(100) int stQuotaPct,
        @Min(0) @Max(100) int vjntQuotaPct,
        @Min(0) @Max(100) int ewsQuotaPct,
        String meritListTitle
) {}
