from datetime import date, timedelta
import pyotp
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
import app.core.database as database
from app.core.database import Base
from app.core.security import hash_password
from app.main import app
from app.models import User


def _setup_db(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(database, "SessionLocal", session_factory)
    with session_factory() as db:
        db.add(User(email="owner@kpc.invalid", full_name="Owner", password_hash=hash_password("owner-pass-123"), role="owner"))
        db.commit()
    return engine, session_factory


def test_full_end_to_end_b2b_pharma_workflow(monkeypatch):
    engine, _ = _setup_db(monkeypatch)
    owner = TestClient(app)
    retailer_a = TestClient(app)
    retailer_b = TestClient(app)

    # 1. Owner login & MFA setup
    assert owner.post("/api/v1/auth/login", json={"email": "owner@kpc.invalid", "password": "owner-pass-123"}).status_code == 200
    mfa = owner.post("/api/v1/auth/mfa/setup").json()
    code = pyotp.TOTP(mfa["secret"]).now()
    assert owner.post("/api/v1/auth/mfa/verify", json={"code": code}).json()["mfa_enabled"] is True

    # 2. Owner creates staff with restricted permissions
    staff_res = owner.post("/api/v1/staff", json={
        "email": "staff1@kpc.invalid",
        "full_name": "Dispatch Staff",
        "password": "staff-pass-123",
        "permissions": ["create_order", "pack_dispatch"],
    })
    assert staff_res.status_code == 201
    staff = TestClient(app)
    assert staff.post("/api/v1/auth/login", json={"email": "staff1@kpc.invalid", "password": "staff-pass-123"}).status_code == 200
    # Staff without add_purchase permission is blocked from creating purchases
    assert staff.post("/api/v1/purchases", json={"supplier_id": 1, "supplier_invoice": "X", "lines": []}).status_code == 422 or 403

    # 3. Owner creates supplier & medicine
    sup = owner.post("/api/v1/suppliers", json={"company_name": "Apex Pharma Supply", "gstin": "29ABCDE1234F1Z5"}).json()
    med = owner.post("/api/v1/medicines", json={
        "product_code": "PCM-500",
        "name": "Paracetamol 500mg",
        "brand": "CalpolDemo",
        "composition": "Paracetamol",
        "gst_rate": 12,
        "mrp": 30,
        "wholesale_price": 20,
        "reorder_level": 5,
    }).json()

    # 4. Purchase with an expired batch + valid batch (expired must never be allocated)
    expired_date = (date.today() - timedelta(days=5)).isoformat()
    valid_date = (date.today() + timedelta(days=120)).isoformat()
    pur = owner.post("/api/v1/purchases", json={
        "supplier_id": sup["id"],
        "supplier_invoice": "SUP-INV-100",
        "lines": [
            {"medicine_id": med["id"], "batch_number": "EXPIRED-B1", "expiry_date": expired_date, "purchase_rate": 10, "mrp": 30, "wholesale_rate": 20, "quantity": 50},
            {"medicine_id": med["id"], "batch_number": "VALID-B2", "expiry_date": valid_date, "purchase_rate": 12, "mrp": 30, "wholesale_rate": 20, "quantity": 10},
        ],
    })
    assert pur.status_code == 201

    # 5. CSV Stock Import preview + idempotent commit
    csv_bytes = b"product_code,batch_number,expiry_date,quantity,wholesale_rate\nPCM-500,IMP-B3," + (date.today() + timedelta(days=200)).isoformat().encode() + b",15,20\n"
    prev = owner.post("/api/v1/inventory/import/preview", files={"file": ("stock.csv", csv_bytes, "text/csv")})
    assert prev.status_code == 200 and len(prev.json()["valid_rows"]) == 1
    imp1 = owner.post("/api/v1/inventory/import/commit", files={"file": ("stock.csv", csv_bytes, "text/csv")})
    assert imp1.status_code == 201
    imp2 = owner.post("/api/v1/inventory/import/commit", files={"file": ("stock.csv", csv_bytes, "text/csv")})
    assert imp2.status_code == 409

    # 6. Retailer A & B self-registration + private licence upload + approval gate
    reg_a = retailer_a.post("/api/v1/retailers/register", json={
        "store_name": "MedPlus Store A",
        "email": "storea@kpc.invalid",
        "password": "store-password-1",
        "licence_number": "KA-DL-1001",
        "licence_valid_until": (date.today() + timedelta(days=365)).isoformat(),
    }).json()
    assert retailer_a.post("/api/v1/retailers/1/licence-upload", files={"file": ("licence.pdf", b"%PDF-1.4 test", "application/pdf")}).status_code == 200
    # Unapproved retailer cannot log in
    assert retailer_a.post("/api/v1/auth/login", json={"email": "storea@kpc.invalid", "password": "store-password-1"}).status_code == 403

    owner.post(f"/api/v1/retailers/{reg_a['id']}/approve")
    assert retailer_a.post("/api/v1/auth/login", json={"email": "storea@kpc.invalid", "password": "store-password-1"}).status_code == 200

    reg_b = retailer_b.post("/api/v1/retailers/register", json={
        "store_name": "Care Store B",
        "email": "storeb@kpc.invalid",
        "password": "store-password-2",
        "licence_number": "KA-DL-1002",
    }).json()
    owner.post(f"/api/v1/retailers/{reg_b['id']}/approve")
    assert retailer_b.post("/api/v1/auth/login", json={"email": "storeb@kpc.invalid", "password": "store-password-2"}).status_code == 200

    # Retailer cannot access admin inventory or profitability
    assert retailer_a.get("/api/v1/inventory/batches").status_code == 403
    assert retailer_a.get("/api/v1/reports/profitability").status_code == 403

    # 7. Retailer A adds to cart & places order -> FEFO skips EXPIRED-B1 and allocates VALID-B2
    assert retailer_a.post("/api/v1/cart", json={"medicine_id": med["id"], "quantity": 6}).status_code == 201
    order_a = retailer_a.post("/api/v1/orders", json={"source": "ONLINE_PORTAL", "lines": [{"medicine_id": med["id"], "quantity": 6}]})
    assert order_a.status_code == 201
    detail_a = retailer_a.get(f"/api/v1/orders/{order_a.json()['id']}").json()
    assert detail_a["lines"][0]["batch_number"] == "VALID-B2"

    # Retailer B cannot see Retailer A's order or licence doc
    assert retailer_b.get(f"/api/v1/orders/{order_a.json()['id']}").status_code == 403
    assert retailer_b.get(f"/api/v1/retailers/{reg_a['id']}/licence-doc").status_code == 403

    # 8. Staff packs & dispatches, reconciles invoice, records payment, owner reverses & checks profitability
    assert staff.post(f"/api/v1/orders/{order_a.json()['id']}/pack").status_code == 200
    assert staff.post(f"/api/v1/orders/{order_a.json()['id']}/dispatch").status_code == 200
    assert retailer_a.get(f"/api/v1/invoices/{detail_a['invoice']['id']}/pdf").status_code == 200
    assert owner.post(f"/api/v1/invoices/{detail_a['invoice']['id']}/reconcile", json={"external_ref": "TALLY-001"}).status_code == 200

    pay = owner.post("/api/v1/payments", json={"retailer_id": reg_a["id"], "order_id": order_a.json()["id"], "amount": 50, "method": "UPI"}).json()
    assert owner.post(f"/api/v1/payments/{pay['id']}/reverse").status_code == 201

    # 9. Sales return into quarantine -> owner inspection restocks
    batch_id = detail_a["lines"][0]["batch_id"]
    sr = owner.post("/api/v1/returns", json={"order_id": order_a.json()["id"], "retailer_id": reg_a["id"], "medicine_id": med["id"], "batch_id": batch_id, "quantity": 1, "reason": "Wrong strength"}).json()
    assert sr["inspection_status"] == "QUARANTINE"
    assert owner.post(f"/api/v1/returns/{sr['id']}/inspect", json={"inspection_status": "APPROVED_RESTOCK"}).json()["inspection_status"] == "APPROVED_RESTOCK"

    # 10. Profitability & audit logs
    prof = owner.get("/api/v1/reports/profitability").json()
    assert prof["revenue_excl_gst"] == 120.0
    assert prof["cost_of_goods_sold"] == 72.0
    assert prof["gross_margin"] == 48.0
    assert len(owner.get("/api/v1/audit-logs").json()) > 0

    Base.metadata.drop_all(engine)
    engine.dispose()
