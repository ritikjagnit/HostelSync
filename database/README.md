# HostelSync — Database Schema & Persistence Architecture

## Overview

HostelSync uses an ACID-compliant relational persistence layer managed by **Spring Data JPA** and **Hibernate**:
- **Production / Local Runtime**: **PostgreSQL** (`jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:hostelsyncdb}`) configured in `backend/src/main/resources/application.properties` and provisioned on Render Cloud via `render.yaml`.
- **Automated Test Profile**: **H2 In-Memory Database** running in `MODE=PostgreSQL` (`jdbc:h2:mem:testdb`) in `backend/src/test/resources/application.properties` so all 122 JUnit integration tests run reproducibly without mutating local database files.

---

## 1. Complete Entity-Relationship Diagram (16 Core Tables)

All entities reside in `com.hostelsync.backend.entity`:

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "maps_to (1:1)"
    USERS ||--o{ WARDEN_HOSTEL_ASSIGNMENTS : "supervises"
    HOSTELS ||--o{ WARDEN_HOSTEL_ASSIGNMENTS : "assigned_to"
    HOSTELS ||--|{ ROOMS : "contains (1:N)"
    STUDENTS ||--o{ ROOM_ALLOCATIONS : "holds (1:N)"
    ROOMS ||--o{ ROOM_ALLOCATIONS : "assigned_to (1:N)"
    STUDENTS ||--o{ ATTENDANCES : "recorded_for"
    STUDENTS ||--o{ GATE_PASSES : "requests"
    STUDENTS ||--o{ COMPLAINTS : "files"
    STUDENTS ||--o{ FEE_RECORDS : "billed_for"
    STUDENTS ||--o{ MEAL_FEEDBACKS : "submits"
    STUDENTS ||--o{ SOS_ALERTS : "triggers"
    HOSTELS ||--o{ MESS_MENUS : "publishes"
    HOSTELS ||--o{ HOSTEL_NOTICES : "targets"
    HOSTEL_APPLICATIONS }o--o| STUDENTS : "converts_to"

    USERS {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamp created_at
    }

    STUDENTS {
        bigint id PK
        varchar enrollment_number UK
        varchar course
        integer semester
        varchar phone
        bigint user_id FK, UK
    }

    HOSTELS {
        bigint id PK
        varchar name
        varchar hostel_type
        varchar address
        boolean is_active
    }

    ROOMS {
        bigint id PK
        varchar room_number
        integer floor
        integer capacity
        bigint hostel_id FK
    }

    ROOM_ALLOCATIONS {
        bigint id PK
        bigint student_id FK
        bigint room_id FK
        date allocation_date
        date vacating_date
        varchar status
    }

    WARDEN_HOSTEL_ASSIGNMENTS {
        bigint id PK
        bigint warden_id FK
        bigint hostel_id FK
        timestamp assigned_at
    }

    HOSTEL_APPLICATIONS {
        bigint id PK
        varchar application_number UK
        varchar full_name
        varchar email
        varchar enrollment_number
        varchar course
        integer semester
        varchar gender
        varchar category
        double merit_percentage
        double distance_from_college
        varchar status
        bigint allocated_hostel_id
        bigint allocated_room_id
        bigint student_id
    }

    ATTENDANCES {
        bigint id PK
        bigint student_id FK
        date attendance_date
        varchar status
        bigint recorded_by FK
        varchar remarks
    }

    GATE_PASSES {
        bigint id PK
        varchar pass_number UK
        bigint student_id FK
        bigint hostel_id FK
        varchar pass_type
        varchar purpose
        varchar destination
        timestamp out_time
        timestamp expected_in_time
        varchar status
    }

    COMPLAINTS {
        bigint id PK
        varchar ticket_number UK
        bigint student_id FK
        bigint hostel_id FK
        bigint room_id FK
        varchar category
        varchar urgency
        varchar status
        varchar title
        varchar description
    }

    FEE_RECORDS {
        bigint id PK
        varchar receipt_number UK
        bigint student_id FK
        bigint hostel_id FK
        varchar academic_year
        integer semester
        varchar fee_type
        double amount
        double paid_amount
        date due_date
        varchar status
    }

    MESS_MENUS {
        bigint id PK
        bigint hostel_id FK
        varchar day_of_week
        varchar breakfast
        varchar lunch
        varchar snacks
        varchar dinner
    }

    MEAL_FEEDBACKS {
        bigint id PK
        bigint student_id FK
        bigint hostel_id FK
        date feedback_date
        varchar meal_type
        integer rating
        integer hygiene_rating
    }

    HOSTEL_NOTICES {
        bigint id PK
        varchar title
        varchar content
        varchar category
        varchar priority
        varchar target_audience
        boolean is_pinned
        bigint hostel_id FK
    }

    SOS_ALERTS {
        bigint id PK
        bigint student_id FK
        bigint hostel_id FK
        varchar room_number
        varchar alert_type
        varchar status
        timestamp triggered_at
        bigint resolved_by_user_id FK
    }
```

---

## 2. Implemented Tables & Constraints Summary

| # | Table Name | JPA Entity | Unique / Integrity Constraints |
|---|---|---|---|
| 1 | `users` | `User` | `email` UNIQUE, BCrypt `password_hash`, `role` (`ADMIN`, `WARDEN`, `STUDENT`) |
| 2 | `students` | `Student` | `enrollment_number` UNIQUE, `user_id` UNIQUE 1:1 FK |
| 3 | `hostels` | `Hostel` | `hostel_type` (`BOYS`, `GIRLS`) |
| 4 | `rooms` | `Room` | Composite UNIQUE `uk_hostel_room_number (hostel_id, room_number)` |
| 5 | `room_allocations` | `RoomAllocation` | Pessimistic write lock during allocation; single `ACTIVE` allocation rule |
| 6 | `warden_hostel_assignments` | `WardenHostelAssignment` | Composite UNIQUE `uk_warden_hostel (warden_id, hostel_id)` |
| 7 | `hostel_applications` | `HostelApplication` | `application_number` UNIQUE, merit/distance criteria, approval workflow |
| 8 | `attendances` | `Attendance` | Composite UNIQUE `uk_student_attendance_date (student_id, attendance_date)` |
| 9 | `gate_passes` | `GatePass` | `pass_number` UNIQUE, indexed by student, hostel, status, out_time |
| 10 | `complaints` | `Complaint` | `ticket_number` UNIQUE, category, urgency, resolution audit fields |
| 11 | `fee_records` | `FeeRecord` | `receipt_number` UNIQUE, indexed by student, hostel, status, fee_type |
| 12 | `mess_menus` | `MessMenu` | Composite UNIQUE `uk_hostel_day_of_week (hostel_id, day_of_week)` |
| 13 | `meal_feedbacks` | `MealFeedback` | Indexed by student, hostel, and feedback_date |
| 14 | `hostel_notices` | `HostelNotice` | Indexed by target_audience, category, priority, is_pinned |
| 15 | `sos_alerts` | `SosAlert` | Indexed by status, triggered_at, hostel_id |
| 16 | `admission_cycle_configs` | `AdmissionCycleConfig` | Yearly intake overrides, DTE quota %, merit list publication state |

---

## 3. PostgreSQL Setup (Local & Production)

Default local PostgreSQL connection properties in `backend/src/main/resources/application.properties`:
- **JDBC URL**: `jdbc:postgresql://localhost:5432/hostelsyncdb`
- **Username / Password**: overridable via `DB_USER` / `DB_PASSWORD` (or `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`).
- **Schema Management**: `spring.jpa.hibernate.ddl-auto=update` with `org.hibernate.dialect.PostgreSQLDialect`.

Example PowerShell override before starting Spring Boot:
```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/hostelsyncdb"
$env:SPRING_DATASOURCE_USERNAME = "postgres"
$env:SPRING_DATASOURCE_PASSWORD = "YourPassword"
cd backend
.\mvnw.cmd spring-boot:run
```

For quick H2 local testing without installing PostgreSQL, you can also override `SPRING_DATASOURCE_URL` and `SPRING_DATASOURCE_DRIVER_CLASS_NAME` to H2 (`org.h2.Driver` / `org.hibernate.dialect.H2Dialect`).
