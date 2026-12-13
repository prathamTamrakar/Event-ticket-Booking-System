# Eventora — Event Ticket Booking System

Full-stack event discovery and ticket booking platform built incrementally using Test-Driven Development (TDD).

## Tech Stack

- **Backend**: Node.js, Express.js, TypeScript (strict), PostgreSQL, Prisma ORM, JWT, bcrypt, Zod, Vitest, Supertest
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide React, React Testing Library
- **Infrastructure & Tooling**: Docker Compose, ESLint, Prettier, Git

## Project Structure

```text
event-ticket-booking-system/
├── backend/         # Express + Prisma API and Vitest/Supertest suite
├── frontend/        # React + Vite + Tailwind web application
├── docker/          # PostgreSQL initialization scripts
├── prompts/         # Complete AI conversation history exports
├── screenshots/     # Application screenshots
├── reports/         # Test and coverage reports
└── docker-compose.yml
```

## Prerequisites

- Node.js 22+
- npm 10+
- Docker & Docker Compose (for local PostgreSQL development and test databases)

## Local Setup

1. **Start PostgreSQL (development and test databases)**

   ```bash
   docker compose up -d
   ```

   This starts PostgreSQL 16 on port `5432` with `eventora_dev` and an isolated `eventora_test` database.

2. **Configure Backend Environment**

   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma generate
   npx prisma migrate dev
   ```

3. **Configure Frontend Environment**

   ```bash
   cd frontend
   cp .env.example .env
   npm install
   ```

## Running Tests and Checks

### Backend

```bash
cd backend
npm run typecheck
npm run lint
npm test
```

### Frontend

```bash
cd frontend
npm run typecheck
npm run lint
npm test
```
