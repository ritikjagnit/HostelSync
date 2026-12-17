package com.hostelsync.backend.controller;

import com.hostelsync.backend.dto.PortalNotificationDto;
import com.hostelsync.backend.service.PortalNotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Authenticated feed for cross-device (PC & Mobile) activity notifications
 * across Student, Warden, and Admin portals.
 */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final PortalNotificationService notificationService;

    public NotificationController(PortalNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<List<PortalNotificationDto>> getMyNotifications(Authentication authentication) {
        return ResponseEntity.ok(notificationService.getFeedForUser(authentication.getName()));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<Map<String, Object>> markRead(
            @PathVariable Long id,
            Authentication authentication) {
        notificationService.markAsRead(authentication.getName(), id);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PostMapping("/read-all")
    public ResponseEntity<Map<String, Object>> markAllRead(Authentication authentication) {
        notificationService.markAllAsRead(authentication.getName());
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
