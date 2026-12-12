# PaySplit — Backend API & Split Engine

**Live API:** https://paysplit-zwbq.onrender.com/  
**API Docs (Swagger / OpenAPI):** [suspicious link removed] *(adjust path if configured differently)*

PaySplit is a fintech salary-splitter backend built to automatically distribute confirmed incoming salary payments into purpose-based internal **Wallets** and external **Beneficiaries** according to user-defined priority rules. Built for the Nigerian launch market (with regional adaptability), PaySplit enforces strict identity verification (KYC) gating, integer minor-unit money math, and an immutable double-entry ledger.

---

## Core Architecture & Design Principles

1. **Provider-Agnostic Ports & Adapters**
   - All third-party integrations sit behind clean interfaces (`PaymentProvider`, `VerificationProvider`) so the core split engine, double-entry ledger, and scheduler never depend on a specific vendor SDK.
   - Normalized internal statuses (`PENDING`, `SUCCESS`, `FAILED`, `RETRYING`, `REVERSED` for ledger/transfers; `NOT_STARTED`, `IN_PROGRESS`, `PENDING_REVIEW`, `ACTION_REQUIRED`, `APPROVED`, `REJECTED`, `REVERIFICATION_REQUIRED` for KYC) decouple domain logic from external webhook payloads.

2. **Double-Entry Ledger & Integer Minor Units**
   - Every monetary amount is stored as a `BigInt` in **integer minor units (kobo)**—eliminating floating-point rounding bugs.
   - Every financial movement records balanced `DEBIT` and `CREDIT` entries (`SUM(DEBIT) === SUM(CREDIT)`).
   - Account and Wallet balances are derived directly from authoritative ledger entries rather than mutated in place. Pending debits are reserved so the same funds cannot be spent twice, and failed/reversed transfers post `REVERSAL` counter-entries instead of overwriting history.

3. **Deterministic Priority Split Engine**
   - Each Wallet or Beneficiary can have **at most one split rule** (`FIXED` or `PERCENTAGE`).
   - Active rules execute in ascending priority order (`1` highest to `10` lowest; tie-breaker: earlier `createdAt`).
   - `PERCENTAGE` rules (stored in basis points `1..10000`) always calculate from the **original confirmed salary base** using consistent floor rounding.
   - If remaining funds cannot cover a rule's full requested amount, it is recorded as `SKIPPED_INSUFFICIENT_FUNDS` (no partial fulfillment) and evaluation continues to lower-priority rules. Any unallocated remainder stays in the dedicated salary account.

4. **Idempotency & Safe Retries**
   - Duplicate pay-in webhooks, repeated `Run Now` calls, and external Beneficiary payouts are protected by unique `idempotencyKey` and `sourceTransactionId` constraints.
   - Asynchronous Paystack webhooks (`charge.success`, `transfer.success`, `transfer.failed`, `transfer.reversed`) are verified via HMAC-SHA512 signatures and reconciled against pending ledger transactions.

---

## Tech Stack & Tool-Choice Writeup

| Layer | Choice | Why This Stack Was Chosen |
| :--- | :--- | :--- |
| **Framework & Language** | **NestJS + TypeScript** | Modular dependency-injection architecture maps cleanly to PaySplit's bounded domains (`Auth`, `Kyc`, `Ledger`, `Payments`, `SalaryAccount`, `Wallets`, `Beneficiaries`, `SplitRules`, `Splits`). Built-in Guards (`JwtAuthGuard`, `KycApprovedGuard`), `class-validator` DTOs, and `@nestjs/swagger` provide strict backend enforcement and an OpenAPI spec out of the box. |
| **Database & ORM** | **PostgreSQL (Supabase) + Prisma 8** | Relational ACID transactions are essential for double-entry accounting and idempotency guarantees. Prisma 8's schema-first contract, native `BigInt` support for kobo amounts, and explicit migration graph ensure type-safe database access and reproducible schema evolution. Supabase provides a reliable free-tier managed PostgreSQL instance. |
| **Payments Sandbox** | **Paystack (Test Mode)** | Supports Nigerian dedicated virtual accounts (DVA), Nigerian bank list & account-name resolution (`NUBAN`), transfer recipients, transfers, and signed webhooks—all in a free test sandbox with zero real money movement. Wrapped behind `PaymentProvider` (`PaystackAdapter`) for vendor independence. |
| **Identity / KYC** | **VerificationProvider Port** | Abstracts regional KYC (Nigeria BVN/NIN + liveness via free-tier sandboxes like Dojah / Smile ID / Prembly, or international providers) behind one internal verification state machine and `KycApprovedGuard`. |
| **Hosting** | **Render (Free Tier)** | Provides simple Git-backed deployment with environment variable management and HTTPS out of the box for a live, publicly testable API (`https://paysplit-zwbq.onrender.com/`). |
| **Testing & Validation** | **Jest + `class-validator` + Swagger** | Unit tests verify money math, unbalanced-ledger rejection, idempotency, date clamping, and priority/insufficient-funds edge cases without hitting live external APIs. |

---

## Implementation Roadmap & Checklist

### Milestone 1 — Foundation, Auth, KYC & Guards
- [x] Project scaffolding (`NestJS`, `TypeScript`, `ConfigModule` + Zod env validation, Swagger/OpenAPI)
- [x] Prisma 8 + Supabase PostgreSQL setup & initial schema migrations
- [x] `AuthModule`: Registration, JWT auth, Email verification tokens, Password reset tokens
- [x] `KycModule`: Regional KYC state machine, `VerificationProvider` port, `KycApprovedGuard`
- [x] `NotificationsModule` & `AuditLog` model for sensitive action tracking

### Milestone 2 — Payments Port, Double-Entry Ledger, Salary Account, Wallets & Beneficiaries
- [x] `PaymentsModule`: Provider-agnostic `PaymentProvider` interface + `PaystackAdapter` (DVA, bank list, account resolution, recipients, pay-in, transfers, HMAC webhook verification)
- [x] `LedgerModule`: `LedgerTransaction` & `LedgerEntry` double-entry posting, `BigInt` minor units, balance & wallet-total derivation
- [x] `SalaryAccountModule`: Dedicated virtual account provisioning (`KYC` gated), expected salary day (`1..31`) with month-end clamping
- [x] `WalletsModule`: 8 v1 categories, optional informational target & progress, guarded deletion, idempotent `move-to-salary`
- [x] `BeneficiariesModule`: 7 v1 categories, bank lookup & account-name resolution, masked account numbers, soft deletion
- [x] Unit tests for `LedgerService`, `SalaryAccountService`, `WalletsService`, and `BeneficiariesService`

### Milestone 3 — Split Rules & Deterministic Execution Engine
- [x] `SplitRulesModule`: `FIXED` and `PERCENTAGE` rules, priority `1..10`, one-rule-per-destination constraint, `DRAFT`/`ACTIVE`/`PAUSED` lifecycle, `KycApprovedGuard` on activation/resume
- [x] `SplitsModule`: Priority-ordered split engine, original salary base for percentage rules, `SKIPPED_INSUFFICIENT_FUNDS` handling, remainder retention
- [x] Manual `Run Now` preview & idempotent execution endpoints
- [x] Automatic split execution on confirmed salary pay-in + Paystack webhook reconciliation (`PaymentWebhookController`) with `REVERSAL` counter-entries
- [x] Unit tests for `SplitRulesService` and `SplitsService`

### Milestone 4 — History, Receipts/Statements, Notifications, Admin & Final Polish
- [ ] **Transaction History & Detail API:** Paginated, filterable ledger history (`type`, `status`, `walletId`/`beneficiaryId`, date range, search) + per-transaction detail view
- [ ] **Receipts & Account Statements:** Downloadable transaction receipts and CSV/PDF account statements reconciled with ledger records
- [ ] **Transactional Email Delivery:** Wire email provider sandbox (e.g., Resend / Brevo / Mailtrap) for welcome/verify, KYC result, salary received, disbursement receipts, failed-transfer alerts, and monthly split summaries
- [ ] **Admin Module (`/api/v1/admin/*`):** Separate admin auth/role guard, platform metrics (total/verified/unverified users, confirmed salary paid), user & transaction inspection, eligible-user **Admin Test Salary Pay-In** trigger, and admin profile/settings
- [ ] **Security, Observability & Submission Polish:** Rate limiting on auth/sensitive endpoints, health check endpoint, OpenAPI export + Postman collection / `curl` examples, and 3–5 minute end-to-end demo video

---

## Local Setup & Running

### 1. Prerequisites
- Node.js 20+
- PostgreSQL database (Supabase or local)
- Paystack Test Secret Key

### 2. Install & Configure Environment
```bash
git clone <your-repo-url>
cd PaySplit
npm install
Create a .env file in the project root:
PORT=3000
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
JWT_SECRET="your-jwt-secret"
PAYSTACK_BASE_URL="https://api.paystack.co"
PAYSTACK_SECRET_KEY="sk_test_..."

3. Database Contract & Migrations
npx prisma validate
npx prisma contract emit
npx prisma db migrate

4. Run the Application
# Development
npm run start:dev

# Production build
npm run build
npm run start:prod
5. Run Tests & Linter
npm run lint
npm test
Key API Endpoints Implemented So Far
Domain
Endpoints
Auth & KYC
POST /api/v1/auth/register, POST /api/v1/auth/login, POST /api/v1/auth/verify-email, POST /api/v1/kyc/start, GET /api/v1/kyc/status
Salary Account
POST /api/v1/salary-account/provision, GET /api/v1/salary-account, PATCH /api/v1/salary-account/expected-date
Wallets
POST /api/v1/wallets, GET /api/v1/wallets, GET /api/v1/wallets/:id, PATCH /api/v1/wallets/:id, DELETE /api/v1/wallets/:id, POST /api/v1/wallets/:id/move-to-salary
Beneficiaries
GET /api/v1/beneficiaries/banks, POST /api/v1/beneficiaries/resolve-account, POST /api/v1/beneficiaries, GET /api/v1/beneficiaries, GET /api/v1/beneficiaries/:id, PATCH /api/v1/beneficiaries/:id, DELETE /api/v1/beneficiaries/:id
Split Rules
POST /api/v1/split-rules, GET /api/v1/split-rules, GET /api/v1/split-rules/:id, PATCH /api/v1/split-rules/:id, PATCH /api/v1/split-rules/:id/activate, PATCH /api/v1/split-rules/:id/pause, PATCH /api/v1/split-rules/:id/resume, DELETE /api/v1/split-rules/:id
Splits & Webhooks
POST /api/v1/splits/run-now/preview, POST /api/v1/splits/run-now, GET /api/v1/splits/history, GET /api/v1/splits/:id, POST /api/v1/webhooks/payments