package com.hostelsync.backend.repository;

import com.hostelsync.backend.entity.AdmissionCycleConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AdmissionCycleConfigRepository extends JpaRepository<AdmissionCycleConfig, Long> {
}
