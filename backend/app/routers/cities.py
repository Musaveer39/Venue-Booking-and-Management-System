from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import City

router = APIRouter(prefix="/cities", tags=["Cities"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.get("/")
def list_cities(db: Session = Depends(get_db)):
    return db.query(City).all()
