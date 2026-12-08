# Mini-Billing

A small **mobile plan billing system** inspired by telecom BSS (Business Support Systems):
plan catalog → customers → subscriptions → usage → charging → invoices.

> 🚧 Work in progress. The frontend exists (currently backed by a mock API); the Java backend is being built.

## Structure

```
mini-billing/
├── frontend/   # React + TypeScript (TanStack Start, Tailwind, shadcn/ui), bun
├── backend/    # Java 21 + Spring Boot 3 + PostgreSQL (coming soon)
└── docs/       # ADRs and user stories (coming soon)
```

## Running the frontend

Requires [bun](https://bun.sh).

```sh
cd frontend
bun install
bun run dev
```

Tests: `bun run test`.

## Roadmap

- [x] Frontend prototype with mock API
- [ ] Backend: plans, customers, subscriptions, usage rating, prepaid balance
- [ ] Idempotent bill run, invoices, anomaly detection
- [ ] Docker Compose (frontend + backend + PostgreSQL)
- [ ] CI with GitHub Actions and Jenkins
