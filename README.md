# PaySplit

PaySplit is a NestJS API using PostgreSQL for persistence. The current project includes a health endpoint, environment validation, Sentry error reporting, and a double-entry ledger service for creating, reversing, and balancing journal transactions.

## Current API

- `GET /` - returns `Hello World!`
- `GET /health` - checks PostgreSQL and reports API/database status

The ledger module is currently implemented as application services and data models; it does not expose HTTP ledger routes yet.

## Tech stack

- Node.js and TypeScript
- NestJS
- PostgreSQL
- Prisma ORM tooling
- Zod environment validation
- Jest and Supertest
- Sentry

## Requirements

- Node.js
- npm
- A PostgreSQL database

## Setup

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env
```

Configure the required values in `.env`:

- `DATABASE_URL` - PostgreSQL connection string used by the application
- `DIRECT_URL` - direct PostgreSQL connection string used by migrations
- `NODE_ENV` - `development`, `test`, or `production` (defaults to `development`)
- `PORT` - HTTP port (defaults to `3000`)
- `SENTRY_DSN` - optional Sentry DSN

The `.env.example` file includes Supabase-oriented connection placeholders. They must be replaced with credentials for a database you control.

## Running the application

```bash
# Development
npm run start

# Development with file watching
npm run start:dev

# Debug mode with file watching
npm run start:debug

# Build
npm run build

# Run the compiled application
npm run start:prod
```

After startup, the application listens on `PORT` and logs its environment and selected port.

## Database and ledger model

The Prisma/PostgreSQL schema defines:

- users and roles
- ledger accounts
- journal transactions
- double-entry ledger entries
- idempotency records
- audit logs

Ledger behavior includes:

- balanced debit/credit validation
- positive, minor-unit amounts
- cross-currency posting rejection
- database transactions
- idempotent transaction posting
- equal-and-opposite reversals
- account balance derivation

An initial ledger migration is stored in `migrations/app/20261211T0544_init_ledger_core/`.

## Tests

Run unit tests:

```bash
npm test
```

Run unit tests in watch mode:

```bash
npm run test:watch
```

Run coverage:

```bash
npm run test:cov
```

Run end-to-end tests:

```bash
npm run test:e2e
```

## Quality and formatting

```bash
npm run lint
npm run format
```

`npm run format` writes Prettier formatting changes under `src/` and `test/`.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
