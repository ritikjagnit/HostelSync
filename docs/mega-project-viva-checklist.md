# HostelSync — Mega Project Submission & Viva Checklist

**Project Title**: HostelSync — Smart Digital Hostel Management System  
**Institution**: Government Polytechnic, Sakoli (DTE Code: `04008`, Sendurwafa, Dist. Bhandara, Maharashtra)  
**Tech Stack**: React 19 + Vite | Java 21 + Spring Boot 3.4.3 | Spring Security + JWT | PostgreSQL / H2

---

## 1. Pre-Viva Verification Commands (Run Before Demonstration)

### Backend Tests (122 Tests)
```powershell
cd D:\HostelSync\backend
.\mvnw.cmd test
```
Expected result: `Tests run: 122, Failures: 0, Errors: 0, Skipped: 0` and `BUILD SUCCESS`.

### Frontend Lint & Production Build
```powershell
cd D:\HostelSync\frontend
npm run lint
npm run build
```
Expected result: `0 errors` in Oxlint and clean Vite production bundle in `dist/`.

---

## 2. Cloud Hosting & Local Backup Plan (CRITICAL FOR VIVA)

1. **Cloud Frontend**: `https://gpsakolihostelsync.pages.dev` (Cloudflare Pages).
2. **Cloud Backend**: `https://hostelsync-backend-o54z.onrender.com/api/health` (Render Free Tier).
   - **Important Warning**: Render Free Tier sleeps after inactivity (cold start can take 30–60s) and Render Free PostgreSQL databases expire after 30 days.
   - **Action 30 minutes before Viva**: Open `https://hostelsync-backend-o54z.onrender.com/api/health` in your browser or check your Render Dashboard to verify the PostgreSQL database & Web Service are active and awake.
3. **Zero-Risk Local Demo Fallback (Always Keep Ready on Laptop)**:
   - Start PostgreSQL locally with database `hostelsyncdb` (or pass H2/PostgreSQL env vars).
   - Terminal 1 (Backend):
     ```powershell
     cd D:\HostelSync\backend
     .\mvnw.cmd spring-boot:run
     ```
   - Terminal 2 (Frontend):
     ```powershell
     cd D:\HostelSync\frontend
     npm run dev
     ```
   - Open `http://localhost:5173` — `frontend/src/config/api.js` automatically switches to `http://localhost:8080` on `localhost`.

---

## 3. Demo Accounts (Seeded by `AdminBootstrapRunner` when enabled)

> Verify exact seeded emails/passwords in `backend/src/main/java/com/hostelsync/backend/security/AdminBootstrapRunner.java` before presentation.
- **Admin**: `admin@gpsakoli.ac.in` / `Admin@123` (configurable via `BOOTSTRAP_ADMIN_*` env vars)
- **Warden & Student Demo Accounts**: Seeded automatically by `AdminBootstrapRunner` for Sahyadri Boys Hostel & Jijau Girls Hostel.

---

## 4. Live Demo Flow (5-Minute Examiner Walkthrough)

1. **Public Landing Page (`/`)**:
   - Show GP Sakoli institutional branding (DTE `04008`), hostel blocks, rules, Rector contact desk, and live backend `HealthChecker`.
   - Submit a sample **Online Hostel Admission** application and immediately track it via **Track Status**.
2. **Admin Portal (`/admin`)**:
   - Show Executive Dashboard KPIs, Hostels & Rooms inventory, Warden Assignments, and **Room Allocation** (highlight pessimistic locking so two students cannot take the last bed simultaneously).
   - Show **Analytics & CSV Export** + **Audit Report Print Modal**.
3. **Student Portal (`/student`)**:
   - Show App-Shell navigation rail, **My Room** + Door QR Poster, **Resident ID Card**, **Digital Gate Pass**, **Mess Menu & Rating**, **Fees & NOC**, **Notices**, and **Grievances**.
   - Trigger an **Emergency SOS** alert to demonstrate live campus safety escalation.
4. **Warden Portal (`/warden`)**:
   - Show live **SOS Alert Monitor Banner** popping up immediately, acknowledge/resolve it.
   - Mark **Night Roll Call** attendance and approve the student's **Gate Pass**.

---

## 5. Expected MSBTE External Viva Questions & Answers

1. **Q: Why did you choose Spring Boot + React instead of PHP/JSP?**  
   **A**: Decoupled 3-tier REST architecture allows independent scaling, strict DTO/Bean validation (`@Valid`), stateless JWT authentication, and simultaneous web/mobile client support.
2. **Q: How do you prevent double-booking of the last hostel bed?**  
   **A**: In `AllocationService`, room allocation executes inside a `@Transactional` boundary with `@Lock(LockModeType.PESSIMISTIC_WRITE)` on the room record, plus database uniqueness and single-active-allocation validation.
3. **Q: How is Role-Based Access Control enforced?**  
   **A**: Every API request passes through `JwtAuthenticationFilter`, which verifies the HMAC-SHA256 JWT signature and loads authorities. Controllers enforce `@PreAuthorize("hasRole(...)")`, and `WardenOperationsService` additionally derives identity from the JWT principal to restrict wardens strictly to assigned hostels.
4. **Q: How are passwords secured?**  
   **A**: Hashed with `BCryptPasswordEncoder` (salted adaptive hashing) and excluded from all API responses via DTO projection (`UserSummaryDto`, `AuthResponseDto`).
5. **Q: How do you ensure data integrity in Night Roll Call attendance?**  
   **A**: The `attendances` table enforces a composite unique constraint `(student_id, attendance_date)` so duplicate roll calls for the same student on the same day are rejected at the database level, and backend validation blocks future dates or backdating beyond 7 days.
