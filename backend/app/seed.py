"""Create labelled demonstration records for local development only."""
from datetime import date, timedelta
from decimal import Decimal
from sqlalchemy import select
from app.core.database import SessionLocal
from app.models import Batch, Medicine, Retailer, StockMovement, Supplier


def seed():
    with SessionLocal() as db:
        if db.scalar(select(Supplier.id).limit(1)):
            print("Database already contains records; no demo data inserted.")
            return
        supplier = Supplier(company_name="DEMO — Coastal Med Distributors", contact_person="Demo Contact", phone="0000000000", email="demo@example.invalid", address="DEMONSTRATION DATA ONLY")
        db.add(supplier); db.flush()
        products = [
            Medicine(product_code="DEMO-PCM-500", name="Paracetamol 500 mg Tablets", brand="DemoCare", manufacturer="DEMO Manufacturer", composition="Paracetamol", dosage_form="Tablet", strength="500 mg", pack_size="10 tablets", gst_rate=Decimal("12"), mrp=Decimal("24"), wholesale_price=Decimal("16"), reorder_level=20),
            Medicine(product_code="DEMO-CET-10", name="Cetirizine 10 mg Tablets", brand="DemoRelief", manufacturer="DEMO Manufacturer", composition="Cetirizine hydrochloride", dosage_form="Tablet", strength="10 mg", pack_size="10 tablets", gst_rate=Decimal("12"), mrp=Decimal("32"), wholesale_price=Decimal("21"), reorder_level=10),
        ]
        db.add_all(products); db.flush()
        for i, medicine in enumerate(products):
            batch = Batch(medicine_id=medicine.id, supplier_id=supplier.id, batch_number=f"DEMO-BATCH-{i+1:03}", manufacturing_date=date.today()-timedelta(days=30), expiry_date=date.today()+timedelta(days=365+i*30), purchase_rate=Decimal("12"), mrp=medicine.mrp, wholesale_rate=medicine.wholesale_price, quantity_received=100, available_quantity=100, warehouse="Demo Main")
            db.add(batch); db.flush(); db.add(StockMovement(batch_id=batch.id, movement_type="PURCHASE_IN", quantity=100, reference="DEMO", reason="DEMONSTRATION DATA ONLY", user_label="seed"))
        db.add(Retailer(store_name="DEMO — City Health Pharmacy", owner_name="Demo Retailer", phone="0000000001", email="retailer@example.invalid", address="DEMONSTRATION DATA ONLY", licence_number="DEMO-LICENCE-NOT-VALID", licence_valid_until=date.today()+timedelta(days=365), verification_status="APPROVED"))
        db.commit()
        print("Inserted DEMONSTRATION DATA. Never use these fictional records as actual business data.")


if __name__ == "__main__":
    seed()
