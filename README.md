# Banking & Financial Management System

A full-stack **educational banking simulator** built with React, Spring Boot, Spring Security/JWT, Spring Data JPA and MySQL (or local H2). It supports customer registration, login, personal accounts, simulated deposits and withdrawals, transfers between NovaBank demo accounts, and transaction history.

> **Safety notice:** This is a student/demo application, not a real banking service. It does not connect to banks, payment networks or real money. Never enter real banking passwords, card details or sensitive financial information.

## Features

- Customer registration with a unique email and a newly generated account number.
- Passwords stored as BCrypt hashes; stateless JWT authentication.
- Each customer can view and operate only their own source accounts.
- Open additional savings/current accounts.
- Simulated deposits, withdrawals (with insufficient-balance checks), and transfers to another NovaBank account.
- Transaction history scoped to the signed-in customer.
- MySQL persistence for Docker deployment; file-based H2 for local development.

## Project structure

```text
backend/    Spring Boot REST API (Java 17)
frontend/   React + Vite user interface
```

## Run locally

### 1. Backend

Install Java 17+ and Maven. From the `backend` directory:

```bash
mvn spring-boot:run
```

The API starts at `http://localhost:8080`. Local development uses a file-based H2 database under `backend/data`.

### 2. Frontend

Install Node.js 20+. From the `frontend` directory:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend calls `http://localhost:8080/api` by default. To change it, create `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:8080
```

Restart Vite after changing environment variables.

## Main API routes

- `POST /api/auth/register` — create a customer and their first account.
- `POST /api/auth/login` — receive a JWT.
- `GET /api/me` — current customer profile (JWT required).
- `GET /api/accounts` — current customer's accounts.
- `POST /api/accounts` — open an additional account.
- `POST /api/accounts/{id}/deposit` — simulated deposit.
- `POST /api/accounts/{id}/withdraw` — simulated withdrawal.
- `POST /api/transfers` — transfer to another NovaBank account.
- `GET /api/transactions` — current customer's transaction history.
- `GET/POST /api/beneficiaries` — list/add beneficiaries.

Pass `Authorization: Bearer <token>` for protected endpoints.

## Docker Compose

Install Docker Desktop, then run from the project root:

```bash
docker compose up --build
```

The frontend is exposed on port `5173`, backend on `8080`, and MySQL on `3306`. The sample compose credentials and JWT secret are for local demonstration only. Change them before sharing any deployment. Configure a strong `JWT_SECRET` and `CORS_ALLOWED_ORIGIN` for a hosted backend.

## Deploying separately

- Frontend: deploy the `frontend` directory to Vercel using the Vite preset, build command `npm run build`, output directory `dist`.
- Backend: deploy the `backend` Dockerfile to a Java/Docker host and attach a managed MySQL database. Set `SPRING_PROFILES_ACTIVE=docker`, `DB_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, and `CORS_ALLOWED_ORIGIN`.
- Set the Vercel project environment variable `VITE_API_URL` to the backend base URL (without `/api`), then redeploy the frontend.

The existing Vercel frontend deployment must be redeployed after setting `VITE_API_URL` and the backend must be deployed and configured before the website can use real API-backed registration and banking functions.

## Limitations

This is a learning project and is not production-grade financial software. It does not provide KYC, regulatory compliance, real bank integrations, payment rails, fraud monitoring, audit-grade controls, account recovery, MFA, rate limiting, or production secrets management. Transfers are simulated ledger updates only.
