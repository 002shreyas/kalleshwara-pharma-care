import csv
import hashlib
import io
import json
from datetime import date, datetime, timedelta
from decimal import Decimal
import openpyxl
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_permission, require_roles
from app.models import Batch, ImportJob, Medicine, Purchase, PurchaseItem, StockMovement, Supplier, User
from app.schemas import PurchaseIn, StockAdjustmentIn
from app.services.audit import record_audit

router = APIRouter(tags=["inventory"])


def _stock_status(batch: Batch) -> str:
    if batch.expiry_date < date.today():
        return "EXPIRED"
    if batch.available_quantity == 0:
        return "DEPLETED"
    if batch.expiry_date <= date.today() + timedelta(days=90):
        return "EXPIRING_SOON"
    return "IN_STOCK"


@router.get("/purchases")
def list_purchases(
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    rows = db.scalars(select(Purchase).order_by(Purchase.received_at.desc())).all()
    return [
        {
            "id": p.id,
            "purchase_number": p.purchase_number or f"PUR-{p.id:05}",
            "supplier_id": p.supplier_id,
            "supplier": p.supplier.company_name if p.supplier else "",
            "supplier_invoice": p.supplier_invoice,
            "invoice_date": p.invoice_date.isoformat() if p.invoice_date else None,
            "total_amount": float(p.total_amount) if user.role == "owner" else None,
            "payment_status": p.payment_status,
            "status": p.status,
            "received_at": p.received_at.isoformat(),
            "created_by": p.created_by,
            "items": [
                {
                    "id": item.id,
                    "medicine": item.medicine.name if item.medicine else "",
                    "batch_number": item.batch_number,
                    "quantity": item.quantity,
                    "free_quantity": item.free_quantity,
                    "purchase_rate": float(item.purchase_rate) if user.role == "owner" else None,
                    "line_total": float(item.line_total) if user.role == "owner" else None,
                }
                for item in p.items
            ],
        }
        for p in rows
    ]


@router.post("/purchases", status_code=201)
def create_purchase(
    payload: PurchaseIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("add_purchase")),
):
    supplier = db.get(Supplier, payload.supplier_id)
    if not supplier:
        raise HTTPException(404, "Supplier not found")
    purchase = Purchase(
        supplier_id=supplier.id,
        supplier_invoice=payload.supplier_invoice,
        invoice_date=payload.invoice_date,
        notes=payload.notes,
        created_by=user.email,
    )
    db.add(purchase)
    db.flush()
    purchase.purchase_number = f"PUR-{purchase.id:05}"

    total_amount = Decimal(0)
    created_batches = []
    for line in payload.lines:
        med = db.get(Medicine, line.medicine_id)
        if not med:
            raise HTTPException(404, f"Medicine {line.medicine_id} not found")
        total_qty = line.quantity + line.free_quantity
        batch = Batch(
            medicine_id=med.id,
            supplier_id=supplier.id,
            purchase_id=purchase.id,
            batch_number=line.batch_number,
            manufacturing_date=line.manufacturing_date,
            expiry_date=line.expiry_date,
            purchase_rate=line.purchase_rate,
            mrp=line.mrp,
            wholesale_rate=line.wholesale_rate,
            quantity_received=total_qty,
            free_quantity=line.free_quantity,
            available_quantity=total_qty,
            warehouse=line.warehouse,
        )
        db.add(batch)
        db.flush()

        gross = line.purchase_rate * line.quantity
        discounted = gross * (Decimal(1) - (line.discount_percent / Decimal(100)))
        tax = discounted * (med.gst_rate / Decimal(100))
        line_total = (discounted + tax).quantize(Decimal("0.01"))
        total_amount += line_total

        db.add(
            PurchaseItem(
                purchase_id=purchase.id,
                medicine_id=med.id,
                batch_id=batch.id,
                batch_number=line.batch_number,
                quantity=line.quantity,
                free_quantity=line.free_quantity,
                purchase_rate=line.purchase_rate,
                discount_percent=line.discount_percent,
                gst_rate=med.gst_rate,
                line_total=line_total,
            )
        )
        db.add(
            StockMovement(
                batch_id=batch.id,
                movement_type="PURCHASE_IN",
                quantity=total_qty,
                reference=payload.supplier_invoice,
                reason="Purchase received",
                user_label=user.email,
            )
        )
        created_batches.append(batch.id)

    purchase.total_amount = total_amount
    record_audit(
        db,
        user=user,
        action="PURCHASE_CREATED",
        entity_type="purchase",
        entity_id=purchase.id,
        details=f"{purchase.purchase_number}, invoice={payload.supplier_invoice}, batches={created_batches}",
    )
    db.commit()
    return {
        "purchase_id": purchase.id,
        "purchase_number": purchase.purchase_number,
        "batches": created_batches,
        "total_amount": float(total_amount) if user.role == "owner" else None,
    }


@router.get("/inventory/batches")
def list_batches(
    medicine_id: int | None = None,
    status_filter: str = "",
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    stmt = select(Batch)
    if medicine_id is not None:
        stmt = stmt.where(Batch.medicine_id == medicine_id)
    rows = db.scalars(stmt.order_by(Batch.expiry_date.asc(), Batch.id.asc())).all()
    result = []
    for b in rows:
        st = _stock_status(b)
        if status_filter and st != status_filter.upper():
            continue
        item = {
            "id": b.id,
            "medicine_id": b.medicine_id,
            "medicine": b.medicine.name,
            "product_code": b.medicine.product_code,
            "supplier": b.supplier.company_name if b.supplier else "",
            "batch_number": b.batch_number,
            "manufacturing_date": b.manufacturing_date.isoformat() if b.manufacturing_date else None,
            "expiry_date": b.expiry_date.isoformat(),
            "mrp": float(b.mrp),
            "wholesale_rate": float(b.wholesale_rate),
            "quantity_received": b.quantity_received,
            "free_quantity": b.free_quantity,
            "available": b.available_quantity,
            "reserved": b.reserved_quantity,
            "warehouse": b.warehouse,
            "status": st,
        }
        if user.role == "owner":
            item["purchase_rate"] = float(b.purchase_rate)
        result.append(item)
    return result


@router.get("/inventory/expiring")
def expiring_batches(
    days: int = Query(90, ge=1, le=365),
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    cutoff = date.today() + timedelta(days=days)
    rows = db.scalars(
        select(Batch)
        .where(Batch.expiry_date <= cutoff, Batch.available_quantity > 0)
        .order_by(Batch.expiry_date.asc())
    ).all()
    return [
        {
            "id": b.id,
            "medicine": b.medicine.name,
            "batch_number": b.batch_number,
            "expiry_date": b.expiry_date.isoformat(),
            "days_remaining": (b.expiry_date - date.today()).days,
            "available": b.available_quantity,
            "warehouse": b.warehouse,
            "status": _stock_status(b),
        }
        for b in rows
    ]


@router.get("/inventory/movements")
def list_movements(
    batch_id: int | None = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "staff")),
):
    stmt = select(StockMovement)
    if batch_id is not None:
        stmt = stmt.where(StockMovement.batch_id == batch_id)
    rows = db.scalars(stmt.order_by(StockMovement.created_at.desc(), StockMovement.id.desc()).limit(limit)).all()
    return [
        {
            "id": m.id,
            "batch_id": m.batch_id,
            "batch_number": m.batch.batch_number if m.batch else "",
            "medicine": m.batch.medicine.name if m.batch and m.batch.medicine else "",
            "movement_type": m.movement_type,
            "quantity": m.quantity,
            "reference": m.reference,
            "reason": m.reason,
            "user_label": m.user_label,
            "created_at": m.created_at.isoformat(),
        }
        for m in rows
    ]


@router.post("/inventory/adjustments", status_code=201)
def create_stock_adjustment(
    payload: StockAdjustmentIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    batch = db.get(Batch, payload.batch_id)
    if not batch:
        raise HTTPException(404, "Batch not found")
    new_qty = batch.available_quantity + payload.quantity_delta
    if new_qty < 0:
        raise HTTPException(400, f"Adjustment would cause negative available stock ({new_qty})")
    batch.available_quantity = new_qty
    db.add(
        StockMovement(
            batch_id=batch.id,
            movement_type=payload.movement_type,
            quantity=payload.quantity_delta,
            reference=f"ADJ-{batch.id}",
            reason=payload.reason,
            user_label=owner.email,
        )
    )
    record_audit(
        db,
        user=owner,
        action="STOCK_ADJUSTMENT",
        entity_type="batch",
        entity_id=batch.id,
        details=f"type={payload.movement_type}, delta={payload.quantity_delta}, reason={payload.reason}",
    )
    db.commit()
    return {"batch_id": batch.id, "available": batch.available_quantity}


@router.get("/inventory/import/template")
def download_import_template(_: User = Depends(require_roles("owner", "staff"))):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "StockImport"
    ws.append(["product_code", "supplier_name", "batch_number", "expiry_date", "quantity", "purchase_rate", "mrp", "wholesale_rate", "warehouse"])
    ws.append(["DEMO-PCM-500", "DEMO — Coastal Med Distributors", "BATCH-2027-01", "2027-12-31", 50, 12.00, 24.00, 16.00, "Main"])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=kpc-stock-import-template.xlsx"},
    )


def _parse_import_rows(filename: str, content: bytes) -> list[dict]:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    rows: list[dict] = []
    if ext == "csv":
        text = content.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        for idx, r in enumerate(reader, start=2):
            rows.append({"row_num": idx, **{str(k).strip().lower(): (v.strip() if isinstance(v, str) else v) for k, v in r.items() if k}})
    elif ext in {"xlsx", "xlsm"}:
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        ws = wb.active
        headers = [str(cell.value or "").strip().lower() for cell in next(ws.iter_rows(min_row=1, max_row=1))]
        for idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not any(row):
                continue
            rows.append({"row_num": idx, **{headers[i]: row[i] for i in range(min(len(headers), len(row))) if headers[i]}})
    else:
        raise HTTPException(400, "Only .xlsx, .xlsm, and .csv files are supported")
    return rows


def _validate_import_rows(db: Session, rows: list[dict]) -> tuple[list[dict], list[dict]]:
    valid: list[dict] = []
    errors: list[dict] = []
    seen_keys: set[tuple[str, str]] = set()
    for r in rows:
        row_num = r["row_num"]
        code = str(r.get("product_code") or "").strip()
        batch_no = str(r.get("batch_number") or "").strip()
        exp_raw = r.get("expiry_date")
        qty_raw = r.get("quantity")
        if not code:
            errors.append({"row": row_num, "error": "Missing product_code"})
            continue
        med = db.scalar(select(Medicine).where(Medicine.product_code == code))
        if not med:
            errors.append({"row": row_num, "error": f"Unknown product_code: {code}"})
            continue
        if not batch_no:
            errors.append({"row": row_num, "error": "Missing batch_number"})
            continue
        if (code, batch_no) in seen_keys:
            errors.append({"row": row_num, "error": f"Duplicate product+batch in file: {code} / {batch_no}"})
            continue
        seen_keys.add((code, batch_no))
        try:
            if isinstance(exp_raw, datetime):
                exp_date = exp_raw.date()
            elif isinstance(exp_raw, date):
                exp_date = exp_raw
            else:
                exp_date = date.fromisoformat(str(exp_raw).strip()[:10])
        except Exception:
            errors.append({"row": row_num, "error": f"Invalid expiry_date: {exp_raw}"})
            continue
        try:
            qty = int(qty_raw)
            if qty <= 0:
                raise ValueError()
        except Exception:
            errors.append({"row": row_num, "error": f"Invalid quantity: {qty_raw}"})
            continue
        valid.append(
            {
                "row": row_num,
                "medicine_id": med.id,
                "product_code": code,
                "medicine_name": med.name,
                "supplier_name": str(r.get("supplier_name") or "").strip(),
                "batch_number": batch_no,
                "expiry_date": exp_date.isoformat(),
                "quantity": qty,
                "purchase_rate": float(r.get("purchase_rate") or med.wholesale_price),
                "mrp": float(r.get("mrp") or med.mrp),
                "wholesale_rate": float(r.get("wholesale_rate") or med.wholesale_price),
                "warehouse": str(r.get("warehouse") or "Main").strip() or "Main",
            }
        )
    return valid, errors


@router.post("/inventory/import/preview")
async def preview_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("receive_stock")),
):
    content = await file.read()
    file_hash = hashlib.sha256(content).hexdigest()
    already_imported = bool(db.scalar(select(ImportJob.id).where(ImportJob.file_hash == file_hash, ImportJob.status == "COMPLETED")))
    rows = _parse_import_rows(file.filename or "import.xlsx", content)
    valid, errors = _validate_import_rows(db, rows)
    return {
        "filename": file.filename,
        "file_hash": file_hash,
        "already_imported": already_imported,
        "total_rows": len(rows),
        "valid_rows": valid,
        "errors": errors,
    }


@router.post("/inventory/import/commit", status_code=201)
async def commit_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("receive_stock")),
):
    content = await file.read()
    file_hash = hashlib.sha256(content).hexdigest()
    if db.scalar(select(ImportJob.id).where(ImportJob.file_hash == file_hash, ImportJob.status == "COMPLETED")):
        raise HTTPException(409, "This exact file has already been imported. Duplicate stock prevented.")
    rows = _parse_import_rows(file.filename or "import.xlsx", content)
    valid, errors = _validate_import_rows(db, rows)
    default_supplier = db.scalar(select(Supplier).order_by(Supplier.id.asc()))
    if not default_supplier:
        default_supplier = Supplier(company_name="Opening Stock / Import Supplier")
        db.add(default_supplier)
        db.flush()

    for item in valid:
        sup = default_supplier
        if item["supplier_name"]:
            found_sup = db.scalar(select(Supplier).where(Supplier.company_name.ilike(item["supplier_name"])))
            if found_sup:
                sup = found_sup
        batch = Batch(
            medicine_id=item["medicine_id"],
            supplier_id=sup.id,
            batch_number=item["batch_number"],
            expiry_date=date.fromisoformat(item["expiry_date"]),
            purchase_rate=Decimal(str(item["purchase_rate"])),
            mrp=Decimal(str(item["mrp"])),
            wholesale_rate=Decimal(str(item["wholesale_rate"])),
            quantity_received=item["quantity"],
            available_quantity=item["quantity"],
            warehouse=item["warehouse"],
        )
        db.add(batch)
        db.flush()
        db.add(
            StockMovement(
                batch_id=batch.id,
                movement_type="PURCHASE_IN",
                quantity=item["quantity"],
                reference=f"IMPORT:{file.filename}",
                reason="Excel/CSV stock import",
                user_label=user.email,
            )
        )

    job = ImportJob(
        job_type="STOCK_IMPORT",
        filename=file.filename or "import.xlsx",
        file_hash=file_hash,
        total_rows=len(rows),
        success_rows=len(valid),
        error_rows=len(errors),
        status="COMPLETED",
        errors_json=json.dumps(errors),
        created_by=user.email,
    )
    db.add(job)
    record_audit(
        db,
        user=user,
        action="STOCK_IMPORTED",
        entity_type="import_job",
        entity_id=file_hash[:12],
        details=f"file={file.filename}, success={len(valid)}, errors={len(errors)}",
    )
    db.commit()
    return {
        "job_id": job.id,
        "total_rows": job.total_rows,
        "success_rows": job.success_rows,
        "error_rows": job.error_rows,
        "errors": errors,
    }


@router.get("/inventory/import/jobs")
def list_import_jobs(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "staff")),
):
    jobs = db.scalars(select(ImportJob).order_by(ImportJob.created_at.desc())).all()
    return [
        {
            "id": j.id,
            "job_type": j.job_type,
            "filename": j.filename,
            "total_rows": j.total_rows,
            "success_rows": j.success_rows,
            "error_rows": j.error_rows,
            "status": j.status,
            "created_by": j.created_by,
            "created_at": j.created_at.isoformat(),
        }
        for j in jobs
    ]
