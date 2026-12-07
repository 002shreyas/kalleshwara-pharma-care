from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, require_roles
from app.models import Retailer, RetailerAddress, RetailerPrice, User
from app.schemas import RetailerAddressIn, RetailerIn, RetailerPriceIn, RetailerRejectIn, RetailerUpdateIn
from app.services.audit import create_notification, record_audit

router = APIRouter(tags=["retailers"])

ALLOWED_DOC_EXT = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}


@router.get("/retailers")
def list_retailers(
    status: str = "",
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "staff")),
):
    stmt = select(Retailer)
    if status.strip():
        stmt = stmt.where(Retailer.verification_status == status.strip().upper())
    rows = db.scalars(stmt.order_by(Retailer.store_name)).all()
    return [
        {
            "id": x.id,
            "store_name": x.store_name,
            "owner_name": x.owner_name,
            "phone": x.phone,
            "email": x.email,
            "city": x.city,
            "state": x.state,
            "gstin": x.gstin,
            "licence_number": x.licence_number,
            "licence_type": x.licence_type,
            "licence_valid_until": x.licence_valid_until.isoformat() if x.licence_valid_until else None,
            "has_licence_doc": bool(x.licence_doc_path),
            "verification_status": x.verification_status,
            "credit_limit": float(x.credit_limit),
            "active": x.active,
        }
        for x in rows
    ]


@router.get("/retailers/{retailer_id}")
def get_retailer(
    retailer_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "staff")),
):
    r = db.get(Retailer, retailer_id)
    if not r:
        raise HTTPException(404, "Retailer not found")
    return {
        "id": r.id,
        "store_name": r.store_name,
        "owner_name": r.owner_name,
        "phone": r.phone,
        "email": r.email,
        "address": r.address,
        "city": r.city,
        "state": r.state,
        "pincode": r.pincode,
        "gstin": r.gstin,
        "licence_number": r.licence_number,
        "licence_type": r.licence_type,
        "licence_authority": r.licence_authority,
        "licence_valid_until": r.licence_valid_until.isoformat() if r.licence_valid_until else None,
        "has_licence_doc": bool(r.licence_doc_path),
        "verification_status": r.verification_status,
        "rejection_reason": r.rejection_reason,
        "credit_limit": float(r.credit_limit),
        "active": r.active,
    }


@router.post("/retailers/register", status_code=201)
def register_retailer(payload: RetailerIn, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.scalar(select(Retailer.id).where(Retailer.email == email)):
        raise HTTPException(409, "A retailer with this email already exists")
    if payload.password and db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists")
    data = payload.model_dump(exclude={"password"})
    data["email"] = email
    item = Retailer(**data)
    db.add(item)
    db.flush()
    if payload.password:
        db.add(
            User(
                email=email,
                full_name=payload.owner_name or payload.store_name,
                phone=payload.phone,
                password_hash=hash_password(payload.password),
                role="retailer",
                retailer_id=item.id,
                active=True,
            )
        )
    if payload.address:
        db.add(
            RetailerAddress(
                retailer_id=item.id,
                label="Primary Store",
                address=payload.address,
                city=payload.city,
                state=payload.state,
                pincode=payload.pincode,
                is_default=True,
            )
        )
    create_notification(
        db,
        role_target="owner",
        category="RETAILER_REGISTRATION",
        title="New retailer registration",
        message=f"{item.store_name} ({item.licence_number}) submitted for licence verification.",
    )
    record_audit(db, user=None, action="RETAILER_REGISTERED", entity_type="retailer", entity_id=item.id, details=item.store_name)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "store_name": item.store_name, "verification_status": item.verification_status}


@router.post("/retailers/{retailer_id}/licence-upload")
async def upload_licence_doc(
    retailer_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    r = db.get(Retailer, retailer_id)
    if not r:
        raise HTTPException(404, "Retailer not found")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_DOC_EXT:
        raise HTTPException(400, f"Unsupported file type. Allowed: {', '.join(sorted(ALLOWED_DOC_EXT))}")
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(400, "File size exceeds 5 MB limit")
    dest_dir = Path(settings.upload_dir) / "licences"
    dest_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"retailer_{r.id}_{uuid4().hex}{ext}"
    dest = dest_dir / safe_name
    dest.write_bytes(content)
    r.licence_doc_path = str(dest)
    db.commit()
    return {"uploaded": True, "filename": file.filename}


@router.get("/retailers/{retailer_id}/licence-doc")
def download_licence_doc(
    retailer_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("owner", "staff", "retailer")),
):
    if user.role == "retailer" and user.retailer_id != retailer_id:
        raise HTTPException(403, "Cannot access another retailer's licence document")
    r = db.get(Retailer, retailer_id)
    if not r or not r.licence_doc_path or not Path(r.licence_doc_path).exists():
        raise HTTPException(404, "Licence document not found")
    return FileResponse(r.licence_doc_path)


@router.post("/retailers/{retailer_id}/approve")
def approve_retailer(
    retailer_id: int,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    retailer = db.get(Retailer, retailer_id)
    if not retailer:
        raise HTTPException(404, "Retailer not found")
    retailer.verification_status = "APPROVED"
    retailer.rejection_reason = ""
    create_notification(
        db,
        role_target="retailer",
        category="RETAILER_APPROVED",
        title="Store licence approved",
        message=f"{retailer.store_name} has been verified and approved for wholesale ordering.",
    )
    record_audit(db, user=owner, action="RETAILER_APPROVED", entity_type="retailer", entity_id=retailer.id, details=retailer.store_name)
    db.commit()
    return {"id": retailer.id, "verification_status": retailer.verification_status}


@router.post("/retailers/{retailer_id}/reject")
def reject_retailer(
    retailer_id: int,
    payload: RetailerRejectIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    retailer = db.get(Retailer, retailer_id)
    if not retailer:
        raise HTTPException(404, "Retailer not found")
    retailer.verification_status = "REJECTED"
    retailer.rejection_reason = payload.reason.strip()
    record_audit(db, user=owner, action="RETAILER_REJECTED", entity_type="retailer", entity_id=retailer.id, details=payload.reason)
    db.commit()
    return {"id": retailer.id, "verification_status": retailer.verification_status}


@router.patch("/retailers/{retailer_id}")
def update_retailer(
    retailer_id: int,
    payload: RetailerUpdateIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    r = db.get(Retailer, retailer_id)
    if not r:
        raise HTTPException(404, "Retailer not found")
    data = payload.model_dump(exclude_unset=True)
    if "credit_limit" in data and data["credit_limit"] != r.credit_limit:
        record_audit(
            db,
            user=owner,
            action="CREDIT_LIMIT_CHANGED",
            entity_type="retailer",
            entity_id=r.id,
            details=f"{r.credit_limit} -> {data['credit_limit']}",
        )
    for k, v in data.items():
        setattr(r, k, v)
    db.commit()
    return {"id": r.id, "store_name": r.store_name, "active": r.active, "credit_limit": float(r.credit_limit)}


@router.get("/retailers/{retailer_id}/pricing")
def list_retailer_pricing(
    retailer_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner")),
):
    rows = db.scalars(select(RetailerPrice).where(RetailerPrice.retailer_id == retailer_id, RetailerPrice.active.is_(True))).all()
    return [
        {
            "id": p.id,
            "medicine_id": p.medicine_id,
            "custom_price": float(p.custom_price),
            "discount_percent": float(p.discount_percent),
            "min_qty": p.min_qty,
            "valid_until": p.valid_until.isoformat() if p.valid_until else None,
        }
        for p in rows
    ]


@router.post("/retailers/{retailer_id}/pricing", status_code=201)
def set_retailer_pricing(
    retailer_id: int,
    payload: RetailerPriceIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    if not db.get(Retailer, retailer_id):
        raise HTTPException(404, "Retailer not found")
    existing = db.scalars(
        select(RetailerPrice).where(
            RetailerPrice.retailer_id == retailer_id,
            RetailerPrice.medicine_id == payload.medicine_id,
            RetailerPrice.active.is_(True),
        )
    ).all()
    for e in existing:
        e.active = False
    rec = RetailerPrice(retailer_id=retailer_id, **payload.model_dump())
    db.add(rec)
    db.flush()
    record_audit(
        db,
        user=owner,
        action="RETAILER_PRICE_SET",
        entity_type="retailer_price",
        entity_id=rec.id,
        details=f"retailer={retailer_id}, medicine={payload.medicine_id}, price={payload.custom_price}",
    )
    db.commit()
    return {"id": rec.id, "custom_price": float(rec.custom_price)}


@router.get("/retailer-portal/profile")
def retailer_own_profile(
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("retailer")),
):
    r = db.get(Retailer, user.retailer_id)
    if not r:
        raise HTTPException(404, "Retailer profile not found")
    addresses = db.scalars(select(RetailerAddress).where(RetailerAddress.retailer_id == r.id)).all()
    return {
        "id": r.id,
        "store_name": r.store_name,
        "owner_name": r.owner_name,
        "phone": r.phone,
        "email": r.email,
        "address": r.address,
        "city": r.city,
        "state": r.state,
        "pincode": r.pincode,
        "gstin": r.gstin,
        "licence_number": r.licence_number,
        "licence_type": r.licence_type,
        "licence_valid_until": r.licence_valid_until.isoformat() if r.licence_valid_until else None,
        "verification_status": r.verification_status,
        "credit_limit": float(r.credit_limit),
        "addresses": [
            {"id": a.id, "label": a.label, "address": a.address, "city": a.city, "state": a.state, "pincode": a.pincode, "is_default": a.is_default}
            for a in addresses
        ],
    }


@router.post("/retailer-portal/addresses", status_code=201)
def add_retailer_address(
    payload: RetailerAddressIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("retailer")),
):
    if payload.is_default:
        for a in db.scalars(select(RetailerAddress).where(RetailerAddress.retailer_id == user.retailer_id)).all():
            a.is_default = False
    addr = RetailerAddress(retailer_id=user.retailer_id, **payload.model_dump())
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return {"id": addr.id, "label": addr.label, "address": addr.address}
