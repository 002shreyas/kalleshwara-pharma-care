from datetime import date, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
import app.core.database as database
from app.core.database import Base
from app.core.security import hash_password
from app.main import app
from app.models import User


def test_purchase_to_dispatch_and_payment(monkeypatch):
    test_engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(test_engine)
    test_session = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(database, "SessionLocal", test_session)
    with test_session() as db:
        db.add(User(email="owner@example.invalid", password_hash=hash_password("long-test-password-123"), role="owner"))
        db.commit()
    client = TestClient(app)
    assert client.get("/api/v1/dashboard").status_code == 401
    logged_in = client.post("/api/v1/auth/login", json={"email": "owner@example.invalid", "password": "long-test-password-123"})
    assert logged_in.status_code == 200 and client.cookies.get("kpc_session")
    assert client.get("/api/v1/auth/me").json()["role"] == "owner"
    staff_client = TestClient(app)
    with test_session() as db:
        db.add(User(email="staff@example.invalid", password_hash=hash_password("long-staff-password-123"), role="staff"))
        db.commit()
    assert staff_client.post("/api/v1/auth/login", json={"email": "staff@example.invalid", "password": "long-staff-password-123"}).status_code == 200
    assert staff_client.get("/api/v1/dashboard").json()["kpis"]["today_sales"] is None
    assert staff_client.post("/api/v1/medicines", json={"product_code": "DENIED", "name": "Denied Product"}).status_code == 403
    assert staff_client.post("/api/v1/retailers/999/approve").status_code == 403
    supplier = client.post("/api/v1/suppliers", json={"company_name": "Test Supplier"})
    assert supplier.status_code == 201
    medicine = client.post("/api/v1/medicines", json={"product_code": "TEST-001", "name": "Test Medicine", "wholesale_price": 10, "mrp": 15, "reorder_level": 2})
    assert medicine.status_code == 201
    expiry_soon = (date.today() + timedelta(days=90)).isoformat()
    expiry_later = (date.today() + timedelta(days=180)).isoformat()
    purchase = client.post("/api/v1/purchases", json={"supplier_id": supplier.json()["id"], "supplier_invoice": "TEST-INV", "lines": [
        {"medicine_id": medicine.json()["id"], "batch_number": "EARLY", "expiry_date": expiry_soon, "purchase_rate": 5, "mrp": 15, "wholesale_rate": 10, "quantity": 2},
        {"medicine_id": medicine.json()["id"], "batch_number": "LATER", "expiry_date": expiry_later, "purchase_rate": 5, "mrp": 15, "wholesale_rate": 10, "quantity": 5},
    ]})
    assert purchase.status_code == 201
    assert "purchase_rate" not in staff_client.get("/api/v1/inventory/batches").json()[0]
    retailer = client.post("/api/v1/retailers/register", json={"store_name": "Test Pharmacy", "email": "test@example.invalid", "licence_number": "TEST-LIC"})
    assert retailer.status_code == 201
    order_payload = {"retailer_id": retailer.json()["id"], "lines": [{"medicine_id": medicine.json()["id"], "quantity": 3}]}
    assert client.post("/api/v1/orders", json=order_payload).status_code == 403
    assert client.post(f"/api/v1/retailers/{retailer.json()['id']}/approve").status_code == 200
    order = client.post("/api/v1/orders", json=order_payload)
    assert order.status_code == 201, order.text
    batches = client.get("/api/v1/inventory/batches").json()
    assert [(b["batch_number"], b["available"]) for b in batches] == [("EARLY", 0), ("LATER", 4)]
    dispatched = client.post(f"/api/v1/orders/{order.json()['id']}/dispatch")
    assert dispatched.status_code == 200 and dispatched.json()["status"] == "DISPATCHED"
    payment = client.post("/api/v1/payments", json={"retailer_id": retailer.json()["id"], "order_id": order.json()["id"], "amount": 10, "method": "CASH"})
    assert payment.status_code == 201
    second_order = client.post("/api/v1/orders", json=order_payload)
    assert second_order.status_code == 201
    cancelled = client.post(f"/api/v1/orders/{second_order.json()['id']}/cancel")
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "CANCELLED"
    assert client.post(f"/api/v1/orders/{order.json()['id']}/cancel").status_code == 409
    later_batch = next(batch for batch in client.get("/api/v1/inventory/batches").json() if batch["batch_number"] == "LATER")
    assert later_batch["available"] == 4 and later_batch["reserved"] == 0
    assert client.get("/api/v1/dashboard").json()["kpis"]["orders"] == 2
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.get("/api/v1/dashboard").status_code == 401
    Base.metadata.drop_all(test_engine)
    test_engine.dispose()
