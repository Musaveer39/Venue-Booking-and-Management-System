from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from uuid import UUID
import uuid
from typing import Optional

from app.routers.security import hash_password  # ✅ FIXED IMPORT
from app.database import SessionLocal
from app.models import City, Owner, Hall

router = APIRouter(prefix="/admin", tags=["Admin"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ==========================
# SCHEMAS
# ==========================

class CityCreate(BaseModel):
    name: str
    state: str


class OwnerCreate(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    login_id: str
    password: str
    city_id: UUID


class OwnerUpdate(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    city_id: UUID
    is_active: bool
    password: Optional[str] = None


class HallCreate(BaseModel):
    owner_id: UUID
    name: str
    city_id: UUID
    address: str
    capacity: int
    pricing_model: str  # RENT / PER_PERSON
    price_half_day: int | None = None
    price_full_day: int | None = None
    price_per_person_veg: int | None = None
    price_per_person_nonveg: int | None = None


# ==========================
# CITY
# ==========================

@router.post("/cities")
def add_city(data: CityCreate, db: Session = Depends(get_db)):
    city = City(name=data.name, state=data.state)
    db.add(city)
    db.commit()
    db.refresh(city)
    return city


@router.get("/cities")
def list_cities(db: Session = Depends(get_db)):
    return db.query(City).all()


# ==========================
# OWNER
# ==========================

@router.post("/owners")
def add_owner(data: OwnerCreate, db: Session = Depends(get_db)):
    # ✅ Prevent duplicate login_id
    existing = db.query(Owner).filter(Owner.login_id == data.login_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Login ID already exists")

    owner = Owner(
        id=uuid.uuid4(),
        full_name=data.full_name,
        email=data.email,
        phone=data.phone,
        login_id=data.login_id,
        password_hash=hash_password(data.password),  # ✅ ALWAYS HASHED
        city_id=data.city_id,
        is_active=True,
    )

    db.add(owner)
    db.commit()
    db.refresh(owner)
    return owner


@router.get("/owners")
def list_owners(db: Session = Depends(get_db)):
    return db.query(Owner).all()


@router.put("/owners/{owner_id}")
def update_owner(owner_id: UUID, data: OwnerUpdate, db: Session = Depends(get_db)):
    owner = db.query(Owner).filter(Owner.id == owner_id).first()
    if not owner:
        raise HTTPException(status_code=404, detail="Owner not found")

    owner.full_name = data.full_name
    owner.email = data.email
    owner.phone = data.phone
    owner.city_id = data.city_id
    owner.is_active = data.is_active

    # ✅ Update password only if provided
    if data.password is not None and data.password.strip() != "":
        owner.password_hash = hash_password(data.password)  # ✅ HASHED

    db.commit()
    return {"success": True}


# ==========================
# HALL
# ==========================

@router.post("/halls")
def add_hall(data: HallCreate, db: Session = Depends(get_db)):
    hall = Hall(
        id=uuid.uuid4(),  # ✅ ADD THIS if Hall.id is UUID PK
        owner_id=data.owner_id,
        name=data.name,
        city_id=data.city_id,
        address=data.address,
        capacity=data.capacity,
        pricing_model=data.pricing_model,
        price_half_day=data.price_half_day,
        price_full_day=data.price_full_day,
        price_per_person_veg=data.price_per_person_veg,
        price_per_person_nonveg=data.price_per_person_nonveg,
        is_approved=False,
    )

    db.add(hall)
    db.commit()
    db.refresh(hall)
    return hall


@router.get("/halls")
def list_halls(db: Session = Depends(get_db)):
    rows = (
        db.query(Hall, Owner.full_name)
        .join(Owner, Hall.owner_id == Owner.id)
        .order_by(Hall.name)
        .all()
    )

    return [
        {
            "id": str(h.id),
            "owner_id": str(h.owner_id),
            "owner_name": owner_name,
            "name": h.name,
            "city_id": str(h.city_id) if h.city_id else None,
            "address": h.address,
            "capacity": h.capacity,
            "pricing_model": h.pricing_model,
            "price_half_day": h.price_half_day,
            "price_full_day": h.price_full_day,
            "price_per_person_veg": h.price_per_person_veg,
            "price_per_person_nonveg": h.price_per_person_nonveg,
            "is_approved": h.is_approved,
        }
        for (h, owner_name) in rows
    ]


@router.patch("/halls/{hall_id}/approve")
def approve_hall(hall_id: UUID, approved: bool, db: Session = Depends(get_db)):
    hall = db.query(Hall).filter(Hall.id == hall_id).first()
    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")

    hall.is_approved = approved
    db.commit()

    return {"success": True, "hall_id": str(hall_id), "approved": approved}
