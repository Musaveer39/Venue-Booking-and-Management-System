from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import date, timedelta
from uuid import UUID
from typing import Optional, List

from app.database import SessionLocal

router = APIRouter(prefix="/availability", tags=["Availability"])

def getdb():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.get("/space/{space_id}")
def get_space_availability(
    space_id: UUID,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(getdb)
):
    """Get availability for a single space"""
    
    if not start_date:
        start_date = date.today()
    if not end_date:
        end_date = start_date + timedelta(days=365)
    
    # Get all bookings for this space
    bookings = db.execute(
        text("""
            SELECT date, slot_type 
            FROM bookings 
            WHERE :space_id = ANY(space_ids) 
            AND date BETWEEN :start_date AND :end_date
            ORDER BY date
        """),
        {"space_id": space_id, "start_date": start_date, "end_date": end_date}
    ).fetchall()
    
    # Group by date
    availability = {}
    current_date = start_date
    while current_date <= end_date:
        date_str = str(current_date)
        day_bookings = [b for b in bookings if b.date == current_date]
        
        afternoon_booked = any(b.slot_type in ["AFTERNOON", "FULL_DAY"] for b in day_bookings)
        evening_booked = any(b.slot_type in ["EVENING", "FULL_DAY"] for b in day_bookings)
        
        if any(b.slot_type == "FULL_DAY" for b in day_bookings):
            status = "FULLY_BOOKED"
        elif afternoon_booked and evening_booked:
            status = "FULLY_BOOKED"
        elif afternoon_booked or evening_booked:
            status = "PARTIALLY_AVAILABLE"
        else:
            status = "AVAILABLE"
        
        availability[date_str] = {
            "status": status,
            "afternoon": not afternoon_booked,
            "evening": not evening_booked,
            "full_day": len(day_bookings) == 0
        }
        
        current_date += timedelta(days=1)
    
    return {
        "space_id": space_id,
        "availability": availability
    }

@router.post("/spaces/bulk")
def get_spaces_bulk_availability(
    space_ids: List[UUID],
    date: date,
    db: Session = Depends(getdb)
):
    """Check availability for multiple spaces on a specific date"""
    
    results = []
    for space_id in space_ids:
        # Get bookings for this space on this date
        bookings = db.execute(
            text("""
                SELECT slot_type 
                FROM bookings 
                WHERE :space_id = ANY(space_ids) 
                AND date = :date
            """),
            {"space_id": space_id, "date": date}
        ).fetchall()
        
        afternoon_booked = any(b.slot_type in ["AFTERNOON", "FULL_DAY"] for b in bookings)
        evening_booked = any(b.slot_type in ["EVENING", "FULL_DAY"] for b in bookings)
        
        results.append({
            "space_id": space_id,
            "afternoon": not afternoon_booked,
            "evening": not evening_booked,
            "full_day": len(bookings) == 0
        })
    
    return {
        "date": str(date),
        "spaces": results
    }

@router.get("/hall/{hall_id}")
def get_hall_availability(
    hall_id: UUID,
    date: date,
    db: Session = Depends(getdb)
):
    """Get availability for all spaces in a hall on a specific date"""
    
    # Get all spaces in this hall
    spaces = db.execute(
        text("SELECT id FROM spaces WHERE hall_id = :hall_id"),
        {"hall_id": hall_id}
    ).fetchall()
    
    results = []
    for space in spaces:
        # Check availability for this space
        bookings = db.execute(
            text("""
                SELECT slot_type 
                FROM bookings 
                WHERE :space_id = ANY(space_ids) 
                AND date = :date
            """),
            {"space_id": space.id, "date": date}
        ).fetchall()
        
        afternoon_booked = any(b.slot_type in ["AFTERNOON", "FULL_DAY"] for b in bookings)
        evening_booked = any(b.slot_type in ["EVENING", "FULL_DAY"] for b in bookings)
        
        results.append({
            "space_id": space.id,
            "afternoon": not afternoon_booked,
            "evening": not evening_booked,
            "full_day": len(bookings) == 0
        })
    
    return {
        "hall_id": hall_id,
        "date": str(date),
        "spaces": results
    }