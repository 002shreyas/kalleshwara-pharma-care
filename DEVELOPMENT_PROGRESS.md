# Development progress

## Phase 1–2 — Foundation, Authentication & RBAC (complete)
- Modular FastAPI backend (`backend/app/api/v1/`: `auth`, `catalog`, `retailers`, `inventory`, `orders`, `finance`, `reports`, `system`) and modular React + TypeScript + Vite + Tailwind CSS + Recharts frontend.
- Alembic migrations (`17bb48708696`, `6198857939e4`, `fd838b54db39`) with clean upgrade verified on SQLite.
- PBKDF2-SHA256 password hashing, HTTP-only session cookies, password reset tokens, Owner TOTP MFA (`pyotp`), granular staff permissions, and immutable `audit_logs`.

## Phase 3–5 — Branding, Business Data & Inventory (complete)
- KALLESHWARA PHARMA CARE brand identity (`#172D4A` navy, `#147D73` teal, custom SVG medical cross + network logo).
- Three separate portals: Owner/Admin (`/admin/*`), Staff (`/staff/*`), and mobile-first Retailer B2B Portal (`/store/*`).
- Suppliers, Medicines (with search, category filters, Excel export), Retailers (self-registration, private drug licence document upload, approval/rejection, credit limits, retailer-specific pricing).
- Purchases & Batch Inventory with FEFO allocation, minimum remaining shelf-life enforcement, atomic conditional stock reservation, expired batch exclusion, immutable `stock_movements` ledger, controlled adjustments, and idempotent Excel/CSV stock import with preview & validation.

## Phase 6–9 — B2B Portal, Orders, Finance & Analytics (complete)
- Retailer B2B Portal: registration, pending approval screen, store home, catalogue, product details, persistent cart, checkout, order tracking, invoice PDF download, payment history, and profile.
- Staff quick order entry for `WHATSAPP`, `PHONE`, and `STAFF_ENTRY` orders, plus ready-to-send WhatsApp confirmation text generator.
- Order lifecycle (`CONFIRMED -> PACKING -> DISPATCHED -> DELIVERED` and `CANCELLED` with reservation release), `Dispatch` queue, and `SalesReturn` quarantine + owner inspection workflow.
- Billing reconciliation adapter (`external_ref`), ReportLab order/billing summary PDF, customer payments with controlled owner-only reversal, retailer credit ledger, and profitability/channel analytics with Excel exports.

## Verification
- `backend`: `python -m pytest tests -v` — **2 passed** (`test_workflow.py` and `test_full_platform.py`).
- `frontend`: `npm.cmd run build` (`tsc -b && vite build`) — **passed** with 0 TypeScript or Vite errors.
- `alembic upgrade head` -> `fd838b54db39 (head)` verified.

## Known Limitations & Business Information Required
- Docker is not installed in the local environment, so `docker-compose.yml` and PostgreSQL runtime concurrency were not executed locally (SQLite was used for local verification).
- No real business GSTIN, drug licence numbers, supplier/retailer records, WhatsApp Business Platform credentials, or external billing software API specs were supplied; adapters and configurable settings are in place.
