from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.services.slot_service import generate_slots

router = APIRouter(prefix="/slots", tags=["Slots"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.post("/generate/{hall_id}")
def generate_hall_slots(hall_id: str, db: Session = Depends(get_db)):
    generate_slots(db, hall_id)
    return {"message": "Slots generated successfully"}
