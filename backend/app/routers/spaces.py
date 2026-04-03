from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Space

router = APIRouter(prefix="/spaces", tags=["Spaces"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# =========================================================
# SPACES OF A HALL
# =========================================================

@router.get("/hall/{hall_id}")
def get_spaces_for_hall(hall_id: str, db: Session = Depends(get_db)):

    spaces = (
        db.query(Space)
        .filter(Space.hall_id == hall_id)
        .all()
    )

    return [
        {
            "id": str(s.id),
            "name": s.name,
            "capacity": s.capacity,
            "pricing_model": s.pricing_model,
            "price_half_day": s.price_half_day,
            "price_full_day": s.price_full_day,
            "price_per_person_veg": s.price_per_person_veg,
            "price_per_person_nonveg": s.price_per_person_nonveg,
            "booking_amount": s.booking_amount or 0,  # Add this line
            "description": s.description,
            "area_sqft": s.area_sqft,
            "is_available": s.is_available,
        }
        for s in spaces
    ]