# HostelSync — Project Overview & Architecture Specification

## 1. Executive Summary

**HostelSync** is a full-stack smart digital hostel management system built for **Government Polytechnic, Sakoli** (DTE Institute Code: `04008`, Sendurwafa, Dist. Bhandara, Maharashtra). The platform digitizes end-to-end hostel operations across Sahyadri Boys Hostel and Jijau Girls Hostel—replacing manual paper registers with a role-governed digital ecosystem.

The system uses a decoupled 3-tier architecture:
- **Frontend**: React 19 + Vite single-page application (`frontend/`) deployed on **Cloudflare Pages**.
- **Backend**: Java 21 + Spring Boot 3.4.3 REST API (`backend/`) packaged with Docker and configured for **Render Cloud** (`render.yaml`).
- **Database**: **PostgreSQL** via Spring Data JPA / Hibernate (`15` relational entities) for runtime, and **H2 (PostgreSQL compatibility mode)** for automated integration testing (`122` tests).

---

## 2. Institutional Context & Objectives

- **Institution**: Government Polytechnic, Sakoli (DTE Code: `04008`)
- **Residential Facilities**: Sahyadri Boys Hostel & Jijau Girls Hostel
- **Core Objectives**:
  - **Paperless Merit Admissions**: Public online application submission, live status tracking, and warden/admin shortlisting.
  - **Conflict-Free Room Allocation**: Real-time bed capacity enforcement using pessimistic database locking.
  - **Accountable Night Roll Call**: Warden attendance marking with monthly percentage tracking and audit history.
  - **Digital Gate Pass & Resident Safety**: QR-backed out-pass approvals plus a **24x7 Emergency SOS Panic Alert** workflow.
  - **Student Welfare & Finance**: Mess menu & meal quality feedback, maintenance grievance ticketing, fee ledger, printable receipts, and No-Dues Clearance (NOC).
  - **Executive Governance**: Campus analytics, CSV export, and printable institutional audit reports.

---

## 3. High-Level System Architecture

```mermaid
graph TB
    subgraph Client Layer
        SPA["React 19 + Vite SPA<br/>(Student, Warden & Admin Portals)"]
        Browser["Desktop & Mobile Web Browsers"]
        Browser --> SPA
    end

    subgraph Application Layer
        API["Spring Boot 3.4.3 REST API (28 Controllers)"]
        SEC["Spring Security 6 + JWT Filter + BCrypt"]
        SPA -- "HTTPS JSON + Bearer JWT" --> SEC
        SEC --> API

        subgraph Service & Persistence
            SRV["Service Layer (@Service / @Transactional)"]
            REPO["Spring Data JPA Repositories"]
            API --> SRV --> REPO
        end
    end

    subgraph Data Layer
        DB[("PostgreSQL (Production / Local)<br/>H2 PostgreSQL Mode (Test Suite)")]
        REPO -- "Hibernate ORM" --> DB
    end
```

---

## 4. Security & Role-Based Access Control (RBAC)

1. **BCrypt Password Hashing**: All user passwords are stored hashed with `BCryptPasswordEncoder`; `passwordHash` is never returned in API responses.
2. **Stateless JWT Authentication**: Signed via HMAC-SHA256 (`io.jsonwebtoken:jjwt:0.12.6`) and validated per request by `JwtAuthenticationFilter`.
3. **Method & Route Authorization**: Backend enforces `@PreAuthorize` checks independently of frontend `ProtectedRoute` guards across `ADMIN`, `WARDEN`, and `STUDENT` roles.
4. **Warden Jurisdiction Isolation**: Wardens can only inspect and manage hostels explicitly assigned to them via `WardenHostelAssignment`.
5. **Admin Bootstrap**: `AdminBootstrapRunner` seeds an initial administrator and demonstration institutional records when `app.bootstrap.admin.enabled=true`.

---

## 5. Implemented Modules & Role Permissions

| Module | Public / Student | Warden | Admin (Principal / Rector) |
|---|---|---|---|
| **Online Admissions** | Apply & track status (`/api/admissions`) | Review & shortlist (`/api/warden/admissions`) | Full review & allocation (`/api/admin/admissions`) |
| **Hostels & Rooms** | View allotted room & door QR poster | Inspect assigned hostels & rooms | Full Hostels & Rooms CRUD + Warden mapping |
| **Room Allocations** | View current room & checkout history | Resident directory & allocations | Allocate / checkout with pessimistic locks |
| **Night Roll Call** | View monthly summary % & history | Mark & update roll call (`/api/warden/attendance`) | Institution-wide audit (`/api/admin/attendance`) |
| **Digital Gate Pass** | Request pass & view QR slip | Approve / reject / check-out/in | Global gate pass oversight |
| **Mess & Quality Index** | View weekly menu & submit ratings | Update menu & inspect feedback | Global mess monitoring |
| **Fees & NOC Clearance** | View invoices, receipts & NOC status | — | Create fee demands, mark paid & audit stats |
| **Notice Board** | Read & filter campus circulars | Publish, pin & manage notices | Global circular management |
| **Grievances** | File maintenance tickets & track | Assign & resolve complaints | Escalation monitoring |
| **Emergency SOS Alerts** | Trigger 24x7 panic alert | Live monitor banner & acknowledge/resolve | Live monitor & resolution audit |
| **Analytics & Reports** | Smart Resident ID & printables | Operational reports | Analytics dashboard, CSV export & Audit Print |

---

## 6. Technology Stack Summary

| Layer | Technology | Version / Notes |
|---|---|---|
| **Frontend** | React, React Router DOM, Vite | React `19.2.x`, Router `7.18.x`, Vite `8.3.x` |
| **Frontend Quality** | Oxlint + Custom SVG Vector Icon System | Clean modular CSS + `PortalIcons.jsx` |
| **Backend** | Java LTS, Spring Boot, Spring Security | Java `21`, Spring Boot `3.4.3` |
| **JWT** | `io.jsonwebtoken` (`jjwt`) | `0.12.6` |
| **Database** | PostgreSQL / H2 (Test) | `15` JPA entities via Spring Data JPA / Hibernate |
| **Verification** | JUnit 5 + Spring MockMvc | `14` test classes (`122` tests passing) |
| **Hosting** | Cloudflare Pages + Render Docker | `render.yaml` Blueprint |

---

## 7. Implementation Status (All Core Phases Complete)

- **Phase 1 — Foundation**: Decoupled React + Spring Boot skeleton, `/api/health`, institutional GP Sakoli landing page.
- **Phase 2 — Domain Model & Security**: Core relational entities, JWT authentication, BCrypt, RBAC, and `AdminBootstrapRunner`.
- **Phase 3 — Core Portals & Allocations**: Hostels & Rooms CRUD, Student Directory, Pessimistic-locked Room Allocations, Student Portal, and Warden Operations Portal.
- **Phase 4 — Attendance & Roll Call**: Nightly roll call marking, date guardrails, monthly percentage calculation, and filterable audit history.
- **Phase 5 — Daily Student Services**: Online Public Admissions (`HostelAdmissionPublicController`), Digital Gate Passes, Mess Management, Maintenance Grievances, Digital Notice Board, Fee Ledger & No-Dues Clearance (NOC).
- **Phase 6 — Safety, Analytics & SaaS Polish**: Emergency SOS Panic Alert system (`SosController`), CSV Analytics Export (`AnalyticsExportController`), Audit Report Print modal, Room Door QR & Resident ID modals, Notification Center, and unified App-Shell UI with custom SVG vector iconography.
