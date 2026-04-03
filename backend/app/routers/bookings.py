from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text, and_, or_
from pydantic import BaseModel, Field
from datetime import date, datetime, timedelta
from uuid import UUID
from typing import List, Optional, Any

from app.database import SessionLocal
from app.models import Booking, Space, User
from app.routers.auth import get_current_user, get_required_current_user

router = APIRouter(prefix="/bookings", tags=["Bookings"])

# =========================================================
# PYDANTIC MODELS
# =========================================================

class SpaceBookingDetail(BaseModel):
    space_id: UUID
    guest_count: Optional[int] = None
    food_type: Optional[str] = None  # VEG | NON_VEG

class MultiSpaceBookingRequest(BaseModel):
    user_id: Optional[UUID] = None
    date: date
    slot_type: str  # AFTERNOON | EVENING | FULL_DAY
    spaces: List[SpaceBookingDetail]
    booked_by_owner: bool = False
    discount_amount: Optional[int] = 0
    advance_amount: Optional[int] = 0
    payment_method: Optional[str] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True

class TempLockRequest(BaseModel):
    user_id: UUID
    date: date
    slot_type: str
    spaces: List[SpaceBookingDetail]
    expiry_minutes: int = 15

    class Config:
        from_attributes = True

class TempLockResponse(BaseModel):
    success: bool
    lock_id: UUID
    expires_at: str
    message: str


class SpaceBookingResponse(BaseModel):
    id: UUID
    name: str
    capacity: Optional[int] = None
    pricing_model: Optional[str] = None
    guest_count: Optional[int] = None
    food_type: Optional[str] = None
    hall: Optional[dict] = None
    
    class Config:
        from_attributes = True

class BookingResponse(BaseModel):
    id: UUID
    user: Optional[dict] = None
    date: str
    slot_type: str
    total_amount: int
    discount_amount: Optional[int] = 0
    advance_amount: Optional[int] = 0
    amount_paid: Optional[int] = 0
    payment_method: Optional[str] = None
    notes: Optional[str] = None
    created_at: Optional[str] = None
    spaces: List[SpaceBookingResponse]
    spaces_count: int
    
    class Config:
        from_attributes = True

class MultiBookingResponse(BaseModel):
    success: bool
    booking_id: UUID
    total_amount: int
    discount_amount: int
    advance_amount: int
    amount_paid: int
    spaces_count: int
    spaces: List[dict]
    date: str
    slot_type: str
    redirect_url: str
    
    class Config:
        from_attributes = True

# =========================================================
# DB DEPENDENCY
# =========================================================

def getdb():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# =========================================================
# HELPER FUNCTIONS WITH LOCK AWARENESS
# =========================================================

def check_slot_availability(db: Session, space_id: UUID, check_date: date, slot_type: str) -> bool:
    """Check if a slot is available for a specific space, excluding expired locks"""
    
    # Check if space has any booking on this date for this slot (excluding expired locks)
    existing = db.execute(
        text("""
            SELECT id FROM bookings 
            WHERE :space_id = ANY(space_ids) 
            AND date = :date 
            AND slot_type = :slot_type
            AND (is_temp_lock = FALSE OR lock_expiry < NOW())
        """),
        {"space_id": space_id, "date": check_date, "slot_type": slot_type}
    ).first()
    
    if existing:
        print(f"Space {space_id} has existing booking for {slot_type} on {check_date}")
        return False
    
    # Check for FULL_DAY conflicts
    if slot_type != "FULL_DAY":
        full_day_exists = db.execute(
            text("""
                SELECT id FROM bookings 
                WHERE :space_id = ANY(space_ids) 
                AND date = :date 
                AND slot_type = 'FULL_DAY'
                AND (is_temp_lock = FALSE OR lock_expiry < NOW())
            """),
            {"space_id": space_id, "date": check_date}
        ).first()
        if full_day_exists:
            print(f"Space {space_id} has FULL_DAY booking on {check_date}")
            return False
    else:
        # If booking FULL_DAY, check if any slot exists for this space on this date
        any_slot_exists = db.execute(
            text("""
                SELECT id FROM bookings 
                WHERE :space_id = ANY(space_ids) 
                AND date = :date
                AND (is_temp_lock = FALSE OR lock_expiry < NOW())
            """),
            {"space_id": space_id, "date": check_date}
        ).first()
        if any_slot_exists:
            print(f"Space {space_id} has some booking on {check_date}")
            return False
    
    print(f"Space {space_id} is available for {slot_type} on {check_date}")
    return True

def get_space_details(db: Session, space_id: UUID):
    """Get space details with hall info"""
    result = db.execute(
        text("""
            SELECT 
                s.id, s.name, s.capacity, s.pricing_model,
                s.price_half_day, s.price_full_day,
                s.price_per_person_veg, s.price_per_person_nonveg,
                h.id as hall_id, h.name as hall_name, h.address as hall_address
            FROM spaces s
            LEFT JOIN halls h ON h.id = s.hall_id
            WHERE s.id = :space_id
        """),
        {"space_id": space_id}
    ).first()
    
    return result

# =========================================================
# TEMPORARY LOCK ENDPOINT
# =========================================================

@router.post("/temp-lock", response_model=TempLockResponse)
def create_temp_lock(data: TempLockRequest, db: Session = Depends(getdb)):
    try:
        print(f"🔒 Received temp lock request: {data}")
        
        # Validate slot type
        valid_slots = {"AFTERNOON", "EVENING", "FULL_DAY"}
        if data.slot_type not in valid_slots:
            print(f"❌ Invalid slot type: {data.slot_type}")
            raise HTTPException(status_code=400, detail="Invalid slot type")
        
        if not data.spaces:
            print("❌ No spaces provided")
            raise HTTPException(status_code=400, detail="No spaces provided for locking")
        
        # Check availability for all spaces (excluding expired locks)
        unavailable_spaces = []
        space_ids = []
        space_names = []
        
        for space_detail in data.spaces:
            print(f"Checking space: {space_detail.space_id}")
            space_result = get_space_details(db, space_detail.space_id)
            if not space_result:
                print(f"❌ Space not found: {space_detail.space_id}")
                raise HTTPException(status_code=404, detail=f"Space {space_detail.space_id} not found")
            
            # Check availability (excluding expired locks)
            if not check_slot_availability(db, space_detail.space_id, data.date, data.slot_type):
                print(f"❌ Space not available: {space_result.name}")
                unavailable_spaces.append(space_result.name)
                continue
            
            space_ids.append(space_detail.space_id)
            space_names.append(space_result.name)
        
        if unavailable_spaces:
            print(f"❌ Unavailable spaces: {unavailable_spaces}")
            raise HTTPException(
                status_code=409,  # Conflict
                detail={
                    "message": "Some spaces are not available",
                    "unavailable_spaces": unavailable_spaces,
                    "suggestion": "Please try different spaces or wait 15 minutes if they are temporarily locked"
                }
            )
        
        if not space_ids:
            print("❌ No spaces available to lock")
            raise HTTPException(status_code=400, detail="No spaces available to lock")
        
        # Calculate expiry time
        expiry_time = datetime.utcnow() + timedelta(minutes=data.expiry_minutes)
        print(f"✅ Lock expiry time: {expiry_time}")
        
        # Get the pricing model from the first space (all spaces should have same model for temp lock)
        first_space = get_space_details(db, space_ids[0])
        pricing_model = first_space.pricing_model if first_space else "UNKNOWN"
        
        # Create temporary lock entry with all required fields
        temp_booking = Booking(
            user_id=data.user_id,
            space_ids=space_ids,
            date=data.date,
            slot_type=data.slot_type,
            pricing_model=pricing_model,
            total_amount=0,
            is_temp_lock=True,
            lock_expiry=expiry_time,
            booked_by_owner=False,
            guest_counts=None,
            food_types=None,
            discount_amount=0,
            amount_paid=0,
            payments=[]
        )
        
        db.add(temp_booking)
        db.commit()
        db.refresh(temp_booking)
        
        print(f"✅ Lock created successfully with ID: {temp_booking.id}")
        
        return {
            "success": True,
            "lock_id": temp_booking.id,
            "expires_at": expiry_time.isoformat(),
            "message": f"Slots locked successfully for {data.expiry_minutes} minutes"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Error creating lock: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

# =========================================================
# CHECK LOCK STATUS
# =========================================================

@router.get("/lock-status/{lock_id}")
def check_lock_status(lock_id: UUID, db: Session = Depends(getdb)):
    lock = db.query(Booking).filter(
        Booking.id == lock_id,
        Booking.is_temp_lock == True
    ).first()
    
    if not lock:
        raise HTTPException(status_code=404, detail="Lock not found")
    
    is_valid = lock.lock_expiry > datetime.utcnow()
    expires_in = (lock.lock_expiry - datetime.utcnow()).total_seconds() if is_valid else 0
    
    return {
        "lock_id": lock.id,
        "is_valid": is_valid,
        "expires_in_seconds": int(expires_in),
        "expires_at": lock.lock_expiry.isoformat(),
        "spaces": [str(s) for s in lock.space_ids],
        "date": str(lock.date),
        "slot_type": lock.slot_type
    }

# =========================================================
# EXTEND LOCK
# =========================================================

@router.post("/extend-lock/{lock_id}")
def extend_lock(lock_id: UUID, minutes: int = 10, db: Session = Depends(getdb)):
    lock = db.query(Booking).filter(
        Booking.id == lock_id,
        Booking.is_temp_lock == True
    ).first()
    
    if not lock:
        raise HTTPException(status_code=404, detail="Lock not found")
    
    if lock.lock_expiry < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Lock has already expired")
    
    # Extend lock
    lock.lock_expiry = lock.lock_expiry + timedelta(minutes=minutes)
    db.commit()
    
    return {
        "success": True,
        "new_expiry": lock.lock_expiry.isoformat(),
        "message": f"Lock extended by {minutes} minutes"
    }

# =========================================================
# CLEANUP EXPIRED LOCKS (Admin/Cron job endpoint)
# =========================================================

@router.post("/cleanup-expired-locks")
def cleanup_expired_locks(db: Session = Depends(getdb)):
    result = db.execute(
        text("""
            DELETE FROM bookings 
            WHERE is_temp_lock = TRUE 
            AND lock_expiry < NOW()
            RETURNING id
        """)
    )
    db.commit()
    deleted = result.fetchall()
    
    return {
        "success": True,
        "cleaned_count": len(deleted),
        "message": f"Cleaned up {len(deleted)} expired locks"
    }

# =========================================================
# CREATE MULTI-SPACE BOOKING (checks locks and converts if needed)
# =========================================================

@router.post("/multi", response_model=MultiBookingResponse)
def create_multi_space_booking(data: MultiSpaceBookingRequest, db: Session = Depends(getdb)):
    
    try:
        # Validate slot type
        valid_slots = {"AFTERNOON", "EVENING", "FULL_DAY"}
        if data.slot_type not in valid_slots:
            raise HTTPException(status_code=400, detail="Invalid slot type")
        
        # Validate that we have spaces to book
        if not data.spaces:
            raise HTTPException(status_code=400, detail="No spaces provided for booking")
        
        # Check availability for all spaces (excluding expired locks)
        unavailable_spaces = []
        space_details = []
        total_amount = 0
        guest_counts = []
        food_types = []
        space_ids = []
        
        for space_detail in data.spaces:
            space_result = get_space_details(db, space_detail.space_id)
            if not space_result:
                raise HTTPException(status_code=404, detail=f"Space {space_detail.space_id} not found")
            
            # Check availability (excluding expired locks)
            if not check_slot_availability(db, space_detail.space_id, data.date, data.slot_type):
                unavailable_spaces.append(space_result.name)
                continue
            
            # Calculate price for this space
            if space_result.pricing_model == "RENT":
                price = space_result.price_full_day if data.slot_type == "FULL_DAY" else space_result.price_half_day
                if price is None:
                    raise HTTPException(status_code=400, detail=f"Price not set for space {space_result.name}")
                total_amount += price
                guest_counts.append(None)
                food_types.append(None)
                
            elif space_result.pricing_model == "PER_PERSON":
                if space_detail.guest_count is None or space_detail.food_type is None:
                    raise HTTPException(status_code=400, detail=f"Guest count and food type required for space {space_result.name}")
                
                if space_result.capacity and space_detail.guest_count > space_result.capacity:
                    raise HTTPException(status_code=400, detail=f"Guest count exceeds capacity for space {space_result.name}")
                
                price_per_person = (space_result.price_per_person_veg if space_detail.food_type == "VEG" else space_result.price_per_person_nonveg)
                if price_per_person is None:
                    raise HTTPException(status_code=400, detail=f"Per person price not set for space {space_result.name}")
                
                multiplier = 2 if data.slot_type == "FULL_DAY" else 1
                space_total = price_per_person * space_detail.guest_count * multiplier
                total_amount += space_total
                guest_counts.append(space_detail.guest_count)
                food_types.append(space_detail.food_type)
            else:
                raise HTTPException(status_code=400, detail=f"Invalid pricing model for space {space_result.name}")
            
            space_ids.append(space_detail.space_id)
            space_details.append({
                "id": str(space_result.id),
                "name": space_result.name,
                "price": price if space_result.pricing_model == "RENT" else space_total,
                "hall": {
                    "id": str(space_result.hall_id) if space_result.hall_id else None,
                    "name": space_result.hall_name,
                    "address": space_result.hall_address
                } if space_result.hall_id else None
            })
        
        if unavailable_spaces:
            raise HTTPException(
                status_code=409,  # Conflict
                detail={
                    "message": "Some spaces are not available",
                    "unavailable_spaces": unavailable_spaces,
                    "suggestion": "Please try different spaces or wait 15 minutes if they are temporarily locked"
                }
            )
        
        if not space_ids:
            raise HTTPException(status_code=400, detail="No spaces available to book")
        
        # Determine pricing model for the booking
        pricing_models = set()
        for space_detail in data.spaces:
            space_result = get_space_details(db, space_detail.space_id)
            if space_result:
                pricing_models.add(space_result.pricing_model)
        
        booking_pricing_model = "MIXED" if len(pricing_models) > 1 else (pricing_models.pop() if pricing_models else "UNKNOWN")
        
        # Apply discount if any
        discount = data.discount_amount or 0
        final_amount = max(0, total_amount - discount)
        
        # Handle advance payment
        advance = data.advance_amount or 0
        if advance > final_amount:
            raise HTTPException(status_code=400, detail="Advance payment cannot exceed final amount")

        # Create payment record for advance payment
        payments = []
        if advance > 0:
            payments.append({
                "date": datetime.utcnow().isoformat(),
                "amount": advance,
                "mode": data.payment_method or "CASH",
                "reference": None
            })
        
        # First, delete any temporary locks for these spaces by this user
        db.execute(
            text("""
                DELETE FROM bookings 
                WHERE is_temp_lock = TRUE 
                AND user_id = :user_id
                AND date = :date
                AND slot_type = :slot_type
                AND space_ids && :space_ids
            """),
            {
                "user_id": data.user_id,
                "date": data.date,
                "slot_type": data.slot_type,
                "space_ids": space_ids
            }
        )
        
        # Create final booking with all space IDs
        booking = Booking(
            user_id=data.user_id,
            space_ids=space_ids,
            date=data.date,
            slot_type=data.slot_type,
            pricing_model=booking_pricing_model,
            guest_counts=guest_counts if any(g is not None for g in guest_counts) else None,
            food_types=food_types if any(f is not None for f in food_types) else None,
            total_amount=final_amount,
            discount_amount=discount,
            amount_paid=advance,
            payments=payments,
            booked_by_owner=data.booked_by_owner,
            is_temp_lock=False
        )
        
        db.add(booking)
        db.commit()
        db.refresh(booking)
        
        return {
            "success": True,
            "booking_id": booking.id,
            "total_amount": final_amount,
            "discount_amount": discount,
            "advance_amount": advance,
            "amount_paid": advance,
            "payments": payments,
            "spaces_count": len(space_ids),
            "spaces": space_details,
            "date": str(booking.date),
            "slot_type": booking.slot_type,
            "redirect_url": f"/payment-success?bookingId={booking.id}"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

# =========================================================
# GET BOOKING DETAILS (updated to handle locks)
# =========================================================

@router.get("/{booking_id}")
def get_booking_details(booking_id: UUID, db: Session = Depends(getdb)):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Get user details
    user = None
    if booking.user_id:
        user_result = db.execute(
            text("SELECT id, name, email, phone FROM users WHERE id = :user_id"),
            {"user_id": booking.user_id}
        ).first()
        if user_result:
            user = {
                "id": str(user_result.id),
                "name": user_result.name,
                "email": user_result.email,
                "phone": user_result.phone
            }
    
    # Get details for all spaces in this booking
    spaces = []
    total_calculated = 0
    
    for idx, space_id in enumerate(booking.space_ids):
        space_result = db.execute(
            text("""
                SELECT 
                    s.id, s.name, s.capacity, s.pricing_model,
                    s.price_half_day, s.price_full_day,
                    s.price_per_person_veg, s.price_per_person_nonveg,
                    h.id as hall_id, h.name as hall_name, h.address as hall_address
                FROM spaces s
                LEFT JOIN halls h ON h.id = s.hall_id
                WHERE s.id = :space_id
            """),
            {"space_id": space_id}
        ).first()
        
        if space_result:
            space_price = 0
            
            if space_result.pricing_model == "RENT":
                if booking.slot_type == "FULL_DAY":
                    space_price = space_result.price_full_day or 0
                else:
                    space_price = space_result.price_half_day or 0
                    
            else:  # PER_PERSON
                guest_count = 0
                food_type = None
                
                if booking.guest_counts and idx < len(booking.guest_counts):
                    guest_count = booking.guest_counts[idx] or 0
                
                if booking.food_types and idx < len(booking.food_types):
                    food_type = booking.food_types[idx]
                
                per_person_price = 0
                if food_type == "VEG":
                    per_person_price = space_result.price_per_person_veg or 0
                elif food_type == "NON_VEG":
                    per_person_price = space_result.price_per_person_nonveg or 0
                
                multiplier = 2 if booking.slot_type == "FULL_DAY" else 1
                space_price = per_person_price * guest_count * multiplier
            
            total_calculated += space_price
            
            space_info = {
                "id": str(space_result.id),
                "name": space_result.name,
                "capacity": space_result.capacity,
                "pricing_model": space_result.pricing_model,
                "price_half_day": space_result.price_half_day,
                "price_full_day": space_result.price_full_day,
                "price_per_person_veg": space_result.price_per_person_veg,
                "price_per_person_nonveg": space_result.price_per_person_nonveg,
                "calculated_price": space_price,
                "hall": {
                    "id": str(space_result.hall_id) if space_result.hall_id else None,
                    "name": space_result.hall_name,
                    "address": space_result.hall_address
                } if space_result.hall_id else None
            }
            
            if booking.guest_counts and idx < len(booking.guest_counts):
                space_info["guest_count"] = booking.guest_counts[idx]
            if booking.food_types and idx < len(booking.food_types):
                space_info["food_type"] = booking.food_types[idx]
            
            spaces.append(space_info)
    
    original_amount = total_calculated
    discount_amount = booking.discount_amount or 0
    
    payments = booking.payments or []
    sorted_payments = sorted(payments, key=lambda x: x.get("date", ""), reverse=True)
    
    # Include lock info if it's a temp lock
    response = {
        "id": booking.id,
        "user": user,
        "user_id": str(booking.user_id) if booking.user_id else None,
        "date": str(booking.date),
        "slot_type": booking.slot_type,
        "pricing_model": booking.pricing_model,
        "total_amount": booking.total_amount,
        "original_amount": original_amount,
        "discount_amount": discount_amount,
        "amount_paid": booking.amount_paid or 0,
        "payments": sorted_payments,
        "created_at": booking.created_at.isoformat() if booking.created_at else None,
        "spaces": spaces,
        "spaces_count": len(spaces)
    }
    
    # Add lock info if it's a temp lock
    if booking.is_temp_lock:
        response["is_temp_lock"] = True
        response["lock_expiry"] = booking.lock_expiry.isoformat() if booking.lock_expiry else None
        response["is_expired"] = booking.lock_expiry < datetime.utcnow() if booking.lock_expiry else True
    
    return response

# =========================================================
# GET USER BOOKINGS (exclude expired locks)
# =========================================================

@router.get("/user/{user_id}")
def get_user_bookings(
    user_id: UUID, 
    db: Session = Depends(getdb)
):
    """
    Ultra-optimized version using raw SQL for maximum performance
    """
    query = text("""
        WITH user_bookings AS (
            SELECT 
                b.*,
                (
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'id', s.id,
                            'name', s.name,
                            'capacity', s.capacity,
                            'pricing_model', s.pricing_model,
                            'price_half_day', s.price_half_day,
                            'price_full_day', s.price_full_day,
                            'price_per_person_veg', s.price_per_person_veg,
                            'price_per_person_nonveg', s.price_per_person_nonveg,
                            'guest_count', guest_counts[idx],
                            'food_type', food_types[idx],
                            'calculated_price', 
                                CASE 
                                    WHEN b.pricing_model = 'RENT' THEN
                                        CASE 
                                            WHEN b.slot_type = 'FULL_DAY' THEN s.price_full_day
                                            ELSE s.price_half_day
                                        END
                                    ELSE
                                        CASE 
                                            WHEN food_types[idx] = 'VEG' THEN s.price_per_person_veg * guest_counts[idx]
                                            ELSE s.price_per_person_nonveg * guest_counts[idx]
                                        END
                                END,
                            'hall', jsonb_build_object(
                                'id', h.id,
                                'name', h.name,
                                'address', h.address
                            )
                        )
                        ORDER BY idx
                    )
                    FROM unnest(b.space_ids) WITH ORDINALITY AS u(space_id, idx)
                    JOIN spaces s ON s.id = u.space_id
                    JOIN halls h ON h.id = s.hall_id
                ) as spaces,
                (
                    SELECT jsonb_build_object(
                        'id', h.id,
                        'name', h.name,
                        'address', h.address
                    )
                    FROM unnest(b.space_ids) AS space_id
                    JOIN spaces s ON s.id = space_id
                    JOIN halls h ON h.id = s.hall_id
                    LIMIT 1
                ) as hall
            FROM bookings b
            WHERE b.user_id = :user_id
                AND (b.is_temp_lock = false OR 
                    (b.is_temp_lock = true AND b.lock_expiry > CURRENT_TIMESTAMP))
            ORDER BY b.date ASC
        )
        SELECT * FROM user_bookings
    """)
    
    results = db.execute(query, {"user_id": user_id}).fetchall()
    
    bookings = []
    for row in results:
        spaces = row.spaces or []
        space_names = [s['name'] for s in spaces[:3]]
        preview = ", ".join(space_names)
        if len(spaces) > 3:
            preview += f" and {len(spaces) - 3} more"
        
        booking_data = {
            "id": str(row.id),
            "date": str(row.date),
            "slot_type": row.slot_type,
            "pricing_model": row.pricing_model,
            "total_amount": row.total_amount or 0,
            "discount_amount": row.discount_amount or 0,
            "amount_paid": row.amount_paid or 0,
            "payments": row.payments or [],
            "spaces_count": len(spaces),
            "spaces_preview": preview,
            "spaces": spaces,
            "hall": row.hall,
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "guest_counts": row.guest_counts,
            "food_types": row.food_types
        }
        
        if row.is_temp_lock:
            booking_data["is_temp_lock"] = True
            booking_data["lock_expiry"] = row.lock_expiry.isoformat() if row.lock_expiry else None
        
        bookings.append(booking_data)
    
    return {
        "bookings": bookings,
        "total": len(bookings),
        "user_id": str(user_id)
    }

# =========================================================
# CANCEL BOOKING (also handles deleting temp locks)
# =========================================================

@router.delete("/{booking_id}")
def cancel_booking(booking_id: UUID, db: Session = Depends(getdb)):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    spaces_count = len(booking.space_ids)
    
    db.delete(booking)
    db.commit()
    
    return {
        "success": True,
        "message": f"Booking cancelled successfully. {spaces_count} space(s) freed up.",
        "freed_spaces": spaces_count
    }