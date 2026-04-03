from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from uuid import UUID
import uuid
from datetime import datetime

from app.database import SessionLocal
from app.models import User
from .security import hash_password

router = APIRouter(prefix="/users", tags=["Users"])


# ---------------- DB ----------------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ---------------- Schemas ----------------
class FindOrCreateUserRequest(BaseModel):
    name: str
    email: EmailStr | None = None
    phone: str | None = None
    password: str | None = None  # ✅ optional (admin / owner / future use)


class FindUserRequest(BaseModel):
    email: EmailStr | None = None
    phone: str | None = None


# ---------------- Find or Create ----------------
@router.post("/find-or-create")
def find_or_create_user(
    data: FindOrCreateUserRequest,
    db: Session = Depends(get_db)
):
    if not data.email and not data.phone:
        raise HTTPException(status_code=400, detail="Email or phone is required")

    # ✅ find existing user
    user = None
    if data.email:
        user = db.query(User).filter(User.email == data.email).first()
    if not user and data.phone:
        user = db.query(User).filter(User.phone == data.phone).first()

    # ✅ if exists, return (DO NOT overwrite password)
    if user:
        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "is_new": False
        }

    # ✅ password handling
    if data.password:
        password_hash = hash_password(data.password)
    else:
        # OTP-only users → random strong placeholder hash
        password_hash = hash_password(uuid.uuid4().hex)

    # ✅ create new user
    new_user = User(
        id=uuid.uuid4(),
        name=data.name,
        email=data.email,
        phone=data.phone,
        password_hash=password_hash,
        role="USER",
        is_active=True,
        created_at=datetime.utcnow()
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "id": new_user.id,
        "name": new_user.name,
        "email": new_user.email,
        "phone": new_user.phone,
        "is_new": True
    }


# ---------------- Find Only ----------------
@router.post("/find")
def find_user(
    data: FindUserRequest,
    db: Session = Depends(get_db)
):
    if not data.email and not data.phone:
        raise HTTPException(status_code=400, detail="Email or phone is required")

    user = None
    if data.email:
        user = db.query(User).filter(User.email == data.email).first()
    if not user and data.phone:
        user = db.query(User).filter(User.phone == data.phone).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone
    }
