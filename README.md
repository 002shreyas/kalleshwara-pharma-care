# Kalleshwara Pharma Care

Smart Pharmaceutical Distribution Management System for wholesale operations.

## Development

- Frontend: `cd frontend && npm install && npm run dev`
- API: `cd backend`; create/activate a virtual environment, run `pip install -r requirements.txt`, apply the schema with `alembic upgrade head`, then run `uvicorn app.main:app --reload`.
- First local owner: after migrations, from `backend/` run `python -m app.create_owner` (prompts for email and password; no default credentials).
- Tests: from `backend/`, install `requirements-dev.txt` and run `python -m pytest tests -q`.
- PostgreSQL + API + frontend: `docker compose -f deployment/docker-compose.yml up --build`
- API docs: `http://localhost:8000/docs`

Local API defaults to SQLite (`./kalleshwara.db`). Set `DATABASE_URL` to a PostgreSQL URL for production-like development. Copy `.env.example` to `.env` and replace every secret before deployment. This starter is not legally certified and must be configured and reviewed for the business's actual licences and procedures.

## Current scope

Phase 1 foundation and first operational slice: database-backed suppliers, medicine catalogue, batch stock, purchase receipt, retailer registration/approval, order placement with FEFO batch reservation, order dispatch, payment recording, and dashboard summaries. Further production controls and business modules are tracked in `DEVELOPMENT_PROGRESS.md`.

Never load demonstration data into a live business database. The seed command creates clearly labelled demonstration records only.
