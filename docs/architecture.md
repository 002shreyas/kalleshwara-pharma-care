# Architecture

Modular monolith: React + TypeScript/Vite frontend, FastAPI REST API under `/api/v1`, SQLAlchemy 2 persistence, Alembic migrations, PostgreSQL in Docker Compose, and SQLite as the zero-configuration local database. Stock is represented by batch balances plus an append-only movement record. Order placement validates approved retailer status and allocates eligible batches by earliest expiry within one database transaction.

The API now uses opaque, database-backed HTTP-only sessions with PBKDF2 password hashes and owner/staff/retailer role checks. Granular permission assignment, secure document storage, audit logging, CSRF controls, password reset, MFA and external integration adapters remain required before production. The current system is still development scaffolding and is not safe to expose publicly.
