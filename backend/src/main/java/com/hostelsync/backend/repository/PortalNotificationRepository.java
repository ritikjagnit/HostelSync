package com.hostelsync.backend.repository;

import com.hostelsync.backend.entity.PortalNotification;
import com.hostelsync.backend.entity.Role;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PortalNotificationRepository extends JpaRepository<PortalNotification, Long> {

    @Query("SELECT n FROM PortalNotification n WHERE " +
           "(n.recipientUser.id = :userId) OR " +
           "(n.recipientUser IS NULL AND (n.targetRole = :role OR n.targetRole IS NULL)) " +
           "ORDER BY n.createdAt DESC, n.id DESC")
    List<PortalNotification> findFeedForUser(
            @Param("userId") Long userId,
            @Param("role") Role role,
            Pageable pageable
    );
}
