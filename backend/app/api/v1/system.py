from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models import AuditLog, Notification, SystemSetting, User
from app.schemas import SettingsUpdateIn
from app.services.audit import record_audit

router = APIRouter(tags=["system"])


@router.get("/health")
def health():
    return {"status": "ok", "service": "kalleshwara-pharma-care"}


@router.get("/notifications")
def list_notifications(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Notification).where(
        or_(Notification.user_id == user.id, Notification.role_target == user.role)
    ).order_by(Notification.created_at.desc()).limit(30)
    rows = db.scalars(stmt).all()
    return [
        {
            "id": n.id,
            "category": n.category,
            "title": n.title,
            "message": n.message,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    n = db.get(Notification, notification_id)
    if n and (n.user_id == user.id or n.role_target == user.role):
        n.is_read = True
        db.commit()
    return {"ok": True}


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner")),
):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)).all()
    return [
        {
            "id": a.id,
            "user_email": a.user_email,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "details": a.details,
            "ip_address": a.ip_address,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.get("/settings")
def get_settings(db: Session = Depends(get_db), _: User = Depends(require_roles("owner"))):
    rows = db.scalars(select(SystemSetting)).all()
    defaults = {
        "business_name": "Kalleshwara Pharma Care",
        "business_gstin": "",
        "business_dl_number": "",
        "business_address": "",
        "min_shelf_life_days": "30",
        "whatsapp_business_enabled": "false",
        "billing_adapter_mode": "MANUAL_RECONCILIATION",
    }
    for r in rows:
        defaults[r.key] = r.value
    return defaults


@router.put("/settings")
def update_settings(
    payload: SettingsUpdateIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    for key, val in payload.settings.items():
        rec = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
        if rec:
            rec.value = str(val)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            db.add(SystemSetting(key=key, value=str(val)))
    record_audit(db, user=owner, action="SETTINGS_UPDATED", entity_type="system_settings", details=", ".join(payload.settings.keys()))
    db.commit()
    return {"updated": True}
