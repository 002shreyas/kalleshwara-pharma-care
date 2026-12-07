import io
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_permission, require_roles
from app.models import (
    Batch,
    Invoice,
    Order,
    Payment,
    PaymentAllocation,
    Retailer,
    SalesReturn,
    StockMovement,
    User,
)
from app.schemas import InvoiceReconcileIn, PaymentIn, ReturnInspectIn, SalesReturnIn
from app.services.audit import create_notification, record_audit

router = APIRouter(tags=["finance"])


@router.get("/invoices")
def list_invoices(db: Session = Depends(get_db), user: User = Depends(require_roles("owner", "staff", "retailer"))):
    stmt = select(Invoice)
    if user.role == "retailer":
        stmt = stmt.where(Invoice.retailer_id == user.retailer_id)
    rows = db.scalars(stmt.order_by(Invoice.created_at.desc())).all()
    return [
        {
            "id": i.id,
            "invoice_number": i.invoice_number,
            "order_id": i.order_id,
            "order_number": i.order.order_number if i.order else "",
            "retailer_id": i.retailer_id,
            "retailer": i.retailer.store_name if i.retailer else "",
            "external_ref": i.external_ref,
            "billing_source": i.billing_source,
            "invoice_date": i.invoice_date.isoformat(),
            "taxable_value": float(i.taxable_value),
            "tax_amount": float(i.tax_amount),
            "total_amount": float(i.total_amount),
            "status": i.status,
            "reconciled": i.reconciled,
        }
        for i in rows
    ]


@router.post("/invoices/{invoice_id}/reconcile")
def reconcile_invoice(
    invoice_id: int,
    payload: InvoiceReconcileIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    inv = db.get(Invoice, invoice_id)
    if not inv:
        raise HTTPException(404, "Invoice not found")
    inv.external_ref = payload.external_ref.strip()
    inv.billing_source = payload.billing_source
    inv.reconciled = True
    inv.notes = payload.notes
    record_audit(
        db,
        user=user,
        action="INVOICE_RECONCILED",
        entity_type="invoice",
        entity_id=inv.id,
        details=f"external_ref={inv.external_ref}",
    )
    db.commit()
    return {"id": inv.id, "external_ref": inv.external_ref, "reconciled": inv.reconciled}


@router.get("/invoices/{invoice_id}/pdf")
def download_invoice_pdf(
    invoice_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    inv = db.get(Invoice, invoice_id)
    if not inv:
        raise HTTPException(404, "Invoice not found")
    if user.role == "retailer" and inv.retailer_id != user.retailer_id:
        raise HTTPException(403, "Cannot access another retailer's invoice")

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    y = h - 50
    c.setFont("Helvetica-Bold", 16)
    c.drawString(45, y, "KALLESHWARA PHARMA CARE")
    y -= 18
    c.setFont("Helvetica", 10)
    c.drawString(45, y, "Wholesale Pharmaceutical Distribution • Order & Billing Summary")
    y -= 24
    c.drawString(45, y, f"Document No: {inv.invoice_number}   |   Date: {inv.invoice_date.isoformat()}")
    y -= 15
    c.drawString(45, y, f"Order Ref: {inv.order.order_number if inv.order else ''}   |   External Billing Ref: {inv.external_ref or 'Pending Sync'}")
    y -= 15
    c.drawString(45, y, f"Billed To: {inv.retailer.store_name if inv.retailer else ''} (Licence: {inv.retailer.licence_number if inv.retailer else ''})")
    y -= 25
    c.setFont("Helvetica-Bold", 10)
    c.drawString(45, y, "Product")
    c.drawString(260, y, "Batch")
    c.drawString(350, y, "Qty")
    c.drawString(400, y, "Rate")
    c.drawString(470, y, "GST %")
    y -= 14
    c.line(45, y, 540, y)
    y -= 16
    c.setFont("Helvetica", 9)
    if inv.order:
        for line in inv.order.lines:
            c.drawString(45, y, line.product_name[:38])
            c.drawString(260, y, line.batch_number[:15])
            c.drawString(350, y, str(line.quantity))
            c.drawString(400, y, f"INR {line.unit_price:.2f}")
            c.drawString(470, y, f"{line.gst_rate:.1f}%")
            y -= 15
    y -= 15
    c.line(45, y, 540, y)
    y -= 18
    c.setFont("Helvetica-Bold", 10)
    c.drawString(350, y, f"Taxable Value: INR {inv.taxable_value:.2f}")
    y -= 15
    c.drawString(350, y, f"GST Amount: INR {inv.tax_amount:.2f}")
    y -= 15
    c.drawString(350, y, f"Total Amount: INR {inv.total_amount:.2f}")
    y -= 30
    c.setFont("Helvetica", 8)
    c.drawString(45, y, "Note: Official tax invoice compliance is maintained with the business billing system and accountant review.")
    c.showPage()
    c.save()
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={inv.invoice_number}.pdf"},
    )


@router.get("/payments")
def list_payments(db: Session = Depends(get_db), user: User = Depends(require_roles("owner", "staff", "retailer"))):
    stmt = select(Payment)
    if user.role == "retailer":
        stmt = stmt.where(Payment.retailer_id == user.retailer_id)
    rows = db.scalars(stmt.order_by(Payment.recorded_at.desc())).all()
    return [
        {
            "id": p.id,
            "payment_number": p.payment_number or f"PAY-{p.id:05}",
            "retailer_id": p.retailer_id,
            "retailer": p.retailer.store_name if p.retailer else "",
            "order_id": p.order_id,
            "amount": float(p.amount),
            "method": p.method,
            "reference": p.reference,
            "notes": p.notes,
            "received_by": p.received_by,
            "is_reversal": p.is_reversal,
            "recorded_at": p.recorded_at.isoformat(),
        }
        for p in rows
    ]


@router.post("/payments", status_code=201)
def record_payment(
    payload: PaymentIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("record_payment")),
):
    retailer = db.get(Retailer, payload.retailer_id)
    if not retailer:
        raise HTTPException(404, "Retailer not found")
    payment = Payment(
        retailer_id=payload.retailer_id,
        order_id=payload.order_id,
        amount=payload.amount,
        method=payload.method,
        reference=payload.reference,
        notes=payload.notes,
        received_by=user.email,
    )
    db.add(payment)
    db.flush()
    payment.payment_number = f"PAY-{payment.id:05}"
    if payload.invoice_id or payload.order_id:
        db.add(
            PaymentAllocation(
                payment_id=payment.id,
                invoice_id=payload.invoice_id,
                order_id=payload.order_id,
                amount=payload.amount,
            )
        )
    create_notification(
        db,
        role_target="owner",
        category="PAYMENT_RECEIVED",
        title=f"Payment {payment.payment_number} recorded",
        message=f"Received ₹{payment.amount:.2f} from {retailer.store_name} via {payment.method}.",
    )
    record_audit(
        db,
        user=user,
        action="PAYMENT_RECORDED",
        entity_type="payment",
        entity_id=payment.id,
        details=f"retailer={retailer.id}, amount={payment.amount}, method={payment.method}",
    )
    db.commit()
    return {"id": payment.id, "payment_number": payment.payment_number, "amount": float(payment.amount)}


@router.post("/payments/{payment_id}/reverse", status_code=201)
def reverse_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    orig = db.get(Payment, payment_id)
    if not orig:
        raise HTTPException(404, "Payment not found")
    if orig.is_reversal:
        raise HTTPException(409, "Cannot reverse a reversal entry")
    if db.scalar(select(Payment.id).where(Payment.reversed_payment_id == orig.id)):
        raise HTTPException(409, "Payment has already been reversed")
    rev = Payment(
        retailer_id=orig.retailer_id,
        order_id=orig.order_id,
        amount=-orig.amount,
        method=orig.method,
        reference=f"REV-{orig.payment_number or orig.id}",
        notes=f"Controlled reversal of payment #{orig.id}",
        received_by=owner.email,
        is_reversal=True,
        reversed_payment_id=orig.id,
    )
    db.add(rev)
    db.flush()
    rev.payment_number = f"REV-{rev.id:05}"
    record_audit(db, user=owner, action="PAYMENT_REVERSED", entity_type="payment", entity_id=orig.id, details=f"reversal={rev.id}")
    db.commit()
    return {"id": rev.id, "payment_number": rev.payment_number, "amount": float(rev.amount)}


@router.get("/ledger")
def retailer_ledger(db: Session = Depends(get_db), user: User = Depends(require_roles("owner", "staff", "retailer"))):
    stmt = select(Retailer).order_by(Retailer.store_name)
    if user.role == "retailer":
        stmt = stmt.where(Retailer.id == user.retailer_id)
    retailers = db.scalars(stmt).all()
    rows = []
    for r in retailers:
        total_orders = db.scalar(
            select(func.coalesce(func.sum(Order.total), 0)).where(Order.retailer_id == r.id, Order.status != "CANCELLED")
        ) or Decimal(0)
        total_paid = db.scalar(
            select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.retailer_id == r.id)
        ) or Decimal(0)
        outstanding = max(Decimal(0), Decimal(total_orders) - Decimal(total_paid))
        credit_limit = Decimal(r.credit_limit or 0)
        utilization = float((outstanding / credit_limit * 100)) if credit_limit > 0 else 0.0
        rows.append(
            {
                "retailer_id": r.id,
                "store_name": r.store_name,
                "credit_limit": float(credit_limit),
                "total_invoiced": float(total_orders),
                "total_paid": float(total_paid),
                "outstanding": float(outstanding),
                "credit_utilization_pct": round(utilization, 1),
            }
        )
    return rows


@router.get("/returns")
def list_returns(db: Session = Depends(get_db), _: User = Depends(require_roles("owner", "staff"))):
    rows = db.scalars(select(SalesReturn).order_by(SalesReturn.created_at.desc())).all()
    return [
        {
            "id": sr.id,
            "return_number": sr.return_number,
            "order_id": sr.order_id,
            "retailer": sr.retailer.store_name if sr.retailer else "",
            "medicine": sr.medicine.name if sr.medicine else "",
            "batch_number": sr.batch.batch_number if sr.batch else "",
            "quantity": sr.quantity,
            "reason": sr.reason,
            "inspection_status": sr.inspection_status,
            "inspected_by": sr.inspected_by,
            "created_at": sr.created_at.isoformat(),
        }
        for sr in rows
    ]


@router.post("/returns", status_code=201)
def create_sales_return(
    payload: SalesReturnIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    if not db.get(Retailer, payload.retailer_id) or not db.get(Batch, payload.batch_id):
        raise HTTPException(404, "Retailer or batch not found")
    sr = SalesReturn(
        return_number=f"RET-{int(datetime.now(timezone.utc).timestamp())}",
        order_id=payload.order_id,
        retailer_id=payload.retailer_id,
        medicine_id=payload.medicine_id,
        batch_id=payload.batch_id,
        quantity=payload.quantity,
        reason=payload.reason,
        inspection_status="QUARANTINE",
    )
    db.add(sr)
    db.flush()
    sr.return_number = f"RET-{sr.id:05}"
    record_audit(db, user=user, action="SALES_RETURN_QUARANTINED", entity_type="sales_return", entity_id=sr.id, details=sr.return_number)
    db.commit()
    return {"id": sr.id, "return_number": sr.return_number, "inspection_status": sr.inspection_status}


@router.post("/returns/{return_id}/inspect")
def inspect_sales_return(
    return_id: int,
    payload: ReturnInspectIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    sr = db.get(SalesReturn, return_id)
    if not sr:
        raise HTTPException(404, "Sales return not found")
    if sr.inspection_status != "QUARANTINE":
        raise HTTPException(409, "Return has already been inspected")
    sr.inspection_status = payload.inspection_status
    sr.inspected_by = owner.email
    sr.inspected_at = datetime.now(timezone.utc)
    if payload.inspection_status == "APPROVED_RESTOCK":
        batch = db.get(Batch, sr.batch_id)
        batch.available_quantity += sr.quantity
        db.add(
            StockMovement(
                batch_id=batch.id,
                movement_type="SALES_RETURN",
                quantity=sr.quantity,
                reference=sr.return_number,
                reason="Approved return restocked after inspection",
                user_label=owner.email,
            )
        )
    record_audit(db, user=owner, action="SALES_RETURN_INSPECTED", entity_type="sales_return", entity_id=sr.id, details=payload.inspection_status)
    db.commit()
    return {"id": sr.id, "inspection_status": sr.inspection_status}
