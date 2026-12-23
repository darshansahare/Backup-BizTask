# BizTask — Business & Project Management Platform (BizLeap)

**BizTask** is a full-stack, real-time, multi-portal business and project management platform developed under **BizLeap**. It brings people, projects, tasks, attendance, meetings, content, and clients together through a public landing page (`/`), strict portal-based authentication (`/login`), and five synchronized role-based portals: **Super Admin**, **Admin**, **Team Lead**, **Employee**, and **Client**.

---

## Repository Structure

```text
BizTask/
├── .gitignore
├── README.md
├── frontend/
│   └── biztask/                  # React 19 + Vite 8 + Tailwind CSS v4 frontend
│       ├── index.html
│       ├── package.json
│       ├── vite.config.js
│       ├── public/
│       └── src/
│           ├── App.jsx           # Routing, portal guard, Socket.IO sync & shared state
│           ├── index.css         # Tailwind CSS v4 tokens, Plus Jakarta Sans & base styles
│           ├── main.jsx
│           ├── config/           # api.js (auto local/prod URL), navigation.js, mockSession.js
│           ├── utils/            # dateTime.js (central Asia/Kolkata date/time utilities)
│           ├── services/         # REST API clients & socketService.js (Socket.IO client)
│           ├── components/       # Layout, dashboards, drawers, calendars & module UI
│           ├── data/             # Domain helpers, constants & initial fallback schemas
│           ├── pages/            # LandingPage, LoginPage, portal dashboards & module pages
│           └── styles/           # login.css
└── backend/                      # Express 5 + PostgreSQL + Redis + Cassandra + Socket.IO API
    ├── .env.example
    ├── package.json
    ├── prisma.config.ts
    ├── migrations/
    └── src/
        ├── server.js             # Express + HTTP + Socket.IO + background workers (port 5000)
        ├── config/               # postgres.js, redis.js, cassandra.js
        ├── controllers/          # auth, attendance, dailyReport, employee, team, task, client,
        │                         # clientWorkRequest, lead, meeting, content, reviewReport,
        │                         # invoice, growthAnalytics, activityLog, settings, notification, performance
        ├── middleware/           # authMiddleware.js (JWT + role/account checks)
        ├── routes/               # Express route modules for all /api/* endpoints
        ├── services/             # socketService.js, meetingRedisService.js, selfieStorageService.js,
        │                         # attendanceAbsenceWorker.js, performanceService.js,
        │                         # notificationService.js, activityLogService.js
        ├── utils/                # orgDateTime.js (authoritative Asia/Kolkata clock & validation)
        ├── prisma/               # contract.prisma & database clients
        └── script/               # checkDatabase.js, createSuperAdmin.js, createDevTestAccounts.js,
                                  # verifyDateOverhaul.js
```

---

## Tech Stack

### Frontend (`frontend/biztask/`)
- **Core**: React 19, Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`), **Plus Jakarta Sans** typography
- **Real-Time**: `socket.io-client`
- **Motion & Smooth Scrolling**: Framer Motion, Lenis
- **Icons**: Lucide React, Font Awesome (`@fortawesome/react-fontawesome`)
- **Linting**: Oxlint

### Backend (`backend/`)
- **Runtime & Framework**: Node.js (ES Modules), Express 5
- **Primary Database**: PostgreSQL / Neon (`pg`, Prisma 8 `@prisma/orm-*`)
- **Real-Time & Caching**: Socket.IO (`@socket.io/redis-adapter`), Redis (`redis`)
- **High-Volume & Temporary Storage**: Apache Cassandra (`cassandra-driver`) for immutable activity logs and 24-hour TTL temporary attendance selfies
- **Exports & Auth**: `jsonwebtoken`, `bcryptjs`, `exceljs`, `pdfkit`, `cors`, `dotenv`

---

## Key Platform Capabilities

- **Strict Portal-Based Authentication (`/login`)**:
  - Five portal selectors (**Super Admin**, **Admin**, **Team Lead**, **Employee**, **Client**) with responsive mobile dropdown (`<= 420px`).
  - Backend validates credentials and rejects portal/role mismatches with HTTP `403` before issuing a JWT.
- **Central Real-Time Synchronization**:
  - Single authenticated Socket.IO service (`backend/src/services/socketService.js` + Redis adapter) broadcasting domain events (`task:*`, `employee:*`, `team:*`, `attendance:*`, `leave:*`, `report:*`, `meeting:*`, `content:*`, `invoice:*`, `client:*`, `notification:created`) across authorized portal rooms.
- **Central Timezone & Date Architecture (`Asia/Kolkata`)**:
  - Authoritative server clock (`GET /api/clock`) and shared date/time utilities (`orgDateTime.js` & `dateTime.js`) preventing UTC date-shift bugs, blocking past-date/time meeting & content scheduling, and supporting multi-year calendars.
- **Attendance, Selfies, Holidays & Absence Automation**:
  - Live camera selfie check-in with GPS/network validation and 24-hour automatic selfie expiration (Cassandra TTL + cleanup worker) while retaining permanent attendance history.
  - Daily Work Report gate before check-out.
  - Transactional Leave/WFH/Half-Day approvals synced to `attendance_records`.
  - Configurable working days, organization holidays (`/api/attendance/holidays`), idempotent automatic absence reconciliation worker (`attendanceAbsenceWorker.js`), and audited historical corrections (`/api/attendance/correct`).
- **Dynamic Performance Leaderboard**:
  - Backend-computed employee points across Attendance, Daily Work Reports / Work Submissions, and On-Time Task Completion (`performanceService.js`).

---

## Getting Started

### 1. Frontend Setup

```bash
cd frontend/biztask
npm install
npm run dev
```

Frontend environment (`frontend/biztask/.env` optional):
- `VITE_API_BASE_URL` — overrides automatic local (`http://localhost:5000`) vs production API URL detection in `src/config/api.js`.

Available frontend scripts:

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `frontend/biztask/dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Lint source files with Oxlint |

### 2. Backend Setup

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and configure:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
JWT_SECRET="your-secure-jwt-secret"
JWT_EXPIRES_IN="1d"
PORT=5000

# Organization Timezone & Attendance Policy
ORGANIZATION_TIMEZONE=Asia/Kolkata
ATTENDANCE_LATE_CUTOFF=09:45
ATTENDANCE_ABSENT_CUTOFF=18:00
ATTENDANCE_WORKING_DAYS=1,2,3,4,5
```

Optional Redis & Cassandra variables (`REDIS_URL`, `CASSANDRA_CONTACT_POINTS`, `CASSANDRA_KEYSPACE`, etc.) enable Redis Socket.IO scaling, meeting reminders, Cassandra activity logs, and 24h selfie TTL storage.

Available backend scripts:

| Command | Description |
|---|---|
| `npm start` | Start the Express + Socket.IO server (`node src/server.js`) |
| `npm run dev` | Start the backend in watch mode (`node --watch src/server.js`) |
| `npm run contract:emit` | Emit the Prisma contract (`prisma contract emit`) |
| `npm run accounts:dev-test` | Seed development test accounts (`createDevTestAccounts.js`) |

Utility & verification scripts in `backend/src/script/`:
- `node src/script/checkDatabase.js` — verify PostgreSQL connectivity
- `node src/script/createSuperAdmin.js` — seed/create a Super Admin account
- `node src/script/verifyDateOverhaul.js` — run automated unit & API checks for org date/time, meetings, content, leave sync, holidays, and attendance corrections

---

## Backend API Modules

All protected endpoints require `Authorization: Bearer <token>` via `verifyToken`.

| Prefix | Module |
|---|---|
| `GET /` | Health check (`BizTask Backend is running!`) |
| `GET /api/clock` | Authoritative organization date, time, and timezone (`Asia/Kolkata`) |
| `/api/auth` | Strict portal login, current user (`/me`), password change |
| `/api/employees` | Employee directory, creation, updates, deactivation |
| `/api/teams` | Team management, team leads, and member assignments |
| `/api/tasks` | Organization & personal tasks, submissions, approvals, deadlines |
| `/api/clients` & `/api/client-work-requests` | Client profiles, onboarding approvals, and client work requests |
| `/api/leads` | Sales pipeline lead tracking |
| `/api/meetings` | Meeting scheduling, conflict checks, rescheduling, cancellations, Redis reminders |
| `/api/content` | Content calendar items, approvals, publishing schedule |
| `/api/attendance` | Check-in/out, 24h selfies, leave/WFH requests, holidays, corrections, exports |
| `/api/daily-reports` & `/api/reviews` | Daily work reports, manager reviews, XLSX/PDF exports |
| `/api/invoices` | Invoices, payment recording, status computation |
| `/api/growth-analytics` & `/api/performance` | Business KPIs and employee performance leaderboard |
| `/api/activity-logs`, `/api/notifications`, `/api/settings` | Audit logs, notifications, and workspace settings |
