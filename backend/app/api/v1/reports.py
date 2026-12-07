import io
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import openpyxl
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_roles
from app.models import Batch, Medicine, Order, OrderLine, Payment, Purchase, Retailer, User

router = APIRouter(tags=["reports"])


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(require_roles("owner", "staff"))):
    today = date.today()
    day_start = datetime(today.year, today.month, today.day, tzinfo=timezone.utc)
    next_day = day_start + timedelta(days=1)

    products = db.scalar(select(func.count(Medicine.id)).where(Medicine.active.is_(True))) or 0
    retailers = db.scalar(select(func.count(Retailer.id))) or 0
    active_retailers = db.scalar(
        select(func.count(Retailer.id)).where(Retailer.verification_status == "APPROVED", Retailer.active.is_(True))
    ) or 0
    pending_retailers = db.scalar(
        select(func.count(Retailer.id)).where(Retailer.verification_status == "PENDING")
    ) or 0
    stock = db.scalar(select(func.coalesce(func.sum(Batch.available_quantity), 0))) or 0
    stock_for_product = (
        select(func.coalesce(func.sum(Batch.available_quantity), 0))
        .where(Batch.medicine_id == Medicine.id)
        .scalar_subquery()
    )
    low_stock = (
        db.scalar(
            select(func.count(Medicine.id)).where(
                Medicine.active.is_(True),
                Medicine.reorder_level > 0,
                Medicine.reorder_level >= stock_for_product,
            )
        )
        or 0
    )
    pending = db.scalar(select(func.count(Order.id)).where(Order.status.in_(["CONFIRMED", "PROCESSING", "PACKING"]))) or 0
    month_start = datetime(today.year, today.month, 1, tzinfo=timezone.utc)
    all_orders = db.scalars(select(Order).order_by(Order.created_at.desc())).all()
    non_cancelled_orders = [o for o in all_orders if o.status != "CANCELLED"]
    month_sales = sum((o.total for o in non_cancelled_orders if (o.created_at.replace(tzinfo=timezone.utc) if o.created_at.tzinfo is None else o.created_at) >= month_start), Decimal(0))
    today_sales = sum(
        (
            o.total
            for o in non_cancelled_orders
            if day_start <= (o.created_at.replace(tzinfo=timezone.utc) if o.created_at.tzinfo is None else o.created_at) < next_day
        ),
        Decimal(0),
    )
    gross_open_orders = sum((o.total for o in non_cancelled_orders), Decimal(0))
    payments_received = db.scalar(select(func.coalesce(func.sum(Payment.amount), 0))) or 0
    expiring_cutoff = today + timedelta(days=90)
    upcoming = (
        db.scalar(
            select(func.count(Batch.id)).where(
                Batch.expiry_date <= expiring_cutoff, Batch.expiry_date >= today, Batch.available_quantity > 0
            )
        )
        or 0
    )
    expired_batches = (
        db.scalar(select(func.count(Batch.id)).where(Batch.expiry_date < today, Batch.available_quantity > 0)) or 0
    )

    # Chart aggregations from live database records
    daily_map: dict[str, float] = defaultdict(float)
    monthly_map: dict[str, float] = defaultdict(float)
    status_map: dict[str, int] = defaultdict(int)
    retailer_map: dict[str, float] = defaultdict(float)
    med_map: dict[str, int] = defaultdict(int)

    for o in all_orders:
        status_map[o.status] += 1
        if o.status != "CANCELLED":
            dt = o.created_at.date()
            daily_map[dt.isoformat()] += float(o.total)
            monthly_map[dt.strftime("%Y-%m")] += float(o.total)
            if o.retailer:
                retailer_map[o.retailer.store_name] += float(o.total)
            for l in o.lines:
                med_map[l.product_name] += l.quantity

    purchases_list = db.scalars(select(Purchase)).all()
    purchase_monthly: dict[str, float] = defaultdict(float)
    for p in purchases_list:
        purchase_monthly[p.received_at.strftime("%Y-%m")] += float(p.total_amount)

    all_months = sorted(set(monthly_map.keys()) | set(purchase_monthly.keys()))[-6:]
    inv_valuation = 0.0
    if user.role == "owner":
        batches = db.scalars(select(Batch).where(Batch.available_quantity > 0)).all()
        inv_valuation = sum(float(b.purchase_rate) * b.available_quantity for b in batches)

    is_owner = user.role == "owner"
    return {
        "kpis": {
            "today_sales": float(today_sales) if is_owner else None,
            "month_sales": float(month_sales) if is_owner else None,
            "orders": len(all_orders),
            "pending_orders": pending,
            "retailers": retailers,
            "active_retailers": active_retailers,
            "pending_retailers": pending_retailers,
            "products": products,
            "stock_units": int(stock),
            "low_stock": low_stock,
            "expiring_batches": upcoming,
            "expired_batches": expired_batches,
            "outstanding": float(max(Decimal(0), Decimal(gross_open_orders) - Decimal(payments_received))) if is_owner else None,
            "purchases": len(purchases_list),
            "inventory_valuation": round(inv_valuation, 2) if is_owner else None,
        },
        "recent_orders": [
            {
                "id": o.id,
                "order_number": o.order_number,
                "retailer": o.retailer.store_name if o.retailer else "",
                "date": o.created_at.isoformat(),
                "total": float(o.total),
                "source": o.source,
                "status": o.status,
            }
            for o in all_orders[:8]
        ],
        "charts": {
            "daily_sales": [{"date": d, "sales": round(v, 2)} for d, v in sorted(daily_map.items())[-14:]] if is_owner else [],
            "purchase_vs_sales": [
                {"month": m, "sales": round(monthly_map.get(m, 0.0), 2), "purchases": round(purchase_monthly.get(m, 0.0), 2)}
                for m in all_months
            ]
            if is_owner
            else [],
            "top_medicines": [
                {"name": name, "units": qty} for name, qty in sorted(med_map.items(), key=lambda x: x[1], reverse=True)[:6]
            ],
            "top_retailers": [
                {"name": name, "sales": round(val, 2)} for name, val in sorted(retailer_map.items(), key=lambda x: x[1], reverse=True)[:6]
            ]
            if is_owner
            else [],
            "order_status_distribution": [{"status": st, "count": cnt} for st, cnt in status_map.items()],
        },
    }


@router.get("/reports/profitability")
def profitability_report(
    from_date: date | None = None,
    to_date: date | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner")),
):
    orders = db.scalars(select(Order).where(Order.status != "CANCELLED")).all()
    if from_date:
        orders = [o for o in orders if o.created_at.date() >= from_date]
    if to_date:
        orders = [o for o in orders if o.created_at.date() <= to_date]

    revenue = Decimal(0)
    tax_collected = Decimal(0)
    cogs = Decimal(0)
    by_source: dict[str, Decimal] = defaultdict(Decimal)

    for o in orders:
        revenue += o.subtotal
        tax_collected += o.tax_amount
        by_source[o.source] += o.total
        for line in o.lines:
            batch = db.get(Batch, line.batch_id)
            if batch:
                cogs += batch.purchase_rate * line.quantity

    collections = db.scalar(select(func.coalesce(func.sum(Payment.amount), 0))) or Decimal(0)
    gross_margin = revenue - cogs
    margin_pct = float((gross_margin / revenue * 100)) if revenue > 0 else 0.0
    return {
        "order_count": len(orders),
        "revenue_excl_gst": float(revenue),
        "gst_collected": float(tax_collected),
        "gross_billed_incl_gst": float(revenue + tax_collected),
        "cash_collections": float(collections),
        "cost_of_goods_sold": float(cogs),
        "gross_margin": float(gross_margin),
        "gross_margin_pct": round(margin_pct, 2),
        "by_source": [{"source": k, "total": float(v)} for k, v in by_source.items()],
    }


@router.get("/reports/export/{report_type}")
def export_report(
    report_type: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff")),
):
    wb = openpyxl.Workbook()
    ws = wb.active
    rt = report_type.lower()
    if rt == "orders":
        ws.title = "Orders"
        ws.append(["Order Number", "Retailer", "Source", "Status", "Subtotal", "GST", "Total", "Created At"])
        for o in db.scalars(select(Order).order_by(Order.created_at.desc())).all():
            ws.append([o.order_number, o.retailer.store_name if o.retailer else "", o.source, o.status, float(o.subtotal), float(o.tax_amount), float(o.total), o.created_at.isoformat()])
    elif rt == "inventory":
        ws.title = "Inventory"
        headers = ["Medicine", "Product Code", "Batch Number", "Expiry Date", "Available", "Reserved", "Wholesale Rate", "MRP", "Warehouse"]
        if user.role == "owner":
            headers.append("Purchase Rate")
        ws.append(headers)
        for b in db.scalars(select(Batch).order_by(Batch.expiry_date.asc())).all():
            row = [b.medicine.name, b.medicine.product_code, b.batch_number, b.expiry_date.isoformat(), b.available_quantity, b.reserved_quantity, float(b.wholesale_rate), float(b.mrp), b.warehouse]
            if user.role == "owner":
                row.append(float(b.purchase_rate))
            ws.append(row)
    elif rt == "payments":
        ws.title = "Payments"
        ws.append(["Payment No", "Retailer", "Amount", "Method", "Reference", "Received By", "Recorded At"])
        for p in db.scalars(select(Payment).order_by(Payment.recorded_at.desc())).all():
            ws.append([p.payment_number or f"PAY-{p.id:05}", p.retailer.store_name if p.retailer else "", float(p.amount), p.method, p.reference, p.received_by, p.recorded_at.isoformat()])
    else:
        raise HTTPException(400, "Unsupported report_type. Use orders, inventory, or payments.")

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=kpc-{rt}-report.xlsx"},
    )
