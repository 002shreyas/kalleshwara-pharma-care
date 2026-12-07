from sqlalchemy.orm import Session
from app.models import AuditLog, Notification, User


def record_audit(
    db: Session,
    *,
    user: User | None,
    action: str,
    entity_type: str,
    entity_id: str | int = "",
    details: str = "",
    ip_address: str = "",
) -> None:
    db.add(
        AuditLog(
            user_id=user.id if user else None,
            user_email=user.email if user else "system",
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            details=details,
            ip_address=ip_address,
        )
    )


def create_notification(
    db: Session,
    *,
    category: str,
    title: str,
    message: str,
    role_target: str | None = None,
    user_id: int | None = None,
) -> None:
    db.add(
        Notification(
            user_id=user_id,
            role_target=role_target,
            category=category,
            title=title,
            message=message,
        )
    )
