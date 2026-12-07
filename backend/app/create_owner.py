"""Interactively create the first owner account. Never use a shared default password."""
from getpass import getpass
from sqlalchemy import select
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import User


def main():
    email = input("Owner email: ").strip().lower()
    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        raise SystemExit("Enter a valid email address.")
    password = getpass("Owner password (12+ characters): ")
    if len(password) < 12:
        raise SystemExit("Password must be at least 12 characters.")
    with SessionLocal() as db:
        if db.scalar(select(User.id).where(User.role == "owner")):
            raise SystemExit("An owner account already exists.")
        if db.scalar(select(User.id).where(User.email == email)):
            raise SystemExit("That email is already in use.")
        db.add(User(email=email, password_hash=hash_password(password), role="owner"))
        db.commit()
    print("Owner account created.")


if __name__ == "__main__":
    main()
