package com.hostelsync.backend.service;

import com.hostelsync.backend.dto.PortalNotificationDto;
import com.hostelsync.backend.entity.PortalNotification;
import com.hostelsync.backend.entity.Role;
import com.hostelsync.backend.entity.User;
import com.hostelsync.backend.repository.PortalNotificationRepository;
import com.hostelsync.backend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

/**
 * Publishes and retrieves real-time activity notifications for Students, Wardens, and Admins
 * whenever actions are submitted, reviewed, approved, or resolved.
 */
@Service
@Transactional
public class PortalNotificationService {

    private static final Logger log = LoggerFactory.getLogger(PortalNotificationService.class);

    private final PortalNotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public PortalNotificationService(
            PortalNotificationRepository notificationRepository,
            UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    public void notifyUser(
            User recipient,
            String category,
            String priority,
            String title,
            String message,
            String actionUrl,
            String actorName) {
        if (recipient == null) return;
        saveNotification(recipient, recipient.getRole(), category, priority, title, message, actionUrl, actorName);
    }

    public void notifyRole(
            Role targetRole,
            String category,
            String priority,
            String title,
            String message,
            String actionUrl,
            String actorName) {
        saveNotification(null, targetRole, category, priority, title, message, actionUrl, actorName);
    }

    public void notifyStaff(
            String category,
            String priority,
            String title,
            String message,
            String actorName) {
        saveNotification(null, Role.ADMIN, category, priority, title, message, "/admin", actorName);
        saveNotification(null, Role.WARDEN, category, priority, title, message, "/warden", actorName);
    }

    @Transactional(readOnly = true)
    public List<PortalNotificationDto> getFeedForUser(String email) {
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            return List.of();
        }
        return notificationRepository
                .findFeedForUser(user.getId(), user.getRole(), PageRequest.of(0, 40))
                .stream()
                .map(this::mapToDto)
                .toList();
    }

    public void markAsRead(String email, Long notificationId) {
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) return;
        notificationRepository.findById(notificationId).ifPresent(n -> {
            if (n.getRecipientUser() != null && n.getRecipientUser().getId().equals(user.getId())) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        });
    }

    public void markAllAsRead(String email) {
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) return;
        List<PortalNotification> items = notificationRepository.findFeedForUser(user.getId(), user.getRole(), PageRequest.of(0, 40));
        List<PortalNotification> personalUnread = items.stream()
                .filter(n -> n.getRecipientUser() != null && n.getRecipientUser().getId().equals(user.getId()) && !n.isRead())
                .peek(n -> n.setRead(true))
                .toList();
        if (!personalUnread.isEmpty()) {
            notificationRepository.saveAll(personalUnread);
        }
    }

    private void saveNotification(
            User recipient,
            Role targetRole,
            String category,
            String priority,
            String title,
            String message,
            String actionUrl,
            String actorName) {
        try {
            PortalNotification n = new PortalNotification();
            n.setRecipientUser(recipient);
            n.setTargetRole(targetRole);
            n.setCategory(StringUtils.hasText(category) ? category : "SYSTEM");
            n.setPriority(StringUtils.hasText(priority) ? priority : "NORMAL");
            n.setTitle(truncate(title, 180));
            n.setMessage(truncate(message, 500));
            n.setActionUrl(actionUrl);
            n.setActorName(truncate(StringUtils.hasText(actorName) ? actorName : "HostelSync", 120));
            notificationRepository.save(n);
        } catch (Exception ex) {
            log.warn("Could not persist portal notification [{}]: {}", title, ex.getMessage());
        }
    }

    private String truncate(String val, int max) {
        if (val == null) return "";
        String clean = val.trim();
        return clean.length() <= max ? clean : clean.substring(0, max - 3) + "...";
    }

    private PortalNotificationDto mapToDto(PortalNotification n) {
        return new PortalNotificationDto(
                n.getId(),
                n.getCategory(),
                n.getPriority(),
                n.getTitle(),
                n.getMessage(),
                n.getActionUrl(),
                n.getActorName(),
                n.isRead(),
                n.getRecipientUser() == null,
                n.getCreatedAt()
        );
    }
}
