from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import require_permission, require_roles
from app.models import (
    Batch,
    CartItem,
    Dispatch,
    Invoice,
    Medicine,
    Order,
    OrderLine,
    OrderStatusHistory,
    Retailer,
    RetailerPrice,
    StockMovement,
    SystemSetting,
    User,
)
from app.schemas import CartItemIn, DispatchUpdateIn, OrderIn
from app.services.audit import create_notification, record_audit

router = APIRouter(tags=["orders"])


def _min_shelf_life_days(db: Session) -> int:
    rec = db.scalar(select(SystemSetting).where(SystemSetting.key == "min_shelf_life_days"))
    if rec and rec.value.isdigit():
        return int(rec.value)
    return settings.min_shelf_life_days


def _effective_unit_price(db: Session, med: Medicine, retailer_id: int, qty: int) -> Decimal:
    custom = db.scalar(
        select(RetailerPrice)
        .where(
            RetailerPrice.retailer_id == retailer_id,
            RetailerPrice.medicine_id == med.id,
            RetailerPrice.active.is_(True),
            RetailerPrice.min_qty <= qty,
        )
        .order_by(RetailerPrice.min_qty.desc(), RetailerPrice.id.desc())
    )
    if custom:
        if custom.valid_until and custom.valid_until < date.today():
            return med.wholesale_price
        return custom.custom_price
    return med.wholesale_price


@router.get("/cart")
def get_cart(db: Session = Depends(get_db), user: User = Depends(require_roles("retailer"))):
    rows = db.scalars(select(CartItem).where(CartItem.retailer_id == user.retailer_id)).all()
    items = []
    subtotal = Decimal(0)
    tax_total = Decimal(0)
    for c in rows:
        med = c.medicine
        if not med or not med.active:
            continue
        price = _effective_unit_price(db, med, user.retailer_id, c.quantity)
        line_sub = price * c.quantity
        line_tax = (line_sub * (med.gst_rate / Decimal(100))).quantize(Decimal("0.01"))
        subtotal += line_sub
        tax_total += line_tax
        items.append(
            {
                "id": c.id,
                "medicine_id": med.id,
                "product_code": med.product_code,
                "name": med.name,
                "brand": med.brand,
                "pack_size": med.pack_size,
                "quantity": c.quantity,
                "unit_price": float(price),
                "gst_rate": float(med.gst_rate),
                "line_total": float(line_sub + line_tax),
            }
        )
    return {
        "items": items,
        "subtotal": float(subtotal),
        "tax_amount": float(tax_total),
        "total": float(subtotal + tax_total),
    }


@router.post("/cart", status_code=201)
def upsert_cart_item(
    payload: CartItemIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("retailer")),
):
    med = db.get(Medicine, payload.medicine_id)
    if not med or not med.active:
        raise HTTPException(404, "Medicine not found")
    existing = db.scalar(
        select(CartItem).where(CartItem.retailer_id == user.retailer_id, CartItem.medicine_id == payload.medicine_id)
    )
    if existing:
        existing.quantity = payload.quantity
        existing.updated_at = datetime.now(timezone.utc)
    else:
        db.add(CartItem(retailer_id=user.retailer_id, medicine_id=payload.medicine_id, quantity=payload.quantity))
    db.commit()
    return {"medicine_id": payload.medicine_id, "quantity": payload.quantity}


@router.delete("/cart/{medicine_id}", status_code=204)
def remove_cart_item(
    medicine_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("retailer")),
):
    existing = db.scalar(
        select(CartItem).where(CartItem.retailer_id == user.retailer_id, CartItem.medicine_id == medicine_id)
    )
    if existing:
        db.delete(existing)
        db.commit()


@router.get("/orders")
def list_orders(
    status: str = "",
    source: str = "",
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    stmt = select(Order)
    if user.role == "retailer":
        stmt = stmt.where(Order.retailer_id == user.retailer_id)
    if status.strip():
        stmt = stmt.where(Order.status == status.strip().upper())
    if source.strip():
        stmt = stmt.where(Order.source == source.strip().upper())
    rows = db.scalars(stmt.order_by(Order.created_at.desc())).all()
    return [
        {
            "id": o.id,
            "order_number": o.order_number,
            "retailer_id": o.retailer_id,
            "retailer": o.retailer.store_name if o.retailer else "",
            "retailer_phone": o.retailer.phone if o.retailer else "",
            "source": o.source,
            "status": o.status,
            "subtotal": float(o.subtotal),
            "tax_amount": float(o.tax_amount),
            "total": float(o.total),
            "created_by": o.created_by,
            "created_at": o.created_at.isoformat(),
            "dispatched_at": o.dispatched_at.isoformat() if o.dispatched_at else None,
        }
        for o in rows
    ]


@router.get("/orders/{order_id}")
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    o = db.get(Order, order_id)
    if not o:
        raise HTTPException(404, "Order not found")
    if user.role == "retailer" and o.retailer_id != user.retailer_id:
        raise HTTPException(403, "Cannot view another retailer's order")
    history = db.scalars(
        select(OrderStatusHistory).where(OrderStatusHistory.order_id == o.id).order_by(OrderStatusHistory.created_at.asc())
    ).all()
    invoice = db.scalar(select(Invoice).where(Invoice.order_id == o.id))
    dispatch = db.scalar(select(Dispatch).where(Dispatch.order_id == o.id))
    return {
        "id": o.id,
        "order_number": o.order_number,
        "retailer_id": o.retailer_id,
        "retailer": o.retailer.store_name if o.retailer else "",
        "retailer_phone": o.retailer.phone if o.retailer else "",
        "source": o.source,
        "status": o.status,
        "subtotal": float(o.subtotal),
        "tax_amount": float(o.tax_amount),
        "total": float(o.total),
        "delivery_address": o.delivery_address or (o.retailer.address if o.retailer else ""),
        "notes": o.notes,
        "whatsapp_ref": o.whatsapp_ref,
        "created_by": o.created_by,
        "created_at": o.created_at.isoformat(),
        "lines": [
            {
                "id": l.id,
                "medicine_id": l.medicine_id,
                "batch_id": l.batch_id,
                "product_name": l.product_name,
                "batch_number": l.batch_number,
                "quantity": l.quantity,
                "unit_price": float(l.unit_price),
                "gst_rate": float(l.gst_rate),
            }
            for l in o.lines
        ],
        "history": [
            {"from_status": h.from_status, "to_status": h.to_status, "changed_by": h.changed_by, "notes": h.notes, "created_at": h.created_at.isoformat()}
            for h in history
        ],
        "invoice": {
            "id": invoice.id,
            "invoice_number": invoice.invoice_number,
            "external_ref": invoice.external_ref,
            "status": invoice.status,
            "reconciled": invoice.reconciled,
            "total_amount": float(invoice.total_amount),
        }
        if invoice
        else None,
        "dispatch": {
            "id": dispatch.id,
            "dispatch_number": dispatch.dispatch_number,
            "status": dispatch.status,
            "delivery_person": dispatch.delivery_person,
            "delivery_phone": dispatch.delivery_phone,
            "transport_details": dispatch.transport_details,
        }
        if dispatch
        else None,
    }


@router.post("/orders", status_code=201)
def create_order(
    payload: OrderIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    retailer_id = user.retailer_id if user.role == "retailer" else payload.retailer_id
    if not retailer_id:
        raise HTTPException(400, "retailer_id is required")
    retailer = db.get(Retailer, retailer_id)
    if not retailer:
        raise HTTPException(404, "Retailer not found")
    if retailer.verification_status != "APPROVED" or not retailer.active:
        raise HTTPException(403, "Retailer must be approved before placing orders")
    if retailer.licence_valid_until and retailer.licence_valid_until < date.today():
        raise HTTPException(403, "Retailer pharmacy licence has expired")

    min_days = _min_shelf_life_days(db)
    min_expiry_cutoff = date.today() + timedelta(days=min_days)

    order = Order(
        order_number=f"KPC-{uuid4().hex[:8].upper()}",
        retailer_id=retailer.id,
        source="ONLINE_PORTAL" if user.role == "retailer" and payload.source == "PORTAL" else payload.source,
        status="CONFIRMED",
        delivery_address=payload.delivery_address or retailer.address,
        notes=payload.notes,
        whatsapp_ref=payload.whatsapp_ref,
        created_by=user.email,
        confirmed_at=datetime.now(timezone.utc),
    )
    db.add(order)
    db.flush()

    subtotal = Decimal(0)
    tax_total = Decimal(0)
    for line in payload.lines:
        med = db.get(Medicine, line.medicine_id)
        if not med or not med.active:
            raise HTTPException(404, f"Medicine {line.medicine_id} not found")
        if line.quantity < med.min_order_qty:
            raise HTTPException(400, f"Minimum order quantity for {med.name} is {med.min_order_qty}")
        unit_price = _effective_unit_price(db, med, retailer.id, line.quantity)
        remaining = line.quantity
        # FEFO: earliest-expiring eligible batch that satisfies minimum shelf life
        eligible_batches = db.scalars(
            select(Batch)
            .where(
                Batch.medicine_id == med.id,
                Batch.available_quantity > 0,
                Batch.expiry_date >= min_expiry_cutoff,
            )
            .order_by(Batch.expiry_date.asc(), Batch.id.asc())
        ).all()

        for batch in eligible_batches:
            if remaining == 0:
                break
            take = min(remaining, batch.available_quantity)
            # Atomic conditional update to prevent concurrent overselling
            res = db.execute(
                update(Batch)
                .where(Batch.id == batch.id, Batch.available_quantity >= take)
                .values(
                    available_quantity=Batch.available_quantity - take,
                    reserved_quantity=Batch.reserved_quantity + take,
                )
            )
            if res.rowcount != 1:
                raise HTTPException(409, f"Concurrent stock update conflict on batch {batch.batch_number}; please retry.")
            db.add(
                OrderLine(
                    order_id=order.id,
                    medicine_id=med.id,
                    batch_id=batch.id,
                    product_name=med.name,
                    batch_number=batch.batch_number,
                    quantity=take,
                    unit_price=unit_price,
                    gst_rate=med.gst_rate,
                )
            )
            db.add(
                StockMovement(
                    batch_id=batch.id,
                    movement_type="ORDER_RESERVED",
                    quantity=-take,
                    reference=order.order_number,
                    reason="Reserved for order (FEFO)",
                    user_label=user.email,
                )
            )
            line_sub = unit_price * take
            line_tax = (line_sub * (med.gst_rate / Decimal(100))).quantize(Decimal("0.01"))
            subtotal += line_sub
            tax_total += line_tax
            remaining -= take

        if remaining > 0:
            raise HTTPException(409, f"Insufficient eligible stock (FEFO) for {med.name}")

    order.subtotal = subtotal
    order.tax_amount = tax_total
    order.total = subtotal + tax_total

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            from_status="",
            to_status="CONFIRMED",
            changed_by=user.email,
            notes=f"Order created via {order.source}",
        )
    )
    inv = Invoice(
        invoice_number=f"INV-{order.order_number}",
        order_id=order.id,
        retailer_id=retailer.id,
        taxable_value=subtotal,
        tax_amount=tax_total,
        total_amount=order.total,
        billing_source="INTERNAL_SUMMARY",
        status="ISSUED",
    )
    db.add(inv)
    disp = Dispatch(
        dispatch_number=f"DSP-{order.order_number}",
        order_id=order.id,
        retailer_id=retailer.id,
        delivery_address=order.delivery_address,
        status="READY_TO_PACK",
    )
    db.add(disp)

    # Clear cart if retailer placed order from portal
    if user.role == "retailer":
        for c in db.scalars(select(CartItem).where(CartItem.retailer_id == retailer.id)).all():
            db.delete(c)

    create_notification(
        db,
        role_target="staff",
        category="NEW_ORDER",
        title=f"New {order.source} order {order.order_number}",
        message=f"{retailer.store_name} placed an order for ₹{order.total:.2f}.",
    )
    record_audit(db, user=user, action="ORDER_CREATED", entity_type="order", entity_id=order.id, details=order.order_number)
    db.commit()
    return {"id": order.id, "order_number": order.order_number, "status": order.status, "total": float(order.total)}


@router.post("/orders/{order_id}/pack")
def pack_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("pack_dispatch")),
):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status != "CONFIRMED":
        raise HTTPException(409, f"Cannot pack order in status {order.status}")
    order.status = "PACKING"
    order.packed_at = datetime.now(timezone.utc)
    disp = db.scalar(select(Dispatch).where(Dispatch.order_id == order.id))
    if disp:
        disp.status = "PACKING"
    db.add(OrderStatusHistory(order_id=order.id, from_status="CONFIRMED", to_status="PACKING", changed_by=user.email))
    db.commit()
    return {"id": order.id, "status": order.status}


@router.post("/orders/{order_id}/dispatch")
def dispatch_order(
    order_id: int,
    payload: DispatchUpdateIn | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("pack_dispatch")),
):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status not in {"CONFIRMED", "PACKING"}:
        raise HTTPException(409, f"Cannot dispatch order in status {order.status}")
    prev_status = order.status
    for line in order.lines:
        batch = db.get(Batch, line.batch_id)
        if batch.reserved_quantity < line.quantity:
            raise HTTPException(409, f"Reserved quantity mismatch for batch {batch.batch_number}")
        batch.reserved_quantity -= line.quantity
        db.add(
            StockMovement(
                batch_id=batch.id,
                movement_type="ORDER_DISPATCHED",
                quantity=-line.quantity,
                reference=order.order_number,
                reason="Order dispatched",
                user_label=user.email,
            )
        )
    now = datetime.now(timezone.utc)
    order.status = "DISPATCHED"
    order.dispatched_at = now
    disp = db.scalar(select(Dispatch).where(Dispatch.order_id == order.id))
    if disp:
        disp.status = "DISPATCHED"
        disp.dispatched_at = now
        if payload:
            disp.delivery_person = payload.delivery_person or disp.delivery_person
            disp.delivery_phone = payload.delivery_phone or disp.delivery_phone
            disp.transport_details = payload.transport_details or disp.transport_details
            disp.notes = payload.notes or disp.notes
    db.add(OrderStatusHistory(order_id=order.id, from_status=prev_status, to_status="DISPATCHED", changed_by=user.email))
    record_audit(db, user=user, action="ORDER_DISPATCHED", entity_type="order", entity_id=order.id, details=order.order_number)
    db.commit()
    return {"id": order.id, "status": order.status}


@router.post("/orders/{order_id}/deliver")
def deliver_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("pack_dispatch")),
):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status != "DISPATCHED":
        raise HTTPException(409, f"Cannot mark delivered from status {order.status}")
    now = datetime.now(timezone.utc)
    order.status = "DELIVERED"
    order.delivered_at = now
    disp = db.scalar(select(Dispatch).where(Dispatch.order_id == order.id))
    if disp:
        disp.status = "DELIVERED"
        disp.delivered_at = now
    db.add(OrderStatusHistory(order_id=order.id, from_status="DISPATCHED", to_status="DELIVERED", changed_by=user.email))
    db.commit()
    return {"id": order.id, "status": order.status}


@router.post("/orders/{order_id}/cancel")
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status in {"DISPATCHED", "DELIVERED", "CANCELLED"}:
        raise HTTPException(409, f"Order cannot be cancelled from status {order.status}")
    prev_status = order.status
    for line in order.lines:
        batch = db.get(Batch, line.batch_id)
        release = min(line.quantity, batch.reserved_quantity)
        batch.reserved_quantity -= release
        batch.available_quantity += release
        db.add(
            StockMovement(
                batch_id=batch.id,
                movement_type="ORDER_CANCELLED",
                quantity=release,
                reference=order.order_number,
                reason="Order cancelled; reservation released",
                user_label=user.email,
            )
        )
    order.status = "CANCELLED"
    order.cancelled_at = datetime.now(timezone.utc)
    inv = db.scalar(select(Invoice).where(Invoice.order_id == order.id))
    if inv:
        inv.status = "CANCELLED"
    disp = db.scalar(select(Dispatch).where(Dispatch.order_id == order.id))
    if disp:
        disp.status = "RETURNED"
    db.add(OrderStatusHistory(order_id=order.id, from_status=prev_status, to_status="CANCELLED", changed_by=user.email))
    record_audit(db, user=user, action="ORDER_CANCELLED", entity_type="order", entity_id=order.id, details=order.order_number)
    db.commit()
    return {"id": order.id, "status": order.status}


@router.get("/orders/{order_id}/whatsapp-text")
def whatsapp_confirmation_text(
    order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "staff")),
):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    lines_txt = "\n".join(
        f"- {l.product_name} (Batch {l.batch_number}) x {l.quantity} @ ₹{l.unit_price}" for l in order.lines
    )
    msg = (
        f"*Kalleshwara Pharma Care — Order Confirmation*\n"
        f"Order No: {order.order_number}\n"
        f"Store: {order.retailer.store_name}\n"
        f"Status: {order.status}\n\n"
        f"*Items:*\n{lines_txt}\n\n"
        f"Total (incl. GST): ₹{order.total:.2f}\n"
        f"Thank you for your business!"
    )
    return {"order_number": order.order_number, "phone": order.retailer.phone, "message": msg}


@router.get("/dispatches")
def list_dispatches(db: Session = Depends(get_db), _: User = Depends(require_roles("owner", "staff"))):
    rows = db.scalars(select(Dispatch).order_by(Dispatch.created_at.desc())).all()
    return [
        {
            "id": d.id,
            "dispatch_number": d.dispatch_number,
            "order_id": d.order_id,
            "order_number": d.order.order_number if d.order else "",
            "retailer": d.retailer.store_name if d.retailer else "",
            "delivery_person": d.delivery_person,
            "delivery_phone": d.delivery_phone,
            "transport_details": d.transport_details,
            "delivery_address": d.delivery_address,
            "status": d.status,
            "dispatched_at": d.dispatched_at.isoformat() if d.dispatched_at else None,
            "delivered_at": d.delivered_at.isoformat() if d.delivered_at else None,
        }
        for d in rows
    ]
