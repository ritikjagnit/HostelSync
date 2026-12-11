package com.hostelsync.backend.dto;

import java.util.List;

public record MeritListGenerateResultDto(
        String academicYear,
        int boysSeatsTargeted,
        int boysSelectedCount,
        int girlsSeatsTargeted,
        int girlsSelectedCount,
        int waitlistedCount,
        String summaryMessage,
        List<HostelApplicationResponseDto> rankedApplications
) {}
