package com.hostelsync.backend.dto;

import java.time.Instant;

public record PortalNotificationDto(
        Long id,
        String category,
        String priority,
        String title,
        String message,
        String actionUrl,
        String actorName,
        boolean read,
        boolean broadcast,
        Instant createdAt
) {}
