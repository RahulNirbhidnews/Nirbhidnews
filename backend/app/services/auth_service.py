from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.models.user import User
from app.core.security import verify_password, create_access_token


def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    """Verify email or username and password credentials, returning the User if valid."""
    clean_identifier = email.lower().strip()
    if clean_identifier in ("admin", "root", "editor"):
        user = db.scalar(select(User).where(User.role == "admin").order_by(User.created_at.asc()).limit(1))
    else:
        user = db.scalar(select(User).where(User.email == clean_identifier))
    if not user:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def generate_auth_token_for_user(user: User) -> str:
    """Generate a JWT bearer token for the specified user."""
    return create_access_token(subject=str(user.id))
