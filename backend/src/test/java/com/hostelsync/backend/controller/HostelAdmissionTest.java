package com.hostelsync.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hostelsync.backend.dto.*;
import com.hostelsync.backend.entity.*;
import com.hostelsync.backend.repository.*;
import com.hostelsync.backend.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class HostelAdmissionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private HostelApplicationRepository applicationRepository;

    @Autowired
    private HostelRepository hostelRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomAllocationRepository roomAllocationRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    private String adminToken;
    private String wardenToken;
    private Hostel boysHostel;
    private Room testRoom;

    @BeforeEach
    void setUp() {
        // Setup Admin User & Token
        User adminUser = userRepository.findByEmail("test.admin@gpsakoli.ac.in")
                .orElseGet(() -> userRepository.save(new User(
                        "Test Admin",
                        "test.admin@gpsakoli.ac.in",
                        passwordEncoder.encode("Password123!"),
                        Role.ADMIN,
                        true
                )));
        adminToken = jwtTokenProvider.generateToken(adminUser);

        // Setup Warden User & Token
        User wardenUser = userRepository.findByEmail("test.warden@gpsakoli.ac.in")
                .orElseGet(() -> userRepository.save(new User(
                        "Test Warden",
                        "test.warden@gpsakoli.ac.in",
                        passwordEncoder.encode("Password123!"),
                        Role.WARDEN,
                        true
                )));
        wardenToken = jwtTokenProvider.generateToken(wardenUser);

        // Setup Boys Hostel & Room
        boysHostel = hostelRepository.findAll().stream()
                .filter(h -> h.getHostelType() == HostelType.BOYS)
                .findFirst()
                .orElseGet(() -> hostelRepository.save(new Hostel("Sahyadri Test Hostel", HostelType.BOYS, "Sakoli Campus", true)));

        testRoom = roomRepository.findByHostelIdOrderByRoomNumberAsc(boysHostel.getId()).stream()
                .findFirst()
                .orElseGet(() -> roomRepository.save(new Room("T-101", 1, 3, boysHostel)));
    }

    @Test
    @DisplayName("Public student can register for hostel admission and track status")
    void testPublicRegistrationAndStatusTracking() throws Exception {
        HostelApplicationApplyDto applyDto = new HostelApplicationApplyDto(
                "Tanmay Deshmukh",
                "tanmay.deshmukh@example.com",
                "9876543210",
                "EN24TEST99",
                "Diploma in Computer Engineering",
                1,
                "MALE",
                "OBC",
                89.50,
                "Sanjay Deshmukh",
                "9876543200",
                "Tumsar, Dist. Bhandara",
                48.0,
                "Requesting first floor"
        );

        String responseJson = mockMvc.perform(post("/api/admissions/apply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(applyDto)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationNumber", startsWith("HSA-2026-")))
                .andExpect(jsonPath("$.fullName", is("Tanmay Deshmukh")))
                .andExpect(jsonPath("$.status", is("PENDING")))
                .andReturn().getResponse().getContentAsString();

        HostelApplicationResponseDto created = objectMapper.readValue(responseJson, HostelApplicationResponseDto.class);

        // Track status using public endpoint
        mockMvc.perform(get("/api/admissions/status/" + created.applicationNumber()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationNumber", is(created.applicationNumber())))
                .andExpect(jsonPath("$.fullName", is("Tanmay Deshmukh")))
                .andExpect(jsonPath("$.status", is("PENDING")));

        // Also track by enrollment number
        mockMvc.perform(get("/api/admissions/track?query=EN24TEST99"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enrollmentNumber", is("EN24TEST99")))
                .andExpect(jsonPath("$.status", is("PENDING")));
    }

    @Test
    @DisplayName("Admin or Warden can review, select, and admit a registered student")
    void testHostelInChargeSelectAndAdmitStudent() throws Exception {
        // 1. Submit application
        HostelApplication application = new HostelApplication(
                "HSA-2026-9999",
                "Omkar Ramesh Joshi",
                "omkar.joshi@example.com",
                "9898989898",
                "EN24TEST88",
                "Diploma in Electrical Engineering",
                1,
                "MALE",
                "OPEN",
                91.20,
                "Ramesh Joshi",
                "9898989890",
                "Gondia Road, Sakoli",
                55.0,
                "High merit candidate"
        );
        application.setStatus(ApplicationStatus.PENDING);
        HostelApplication saved = applicationRepository.save(application);

        // 2. Hostel In-charge (Warden) reviews and marks student as SELECTED
        HostelApplicationStatusUpdateDto selectDto = new HostelApplicationStatusUpdateDto(
                ApplicationStatus.SELECTED,
                null,
                "Shortlisted in Merit List 1"
        );

        mockMvc.perform(patch("/api/warden/admissions/" + saved.getId() + "/status")
                        .header("Authorization", "Bearer " + wardenToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(selectDto)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SELECTED")))
                .andExpect(jsonPath("$.reviewedBy", is("test.warden@gpsakoli.ac.in")));

        // 3. Admin / Hostel In-Charge finalizes admission: assigns room
        HostelApplicationAdmitDto admitDto = new HostelApplicationAdmitDto(
                testRoom.getId(),
                LocalDate.now(),
                "PassSecure123!"
        );

        mockMvc.perform(post("/api/admin/admissions/" + saved.getId() + "/admit")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(admitDto)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ADMITTED")))
                .andExpect(jsonPath("$.allocatedRoomNumber", is(testRoom.getRoomNumber())))
                .andExpect(jsonPath("$.allocatedHostelName", is(boysHostel.getName())));

        // 4. Verify student account was automatically provisioned
        User studentUser = userRepository.findByEmail("omkar.joshi@example.com").orElse(null);
        org.junit.jupiter.api.Assertions.assertNotNull(studentUser);
        org.junit.jupiter.api.Assertions.assertEquals(Role.STUDENT, studentUser.getRole());

        Student student = studentRepository.findByEnrollmentNumber("EN24TEST88").orElse(null);
        org.junit.jupiter.api.Assertions.assertNotNull(student);

        // 5. Verify room allocation was created
        boolean hasActiveAlloc = roomAllocationRepository.existsByStudentIdAndStatus(student.getId(), AllocationStatus.ACTIVE);
        org.junit.jupiter.api.Assertions.assertTrue(hasActiveAlloc);
    }

    @Test
    @DisplayName("Automated merit engine ranks by percentage, category quota, distance and publishes privacy-safe public list")
    void testAutomatedMeritEngineAndPublicMeritList() throws Exception {
        // 1. Before publishing, public merit list returns empty entries
        mockMvc.perform(get("/api/admissions/merit-list"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.published", is(false)))
                .andExpect(jsonPath("$.entries", hasSize(0)));

        // 2. Reject invalid quota configuration (does not sum to 100)
        AdmissionCycleConfigUpdateDto invalidQuota = new AdmissionCycleConfigUpdateDto(
                "2026-27", true, LocalDate.now().minusDays(2), LocalDate.now().plusDays(10), 3, 2, 50, 20, 10, 10, 10, 10, "Invalid"
        );
        mockMvc.perform(put("/api/admin/admissions/cycle")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidQuota)))
                .andExpect(status().isConflict());

        // 3. Configure valid cycle: 4 Boys seats (50% OPEN, 25% OBC, 25% SC)
        AdmissionCycleConfigUpdateDto validCycle = new AdmissionCycleConfigUpdateDto(
                "2026-27", true, LocalDate.now().minusDays(2), LocalDate.now().plusDays(10), 4, 2, 50, 25, 25, 0, 0, 0, "AY 2026-27 Official First Merit List"
        );
        mockMvc.perform(put("/api/admin/admissions/cycle")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCycle)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.academicYear", is("2026-27")))
                .andExpect(jsonPath("$.boysSeatLimit", is(4)));

        // Clear pre-existing PENDING/SELECTED apps in test tx so assertions are deterministic
        applicationRepository.findAll().stream()
                .filter(a -> a.getStatus() == ApplicationStatus.PENDING || a.getStatus() == ApplicationStatus.SELECTED)
                .forEach(a -> applicationRepository.delete(a));

        // Ensure at least 4 vacant boys beds exist for this test transaction
        Room meritRoom = roomRepository.save(new Room("M-205", 2, 4, boysHostel));

        // 4. Create 5 male candidates with distinct marks and categories
        applicationRepository.save(new HostelApplication("HSA-M-01", "Aarav OpenTop", "aarav@ex.com", "9000000001", "ENM01", "Computer", 1, "MALE", "OPEN", 94.0, "P1", "9000000011", "Nagpur", 60.0, null));
        applicationRepository.save(new HostelApplication("HSA-M-02", "Bhavesh OpenMid", "bhavesh@ex.com", "9000000002", "ENM02", "Computer", 1, "MALE", "OPEN", 88.0, "P2", "9000000012", "Bhandara", 40.0, null));
        applicationRepository.save(new HostelApplication("HSA-M-03", "Chetan OpenLow", "chetan@ex.com", "9000000003", "ENM03", "Electrical", 1, "MALE", "OPEN", 85.0, "P3", "9000000013", "Gondia", 50.0, null));
        applicationRepository.save(new HostelApplication("HSA-M-04", "Darshan Obc", "darshan@ex.com", "9000000004", "ENM04", "Mechanical", 1, "MALE", "OBC", 82.0, "P4", "9000000014", "Tumsar", 45.0, null));
        applicationRepository.save(new HostelApplication("HSA-M-05", "Eshan Sc", "eshan@ex.com", "9000000005", "ENM05", "Civil", 1, "MALE", "SC", 79.0, "P5", "9000000015", "Lakhandur", 30.0, null));

        // 5. Run automated merit engine
        mockMvc.perform(post("/api/admin/admissions/generate-merit-list")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.boysSeatsTargeted", is(4)))
                .andExpect(jsonPath("$.boysSelectedCount", is(4)))
                .andExpect(jsonPath("$.waitlistedCount", is(1)));

        // Verify OBC (82%) and SC (79%) got reserved quota seats while OPEN (85%) was waitlisted
        HostelApplication darshan = applicationRepository.findByApplicationNumber("HSA-M-04").orElseThrow();
        HostelApplication eshan = applicationRepository.findByApplicationNumber("HSA-M-05").orElseThrow();
        HostelApplication chetan = applicationRepository.findByApplicationNumber("HSA-M-03").orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(ApplicationStatus.SELECTED, darshan.getStatus());
        org.junit.jupiter.api.Assertions.assertEquals("OBC QUOTA", darshan.getAllottedQuota());
        org.junit.jupiter.api.Assertions.assertEquals(ApplicationStatus.SELECTED, eshan.getStatus());
        org.junit.jupiter.api.Assertions.assertEquals("SC QUOTA", eshan.getAllottedQuota());
        org.junit.jupiter.api.Assertions.assertEquals(ApplicationStatus.PENDING, chetan.getStatus());
        org.junit.jupiter.api.Assertions.assertEquals("WAITLIST", chetan.getAllottedQuota());

        // 6. Publish merit list and verify public endpoint hides PII (phone/email/homeAddress)
        mockMvc.perform(post("/api/admin/admissions/publish-merit-list")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new MeritPublishRequestDto(true, "AY 2026-27 Official First Merit List"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meritListPublished", is(true)));

        String publicJson = mockMvc.perform(get("/api/admissions/merit-list"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.published", is(true)))
                .andExpect(jsonPath("$.totalSelectedBoys", is(4)))
                .andExpect(jsonPath("$.totalWaitlisted", is(1)))
                .andExpect(jsonPath("$.entries", hasSize(5)))
                .andReturn().getResponse().getContentAsString();

        org.junit.jupiter.api.Assertions.assertFalse(publicJson.contains("9000000001"));
        org.junit.jupiter.api.Assertions.assertFalse(publicJson.contains("aarav@ex.com"));

        // 7. Verify provisional room & floor allotted on merit generation and student can log in with auto-generated username & password upon admission
        HostelApplication darshanAfterMerit = applicationRepository.findByApplicationNumber("HSA-M-04").orElseThrow();
        org.junit.jupiter.api.Assertions.assertNotNull(darshanAfterMerit.getAllocatedRoom());
        Room darshanProvisionalRoom = darshanAfterMerit.getAllocatedRoom();

        mockMvc.perform(get("/api/admissions/status/" + darshanAfterMerit.getApplicationNumber()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SELECTED")))
                .andExpect(jsonPath("$.allocatedRoomNumber", is(darshanProvisionalRoom.getRoomNumber())))
                .andExpect(jsonPath("$.allocatedRoomFloor", is(darshanProvisionalRoom.getFloor())));

        HostelApplicationAdmitDto autoCredsAdmit = new HostelApplicationAdmitDto(
                darshanProvisionalRoom.getId(),
                LocalDate.now(),
                null
        );
        String admitResponseJson = mockMvc.perform(post("/api/admin/admissions/" + darshanAfterMerit.getId() + "/admit")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(autoCredsAdmit)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ADMITTED")))
                .andExpect(jsonPath("$.allocatedRoomNumber", is(darshanProvisionalRoom.getRoomNumber())))
                .andExpect(jsonPath("$.allocatedRoomFloor", is(darshanProvisionalRoom.getFloor())))
                .andExpect(jsonPath("$.generatedUsername", not(emptyOrNullString())))
                .andExpect(jsonPath("$.generatedPassword", startsWith("GPS@")))
                .andReturn().getResponse().getContentAsString();

        HostelApplicationResponseDto admittedDto = objectMapper.readValue(admitResponseJson, HostelApplicationResponseDto.class);

        // Login with the auto-generated username + password
        LoginRequestDto studentLogin = new LoginRequestDto(admittedDto.generatedUsername(), admittedDto.generatedPassword());
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(studentLogin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", not(emptyOrNullString())))
                .andExpect(jsonPath("$.user.username", is(admittedDto.generatedUsername())))
                .andExpect(jsonPath("$.user.role", is("STUDENT")));
    }

    @Test
    @DisplayName("Admission window enforces start date and last date strictly and hides late submissions")
    void testAdmissionStartAndLastDateStrictEnforcement() throws Exception {
        // 1. Reject lastDate earlier than startDate
        AdmissionCycleConfigUpdateDto invalidDates = new AdmissionCycleConfigUpdateDto(
                "2026-27", true, LocalDate.now().plusDays(5), LocalDate.now().plusDays(1), 0, 0, 40, 19, 13, 7, 11, 10, "Invalid Window"
        );
        mockMvc.perform(put("/api/admin/admissions/cycle")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidDates)))
                .andExpect(status().isConflict());

        HostelApplicationApplyDto sampleDto = new HostelApplicationApplyDto(
                "Late Applicant", "late.applicant@example.com", "9811111111", "EN26LATE99",
                "Diploma in Computer Engineering", 1, "MALE", "OPEN", 92.0,
                "Parent Late", "9811111112", "Sakoli", 35.0, null
        );

        // 2. Future startDate blocks submissions
        AdmissionCycleConfigUpdateDto futureWindow = new AdmissionCycleConfigUpdateDto(
                "2026-27", true, LocalDate.now().plusDays(2), LocalDate.now().plusDays(15), 0, 0, 40, 19, 13, 7, 11, 10, "Future Window"
        );
        mockMvc.perform(put("/api/admin/admissions/cycle")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(futureWindow)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionOpenNow", is(false)));

        mockMvc.perform(post("/api/admissions/apply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sampleDto)))
                .andExpect(status().isConflict());

        // 3. Expired lastDate blocks submissions and ensures no data is saved
        AdmissionCycleConfigUpdateDto expiredWindow = new AdmissionCycleConfigUpdateDto(
                "2026-27", true, LocalDate.now().minusDays(10), LocalDate.now().minusDays(1), 0, 0, 40, 19, 13, 7, 11, 10, "Expired Window"
        );
        mockMvc.perform(put("/api/admin/admissions/cycle")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(expiredWindow)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionOpenNow", is(false)));

        mockMvc.perform(post("/api/admissions/apply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sampleDto)))
                .andExpect(status().isConflict());

        org.junit.jupiter.api.Assertions.assertTrue(applicationRepository.findByEnrollmentNumber("EN26LATE99").isEmpty());
    }
}
