# Eventora - Event Ticket Booking System

Eventora is a full-stack event discovery and ticket booking platform built incrementally using Test-Driven Development (TDD), strict TypeScript, PostgreSQL/Prisma transactions, and React.

---

## Features

- **Authentication & Role-Based Access Control**
  - Public user registration (`USER` role enforced server-side; privilege escalation prevented)
  - JWT-based login and route protection (`authenticate`, `requireRole('ADMIN')`)
  - Bcrypt password hashing (`10` salt rounds)
- **Event Discovery & Search**
  - Chronological listing of upcoming non-deleted events
  - Combined search filters: case-insensitive partial `name` and `venue`, `category`, inclusive UTC `startDate`/`endDate`, and `minPrice`/`maxPrice` range validation
- **Transactional Ticket Booking**
  - Positive integer ticket validation, server-side `Decimal(10, 2)` price calculation and snapshot persistence (`ticketPriceAtBooking`, `totalPrice`)
  - Atomic conditional seat decrement inside PostgreSQL transactions to prevent concurrent overbooking and ensure automatic rollback on failure
- **Booking History & Cancellation**
  - Authenticated user booking history (`GET /api/bookings/me`) with event metadata preserved even for soft-deleted events
  - Owner-only pre-event cancellation (`POST /api/bookings/:id/cancel`) using atomic conditional status transitions so concurrent requests cannot restore seats twice
- **Admin Event Management**
  - Create, update (preserving existing `eventCode` or rejecting duplicates), soft-delete, and add seats (`POST /api/events/:id/add-seats`)
  - Admin dashboard with upcoming/past indicators, seat controls, and confirmation dialogs

---

## Technology Stack

- **Backend**: Node.js, Express.js, TypeScript (strict), PostgreSQL 16, Prisma ORM, JWT (`jsonwebtoken`), `bcrypt`, `zod`, Vitest, Supertest
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, React Testing Library, Vitest
- **Tooling & Infrastructure**: Docker Compose, ESLint, Prettier, Git

---

## Architecture Overview

```text
event-ticket-booking-system/
├── backend/
│   ├── prisma/              # Schema, migrations, and development seed script
│   ├── src/
│   │   ├── config/          # Environment loading and Prisma client (dev vs test DB routing)
│   │   ├── controllers/     # Request parsing and HTTP response formatting
│   │   ├── errors/          # AppError hierarchy (400, 401, 403, 404, 409)
│   │   ├── middleware/      # JWT authentication, role guard, centralized error handler
│   │   ├── repositories/    # Prisma queries and atomic transactional updates
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Business rules and DTO mapping
│   │   ├── types/           # Express Request augmentation
│   │   ├── utils/           # Bcrypt and JWT helpers
│   │   ├── validators/      # Zod schemas
│   │   ├── app.ts           # Express app factory
│   │   └── server.ts        # HTTP entrypoint
│   └── tests/               # Unit and PostgreSQL integration tests
├── frontend/
│   ├── src/
│   │   ├── components/      # Navbar, ProtectedRoute, EventCard, BookingModal, AddSeatsModal, EventForm, ConfirmDialog
│   │   ├── context/         # AuthContext and ToastContext
│   │   ├── hooks/           # useAuth, useToast
│   │   ├── pages/           # Login, Register, DiscoverEvents, MyBookings, AdminDashboard, Create/EditEvent, NotFound
│   │   ├── services/        # Axios API client and endpoint wrappers
│   │   ├── types/           # API TypeScript interfaces
│   │   └── utils/           # Formatting and error extraction helpers
│   └── tests/               # React Testing Library suites
├── docker/postgres/         # Isolated test database initialization SQL
├── prompts/                 # AI conversation history exports
├── reports/                 # Saved backend coverage and frontend test reports
├── screenshots/             # Application screenshots
└── docker-compose.yml
```

---

## Database Design

Three PostgreSQL tables managed via Prisma ([schema.prisma](backend/prisma/schema.prisma)):

- **`users`**: `id` (UUID PK), `name`, `email` (unique), `password_hash`, `role` (`USER` | `ADMIN`, default `USER`), `created_at`, `updated_at`
- **`events`**: `id` (UUID PK), `event_code` (unique), `name`, `description` (nullable), `venue`, `category`, `date_time` (`Timestamptz(3)`), `ticket_price` (`Decimal(10, 2)`), `seats_available` (`Int`), `deleted_at` (nullable `Timestamptz(3)`), `created_at`, `updated_at`
  - Indexes: `(deleted_at, date_time)`, `(category)`, `(ticket_price)`
- **`bookings`**: `id` (UUID PK), `user_id` (FK -> `users.id`, `ON DELETE RESTRICT`), `event_id` (FK -> `events.id`, `ON DELETE RESTRICT`), `tickets` (`Int`), `ticket_price_at_booking` (`Decimal(10, 2)`), `total_price` (`Decimal(10, 2)`), `status` (`CONFIRMED` | `CANCELLED`), `booked_at`, `cancelled_at` (nullable)
  - Indexes: `(user_id, booked_at)`, `(event_id)`, `(status)`

---

## Prerequisites

- Node.js 22+
- npm 10+
- Docker & Docker Compose

---

## Local Installation & Setup

### 1. Start PostgreSQL (Development & Test Databases)

```bash
docker compose up -d
```

This starts `postgres:16-alpine` on host port **`5433`** and automatically creates both `eventora_dev` and an isolated `eventora_test` database via [docker/postgres/init.sql](docker/postgres/init.sql).

### 2. Configure Environment Variables

Copy the example files and customize secrets as needed:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**Backend (`backend/.env`):**

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `PORT` | Backend API port | `4001` |
| `NODE_ENV` | Runtime environment | `development` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |
| `DATABASE_URL` | Development PostgreSQL URL | `postgresql://eventora:eventora_dev_password@localhost:5433/eventora_dev?schema=public` |
| `TEST_DATABASE_URL` | Isolated test PostgreSQL URL | `postgresql://eventora:eventora_dev_password@localhost:5433/eventora_test?schema=public` |
| `JWT_SECRET` | Secret key for signing JWTs | *(set strong random secret)* |
| `JWT_EXPIRES_IN` | JWT expiration duration | `1d` |
| `SEED_ADMIN_NAME` | Seeded admin display name | `Eventora Admin` |
| `SEED_ADMIN_EMAIL` | Seeded admin email | `admin@eventora.local` |
| `SEED_ADMIN_PASSWORD` | Seeded admin password | *(set password before seeding)* |

**Frontend (`frontend/.env`):**

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Backend API base URL | `http://localhost:4001/api` |

### 3. Install Dependencies & Apply Migrations

Install backend dependencies, generate the Prisma client, and apply database migrations:

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
```

Install frontend dependencies:

```bash
cd frontend
npm install
```

Apply migrations to the isolated test database as well before running backend integration tests:

```bash
# PowerShell
$env:DATABASE_URL="postgresql://eventora:eventora_dev_password@localhost:5433/eventora_test?schema=public"
npx prisma migrate deploy
```

```bash
# Bash / zsh
DATABASE_URL="postgresql://eventora:eventora_dev_password@localhost:5433/eventora_test?schema=public" npx prisma migrate deploy
```

### 4. Seed Development Data

Ensure `SEED_ADMIN_PASSWORD` is set in `backend/.env`, then run:

```bash
cd backend
npm run prisma:seed
```

This idempotently creates the configured admin account and 5 sample events (upcoming, sold-out, and past).

---

## Running the Application

### Backend

```bash
cd backend
npm run dev      # Development server with watch mode on http://localhost:4001
npm run build    # Compile TypeScript to dist/
npm start        # Run compiled production build
```

### Frontend

```bash
cd frontend
npm run dev      # Vite dev server on http://localhost:5173
npm run build    # Typecheck and build production bundle to dist/
npm run preview  # Preview production build
```

---

## Testing & Quality Checks

### Backend

```bash
cd backend
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test:coverage
```

### Frontend

```bash
cd frontend
npm run format:check
npm run lint
npm run typecheck
npm run build
npm test
```

### Actual Test Results

- **Backend** ([reports/backend-test-report.txt](reports/backend-test-report.txt)):
  - **14 test files passed (14), 76 tests passed (76)** (unit tests + PostgreSQL integration & concurrency tests against `eventora_test`)
  - **Code coverage (`v8`)**: `94.12%` statements/lines (`881 / 936`), `85.71%` branches (`168 / 196`), `100%` functions (`68 / 68`)
  - Service layer coverage: `auth.service.ts` `100%`, `event.service.ts` `100%`, `booking.service.ts` `95.69%`
- **Frontend** ([reports/frontend-test-report.txt](reports/frontend-test-report.txt)):
  - **5 test files passed (5), 17 tests passed (17)** (React Testing Library suites covering login/registration, expired-session handling, role-based routing, event discovery/filters, booking modal validation, booking history cancellation states, and admin event management)
- **Formatting, Linting, Typechecking & Production Builds**: All passed with exit code `0` for both `backend/` and `frontend/`.

---

## API Endpoint Documentation

All protected endpoints require `Authorization: Bearer <token>`.

### Health & Authentication

| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check | `200` |
| `POST` | `/api/auth/register` | Public | Register a `USER` account (`{ name, email, password }`) | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT (`{ email, password }`) | `200`, `400`, `401` |

### Events

| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | User / Admin | List upcoming non-deleted events chronologically (`?includePast=true` for Admin) | `200`, `401` |
| `GET` | `/api/events/search` | User / Admin | Filter upcoming events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) | `200`, `400`, `401` |
| `POST` | `/api/events` | Admin | Create an event | `201`, `400`, `401`, `403`, `409` |
| `PUT` | `/api/events/:id` | Admin | Update an event (keeping same `eventCode` allowed; duplicate `eventCode` rejected) | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/events/:id` | Admin | Soft-delete an event while preserving historical bookings | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/events/:id/add-seats` | Admin | Increment `seatsAvailable` by positive integer `seats` | `200`, `400`, `401`, `403`, `404` |

### Bookings

| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/events/:id/book` | User / Admin | Transactional ticket booking (`{ tickets }`) | `201`, `400`, `401`, `404`, `409` |
| `GET` | `/api/bookings/me` | User / Admin | List caller's confirmed & cancelled bookings with event details | `200`, `401` |
| `POST` | `/api/bookings/:id/cancel` | User / Admin | Owner-only pre-start cancellation with atomic seat restoration | `200`, `400`, `401`, `403`, `404`, `409` |

---

## Business Rules

- Public registration always assigns `role = USER`, ignoring any client-supplied role.
- Event `eventCode` must be unique; updating an event without changing its own `eventCode` remains valid.
- Booking `tickets` and seat additions (`seats`) must be strict positive integers; zero, negative, fractional, missing, and non-numeric values are rejected (`400`).
- Bookings are disallowed for past/started events, sold-out events, or requests exceeding `seatsAvailable` (`409`).
- Ticket prices and booking totals (`ticketPriceAtBooking`, `totalPrice`) are computed exclusively on the server using `Prisma.Decimal` and preserved if event prices change later.
- Bookings and cancellations execute inside PostgreSQL transactions (`prisma.$transaction`) using atomic conditional updates so concurrent bookings cannot oversell seats and concurrent cancellations cannot restore seats twice.
- Only the booking owner can cancel, and only before `event.dateTime`.

---

## Security Considerations

- Passwords are hashed using `bcrypt` (`10` salt rounds) and `passwordHash` is never serialized in API responses.
- Authentication checks both JWT signature/expiration and user existence in PostgreSQL.
- Login returns a uniform `401 Invalid email or password` message for unknown emails and wrong passwords to prevent user enumeration.
- Unknown routes, Zod validation errors, and unexpected runtime errors pass through `errorHandler`, returning uniform JSON payloads without stack traces or database error details.
- Integration tests target `TEST_DATABASE_URL` (`eventora_test`) exclusively; `resetDatabase()` refuses to truncate any other database.

---

## Important Architectural Decisions

- **Soft Deletion on Events (`deletedAt`)**: Deleting an event sets `deletedAt` instead of hard-deleting rows. Combined with `ON DELETE RESTRICT` on `bookings.event_id`, this preserves historical booking records and event metadata in `GET /api/bookings/me` while hiding deleted events from active listings, search, updates, and new bookings.
- **Atomic Conditional Updates in PostgreSQL Transactions**: Booking seat decrements (`WHERE seats_available >= tickets AND date_time > now AND deleted_at IS NULL`) and cancellation status transitions (`WHERE status = 'CONFIRMED' AND user_id = :userId`) rely on PostgreSQL row-level locking and predicate re-evaluation rather than external distributed locks.
- **Non-Conflicting Local Ports**: Docker PostgreSQL maps `5433:5432` and the backend defaults to `4001` so local development avoids collisions with existing services on `5432` or `4000`.
- **Sequential JSDOM Test Execution**: `frontend/vitest.config.ts` sets `fileParallelism: false` to prevent V8 memory exhaustion across concurrent `jsdom` workers on Windows.

---

## Screenshots

Live browser screenshots are pending Chrome remote debugging connection (`chrome://inspect/#remote-debugging`) and will be added to `screenshots/` once captured.

---

## Known Limitations

- `prompts/` currently contains export instructions; complete unedited AI session history must be exported manually by the repository author before final submission.
- Live browser screenshots in `screenshots/` are pending Chrome remote debugging enablement or manual capture.
- Deployment (Phase 12) has not been executed, as local verification was prioritized first.

---

## My AI Usage

Google Antigravity was used as a pair-programming assistant throughout this project:

- **Requirement Analysis & Planning**: Broke down the assessment specification into incremental phases, database schema constraints, API error mappings, and TDD test cases.
- **Scaffolding & Implementation Assistance**: Assisted with monorepo setup (TypeScript, ESLint, Prettier, Vitest, Docker Compose, Prisma schema), Red-Green-Refactor test suites, backend services/repositories, and React/Tailwind frontend components.
- **Debugging & QA**: Helped diagnose and resolve local port collisions (`5432`/`4000` -> `5433`/`4001`), ESLint React Fast Refresh warnings, and Vitest `jsdom` parallel worker out-of-memory failures.
- **Documentation**: Assisted in drafting `README.md` structure and API documentation based on verified code and test outputs.

### Human Oversight & Attribution Correction

- Every phase, architectural decision, Git push, and test run was reviewed and approved before proceeding.
- **Co-Author Attribution Correction**: The initial five Phase 0 commits mistakenly used `AI@users.noreply.github.com` in the `Co-authored-by` trailer (which maps to an unrelated GitHub user). With explicit approval, those five commits were rewritten using `git filter-branch --msg-filter` to update only the co-author email to `antigravity@ai.example`, preserving all original commit subjects, file trees, authors, timestamps, and commit order, and synced to `origin/main` with `git push --force-with-lease`. All subsequent AI-assisted commits use `Co-authored-by: Google Antigravity <antigravity@ai.example>`.

*(Personal reflection: [Add your own brief reflection on what worked well, what you verified manually, and any trade-offs you evaluated during review].)*

---

## Deployment Information

Local development runs via Docker Compose (`postgres:16-alpine`) alongside Node/Express (`backend`) and Vite/React (`frontend`). Production deployment (e.g., Vercel for `frontend`, Render for `backend`, and managed PostgreSQL) is deferred to optional Phase 12 pending approval.
