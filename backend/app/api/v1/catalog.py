import io
from decimal import Decimal
import openpyxl
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_permission, require_roles
from app.models import Batch, Medicine, Purchase, PurchaseItem, RetailerPrice, Supplier, User
from app.schemas import MedicineIn, MedicineUpdateIn, SupplierIn, SupplierUpdateIn
from app.services.audit import record_audit

router = APIRouter(tags=["catalog"])


def _effective_price_for_retailer(db: Session, medicine: Medicine, retailer_id: int | None) -> Decimal:
    if not retailer_id:
        return medicine.wholesale_price
    custom = db.scalar(
        select(RetailerPrice)
        .where(
            RetailerPrice.retailer_id == retailer_id,
            RetailerPrice.medicine_id == medicine.id,
            RetailerPrice.active.is_(True),
        )
        .order_by(RetailerPrice.id.desc())
    )
    if custom:
        return custom.custom_price
    return medicine.wholesale_price


@router.get("/medicines")
def list_medicines(
    q: str = "",
    category: str = "",
    manufacturer: str = "",
    brand: str = "",
    in_stock_only: bool = False,
    include_inactive: bool = False,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    stmt = select(Medicine)
    if not include_inactive or user.role == "retailer":
        stmt = stmt.where(Medicine.active.is_(True))
    if q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Medicine.name.ilike(term),
                Medicine.brand.ilike(term),
                Medicine.manufacturer.ilike(term),
                Medicine.composition.ilike(term),
                Medicine.product_code.ilike(term),
            )
        )
    if category.strip():
        stmt = stmt.where(Medicine.category.ilike(category.strip()))
    if manufacturer.strip():
        stmt = stmt.where(Medicine.manufacturer.ilike(f"%{manufacturer.strip()}%"))
    if brand.strip():
        stmt = stmt.where(Medicine.brand.ilike(f"%{brand.strip()}%"))

    rows = db.scalars(stmt.order_by(Medicine.name)).all()
    items = []
    for x in rows:
        avail = db.scalar(select(func.coalesce(func.sum(Batch.available_quantity), 0)).where(Batch.medicine_id == x.id)) or 0
        if in_stock_only and avail <= 0:
            continue
        effective_price = _effective_price_for_retailer(db, x, user.retailer_id if user.role == "retailer" else None)
        items.append(
            {
                "id": x.id,
                "product_code": x.product_code,
                "name": x.name,
                "brand": x.brand,
                "manufacturer": x.manufacturer,
                "composition": x.composition,
                "dosage_form": x.dosage_form,
                "strength": x.strength,
                "pack_size": x.pack_size,
                "unit": x.unit,
                "category": x.category,
                "description": x.description,
                "hsn_code": x.hsn_code,
                "gst_rate": float(x.gst_rate),
                "mrp": float(x.mrp),
                "wholesale_price": float(effective_price),
                "reorder_level": x.reorder_level,
                "min_order_qty": x.min_order_qty,
                "restricted": x.restricted,
                "active": x.active,
                "available": int(avail),
            }
        )
    total = len(items)
    start = (page - 1) * page_size
    return {"items": items[start : start + page_size], "total": total, "page": page, "page_size": page_size}


@router.get("/medicines/categories")
def list_categories(db: Session = Depends(get_db), _: User = Depends(require_roles("owner", "staff", "retailer"))):
    cats = db.scalars(select(Medicine.category).where(Medicine.active.is_(True)).distinct().order_by(Medicine.category)).all()
    return [c for c in cats if c]


@router.get("/medicines/export")
def export_medicines(db: Session = Depends(get_db), _: User = Depends(require_roles("owner", "staff"))):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Medicines"
    ws.append(["Product Code", "Name", "Brand", "Manufacturer", "Composition", "Category", "Strength", "Pack Size", "HSN", "GST %", "MRP", "Wholesale Price", "Reorder Level", "Active"])
    for m in db.scalars(select(Medicine).order_by(Medicine.name)).all():
        ws.append([m.product_code, m.name, m.brand, m.manufacturer, m.composition, m.category, m.strength, m.pack_size, m.hsn_code, float(m.gst_rate), float(m.mrp), float(m.wholesale_price), m.reorder_level, "Yes" if m.active else "No"])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=kpc-medicines.xlsx"},
    )


@router.get("/medicines/{medicine_id}")
def get_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    m = db.get(Medicine, medicine_id)
    if not m or (user.role == "retailer" and not m.active):
        raise HTTPException(404, "Medicine not found")
    avail = db.scalar(select(func.coalesce(func.sum(Batch.available_quantity), 0)).where(Batch.medicine_id == m.id)) or 0
    effective_price = _effective_price_for_retailer(db, m, user.retailer_id if user.role == "retailer" else None)
    return {
        "id": m.id,
        "product_code": m.product_code,
        "name": m.name,
        "brand": m.brand,
        "manufacturer": m.manufacturer,
        "composition": m.composition,
        "dosage_form": m.dosage_form,
        "strength": m.strength,
        "pack_size": m.pack_size,
        "unit": m.unit,
        "category": m.category,
        "description": m.description,
        "hsn_code": m.hsn_code,
        "gst_rate": float(m.gst_rate),
        "mrp": float(m.mrp),
        "wholesale_price": float(effective_price),
        "reorder_level": m.reorder_level,
        "min_order_qty": m.min_order_qty,
        "restricted": m.restricted,
        "active": m.active,
        "available": int(avail),
    }


@router.post("/medicines", status_code=201)
def create_medicine(
    payload: MedicineIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    if db.scalar(select(Medicine.id).where(Medicine.product_code == payload.product_code)):
        raise HTTPException(409, "Product code already exists")
    item = Medicine(**payload.model_dump())
    db.add(item)
    db.flush()
    record_audit(db, user=owner, action="MEDICINE_CREATED", entity_type="medicine", entity_id=item.id, details=item.product_code)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "product_code": item.product_code, "name": item.name}


@router.patch("/medicines/{medicine_id}")
def update_medicine(
    medicine_id: int,
    payload: MedicineUpdateIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    item = db.get(Medicine, medicine_id)
    if not item:
        raise HTTPException(404, "Medicine not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    record_audit(db, user=owner, action="MEDICINE_UPDATED", entity_type="medicine", entity_id=item.id, details=item.product_code)
    db.commit()
    return {"id": item.id, "product_code": item.product_code, "name": item.name, "active": item.active}


@router.get("/suppliers")
def list_suppliers(
    q: str = "",
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "staff")),
):
    stmt = select(Supplier)
    if q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(or_(Supplier.company_name.ilike(term), Supplier.contact_person.ilike(term), Supplier.gstin.ilike(term)))
    rows = db.scalars(stmt.order_by(Supplier.company_name)).all()
    return [
        {
            "id": x.id,
            "company_name": x.company_name,
            "contact_person": x.contact_person,
            "phone": x.phone,
            "email": x.email,
            "gstin": x.gstin,
            "address": x.address,
            "notes": x.notes,
            "active": x.active,
        }
        for x in rows
    ]


@router.get("/suppliers/{supplier_id}")
def get_supplier(
    supplier_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    s = db.get(Supplier, supplier_id)
    if not s:
        raise HTTPException(404, "Supplier not found")
    purchases = db.scalars(select(Purchase).where(Purchase.supplier_id == s.id).order_by(Purchase.received_at.desc())).all()
    total_purchase_value = sum((float(p.total_amount) for p in purchases), 0.0)
    return {
        "id": s.id,
        "company_name": s.company_name,
        "contact_person": s.contact_person,
        "phone": s.phone,
        "email": s.email,
        "gstin": s.gstin,
        "address": s.address,
        "notes": s.notes,
        "active": s.active,
        "total_purchase_value": total_purchase_value if user.role == "owner" else None,
        "purchases": [
            {
                "id": p.id,
                "purchase_number": p.purchase_number or f"PUR-{p.id:05}",
                "supplier_invoice": p.supplier_invoice,
                "received_at": p.received_at.isoformat(),
                "total_amount": float(p.total_amount) if user.role == "owner" else None,
                "payment_status": p.payment_status,
            }
            for p in purchases
        ],
    }


@router.post("/suppliers", status_code=201)
def create_supplier(
    payload: SupplierIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("manage_suppliers")),
):
    item = Supplier(**payload.model_dump())
    db.add(item)
    db.flush()
    record_audit(db, user=user, action="SUPPLIER_CREATED", entity_type="supplier", entity_id=item.id, details=item.company_name)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "company_name": item.company_name}


@router.patch("/suppliers/{supplier_id}")
def update_supplier(
    supplier_id: int,
    payload: SupplierUpdateIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    s = db.get(Supplier, supplier_id)
    if not s:
        raise HTTPException(404, "Supplier not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(s, k, v)
    record_audit(db, user=owner, action="SUPPLIER_UPDATED", entity_type="supplier", entity_id=s.id, details=s.company_name)
    db.commit()
    return {"id": s.id, "company_name": s.company_name, "active": s.active}
