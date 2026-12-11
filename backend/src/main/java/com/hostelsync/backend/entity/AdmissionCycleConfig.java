package com.hostelsync.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Stores institutional admission intake configuration, Maharashtra DTE category
 * reservation percentages, and merit list publication state for an academic year.
 */
@Entity
@Table(name = "admission_cycle_configs")
public class AdmissionCycleConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Academic year is required")
    @Column(name = "academic_year", nullable = false, length = 30)
    private String academicYear = "2026-27";

    @Column(name = "admissions_open", nullable = false)
    private boolean admissionsOpen = true;

    @Column(name = "admission_start_date")
    private LocalDate admissionStartDate;

    @Column(name = "admission_last_date")
    private LocalDate admissionLastDate;

    @Min(0)
    @Column(name = "boys_seat_limit")
    private Integer boysSeatLimit = 0; // 0 = auto-sync with vacant boys hostel beds

    @Min(0)
    @Column(name = "girls_seat_limit")
    private Integer girlsSeatLimit = 0; // 0 = auto-sync with vacant girls hostel beds

    @Min(0) @Max(100)
    @Column(name = "open_quota_pct", nullable = false)
    private int openQuotaPct = 40;

    @Min(0) @Max(100)
    @Column(name = "obc_quota_pct", nullable = false)
    private int obcQuotaPct = 19;

    @Min(0) @Max(100)
    @Column(name = "sc_quota_pct", nullable = false)
    private int scQuotaPct = 13;

    @Min(0) @Max(100)
    @Column(name = "st_quota_pct", nullable = false)
    private int stQuotaPct = 7;

    @Min(0) @Max(100)
    @Column(name = "vjnt_quota_pct", nullable = false)
    private int vjntQuotaPct = 11;

    @Min(0) @Max(100)
    @Column(name = "ews_quota_pct", nullable = false)
    private int ewsQuotaPct = 10;

    @Column(name = "merit_list_published", nullable = false)
    private boolean meritListPublished = false;

    @Column(name = "merit_list_title", nullable = false, length = 200)
    private String meritListTitle = "AY 2026-27 First Provisional & Final Hostel Merit List";

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "published_by", length = 150)
    private String publishedBy;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public AdmissionCycleConfig() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getAcademicYear() {
        return academicYear;
    }

    public void setAcademicYear(String academicYear) {
        this.academicYear = academicYear;
    }

    public boolean isAdmissionsOpen() {
        return admissionsOpen;
    }

    public void setAdmissionsOpen(boolean admissionsOpen) {
        this.admissionsOpen = admissionsOpen;
    }

    public LocalDate getAdmissionStartDate() {
        return admissionStartDate;
    }

    public void setAdmissionStartDate(LocalDate admissionStartDate) {
        this.admissionStartDate = admissionStartDate;
    }

    public LocalDate getAdmissionLastDate() {
        return admissionLastDate;
    }

    public void setAdmissionLastDate(LocalDate admissionLastDate) {
        this.admissionLastDate = admissionLastDate;
    }

    public Integer getBoysSeatLimit() {
        return boysSeatLimit;
    }

    public void setBoysSeatLimit(Integer boysSeatLimit) {
        this.boysSeatLimit = boysSeatLimit;
    }

    public Integer getGirlsSeatLimit() {
        return girlsSeatLimit;
    }

    public void setGirlsSeatLimit(Integer girlsSeatLimit) {
        this.girlsSeatLimit = girlsSeatLimit;
    }

    public int getOpenQuotaPct() {
        return openQuotaPct;
    }

    public void setOpenQuotaPct(int openQuotaPct) {
        this.openQuotaPct = openQuotaPct;
    }

    public int getObcQuotaPct() {
        return obcQuotaPct;
    }

    public void setObcQuotaPct(int obcQuotaPct) {
        this.obcQuotaPct = obcQuotaPct;
    }

    public int getScQuotaPct() {
        return scQuotaPct;
    }

    public void setScQuotaPct(int scQuotaPct) {
        this.scQuotaPct = scQuotaPct;
    }

    public int getStQuotaPct() {
        return stQuotaPct;
    }

    public void setStQuotaPct(int stQuotaPct) {
        this.stQuotaPct = stQuotaPct;
    }

    public int getVjntQuotaPct() {
        return vjntQuotaPct;
    }

    public void setVjntQuotaPct(int vjntQuotaPct) {
        this.vjntQuotaPct = vjntQuotaPct;
    }

    public int getEwsQuotaPct() {
        return ewsQuotaPct;
    }

    public void setEwsQuotaPct(int ewsQuotaPct) {
        this.ewsQuotaPct = ewsQuotaPct;
    }

    public boolean isMeritListPublished() {
        return meritListPublished;
    }

    public void setMeritListPublished(boolean meritListPublished) {
        this.meritListPublished = meritListPublished;
    }

    public String getMeritListTitle() {
        return meritListTitle;
    }

    public void setMeritListTitle(String meritListTitle) {
        this.meritListTitle = meritListTitle;
    }

    public LocalDateTime getPublishedAt() {
        return publishedAt;
    }

    public void setPublishedAt(LocalDateTime publishedAt) {
        this.publishedAt = publishedAt;
    }

    public String getPublishedBy() {
        return publishedBy;
    }

    public void setPublishedBy(String publishedBy) {
        this.publishedBy = publishedBy;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
