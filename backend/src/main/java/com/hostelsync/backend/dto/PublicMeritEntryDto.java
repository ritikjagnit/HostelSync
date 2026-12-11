package com.hostelsync.backend.dto;

import com.hostelsync.backend.entity.ApplicationStatus;

public record PublicMeritEntryDto(
        Integer meritRank,
        String applicationNumber,
        String fullName,
        String enrollmentNumber,
        String course,
        Integer semester,
        String gender,
        String category,
        Double meritPercentage,
        Double distanceFromCollege,
        String allottedQuota,
        ApplicationStatus status,
        String allocatedHostelName,
        String allocatedRoomNumber,
        Integer allocatedRoomFloor
) {}
