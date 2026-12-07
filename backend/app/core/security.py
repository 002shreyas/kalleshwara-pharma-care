import hashlib
import hmac
import json
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.models import Retailer, User, UserSession

DEFAULT_STAFF_PERMISSIONS = [
    "receive_stock",
    "add_purchase",
    "manage_suppliers",
    "create_order",
    "process_order",
    "pack_dispatch",
    "record_payment",
    "view_retailers",
]


def parse_permissions(user: User) -> list[str]:
    if user.role == "owner":
        return ["*"]
    try:
        perms = json.loads(user.permissions_json or "[]")
        return perms if isinstance(perms, list) and perms else list(DEFAULT_STAFF_PERMISSIONS if user.role == "staff" else [])
    except json.JSONDecodeError:
        return list(DEFAULT_STAFF_PERMISSIONS if user.role == "staff" else [])


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)
    return f"pbkdf2_sha256$600000${salt.hex()}${digest.hex()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, rounds, salt_hex, digest_hex = encoded.split("$")
        if scheme != "pbkdf2_sha256":
            return False
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), int(rounds)).hex()
        return hmac.compare_digest(candidate, digest_hex)
    except (ValueError, TypeError):
        return False


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: Session, user: User) -> tuple[str, datetime]:
    token = secrets.token_urlsafe(48)
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.session_ttl_hours)
    db.add(UserSession(user_id=user.id, token_digest=token_digest(token), expires_at=expires))
    db.commit()
    return token, expires


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get("kpc_session")
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    session = db.scalar(select(UserSession).where(UserSession.token_digest == token_digest(token)))
    expires_at = (
        session.expires_at
        if session and session.expires_at.tzinfo
        else (session.expires_at.replace(tzinfo=timezone.utc) if session else None)
    )
    if not session or expires_at <= datetime.now(timezone.utc):
        if session:
            db.delete(session)
            db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired or invalid")
    if not session.user.active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")
    if session.user.role == "retailer":
        retailer = db.get(Retailer, session.user.retailer_id) if session.user.retailer_id else None
        if not retailer or not retailer.active or retailer.verification_status != "APPROVED":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Retailer account is not approved")
        if retailer.licence_valid_until and retailer.licence_valid_until < datetime.now(timezone.utc).date():
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Retailer licence has expired")
    return session.user


def require_roles(*roles: str):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permission")
        return user

    return dependency


def require_permission(permission: str):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role == "owner":
            return user
        if user.role != "staff":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permission")
        perms = parse_permissions(user)
        if "*" not in perms and permission not in perms:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Missing permission: {permission}")
        return user

    return dependency


def set_session_cookie(response, token: str):
    response.set_cookie(
        "kpc_session",
        token,
        max_age=settings.session_ttl_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/api/v1",
    )
