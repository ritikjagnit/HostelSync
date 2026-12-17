package com.hostelsync.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hostelsync.backend.dto.ComplaintCreateDto;
import com.hostelsync.backend.dto.ComplaintStatusUpdateDto;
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

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class NotificationControllerTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private StudentRepository studentRepository;
    @Autowired private HostelRepository hostelRepository;
    @Autowired private RoomRepository roomRepository;
    @Autowired private RoomAllocationRepository allocationRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;

    private String adminToken;
    private String studentToken;
    private Room room;

    @BeforeEach
    void setUp() {
        User admin = userRepository.findByEmail("notif.admin@gpsakoli.ac.in")
                .orElseGet(() -> userRepository.save(new User(
                        "Notif Admin", "notif.admin@gpsakoli.ac.in",
                        passwordEncoder.encode("Pass123!"), Role.ADMIN, true)));
        adminToken = jwtTokenProvider.generateToken(admin);

        User studentUser = userRepository.findByEmail("notif.student@gpsakoli.ac.in")
                .orElseGet(() -> userRepository.save(new User(
                        "Notif Student", "notif.student@gpsakoli.ac.in",
                        passwordEncoder.encode("Pass123!"), Role.STUDENT, true)));
        studentToken = jwtTokenProvider.generateToken(studentUser);

        Student student = studentRepository.findByUserEmail("notif.student@gpsakoli.ac.in")
                .orElseGet(() -> studentRepository.save(new Student(
                        "EN99NOTIF01", "Diploma in Computer Engineering", 4, "9876500001", studentUser)));

        Hostel hostel = hostelRepository.save(new Hostel("Notification Test Block", HostelType.BOYS, "Sakoli", true));
        room = roomRepository.save(new Room("N-101", 1, 3, hostel));
        allocationRepository.save(new RoomAllocation(student, room, LocalDate.now(), null, AllocationStatus.ACTIVE));
    }

    @Test
    @DisplayName("Student grievance creates notification for Admin, and Admin resolution creates notification for Student")
    void testBidirectionalActionNotifications() throws Exception {
        ComplaintCreateDto createDto = new ComplaintCreateDto(
                "Fan Regulator Not Working",
                "Room N-101 ceiling fan speed regulator is broken.",
                ComplaintCategory.ELECTRICAL,
                ComplaintUrgency.HIGH,
                room.getId()
        );

        String complaintJson = mockMvc.perform(post("/api/student/complaints")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createDto)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        long complaintId = objectMapper.readTree(complaintJson).get("id").asLong();

        // Admin receives live notification about the student's complaint
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].category", is("COMPLAINT")))
                .andExpect(jsonPath("$[0].title", containsString("New Grievance")))
                .andExpect(jsonPath("$[0].message", containsString("Fan Regulator Not Working")));

        // Admin resolves the complaint
        ComplaintStatusUpdateDto resolveDto = new ComplaintStatusUpdateDto(
                ComplaintStatus.RESOLVED,
                "Electrician replaced regulator today"
        );
        mockMvc.perform(patch("/api/admin/complaints/" + complaintId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resolveDto)))
                .andExpect(status().isOk());

        // Student receives resolution notification
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].category", is("COMPLAINT")))
                .andExpect(jsonPath("$[0].title", containsString("RESOLVED")))
                .andExpect(jsonPath("$[0].message", containsString("Electrician replaced regulator")));

        // Mark all read
        mockMvc.perform(post("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].read", is(true)));
    }
}
