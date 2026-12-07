import json
import secrets
from datetime import datetime, timedelta, timezone
import pyotp
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.auth_schemas import (
    ForgotPasswordIn,
    LoginIn,
    MfaVerifyIn,
    ResetPasswordIn,
    StaffCreateIn,
    StaffUpdateIn,
)
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    DEFAULT_STAFF_PERMISSIONS,
    create_session,
    get_current_user,
    hash_password,
    parse_permissions,
    require_roles,
    set_session_cookie,
    token_digest,
    verify_password,
)
from app.models import PasswordResetToken, Retailer, User, UserSession
from app.services.audit import record_audit

router = APIRouter(tags=["auth"])


def _user_payload(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "retailer_id": user.retailer_id,
        "permissions": parse_permissions(user),
        "mfa_enabled": user.mfa_enabled,
    }


@router.post("/auth/login")
def login(payload: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Email or password is incorrect")
    if not user.active:
        raise HTTPException(403, "Account is inactive")
    if user.role == "retailer":
        retailer = db.get(Retailer, user.retailer_id) if user.retailer_id else None
        if not retailer or not retailer.active or retailer.verification_status != "APPROVED":
            raise HTTPException(403, "Retailer account is awaiting approval")
        if retailer.licence_valid_until and retailer.licence_valid_until < datetime.now(timezone.utc).date():
            raise HTTPException(403, "Retailer licence has expired")
    if user.mfa_enabled and user.mfa_secret:
        if not payload.mfa_code:
            raise HTTPException(401, "MFA_REQUIRED")
        totp = pyotp.TOTP(user.mfa_secret)
        if not totp.verify(payload.mfa_code.strip(), valid_window=1):
            raise HTTPException(401, "Invalid MFA verification code")
    token, _ = create_session(db, user)
    set_session_cookie(response, token)
    record_audit(
        db,
        user=user,
        action="LOGIN",
        entity_type="user",
        entity_id=user.id,
        ip_address=request.client.host if request.client else "",
    )
    db.commit()
    return _user_payload(user)


@router.post("/auth/logout", status_code=204)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    token = request.cookies.get("kpc_session")
    if token:
        session = db.scalar(select(UserSession).where(UserSession.token_digest == token_digest(token)))
        if session:
            db.delete(session)
    record_audit(db, user=user, action="LOGOUT", entity_type="user", entity_id=user.id)
    db.commit()
    response.delete_cookie(
        "kpc_session",
        path="/api/v1",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


@router.get("/auth/me")
def who_am_i(user: User = Depends(get_current_user)):
    return _user_payload(user)


@router.post("/auth/forgot-password")
def forgot_password(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    reset_token = None
    if user and user.active:
        raw_token = secrets.token_urlsafe(32)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_digest=token_digest(raw_token),
                expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
            )
        )
        record_audit(db, user=user, action="PASSWORD_RESET_REQUESTED", entity_type="user", entity_id=user.id)
        db.commit()
        if settings.app_env == "development":
            reset_token = raw_token
    res = {"message": "If an account exists for that email, password reset instructions have been issued."}
    if reset_token:
        res["dev_reset_token"] = reset_token
    return res


@router.post("/auth/reset-password")
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    rec = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_digest == token_digest(payload.token.strip()))
    )
    if not rec or rec.used_at is not None:
        raise HTTPException(400, "Reset token is invalid or already used")
    expires_at = rec.expires_at if rec.expires_at.tzinfo else rec.expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        raise HTTPException(400, "Reset token has expired")
    user = db.get(User, rec.user_id)
    if not user:
        raise HTTPException(404, "User not found")
    user.password_hash = hash_password(payload.new_password)
    rec.used_at = datetime.now(timezone.utc)
    # Invalidate existing sessions on password reset
    for s in db.scalars(select(UserSession).where(UserSession.user_id == user.id)).all():
        db.delete(s)
    record_audit(db, user=user, action="PASSWORD_RESET_COMPLETED", entity_type="user", entity_id=user.id)
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/auth/mfa/setup")
def mfa_setup(db: Session = Depends(get_db), user: User = Depends(require_roles("owner"))):
    secret = pyotp.random_base32()
    user.mfa_secret = secret
    user.mfa_enabled = False
    db.commit()
    uri = pyotp.TOTP(secret).provisioning_uri(name=user.email, issuer_name="Kalleshwara Pharma Care")
    return {"secret": secret, "provisioning_uri": uri}


@router.post("/auth/mfa/verify")
def mfa_verify(payload: MfaVerifyIn, db: Session = Depends(get_db), user: User = Depends(require_roles("owner"))):
    if not user.mfa_secret:
        raise HTTPException(400, "MFA setup has not been initiated")
    if not pyotp.TOTP(user.mfa_secret).verify(payload.code.strip(), valid_window=1):
        raise HTTPException(400, "Invalid TOTP code")
    user.mfa_enabled = True
    record_audit(db, user=user, action="MFA_ENABLED", entity_type="user", entity_id=user.id)
    db.commit()
    return {"mfa_enabled": True}


@router.post("/auth/mfa/disable")
def mfa_disable(payload: MfaVerifyIn, db: Session = Depends(get_db), user: User = Depends(require_roles("owner"))):
    if not user.mfa_enabled or not user.mfa_secret:
        raise HTTPException(400, "MFA is not enabled")
    if not pyotp.TOTP(user.mfa_secret).verify(payload.code.strip(), valid_window=1):
        raise HTTPException(400, "Invalid TOTP code")
    user.mfa_enabled = False
    user.mfa_secret = None
    record_audit(db, user=user, action="MFA_DISABLED", entity_type="user", entity_id=user.id)
    db.commit()
    return {"mfa_enabled": False}


@router.get("/staff")
def list_staff(db: Session = Depends(get_db), _: User = Depends(require_roles("owner"))):
    rows = db.scalars(select(User).where(User.role == "staff").order_by(User.email)).all()
    return {
        "available_permissions": DEFAULT_STAFF_PERMISSIONS,
        "items": [
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "phone": u.phone,
                "active": u.active,
                "permissions": parse_permissions(u),
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in rows
        ],
    }


@router.post("/staff", status_code=201)
def create_staff(
    payload: StaffCreateIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    email = payload.email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists")
    perms = payload.permissions or list(DEFAULT_STAFF_PERMISSIONS)
    staff = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role="staff",
        permissions_json=json.dumps(perms),
        active=True,
    )
    db.add(staff)
    db.flush()
    record_audit(
        db,
        user=owner,
        action="STAFF_CREATED",
        entity_type="user",
        entity_id=staff.id,
        details=f"email={email}, permissions={perms}",
    )
    db.commit()
    return {"id": staff.id, "email": staff.email, "full_name": staff.full_name, "permissions": perms}


@router.patch("/staff/{staff_id}")
def update_staff(
    staff_id: int,
    payload: StaffUpdateIn,
    db: Session = Depends(get_db),
    owner: User = Depends(require_roles("owner")),
):
    staff = db.get(User, staff_id)
    if not staff or staff.role != "staff":
        raise HTTPException(404, "Staff member not found")
    if payload.full_name is not None:
        staff.full_name = payload.full_name.strip()
    if payload.phone is not None:
        staff.phone = payload.phone.strip()
    if payload.active is not None:
        staff.active = payload.active
    if payload.permissions is not None:
        staff.permissions_json = json.dumps(payload.permissions)
    record_audit(
        db,
        user=owner,
        action="STAFF_UPDATED",
        entity_type="user",
        entity_id=staff.id,
        details=f"active={staff.active}, permissions={staff.permissions_json}",
    )
    db.commit()
    return {"id": staff.id, "email": staff.email, "active": staff.active, "permissions": parse_permissions(staff)}
