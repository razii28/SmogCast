# 🌫️ SmogCast — AI Air Quality Prediction & Health Planner

> **Course:** OS LAB V4A (Operating Systems Lab)  
> **Project Idea:** #14 — ML & DL (Time-Series AQI Forecasting)  
> **Target Region:** Lahore, Pakistan  
> **Figma Prototype:** [SmogCast UI Design](https://www.figma.com/design/XXGF6rRyAeBECqNfkRjk5r/Smog-Cast?node-id=0-1&t=RxarAqCmuChQtbjp-1)  
> **GitHub Repository:** [razii28/SmogCast](https://github.com/razii28/SmogCast.git)

---

## 🎯 Sprint Goal

Deliver the **3 core SmogCast features** working end-to-end (**Screen → Backend API → Relational Database**), together with JWT authentication, RBAC (`user` vs. `admin`), search & multi-filter controls, real-database dashboard metrics, full form validation/error/loading UX, Dark Pine Figma UI fidelity with smooth animations, and working **OS Concurrency** backend modules (Producer–Consumer + Reader–Writer Lock with synchronized vs. unsynchronized demo mode).

> **Note on AI Labeling & Scope:** All forecast values and curves are transparently badged as **`AI Prediction` (`XGBoost · Not official EPA`)**. Full ML model training/inference runs in Sprint 3; this sprint implements the complete database-backed forecasting, comparison, and OS telemetry pipeline.

---

## 🛠️ Tech Stack & Architecture

- **Frontend:** React 18 + Vite + Tailwind CSS + Framer Motion + Recharts + Lucide Icons
- **Backend:** Node.js (Express) with clean modular MVC separation (`config/`, `models/`, `schemas/`, `middleware/`, `services/`, `controllers/`, `routes/`, `os_concurrency/`)
- **Database:** Built-in SQLite relational engine (`node:sqlite`, zero external setup) with **8 normalized tables** linked via primary and foreign keys (`PRAGMA foreign_keys = ON`). Includes an optional **Firebase Firestore adapter template** (`backend/src/config/firebase.js` + `.env.example`) for future cloud migration.
- **Security:** `bcryptjs` password hashing (no plaintext passwords) + stateless `jsonwebtoken` (JWT) authentication + Role-Based Access Control (`user` | `admin`).
- **OS Concurrency (`backend/src/os_concurrency/`):**
  - **Producer–Consumer Pattern:** 256-slot bounded ring buffer protected by Mutex + Counting Semaphores (`emptySlots`, `fullSlots`), plus unsynchronized race-condition demo mode.
  - **Reader–Writer Lock (`RWLock`):** Shared read lock (`READ_SHARED`) for concurrent dashboard readers and exclusive write lock (`WRITE_LOCK`) for forecast cache refreshes, plus unsynchronized torn-read demo mode.

---

## 👥 Team Members & Feature Ownership

| # | Student Name | Student ID | Owned Core Feature / Module | GitHub Branch |
|---|---|---|---|---|
| 1 | **Razia Amir** | F2024266996 | Auth, User Profile & RBAC + Core Feature 1: **Saved Locations & Station Management** | `feature/saved-locations` |
| 2 | **Fiza Sohail** | F2024266870 | Core Feature 2: **Alert Preferences & Notifications** + Search & Multi-Filter | `feature/alerts-notifications` |
| 3 | **Farheen Sohail** | F2024266863 | Core Feature 3: **Saved Forecasts & Historical Readings** + Dashboard & Admin OS Pipeline | `feature/history-forecasts` |

---

## 🗄️ Relational Database Schema (8 Normalized Tables)

1. `users` (`user_id` PK, `name`, `email` UNIQUE, `password_hash`, `role` [`user` | `admin`], `primary_location_id` FK, `created_at`)
2. `locations` (`location_id` PK, `city`, `zone_name`, `sub_label`, `latitude`, `longitude`, `source`, `status`, `last_sync_at`)
3. `saved_locations` (`saved_id` PK, `user_id` FK, `location_id` FK, `nickname`, `is_primary`, `created_at`)
4. `air_quality_readings` (`reading_id` PK, `location_id` FK, `aqi`, `pm25`, `pm10`, `temperature`, `humidity`, `recorded_at`)
5. `forecasts` (`forecast_id` PK, `location_id` FK, `user_id` FK, `model_version`, `horizon_hours`, `target_ts`, `predicted_aqi`, `actual_aqi`, `outdoor_window`, `notes`, `is_archived`, `created_at`)
6. `alert_preferences` (`pref_id` PK, `user_id` FK UNIQUE, `threshold_aqi`, `sensitivity_profile`, `spike_warning_enabled`, `commute_brief_enabled`, `weekly_digest_enabled`, `updated_at`)
7. `notifications` (`notif_id` PK, `user_id` FK, `location_id` FK, `title`, `message`, `severity`, `is_read`, `created_at`)
8. `pipeline_logs` (`log_id` PK, `event_type`, `queue_depth`, `active_readers`, `model_name`, `rmse`, `mae`, `r2_score`, `status`, `details`, `created_at`)

Seed script inserts **12 Lahore monitoring stations** (`Gulberg III`, `DHA Phase 5`, `Johar Town`, `Model Town`, `Kahna Nau`, `Cantt / Mall Road`, `Allama Iqbal Town`, `Shadman`, `Valencia Town`, `Liberty Market`, `Bahria Town`, `Wapda Town`), **120+ historical readings** across 90 days, **10+ forecast snapshots**, **10+ notifications**, and **12+ pipeline telemetry logs**.

---

## 📁 Modular Project Structure

```text
SmogCast/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── server.js                  # Entry point (DB init, seed check, HTTP server)
│       ├── app.js                     # Express app, CORS, router mounting, error handler
│       ├── config/
│       │   ├── env.js                 # Environment variables & defaults
│       │   ├── database.js            # node:sqlite connection & schema initialization
│       │   └── firebase.js            # Optional Firebase Firestore adapter config template
│       ├── db/
│       │   ├── schema.sql             # 8 normalized tables with PK/FK constraints
│       │   └── seed.js                # Automated idempotent seeder (10+ realistic records/table)
│       ├── middleware/
│       │   ├── auth.js                # JWT verification & user hydration
│       │   ├── rbac.js                # Role guard (403 Forbidden for non-admins)
│       │   ├── validate.js            # Request validation helpers
│       │   └── errorHandler.js        # Centralized JSON error responder
│       ├── os_concurrency/
│       │   ├── producerConsumer.js    # 256-slot bounded ring buffer (Mutex + Semaphores)
│       │   ├── rwLock.js              # Reader-Writer Lock (READ_SHARED / WRITE_LOCK)
│       │   └── concurrencyDemo.js     # Live Sync vs Unsync race/torn-read runner
│       ├── services/
│       │   ├── authService.js
│       │   ├── locationService.js
│       │   ├── alertService.js
│       │   ├── forecastService.js
│       │   ├── dashboardService.js
│       │   └── adminService.js
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── locationController.js
│       │   ├── alertController.js
│       │   ├── forecastController.js
│       │   ├── dashboardController.js
│       │   └── adminController.js
│       ├── routes/
│       │   ├── authRoutes.js
│       │   ├── locationRoutes.js
│       │   ├── alertRoutes.js
│       │   ├── forecastRoutes.js
│       │   ├── dashboardRoutes.js
│       │   └── adminRoutes.js
│       └── utils/
│           └── aqiHelpers.js          # Severity tiers, outdoor window & health precautions
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css                  # Dark Pine theme tokens & custom scrollbar/keyframes
│       ├── api/
│       │   └── client.js              # API client with JWT header & error normalization
│       ├── context/
│       │   ├── AuthContext.jsx        # Persistent auth session across refresh
│       │   ├── StationContext.jsx     # Active selected Lahore station & saved sync
│       │   └── ToastContext.jsx       # Animated slide-in toast notifications
│       ├── utils/
│       │   └── aqi.js                 # Severity badges, colors, date/time formatters
│       ├── components/
│       │   ├── ui/                    # Modal, ConfirmDialog, Skeleton, Badge, Toggle, EmptyState
│       │   ├── layout/                # PublicNavbar, AppNavbar, AdminNavbar, ProtectedRoute, AdminRoute
│       │   └── charts/                # ForecastCurveChart, MultiStationComparisonChart, SeverityBar
│       └── pages/
│           ├── LandingPage.jsx        # Figure 1
│           ├── SignupPage.jsx         # Figure 2
│           ├── LoginPage.jsx          # Figure 3
│           ├── DashboardPage.jsx      # Figure 4
│           ├── SavedLocationsPage.jsx # Figure 5
│           ├── HistoryForecastsPage.jsx # Figure 6
│           ├── ProfileSettingsPage.jsx  # Figure 7
│           └── AdminPipelinePage.jsx  # Figure 8
└── README.md
```

---

## ✅ Mandatory Requirements Checklist

- [x] **Database:** 8 normalized relational tables with PK/FK constraints + 10+ realistic Lahore records per main table.
- [x] **Auth & Roles:** Signup, login, logout, persistent session after refresh, view/edit profile, `user` and `admin` roles, private route protection, `403` for non-admin on `/admin`.
- [x] **Core Feature 1 (Saved Locations):** Add/pin, view, edit nickname/primary, delete with confirmation dialog, user-isolated.
- [x] **Core Feature 2 (Alert Preferences & Notifications):** Create custom alert/notification, view, edit thresholds/toggles/read-state, delete with confirmation dialog, user-isolated.
- [x] **Core Feature 3 (Saved Forecasts & History):** Add/archive forecast snapshot with notes, view vs. actual AQI (`% match`), edit notes/window, delete with confirmation dialog, user-isolated.
- [x] **Search & Filter:** Keyword search + severity/status, date range (7/30/90 days), and station/category filters.
- [x] **Real Dashboard:** All metrics, alerts, charts, and counts queried live from the database (zero hardcoded arrays).
- [x] **Validation & UX:** Frontend + backend validation, loading skeletons, success/error toasts, empty states, confirmation modals before every `DELETE`.
- [x] **OS Concurrency:** Live 256-slot Producer–Consumer ring buffer, `RWLock` forecast cache, and interactive Synchronized vs. Unsynchronized demo mode.

---

## 🚀 How to Run the App Locally

### Prerequisites
- **Node.js 22+** (uses built-in `node:sqlite`) — verified with Node v26.14.0
- **npm 10+**
- **Git**

### 1. Backend Setup & Seed
```bash
cd backend
npm install
npm run seed          # Initializes 8 tables & seeds 10+ realistic Lahore records per table
npm run dev           # Starts API server on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev           # Starts Vite dev server on http://localhost:5173
```

### 3. Default Seeded Demo Accounts
- **Standard User (`user`):** `ayesha.student@lums.edu.pk` / `Password123!`
- **Secondary User (`user`):** `amina.tariq@lums.edu.pk` / `Password123!`
- **Administrator (`admin`):** `admin@smogcast.pk` / `Admin123!`

### 4. Firebase Integration (Optional)
If migrating persistence from SQLite to Firebase Firestore, copy `backend/.env.example` to `backend/.env`, populate your `FIREBASE_*` credentials, and wire your Firestore service account inside `backend/src/config/firebase.js`.

---

## 🔀 GitHub Workflow

- One branch per feature (`feature/saved-locations`, `feature/alerts-notifications`, `feature/history-forecasts`), merged to `main` via Pull Request.
- Each member owns a full end-to-end core feature with clear modular file boundaries.

---

## 👩‍💻 Who Did What (Team Contributions)

- **Razia Amir (F2024266996):** Project setup, relational DB schema & seeding, JWT Auth/RBAC, Profile management, and **Saved Locations CRUD** (`feature/saved-locations`).
- **Fiza Sohail (F2024266870):** **Alert Preferences & Notifications CRUD**, keyword search & multi-filter system, validation, toast & error UX (`feature/alerts-notifications`).
- **Farheen Sohail (F2024266863):** **Saved Forecasts & History CRUD**, real-DB Dashboard charts & animations, and **Admin OS Pipeline** telemetry (`feature/history-forecasts`).
