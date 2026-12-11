package com.hostelsync.backend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

public record AdmissionCycleSummaryDto(
        String academicYear,
        boolean admissionsOpen,
        LocalDate admissionStartDate,
        LocalDate admissionLastDate,
        boolean submissionOpenNow,
        Integer boysSeatLimit,
        Integer girlsSeatLimit,
        int openQuotaPct,
        int obcQuotaPct,
        int scQuotaPct,
        int stQuotaPct,
        int vjntQuotaPct,
        int ewsQuotaPct,
        boolean meritListPublished,
        String meritListTitle,
        LocalDateTime publishedAt,
        String publishedBy,
        long boysTotalBeds,
        long boysOccupiedBeds,
        long boysVacantBeds,
        long girlsTotalBeds,
        long girlsOccupiedBeds,
        long girlsVacantBeds,
        long boysApplicantsCount,
        long girlsApplicantsCount,
        Map<String, Long> categoryBreakdown
) {}
