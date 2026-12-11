package com.hostelsync.backend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record PublicMeritListDto(
        boolean published,
        boolean admissionsOpen,
        LocalDate admissionStartDate,
        LocalDate admissionLastDate,
        boolean submissionOpenNow,
        String academicYear,
        String meritListTitle,
        LocalDateTime publishedAt,
        long boysVacantBeds,
        long girlsVacantBeds,
        long totalSelectedBoys,
        long totalSelectedGirls,
        long totalWaitlisted,
        List<PublicMeritEntryDto> entries
) {}
