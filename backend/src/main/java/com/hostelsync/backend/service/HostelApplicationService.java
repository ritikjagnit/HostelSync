package com.hostelsync.backend.service;

import com.hostelsync.backend.dto.*;
import com.hostelsync.backend.entity.*;
import com.hostelsync.backend.exception.DuplicateResourceException;
import com.hostelsync.backend.exception.InvalidOperationException;
import com.hostelsync.backend.exception.ResourceNotFoundException;
import com.hostelsync.backend.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Service managing student hostel registration, automated merit & category evaluation,
 * publication of merit lists, selection, and admission room allocation.
 */
@Service
@Transactional
public class HostelApplicationService {

    private static final Comparator<HostelApplication> MERIT_COMPARATOR = Comparator
            .comparing(HostelApplication::getMeritPercentage, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(HostelApplication::getDistanceFromCollege, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(HostelApplication::getAppliedAt, Comparator.nullsLast(Comparator.naturalOrder()));

    private final HostelApplicationRepository applicationRepository;
    private final AdmissionCycleConfigRepository cycleConfigRepository;
    private final HostelRepository hostelRepository;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final RoomRepository roomRepository;
    private final RoomAllocationRepository roomAllocationRepository;
    private final PasswordEncoder passwordEncoder;
    private final CredentialEmailService credentialEmailService;
    private final PortalNotificationService notificationService;

    public HostelApplicationService(
            HostelApplicationRepository applicationRepository,
            AdmissionCycleConfigRepository cycleConfigRepository,
            HostelRepository hostelRepository,
            StudentRepository studentRepository,
            UserRepository userRepository,
            RoomRepository roomRepository,
            RoomAllocationRepository roomAllocationRepository,
            PasswordEncoder passwordEncoder,
            CredentialEmailService credentialEmailService,
            PortalNotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.cycleConfigRepository = cycleConfigRepository;
        this.hostelRepository = hostelRepository;
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.roomRepository = roomRepository;
        this.roomAllocationRepository = roomAllocationRepository;
        this.passwordEncoder = passwordEncoder;
        this.credentialEmailService = credentialEmailService;
        this.notificationService = notificationService;
    }

    /**
     * Public registration: prospective student submits an application for hostel admission.
     */
    public HostelApplicationResponseDto apply(HostelApplicationApplyDto dto) {
        AdmissionCycleConfig config = getOrCreateCycleConfig();
        LocalDate today = LocalDate.now();
        if (!config.isAdmissionsOpen()) {
            throw new InvalidOperationException("Online hostel admissions for AY " + config.getAcademicYear() + " are currently closed by the Hostel Administration.");
        }
        if (config.getAdmissionStartDate() != null && today.isBefore(config.getAdmissionStartDate())) {
            throw new InvalidOperationException("Hostel admissions for AY " + config.getAcademicYear()
                    + " will open on " + config.getAdmissionStartDate() + ". Early submissions are not accepted yet.");
        }
        if (config.getAdmissionLastDate() != null && today.isAfter(config.getAdmissionLastDate())) {
            throw new InvalidOperationException("Hostel admission deadline (" + config.getAdmissionLastDate()
                    + ") has passed. Late submissions are not accepted.");
        }

        String enrollment = dto.enrollmentNumber().trim().toUpperCase();
        String email = dto.email().trim().toLowerCase();

        List<ApplicationStatus> activeStatuses = List.of(ApplicationStatus.PENDING, ApplicationStatus.SELECTED, ApplicationStatus.ADMITTED);
        if (applicationRepository.existsByEnrollmentNumberAndStatusIn(enrollment, activeStatuses)) {
            throw new DuplicateResourceException("An active hostel application already exists for enrollment number: " + enrollment);
        }

        if (applicationRepository.existsByEmailAndStatusIn(email, activeStatuses)) {
            throw new DuplicateResourceException("An active hostel application already exists for email: " + email);
        }

        String appNumber = generateUniqueApplicationNumber();
        String normalizedGender = dto.gender().trim().toUpperCase();

        HostelApplication application = new HostelApplication(
                appNumber,
                dto.fullName().trim(),
                email,
                dto.phone().trim(),
                enrollment,
                dto.course().trim(),
                dto.semester(),
                normalizedGender,
                dto.category().trim().toUpperCase(),
                dto.meritPercentage(),
                dto.parentName().trim(),
                dto.parentPhone().trim(),
                dto.homeAddress().trim(),
                dto.distanceFromCollege(),
                dto.remarks() != null ? dto.remarks().trim() : null
        );

        HostelApplication saved = applicationRepository.save(application);
        notificationService.notifyStaff(
                "ADMISSION",
                "NORMAL",
                "New Hostel Application: " + saved.getApplicationNumber(),
                saved.getFullName() + " (" + saved.getCourse() + ", " + saved.getMeritPercentage() + "%) applied.",
                saved.getFullName()
        );
        return mapToResponseDto(saved);
    }

    /**
     * Public application status tracking by application number, enrollment number, or email.
     */
    @Transactional(readOnly = true)
    public AdmissionPublicStatusDto getPublicStatus(String query) {
        if (!StringUtils.hasText(query)) {
            throw new ResourceNotFoundException("Application or enrollment number must be provided");
        }
        String cleanQuery = query.trim();

        HostelApplication application = applicationRepository.findByApplicationNumber(cleanQuery)
                .or(() -> applicationRepository.findByEnrollmentNumber(cleanQuery.toUpperCase()))
                .or(() -> applicationRepository.findByEmail(cleanQuery.toLowerCase()))
                .orElseThrow(() -> new ResourceNotFoundException("No application found with identifier: " + cleanQuery));

        return new AdmissionPublicStatusDto(
                application.getApplicationNumber(),
                application.getFullName(),
                application.getEnrollmentNumber(),
                application.getCourse(),
                application.getSemester(),
                application.getGender(),
                application.getCategory(),
                application.getMeritPercentage(),
                application.getStatus(),
                application.getRejectionReason(),
                application.getAllocatedHostel() != null ? application.getAllocatedHostel().getName() : null,
                application.getAllocatedRoom() != null ? application.getAllocatedRoom().getRoomNumber() : null,
                application.getAllocatedRoom() != null ? application.getAllocatedRoom().getFloor() : null,
                application.getAppliedAt(),
                application.getReviewedAt(),
                application.getMeritRank(),
                application.getAllottedQuota(),
                application.getMeritRound()
        );
    }

    /**
     * Administrative & Warden: list applications with multi-criteria filtering and merit ranking.
     */
    @Transactional(readOnly = true)
    public List<HostelApplicationResponseDto> getApplications(
            ApplicationStatus status, String gender, String course, String search) {
        String cleanGender = StringUtils.hasText(gender) && !"ALL".equalsIgnoreCase(gender) ? gender.trim() : "";
        String cleanCourse = StringUtils.hasText(course) && !"ALL".equalsIgnoreCase(course) ? course.trim() : "";
        String cleanSearch = StringUtils.hasText(search) ? search.trim() : "";

        AdmissionCycleConfig config = cycleConfigRepository.findAll().stream().findFirst().orElse(null);
        List<HostelApplication> list = applicationRepository.searchApplications(status, cleanGender, cleanCourse, cleanSearch);
        return list.stream()
                .filter(app -> isWithinAdmissionDeadline(app, config))
                .sorted(Comparator
                        .comparing(HostelApplication::getMeritRank, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(MERIT_COMPARATOR))
                .map(this::mapToResponseDto)
                .toList();
    }

    /**
     * Administrative & Warden: get single application details.
     */
    @Transactional(readOnly = true)
    public HostelApplicationResponseDto getApplicationById(Long id) {
        HostelApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));
        return mapToResponseDto(app);
    }

    /**
     * Hostel In-Charge / Administrator updates review status (SELECTED or REJECTED).
     */
    public HostelApplicationResponseDto updateStatus(
            Long id, HostelApplicationStatusUpdateDto dto, String reviewerUsername) {
        HostelApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));

        if (app.getStatus() == ApplicationStatus.ADMITTED) {
            throw new InvalidOperationException("Cannot alter status: applicant is already admitted to hostel room");
        }

        app.setStatus(dto.status());
        if (dto.status() == ApplicationStatus.REJECTED) {
            app.setRejectionReason(StringUtils.hasText(dto.rejectionReason()) ? dto.rejectionReason().trim() : "Not selected on merit criteria");
            app.setAllottedQuota("NOT SELECTED");
            app.setAllocatedHostel(null);
            app.setAllocatedRoom(null);
        } else {
            app.setRejectionReason(null);
            if (dto.status() == ApplicationStatus.SELECTED && !StringUtils.hasText(app.getAllottedQuota())) {
                app.setAllottedQuota("MANUAL SELECTION");
            }
        }

        if (StringUtils.hasText(dto.remarks())) {
            app.setRemarks(dto.remarks().trim());
        }

        app.setReviewedBy(reviewerUsername);
        app.setReviewedAt(LocalDateTime.now());

        HostelApplication updated = applicationRepository.save(app);

        if (dto.status() == ApplicationStatus.SELECTED) {
            String blockName = updated.getAllocatedHostel() != null
                    ? updated.getAllocatedHostel().getName()
                    : ("MALE".equalsIgnoreCase(updated.getGender()) ? "Sahyadri Boys Hostel" : "Jijau Girls Hostel");
            Integer floorNum = updated.getAllocatedRoom() != null ? updated.getAllocatedRoom().getFloor() : null;
            String roomNum = updated.getAllocatedRoom() != null ? updated.getAllocatedRoom().getRoomNumber() : null;

            CredentialEmailService.EmailDispatchResult emailResult = credentialEmailService.sendSelectionNotification(
                    updated.getEmail(),
                    updated.getFullName(),
                    updated.getApplicationNumber(),
                    updated.getEnrollmentNumber(),
                    blockName,
                    floorNum,
                    roomNum,
                    updated.getAllottedQuota(),
                    updated.getMeritRank()
            );
            return mapToResponseDto(updated, null, null, emailResult.sent(), emailResult.message());
        }

        return mapToResponseDto(updated);
    }

    /**
     * Official Admission: assigns a room, initializes student credentials if needed,
     * and records the active room allocation.
     */
    public HostelApplicationResponseDto admitStudent(
            Long id, HostelApplicationAdmitDto dto, String reviewerUsername) {
        HostelApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));

        if (app.getStatus() == ApplicationStatus.ADMITTED) {
            throw new InvalidOperationException("Applicant is already admitted to room " +
                    (app.getAllocatedRoom() != null ? app.getAllocatedRoom().getRoomNumber() : ""));
        }

        Room room = roomRepository.findByIdWithLock(dto.roomId())
                .orElseThrow(() -> new ResourceNotFoundException("Room not found with id: " + dto.roomId()));

        Hostel hostel = room.getHostel();
        if (!hostel.isActive()) {
            throw new InvalidOperationException("Cannot admit student: Hostel '" + hostel.getName() + "' is inactive");
        }

        if (hostel.getHostelType() == HostelType.BOYS && !"MALE".equalsIgnoreCase(app.getGender())) {
            throw new InvalidOperationException("Cannot assign room in Boys Hostel (" + hostel.getName() + ") to a female applicant");
        }
        if (hostel.getHostelType() == HostelType.GIRLS && !"FEMALE".equalsIgnoreCase(app.getGender())) {
            throw new InvalidOperationException("Cannot assign room in Girls Hostel (" + hostel.getName() + ") to a male applicant");
        }

        long currentOccupancy = roomAllocationRepository.countByRoomIdAndStatus(room.getId(), AllocationStatus.ACTIVE);
        if (currentOccupancy >= room.getCapacity()) {
            throw new InvalidOperationException("Room " + room.getRoomNumber() +
                    " in hostel '" + hostel.getName() + "' is at full capacity (" +
                    room.getCapacity() + " beds allocated)");
        }

        String enrollment = app.getEnrollmentNumber().trim().toUpperCase();
        String email = app.getEmail().trim().toLowerCase();
        String rawPassword = StringUtils.hasText(dto.defaultPassword())
                ? dto.defaultPassword().trim()
                : generateReadablePassword();

        Student student = studentRepository.findByEnrollmentNumber(enrollment)
                .orElseGet(() -> {
                    User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
                        User newUser = new User(
                                app.getFullName().trim(),
                                email,
                                passwordEncoder.encode(rawPassword),
                                Role.STUDENT,
                                true
                        );
                        newUser.setUsername(generateUniqueUsername(app));
                        return userRepository.save(newUser);
                    });

                    boolean changed = false;
                    if (!StringUtils.hasText(user.getUsername())) {
                        user.setUsername(generateUniqueUsername(app));
                        changed = true;
                    }
                    if (!user.isActive()) {
                        user.setActive(true);
                        changed = true;
                    }
                    // Ensure newly admitted student's portal credentials match the emailed password
                    user.setPasswordHash(passwordEncoder.encode(rawPassword));
                    changed = true;
                    if (changed) {
                        user = userRepository.save(user);
                    }

                    Student newStudent = new Student(
                            enrollment,
                            app.getCourse().trim(),
                            app.getSemester(),
                            app.getPhone().trim(),
                            user
                    );
                    return studentRepository.save(newStudent);
                });

        User linkedUser = student.getUser();
        if (roomAllocationRepository.existsByStudentIdAndStatus(student.getId(), AllocationStatus.ACTIVE)) {
            throw new InvalidOperationException("Student " + student.getEnrollmentNumber() +
                    " already has an active room allocation");
        }

        boolean userChanged = false;
        if (!StringUtils.hasText(linkedUser.getUsername())) {
            linkedUser.setUsername(generateUniqueUsername(app));
            userChanged = true;
        }
        if (!linkedUser.isActive()) {
            linkedUser.setActive(true);
            userChanged = true;
        }
        linkedUser.setPasswordHash(passwordEncoder.encode(rawPassword));
        userChanged = true;
        if (userChanged) {
            userRepository.save(linkedUser);
        }
        String assignedUsername = linkedUser.getUsername();

        LocalDate allocDate = (dto.allocationDate() != null) ? dto.allocationDate() : LocalDate.now();
        RoomAllocation allocation = new RoomAllocation(
                student,
                room,
                allocDate,
                null,
                AllocationStatus.ACTIVE
        );
        roomAllocationRepository.save(allocation);

        app.setStatus(ApplicationStatus.ADMITTED);
        app.setAllocatedHostel(hostel);
        app.setAllocatedRoom(room);
        app.setStudent(student);
        app.setReviewedBy(reviewerUsername);
        app.setReviewedAt(LocalDateTime.now());

        HostelApplication saved = applicationRepository.save(app);

        notificationService.notifyUser(
                linkedUser,
                "ADMISSION",
                "NORMAL",
                "Welcome to " + hostel.getName() + "! Room " + room.getRoomNumber() + " Confirmed",
                "Your admission (" + saved.getApplicationNumber() + ") is complete. Room " + room.getRoomNumber() + " (Floor " + room.getFloor() + ") is active.",
                "/student",
                reviewerUsername
        );

        CredentialEmailService.EmailDispatchResult emailResult = credentialEmailService.sendAdmissionCredentials(
                email,
                app.getFullName().trim(),
                app.getApplicationNumber(),
                enrollment,
                hostel.getName(),
                room.getFloor(),
                room.getRoomNumber(),
                assignedUsername,
                rawPassword
        );

        return mapToResponseDto(saved, assignedUsername, rawPassword, emailResult.sent(), emailResult.message());
    }

    /**
     * Metric statistics for Admissions dashboard.
     */
    @Transactional(readOnly = true)
    public AdmissionStatsDto getAdmissionStats() {
        long total = applicationRepository.count();
        long pending = applicationRepository.countByStatus(ApplicationStatus.PENDING);
        long selected = applicationRepository.countByStatus(ApplicationStatus.SELECTED);
        long admitted = applicationRepository.countByStatus(ApplicationStatus.ADMITTED);
        long rejected = applicationRepository.countByStatus(ApplicationStatus.REJECTED);
        return new AdmissionStatsDto(total, pending, selected, admitted, rejected);
    }

    /**
     * Returns live hostel seat inventory + current admission cycle configuration.
     */
    public AdmissionCycleSummaryDto getAdmissionCycleSummary() {
        AdmissionCycleConfig config = getOrCreateCycleConfig();
        BedInventory inventory = computeLiveBedInventory();
        List<HostelApplication> allApps = applicationRepository.findAll();

        long boysApps = allApps.stream().filter(a -> "MALE".equalsIgnoreCase(a.getGender())).count();
        long girlsApps = allApps.stream().filter(a -> "FEMALE".equalsIgnoreCase(a.getGender())).count();

        Map<String, Long> categoryBreakdown = new LinkedHashMap<>();
        for (HostelApplication app : allApps) {
            String cat = normalizeCategoryBucket(app.getCategory());
            categoryBreakdown.merge(cat, 1L, Long::sum);
        }

        return new AdmissionCycleSummaryDto(
                config.getAcademicYear(),
                config.isAdmissionsOpen(),
                config.getAdmissionStartDate(),
                config.getAdmissionLastDate(),
                isSubmissionWindowOpen(config, LocalDate.now()),
                config.getBoysSeatLimit(),
                config.getGirlsSeatLimit(),
                config.getOpenQuotaPct(),
                config.getObcQuotaPct(),
                config.getScQuotaPct(),
                config.getStQuotaPct(),
                config.getVjntQuotaPct(),
                config.getEwsQuotaPct(),
                config.isMeritListPublished(),
                config.getMeritListTitle(),
                config.getPublishedAt(),
                config.getPublishedBy(),
                inventory.boysTotalBeds(),
                inventory.boysOccupiedBeds(),
                inventory.boysVacantBeds(),
                inventory.girlsTotalBeds(),
                inventory.girlsOccupiedBeds(),
                inventory.girlsVacantBeds(),
                boysApps,
                girlsApps,
                categoryBreakdown
        );
    }

    /**
     * Admin updates yearly intake settings, start/last dates, and DTE category reservation percentages.
     */
    public AdmissionCycleSummaryDto updateCycleConfig(AdmissionCycleConfigUpdateDto dto) {
        int sum = dto.openQuotaPct() + dto.obcQuotaPct() + dto.scQuotaPct()
                + dto.stQuotaPct() + dto.vjntQuotaPct() + dto.ewsQuotaPct();
        if (sum != 100) {
            throw new InvalidOperationException("Category quota percentages must add up to exactly 100% (currently " + sum + "%).");
        }
        if (dto.admissionStartDate() != null && dto.admissionLastDate() != null
                && dto.admissionLastDate().isBefore(dto.admissionStartDate())) {
            throw new InvalidOperationException("Admission last date (" + dto.admissionLastDate()
                    + ") cannot be earlier than start date (" + dto.admissionStartDate() + ").");
        }

        AdmissionCycleConfig config = getOrCreateCycleConfig();
        config.setAcademicYear(dto.academicYear().trim());
        config.setAdmissionsOpen(dto.admissionsOpen());
        config.setAdmissionStartDate(dto.admissionStartDate());
        config.setAdmissionLastDate(dto.admissionLastDate());
        config.setBoysSeatLimit(dto.boysSeatLimit() != null ? dto.boysSeatLimit() : 0);
        config.setGirlsSeatLimit(dto.girlsSeatLimit() != null ? dto.girlsSeatLimit() : 0);
        config.setOpenQuotaPct(dto.openQuotaPct());
        config.setObcQuotaPct(dto.obcQuotaPct());
        config.setScQuotaPct(dto.scQuotaPct());
        config.setStQuotaPct(dto.stQuotaPct());
        config.setVjntQuotaPct(dto.vjntQuotaPct());
        config.setEwsQuotaPct(dto.ewsQuotaPct());
        if (StringUtils.hasText(dto.meritListTitle())) {
            config.setMeritListTitle(dto.meritListTitle().trim());
        }
        config.setUpdatedAt(LocalDateTime.now());

        cycleConfigRepository.save(config);
        return getAdmissionCycleSummary();
    }

    /**
     * Automated Merit & Category Priority Engine:
     * Ranks PENDING / SELECTED candidates separately for Boys & Girls hostels based on
     * Merit % (DESC), Distance from Sakoli (DESC), and Category Reservation Quotas.
     */
    public MeritListGenerateResultDto generateMeritList(String reviewerUsername) {
        AdmissionCycleConfig config = getOrCreateCycleConfig();
        BedInventory inventory = computeLiveBedInventory();

        int boysTarget = (config.getBoysSeatLimit() != null && config.getBoysSeatLimit() > 0)
                ? config.getBoysSeatLimit()
                : (int) inventory.boysVacantBeds();
        int girlsTarget = (config.getGirlsSeatLimit() != null && config.getGirlsSeatLimit() > 0)
                ? config.getGirlsSeatLimit()
                : (int) inventory.girlsVacantBeds();

        List<HostelApplication> eligible = applicationRepository.findAll().stream()
                .filter(a -> a.getStatus() == ApplicationStatus.PENDING || a.getStatus() == ApplicationStatus.SELECTED)
                .filter(a -> isWithinAdmissionDeadline(a, config))
                .toList();

        List<HostelApplication> boysPool = eligible.stream()
                .filter(a -> "MALE".equalsIgnoreCase(a.getGender()))
                .sorted(MERIT_COMPARATOR)
                .toList();
        List<HostelApplication> girlsPool = eligible.stream()
                .filter(a -> "FEMALE".equalsIgnoreCase(a.getGender()))
                .sorted(MERIT_COMPARATOR)
                .toList();

        LocalDateTime now = LocalDateTime.now();
        String roundLabel = "AY " + config.getAcademicYear() + " Merit List";

        BlockMeritOutcome boysOutcome = allocateBlockByMeritAndQuota(boysPool, boysTarget, HostelType.BOYS, config, reviewerUsername, now, roundLabel);
        BlockMeritOutcome girlsOutcome = allocateBlockByMeritAndQuota(girlsPool, girlsTarget, HostelType.GIRLS, config, reviewerUsername, now, roundLabel);

        List<HostelApplication> updated = new ArrayList<>();
        updated.addAll(boysOutcome.updatedApps());
        updated.addAll(girlsOutcome.updatedApps());
        applicationRepository.saveAll(updated);

        int totalWaitlisted = boysOutcome.waitlistedCount() + girlsOutcome.waitlistedCount();
        String message = String.format(
                "Auto-generated %s: %d Boys selected (target %d beds), %d Girls selected (target %d beds), %d Waitlisted.",
                roundLabel,
                boysOutcome.selectedCount(), boysTarget,
                girlsOutcome.selectedCount(), girlsTarget,
                totalWaitlisted
        );

        List<HostelApplicationResponseDto> rankedDtos = updated.stream()
                .map(this::mapToResponseDto)
                .toList();

        return new MeritListGenerateResultDto(
                config.getAcademicYear(),
                boysTarget,
                boysOutcome.selectedCount(),
                girlsTarget,
                girlsOutcome.selectedCount(),
                totalWaitlisted,
                message,
                rankedDtos
        );
    }

    /**
     * Admin publishes or unpublishes the reviewed merit list so students can view it publicly.
     */
    public AdmissionCycleSummaryDto publishMeritList(MeritPublishRequestDto dto, String publisherEmail) {
        AdmissionCycleConfig config = getOrCreateCycleConfig();
        config.setMeritListPublished(dto.published());
        if (StringUtils.hasText(dto.meritListTitle())) {
            config.setMeritListTitle(dto.meritListTitle().trim());
        }
        if (dto.published()) {
            config.setPublishedAt(LocalDateTime.now());
            config.setPublishedBy(publisherEmail);
        }
        config.setUpdatedAt(LocalDateTime.now());
        cycleConfigRepository.save(config);
        return getAdmissionCycleSummary();
    }

    /**
     * Publicly accessible Merit List (privacy-safe: hides phone, email, home address).
     */
    @Transactional(readOnly = true)
    public PublicMeritListDto getPublicMeritList() {
        Optional<AdmissionCycleConfig> existingConfig = cycleConfigRepository.findAll().stream().findFirst();
        AdmissionCycleConfig config = existingConfig.orElseGet(AdmissionCycleConfig::new);
        BedInventory inventory = computeLiveBedInventory();

        boolean openNow = isSubmissionWindowOpen(config, LocalDate.now());

        if (!config.isMeritListPublished()) {
            return new PublicMeritListDto(
                    false,
                    config.isAdmissionsOpen(),
                    config.getAdmissionStartDate(),
                    config.getAdmissionLastDate(),
                    openNow,
                    config.getAcademicYear(),
                    config.getMeritListTitle(),
                    config.getPublishedAt(),
                    inventory.boysVacantBeds(),
                    inventory.girlsVacantBeds(),
                    0,
                    0,
                    0,
                    List.of()
            );
        }

        List<HostelApplication> list = applicationRepository.findAll().stream()
                .filter(a -> isWithinAdmissionDeadline(a, config))
                .filter(a -> a.getStatus() == ApplicationStatus.SELECTED
                        || a.getStatus() == ApplicationStatus.ADMITTED
                        || (a.getStatus() == ApplicationStatus.PENDING && a.getMeritRank() != null))
                .sorted(Comparator
                        .comparing((HostelApplication a) -> "MALE".equalsIgnoreCase(a.getGender()) ? 0 : 1)
                        .thenComparing(HostelApplication::getMeritRank, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(MERIT_COMPARATOR))
                .toList();

        long selectedBoys = list.stream()
                .filter(a -> "MALE".equalsIgnoreCase(a.getGender())
                        && (a.getStatus() == ApplicationStatus.SELECTED || a.getStatus() == ApplicationStatus.ADMITTED))
                .count();
        long selectedGirls = list.stream()
                .filter(a -> "FEMALE".equalsIgnoreCase(a.getGender())
                        && (a.getStatus() == ApplicationStatus.SELECTED || a.getStatus() == ApplicationStatus.ADMITTED))
                .count();
        long waitlisted = list.stream()
                .filter(a -> a.getStatus() == ApplicationStatus.PENDING)
                .count();

        List<PublicMeritEntryDto> entries = list.stream()
                .map(a -> new PublicMeritEntryDto(
                        a.getMeritRank(),
                        a.getApplicationNumber(),
                        a.getFullName(),
                        a.getEnrollmentNumber(),
                        a.getCourse(),
                        a.getSemester(),
                        a.getGender(),
                        a.getCategory(),
                        a.getMeritPercentage(),
                        a.getDistanceFromCollege(),
                        a.getAllottedQuota(),
                        a.getStatus(),
                        a.getAllocatedHostel() != null ? a.getAllocatedHostel().getName() : null,
                        a.getAllocatedRoom() != null ? a.getAllocatedRoom().getRoomNumber() : null,
                        a.getAllocatedRoom() != null ? a.getAllocatedRoom().getFloor() : null
                ))
                .toList();

        return new PublicMeritListDto(
                true,
                config.isAdmissionsOpen(),
                config.getAdmissionStartDate(),
                config.getAdmissionLastDate(),
                openNow,
                config.getAcademicYear(),
                config.getMeritListTitle(),
                config.getPublishedAt(),
                inventory.boysVacantBeds(),
                inventory.girlsVacantBeds(),
                selectedBoys,
                selectedGirls,
                waitlisted,
                entries
        );
    }

    private boolean isSubmissionWindowOpen(AdmissionCycleConfig config, LocalDate today) {
        if (config == null || !config.isAdmissionsOpen()) {
            return false;
        }
        if (config.getAdmissionStartDate() != null && today.isBefore(config.getAdmissionStartDate())) {
            return false;
        }
        if (config.getAdmissionLastDate() != null && today.isAfter(config.getAdmissionLastDate())) {
            return false;
        }
        return true;
    }

    private boolean isWithinAdmissionDeadline(HostelApplication app, AdmissionCycleConfig config) {
        if (config == null || config.getAdmissionLastDate() == null || app.getStatus() == ApplicationStatus.ADMITTED) {
            return true;
        }
        if (app.getAppliedAt() == null) {
            return true;
        }
        return !app.getAppliedAt().toLocalDate().isAfter(config.getAdmissionLastDate());
    }

    private BlockMeritOutcome allocateBlockByMeritAndQuota(
            List<HostelApplication> sortedCandidates,
            int targetSeats,
            HostelType blockType,
            AdmissionCycleConfig config,
            String reviewerUsername,
            LocalDateTime now,
            String roundLabel) {

        if (sortedCandidates.isEmpty()) {
            return new BlockMeritOutcome(List.of(), 0, 0);
        }

        // Prepare live vacant room inventory ordered by Hostel, Floor, Room Number
        List<Long> hostelIds = hostelRepository.findByHostelTypeAndActiveTrue(blockType)
                .stream().map(Hostel::getId).toList();
        List<Room> candidateRooms = hostelIds.isEmpty()
                ? List.of()
                : roomRepository.findByHostelIdInOrderByHostelIdAscFloorAscRoomNumberAsc(hostelIds);
        Map<Long, Integer> remainingBedsByRoom = new LinkedHashMap<>();
        for (Room room : candidateRooms) {
            long activeOccupied = roomAllocationRepository.countByRoomIdAndStatus(room.getId(), AllocationStatus.ACTIVE);
            int free = Math.max(0, room.getCapacity() - (int) activeOccupied);
            if (free > 0) {
                remainingBedsByRoom.put(room.getId(), free);
            }
        }

        // Clear any prior provisional allotments on candidates in this pool before re-ranking
        for (HostelApplication c : sortedCandidates) {
            c.setAllocatedHostel(null);
            c.setAllocatedRoom(null);
        }

        int seatsToFill = Math.max(0, Math.min(targetSeats, sortedCandidates.size()));
        List<HostelApplication> selectedOrdered = new ArrayList<>();
        Set<Long> selectedIds = new HashSet<>();

        if (seatsToFill > 0) {
            int obcTarget = (int) Math.round(seatsToFill * (config.getObcQuotaPct() / 100.0));
            int scTarget = (int) Math.round(seatsToFill * (config.getScQuotaPct() / 100.0));
            int stTarget = (int) Math.round(seatsToFill * (config.getStQuotaPct() / 100.0));
            int vjntTarget = (int) Math.round(seatsToFill * (config.getVjntQuotaPct() / 100.0));
            int ewsTarget = (int) Math.round(seatsToFill * (config.getEwsQuotaPct() / 100.0));

            int reservedSum = obcTarget + scTarget + stTarget + vjntTarget + ewsTarget;
            int openTarget = Math.max(0, seatsToFill - reservedSum);

            // 1. Fill Open Merit first (highest scores irrespective of category)
            for (HostelApplication app : sortedCandidates) {
                if (openTarget <= 0) break;
                if (selectedIds.add(app.getId())) {
                    app.setAllottedQuota("OPEN MERIT");
                    selectedOrdered.add(app);
                    openTarget--;
                }
            }

            // 2. Fill Category Reservation Quotas from remaining merit-ordered candidates
            fillCategoryBucket(sortedCandidates, selectedOrdered, selectedIds, "OBC", "OBC QUOTA", obcTarget, seatsToFill);
            fillCategoryBucket(sortedCandidates, selectedOrdered, selectedIds, "SC", "SC QUOTA", scTarget, seatsToFill);
            fillCategoryBucket(sortedCandidates, selectedOrdered, selectedIds, "ST", "ST QUOTA", stTarget, seatsToFill);
            fillCategoryBucket(sortedCandidates, selectedOrdered, selectedIds, "VJNT", "VJNT/NT QUOTA", vjntTarget, seatsToFill);
            fillCategoryBucket(sortedCandidates, selectedOrdered, selectedIds, "EWS", "EWS QUOTA", ewsTarget, seatsToFill);

            // 3. Spillover: any unfilled reserved seats go to highest remaining merit candidates
            for (HostelApplication app : sortedCandidates) {
                if (selectedOrdered.size() >= seatsToFill) break;
                if (selectedIds.add(app.getId())) {
                    app.setAllottedQuota("OPEN (SPILLOVER)");
                    selectedOrdered.add(app);
                }
            }
        }

        // Re-sort selected in strict display order (Open Merit / Merit % descending)
        selectedOrdered.sort(MERIT_COMPARATOR);

        List<HostelApplication> updated = new ArrayList<>();
        int rank = 1;
        for (HostelApplication winner : selectedOrdered) {
            winner.setStatus(ApplicationStatus.SELECTED);
            winner.setMeritRank(rank++);
            winner.setMeritRound(roundLabel);
            winner.setRejectionReason(null);
            winner.setReviewedBy(reviewerUsername);
            winner.setReviewedAt(now);

            Room provisionalRoom = pickNextAvailableRoom(candidateRooms, remainingBedsByRoom);
            if (provisionalRoom != null) {
                winner.setAllocatedHostel(provisionalRoom.getHostel());
                winner.setAllocatedRoom(provisionalRoom);
                winner.setRemarks("Auto-shortlisted under " + winner.getAllottedQuota()
                        + " (Rank #" + winner.getMeritRank() + ") • Provisional Room: "
                        + provisionalRoom.getHostel().getName() + " Floor " + provisionalRoom.getFloor()
                        + " Room " + provisionalRoom.getRoomNumber());
            } else {
                winner.setRemarks("Auto-shortlisted under " + winner.getAllottedQuota() + " (Rank #" + winner.getMeritRank() + ")");
            }
            updated.add(winner);
        }

        int waitlistCount = 0;
        for (HostelApplication app : sortedCandidates) {
            if (!selectedIds.contains(app.getId())) {
                app.setStatus(ApplicationStatus.PENDING);
                app.setMeritRank(rank++);
                app.setAllottedQuota("WAITLIST");
                app.setMeritRound(roundLabel);
                app.setRejectionReason(null);
                app.setReviewedBy(reviewerUsername);
                app.setReviewedAt(now);
                updated.add(app);
                waitlistCount++;
            }
        }

        return new BlockMeritOutcome(updated, selectedOrdered.size(), waitlistCount);
    }

    private void fillCategoryBucket(
            List<HostelApplication> sortedCandidates,
            List<HostelApplication> selectedOrdered,
            Set<Long> selectedIds,
            String bucketKey,
            String quotaLabel,
            int targetCount,
            int maxSeats) {
        int remaining = targetCount;
        for (HostelApplication app : sortedCandidates) {
            if (remaining <= 0 || selectedOrdered.size() >= maxSeats) break;
            if (selectedIds.contains(app.getId())) continue;
            if (bucketKey.equals(normalizeCategoryBucket(app.getCategory()))) {
                selectedIds.add(app.getId());
                app.setAllottedQuota(quotaLabel);
                selectedOrdered.add(app);
                remaining--;
            }
        }
    }

    private String normalizeCategoryBucket(String rawCategory) {
        if (!StringUtils.hasText(rawCategory)) return "OPEN";
        String upper = rawCategory.trim().toUpperCase();
        if (upper.startsWith("NT") || upper.equals("VJNT") || upper.equals("SBC") || upper.equals("DT/VJ")) {
            return "VJNT";
        }
        if (upper.contains("OBC") || upper.equals("SEBC")) return "OBC";
        if (upper.equals("SC")) return "SC";
        if (upper.equals("ST")) return "ST";
        if (upper.equals("EWS")) return "EWS";
        return "OPEN";
    }

    private AdmissionCycleConfig getOrCreateCycleConfig() {
        return cycleConfigRepository.findAll().stream()
                .findFirst()
                .orElseGet(() -> cycleConfigRepository.save(new AdmissionCycleConfig()));
    }

    private BedInventory computeLiveBedInventory() {
        List<Long> boysHostelIds = hostelRepository.findByHostelTypeAndActiveTrue(HostelType.BOYS)
                .stream().map(Hostel::getId).toList();
        List<Long> girlsHostelIds = hostelRepository.findByHostelTypeAndActiveTrue(HostelType.GIRLS)
                .stream().map(Hostel::getId).toList();

        long boysTotal = boysHostelIds.isEmpty() ? 0 : roomRepository.sumCapacityByHostelIdIn(boysHostelIds);
        long boysOccupied = boysHostelIds.isEmpty() ? 0 : roomAllocationRepository.countByRoomHostelIdInAndStatus(boysHostelIds, AllocationStatus.ACTIVE);
        long boysVacant = Math.max(0, boysTotal - boysOccupied);

        long girlsTotal = girlsHostelIds.isEmpty() ? 0 : roomRepository.sumCapacityByHostelIdIn(girlsHostelIds);
        long girlsOccupied = girlsHostelIds.isEmpty() ? 0 : roomAllocationRepository.countByRoomHostelIdInAndStatus(girlsHostelIds, AllocationStatus.ACTIVE);
        long girlsVacant = Math.max(0, girlsTotal - girlsOccupied);

        return new BedInventory(boysTotal, boysOccupied, boysVacant, girlsTotal, girlsOccupied, girlsVacant);
    }

    private record BedInventory(
            long boysTotalBeds,
            long boysOccupiedBeds,
            long boysVacantBeds,
            long girlsTotalBeds,
            long girlsOccupiedBeds,
            long girlsVacantBeds
    ) {}

    private record BlockMeritOutcome(
            List<HostelApplication> updatedApps,
            int selectedCount,
            int waitlistedCount
    ) {}

    private String generateUniqueApplicationNumber() {
        Random random = new Random();
        for (int i = 0; i < 100; i++) {
            int code = 1000 + random.nextInt(9000);
            String candidate = "HSA-2026-" + code;
            if (applicationRepository.findByApplicationNumber(candidate).isEmpty()) {
                return candidate;
            }
        }
        return "HSA-2026-" + System.currentTimeMillis() % 100000;
    }

    private Room pickNextAvailableRoom(List<Room> rooms, Map<Long, Integer> remainingBedsByRoom) {
        for (Room room : rooms) {
            Integer free = remainingBedsByRoom.get(room.getId());
            if (free != null && free > 0) {
                remainingBedsByRoom.put(room.getId(), free - 1);
                return room;
            }
        }
        return null;
    }

    private String generateUniqueUsername(HostelApplication app) {
        String firstNamePart = app.getFullName().trim().toLowerCase().replaceAll("[^a-z0-9]", "");
        if (firstNamePart.length() > 10) {
            firstNamePart = firstNamePart.substring(0, 10);
        }
        if (firstNamePart.isEmpty()) {
            firstNamePart = "student";
        }
        String appNo = app.getApplicationNumber() != null ? app.getApplicationNumber().replaceAll("[^A-Za-z0-9]", "") : "";
        String suffix = appNo.length() >= 4
                ? appNo.substring(appNo.length() - 4).toLowerCase()
                : String.valueOf(1000 + new SecureRandom().nextInt(9000));

        String baseCandidate = firstNamePart + "." + suffix;
        if (!userRepository.existsByUsernameIgnoreCase(baseCandidate)) {
            return baseCandidate;
        }
        for (int i = 1; i <= 50; i++) {
            String candidate = firstNamePart + "." + suffix + i;
            if (!userRepository.existsByUsernameIgnoreCase(candidate)) {
                return candidate;
            }
        }
        return "hs." + (System.currentTimeMillis() % 1000000);
    }

    private String generateReadablePassword() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        SecureRandom rng = new SecureRandom();
        StringBuilder sb = new StringBuilder("GPS@");
        for (int i = 0; i < 6; i++) {
            sb.append(chars.charAt(rng.nextInt(chars.length())));
        }
        return sb.toString();
    }

    public HostelApplicationResponseDto mapToResponseDto(HostelApplication app) {
        return mapToResponseDto(app, null, null, null, null);
    }

    public HostelApplicationResponseDto mapToResponseDto(
            HostelApplication app,
            String generatedUsername,
            String generatedPassword,
            Boolean credentialEmailSent,
            String credentialEmailMessage) {
        return new HostelApplicationResponseDto(
                app.getId(),
                app.getApplicationNumber(),
                app.getFullName(),
                app.getEmail(),
                app.getPhone(),
                app.getEnrollmentNumber(),
                app.getCourse(),
                app.getSemester(),
                app.getGender(),
                app.getCategory(),
                app.getMeritPercentage(),
                app.getParentName(),
                app.getParentPhone(),
                app.getHomeAddress(),
                app.getDistanceFromCollege(),
                app.getStatus(),
                app.getRejectionReason(),
                app.getRemarks(),
                app.getAllocatedHostel() != null ? app.getAllocatedHostel().getId() : null,
                app.getAllocatedHostel() != null ? app.getAllocatedHostel().getName() : null,
                app.getAllocatedRoom() != null ? app.getAllocatedRoom().getId() : null,
                app.getAllocatedRoom() != null ? app.getAllocatedRoom().getRoomNumber() : null,
                app.getAllocatedRoom() != null ? app.getAllocatedRoom().getFloor() : null,
                app.getStudent() != null ? app.getStudent().getId() : null,
                app.getAppliedAt(),
                app.getReviewedAt(),
                app.getReviewedBy(),
                app.getMeritRank(),
                app.getAllottedQuota(),
                app.getMeritRound(),
                generatedUsername,
                generatedPassword,
                credentialEmailSent,
                credentialEmailMessage
        );
    }
}
