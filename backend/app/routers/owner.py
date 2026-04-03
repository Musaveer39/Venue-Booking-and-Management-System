from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import date
from uuid import UUID
from jose import jwt, JWTError
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
import uuid

from app.database import SessionLocal
from app.models import (
    Hall,
    Owner,
    Space,
    HallMedia,
    Booking,
    User,
)
#from app.core.supabase import supabase
from app.routers.payments import add_payment as unified_payment, PaymentRequest

router = APIRouter(prefix="/owner", tags=["Owner Panel"])

SECRET_KEY = "CHANGE_THIS_SECRET"
ALGORITHM = "HS256"

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/owner-login")


# ================= DB =================

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ================= AUTH =================

# ================= AUTH =================

def get_current_owner(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Owner:
    print(f"🔐 get_current_owner called")
    print(f"📦 Token received: {token[:50]}..." if token else "❌ No token received")

    if not token:
        print("❌ No token provided")
        raise HTTPException(
            status_code=401, 
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        # Try to decode without verification first to see what's in the token
        import jwt
        unverified = jwt.decode(token, options={"verify_signature": False})
        print(f"📋 Unverified token payload: {unverified}")
        
        # Now do the actual verification
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        print(f"✅ Verified token payload: {payload}")
        
        owner_id = payload.get("owner_id")
        print(f"👤 Owner ID from token: {owner_id}")
        
        if not owner_id:
            print("❌ No owner_id in token")
            raise HTTPException(status_code=401, detail="Invalid token: no owner_id")
            
    except jwt.ExpiredSignatureError:
        print("❌ Token expired")
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError as e:
        print(f"❌ JWT Error: {str(e)}")
        raise HTTPException(
            status_code=401, 
            detail=f"Invalid token: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )

    owner = db.query(Owner).filter(
        Owner.id == owner_id,
        Owner.is_active == True,
    ).first()

    if not owner:
        print(f"❌ Owner not found for id: {owner_id}")
        raise HTTPException(status_code=401, detail="Owner not found")

    print(f"✅ Authenticated owner: {owner.id} - {owner.email}")
    return owner

# =========================================================
# 📊 DASHBOARD APIs
# =========================================================

@router.get("/dashboard")
def owner_dashboard(
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    """
    Optimized dashboard with single query
    """
    query = text("""
        WITH owner_stats AS (
            SELECT 
                COUNT(DISTINCT h.id) as total_halls,
                COUNT(DISTINCT s.id) as total_spaces,
                COUNT(DISTINCT b.id) as total_bookings,
                COUNT(DISTINCT CASE WHEN b.date >= CURRENT_DATE THEN b.id END) as upcoming_bookings
            FROM halls h
            LEFT JOIN spaces s ON s.hall_id = h.id
            LEFT JOIN bookings b ON EXISTS (
                SELECT 1 FROM unnest(b.space_ids) AS space_id 
                WHERE space_id = s.id
            )
            WHERE h.owner_id = :owner_id
        )
        SELECT * FROM owner_stats
    """)
    
    result = db.execute(query, {"owner_id": owner.id}).first()
    
    return {
        "total_halls": result.total_halls or 0,
        "total_spaces": result.total_spaces or 0,
        "total_bookings": result.total_bookings or 0,
        "upcoming_bookings": result.upcoming_bookings or 0,
    }

@router.get("/bookings")
def get_owner_bookings(
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
    limit: int = 50,  # Add pagination
    offset: int = 0,
):
    """
    Optimized bookings endpoint with proper joins and pagination
    """
    # Single optimized query using proper joins
    query = text("""
        WITH owner_bookings AS (
            SELECT DISTINCT b.*
            FROM bookings b
            WHERE EXISTS (
                SELECT 1
                FROM unnest(b.space_ids) AS space_id
                JOIN spaces s ON s.id = space_id
                JOIN halls h ON h.id = s.hall_id
                WHERE h.owner_id = :owner_id
            )
        )
        SELECT 
            b.id as booking_id,
            b.date,
            b.slot_type,
            b.space_ids,
            b.pricing_model,
            b.total_amount,
            b.discount_amount,
            b.amount_paid,
            b.payments,
            b.booked_by_owner,
            b.created_at,
            b.user_id,
            u.name as user_name,
            u.phone as user_phone,
            u.email as user_email,
            (
                SELECT jsonb_agg(DISTINCT jsonb_build_object(
                    'hall_id', h.id,
                    'hall_name', h.name,
                    'space_id', s.id,
                    'space_name', s.name
                ))
                FROM unnest(b.space_ids) AS space_id
                JOIN spaces s ON s.id = space_id
                JOIN halls h ON h.id = s.hall_id
                WHERE h.owner_id = :owner_id
                LIMIT 3
            ) as spaces_info,
            array_length(b.space_ids, 1) as spaces_count
        FROM owner_bookings b
        LEFT JOIN users u ON u.id = b.user_id
        ORDER BY b.date DESC, b.created_at DESC
        LIMIT :limit OFFSET :offset
    """)
    
    result = db.execute(
        query,
        {
            "owner_id": owner.id,
            "limit": limit,
            "offset": offset
        }
    ).fetchall()
    
    # Transform results efficiently
    bookings = []
    for row in result:
        spaces_info = row.spaces_info or []
        
        # Get hall info from first space
        hall_id = None
        hall_name = None
        spaces_preview = ""
        
        if spaces_info:
            hall_id = str(spaces_info[0]['hall_id'])
            hall_name = spaces_info[0]['hall_name']
            space_names = [s['space_name'] for s in spaces_info[:2]]
            spaces_preview = ", ".join(space_names)
            if row.spaces_count > 2:
                spaces_preview += f" and {row.spaces_count - 2} more"
        
        bookings.append({
            "booking_id": str(row.booking_id),
            "date": str(row.date),
            "slot": row.slot_type,
            "spaces_count": row.spaces_count or 0,
            "spaces_preview": spaces_preview,
            "hall_id": hall_id,
            "hall_name": hall_name,
            "pricing_model": row.pricing_model,
            "guest_counts": None,  # These can be added if needed
            "food_types": None,     # These can be added if needed
            "total_amount": row.total_amount,
            "discount_amount": row.discount_amount or 0,
            "amount_paid": row.amount_paid or 0,
            "payments": row.payments or [],
            "booked_by_owner": row.booked_by_owner,
            "created_at": str(row.created_at) if row.created_at else None,
            "customer": {
                "name": row.user_name,
                "phone": row.user_phone,
                "email": row.user_email
            } if row.user_name else None
        })
    
    # Get total count for pagination
    count_query = text("""
        SELECT COUNT(DISTINCT b.id)
        FROM bookings b
        WHERE EXISTS (
            SELECT 1
            FROM unnest(b.space_ids) AS space_id
            JOIN spaces s ON s.id = space_id
            JOIN halls h ON h.id = s.hall_id
            WHERE h.owner_id = :owner_id
        )
    """)
    
    total = db.execute(count_query, {"owner_id": owner.id}).scalar() or 0
    
    return {
        "bookings": bookings,
        "total": total,
        "limit": limit,
        "offset": offset
    }


# =========================================================
# 🏛 HALL APIs
# =========================================================

@router.get("/halls")
def get_owner_halls(owner: Owner = Depends(get_current_owner)):
    return [
        {
            "id": str(h.id),
            "name": h.name,
            "address": h.address,
            "type": h.type,
            "is_approved": h.is_approved,
        }
        for h in owner.halls
    ]


@router.get("/halls/{hall_id}")
def get_hall_details(
    hall_id: UUID,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    hall = db.query(Hall).filter(
        Hall.id == hall_id,
        Hall.owner_id == owner.id,
    ).first()

    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")

    # Get cover image from HallMedia (not HallImage)
    cover_image = db.query(HallMedia).filter(
        HallMedia.hall_id == hall_id,
        HallMedia.category == "VENUE_GENERAL",
        HallMedia.is_cover == True
    ).first()

    return {
        "hall": {
            "id": str(hall.id),
            "name": hall.name,
            "address": hall.address,
            "type": hall.type,
            "is_approved": hall.is_approved,
        },
        "cover_image": {
            "id": str(cover_image.id),
            "url": cover_image.file_url
        } if cover_image else None,
        "spaces": [
            {
                "id": str(s.id),
                "name": s.name,
                "capacity": s.capacity,
                "pricing_model": s.pricing_model,
                "price_half_day": s.price_half_day,
                "price_full_day": s.price_full_day,
                "price_per_person_veg": s.price_per_person_veg,
                "price_per_person_nonveg": s.price_per_person_nonveg,
                "is_available": s.is_available,
                "description": s.description,
                "area_sqft": s.area_sqft,
            }
            for s in hall.spaces
        ],
    }
class UpdateHallRequest(BaseModel):
    name: str
    address: str
    type: str


@router.put("/halls/{hall_id}")
def update_hall(
    hall_id: UUID,
    data: UpdateHallRequest,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):

    hall = db.query(Hall).filter(
        Hall.id == hall_id,
        Hall.owner_id == owner.id,
    ).first()

    if not hall:
        raise HTTPException(status_code=403, detail="Unauthorized")

    hall.name = data.name
    hall.address = data.address
    hall.type = data.type

    db.commit()

    return {"success": True}

@router.get("/halls/{hall_id}/spaces")
def get_hall_spaces(
    hall_id: UUID,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner)
):
    hall = db.query(Hall).filter(
        Hall.id == hall_id,
        Hall.owner_id == owner.id
    ).first()

    if not hall:
        raise HTTPException(status_code=403, detail="Unauthorized or hall not found")

    spaces = db.query(Space).filter(Space.hall_id == hall_id).all()

    return {
        "spaces": [
            {
                "id": str(s.id),
                "name": s.name,
                "capacity": s.capacity,
                "pricing_model": s.pricing_model,
                "is_available": s.is_available,
            }
            for s in spaces
        ]
    }

class OwnerBlockRequest(BaseModel):
    space_id: UUID
    date: date
    slot_type: str

@router.post("/block-slot")
def owner_block_slot(
    data: OwnerBlockRequest,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):

    valid_slots = {"AFTERNOON", "EVENING", "FULL_DAY"}
    if data.slot_type not in valid_slots:
        raise HTTPException(status_code=400, detail="Invalid slot type")

    # ✅ Verify space belongs to owner's hall
    space = (
        db.query(Space)
        .join(Hall)
        .filter(
            Space.id == data.space_id,
            Hall.owner_id == owner.id
        )
        .first()
    )

    if not space:
        raise HTTPException(status_code=403, detail="Unauthorized")

    # 🔒 Lock existing bookings
    existing = db.execute(
        text("""
            SELECT * FROM bookings 
            WHERE :space_id = ANY(space_ids) 
            AND date = :date
            FOR UPDATE
        """),
        {"space_id": data.space_id, "date": data.date}
    ).fetchall()

    existing_slots = [b.slot_type for b in existing]

    # FULL_DAY conflict rules
    if "FULL_DAY" in existing_slots:
        raise HTTPException(status_code=400, detail="Already fully booked")

    if data.slot_type == "FULL_DAY" and existing_slots:
        raise HTTPException(status_code=400, detail="Slot conflict")

    if data.slot_type in existing_slots:
        raise HTTPException(status_code=400, detail="Slot already booked")

    # ✅ Create blocking booking with space_ids array
    booking = Booking(
        user_id=None,
        space_ids=[data.space_id],  # Array with single space
        date=data.date,
        slot_type=data.slot_type,
        booked_by_owner=True,
        pricing_model=space.pricing_model,
        total_amount=0,
    )

    db.add(booking)
    db.commit()

    return {
        "success": True,
        "message": "Space slot blocked successfully"
    }


# =========================================================
# 🧩 SPACE APIs
# =========================================================

class CreateSpaceRequest(BaseModel):
    name: str
    description: str | None = None
    area_sqft: int | None = None
    capacity: int
    pricing_model: str
    price_half_day: int | None = None
    price_full_day: int | None = None
    price_per_person_veg: int | None = None
    price_per_person_nonveg: int | None = None
    booking_amount: int | None = 0  # New field

@router.post("/halls/{hall_id}/spaces")
def create_space(
    hall_id: UUID,
    data: CreateSpaceRequest,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    hall = db.query(Hall).filter(
        Hall.id == hall_id,
        Hall.owner_id == owner.id,
    ).first()

    if not hall:
        raise HTTPException(status_code=403, detail="Unauthorized")

    space = Space(
        hall_id=hall_id,
        name=data.name,
        description=data.description,
        area_sqft=data.area_sqft,
        capacity=data.capacity,
        pricing_model=data.pricing_model,
        price_half_day=data.price_half_day,
        price_full_day=data.price_full_day,
        price_per_person_veg=data.price_per_person_veg,
        price_per_person_nonveg=data.price_per_person_nonveg,
        booking_amount=data.booking_amount or 0  # New field
    )

    db.add(space)
    db.commit()
    db.refresh(space)

    return {"space_id": str(space.id)}

@router.put("/spaces/{space_id}")
def update_space(
    space_id: UUID,
    data: CreateSpaceRequest,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    space = (
        db.query(Space)
        .join(Hall)
        .filter(Space.id == space_id, Hall.owner_id == owner.id)
        .first()
    )

    if not space:
        raise HTTPException(status_code=403, detail="Unauthorized")

    for k, v in data.dict().items():
        setattr(space, k, v)

    db.commit()

    return {"success": True}


@router.delete("/spaces/{space_id}")
def delete_space(
    space_id: UUID,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):

    space = (
        db.query(Space)
        .join(Hall)
        .filter(Space.id == space_id, Hall.owner_id == owner.id)
        .first()
    )

    if not space:
        raise HTTPException(status_code=403, detail="Unauthorized")

    db.delete(space)
    db.commit()

    return {"success": True}


from pydantic import BaseModel
from datetime import datetime
from typing import Optional

# =========================================================
# PAYMENT MODELS
# =========================================================

class ApplyDiscountRequest(BaseModel):
    booking_id: UUID
    discount_amount: int
    reason: Optional[str] = None

class AddPaymentRequest(BaseModel):
    booking_id: UUID
    amount: int
    payment_method: str  # CASH | CARD | UPI | BANK_TRANSFER
    reference: Optional[str] = None

# =========================================================
# APPLY DISCOUNT ENDPOINT
# =========================================================

@router.post("/bookings/apply-discount")
def apply_discount(
    data: ApplyDiscountRequest,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    # Get the booking
    booking = db.query(Booking).filter(Booking.id == data.booking_id).first()
    
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Verify booking belongs to owner's hall
    space_ids = booking.space_ids
    if space_ids:
        first_space = db.query(Space).filter(Space.id == space_ids[0]).first()
        if first_space:
            hall = db.query(Hall).filter(Hall.id == first_space.hall_id).first()
            if not hall or hall.owner_id != owner.id:
                raise HTTPException(status_code=403, detail="Unauthorized")
    
    # Validate discount amount
    if data.discount_amount > booking.total_amount:
        raise HTTPException(status_code=400, detail="Discount cannot exceed total amount")
    
    if data.discount_amount < 0:
        raise HTTPException(status_code=400, detail="Discount cannot be negative")
    
    # Store the original total before discount
    original_total = booking.total_amount
    
    # Apply discount
    booking.discount_amount = data.discount_amount
    booking.total_amount = original_total - data.discount_amount
    booking.updated_at = datetime.utcnow()
    
    db.commit()
    
    # Return the updated booking details
    return {
        "success": True,
        "booking_id": str(booking.id),
        "original_total": original_total,
        "discount_amount": booking.discount_amount,
        "new_total": booking.total_amount,
        "message": f"Discount of ₹{data.discount_amount} applied successfully"
    }


# =========================================================
# ADD PAYMENT ENDPOINT - UPDATED TO USE UNIFIED SYSTEM
# =========================================================

# At the top of owners.py, update the import
from app.routers.payments import add_payment as unified_payment, PaymentRequest
from app.routers.auth import get_current_owner  # Keep this for required auth in other endpoints

# In the add_payment endpoint, update the call:
@router.post("/bookings/add-payment")
def add_payment(
    data: AddPaymentRequest,
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme),  # Get the raw token
):
    """
    Owner adds payment to a booking - uses unified payment system
    """
    print(f"💰 Owner payment endpoint called")
    print(f"🔑 Raw token: {token[:50]}..." if token else "❌ No token")
    
    # Manually verify the token and get owner
    if not token:
        raise HTTPException(status_code=401, detail="No token provided")
    
    try:
        # Decode the token
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        print(f"📦 Token payload: {payload}")
        
        owner_id = payload.get("owner_id")
        if not owner_id:
            raise HTTPException(status_code=401, detail="No owner_id in token")
            
        owner = db.query(Owner).filter(
            Owner.id == owner_id,
            Owner.is_active == True,
        ).first()
        
        if not owner:
            raise HTTPException(status_code=401, detail="Owner not found")
            
        print(f"✅ Owner authenticated: {owner.id} - {owner.email}")
        
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError as e:
        print(f"❌ JWT Error: {str(e)}")
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")
    
    # Convert to unified request format
    unified_request = PaymentRequest(
        booking_id=data.booking_id,
        amount=data.amount,
        payment_method=data.payment_method,
        reference=data.reference,
        paid_by="OWNER"
    )
    
    # Call the unified endpoint - pass owner and token
    from app.routers.payments import add_payment as unified_payment
    
    # Create a proper request object with the token in headers
    from fastapi import Request
    
    class MockRequest:
        def __init__(self, token):
            self.headers = {"authorization": f"Bearer {token}"}
            
        async def body(self):
            return b""
            
        async def json(self):
            return {}
    
    mock_request = MockRequest(token)
    
    # Call the unified payment function
    return unified_payment(
        unified_request,
        mock_request,  # Pass the mock request
        db,
        current_owner=owner,
        current_user=None
    )

# =========================================================
# GET BOOKING PAYMENT DETAILS
# =========================================================

@router.get("/bookings/{booking_id}/payment-details")
def get_booking_payment_details(
    booking_id: UUID,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    # Get the booking
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Verify booking belongs to owner's hall
    space_ids = booking.space_ids
    if space_ids:
        first_space = db.query(Space).filter(Space.id == space_ids[0]).first()
        if first_space:
            hall = db.query(Hall).filter(Hall.id == first_space.hall_id).first()
            if not hall or hall.owner_id != owner.id:
                raise HTTPException(status_code=403, detail="Unauthorized")
    
    # Get user details
    user = db.query(User).filter(User.id == booking.user_id).first() if booking.user_id else None
    
    pending_amount = booking.total_amount - booking.amount_paid
    
    # Determine payment status
    if pending_amount == 0:
        payment_status = "PAID"
    elif booking.amount_paid > 0:
        payment_status = "PARTIAL"
    else:
        payment_status = "PENDING"
    
    return {
        "booking_id": booking.id,
        "total_amount": booking.total_amount,
        "original_amount": booking.total_amount + booking.discount_amount,  # Calculate original
        "discount_amount": booking.discount_amount,
        "amount_paid": booking.amount_paid,
        "pending_amount": pending_amount,
        "payment_status": payment_status,
        "customer": {
            "name": user.name if user else None,
            "phone": user.phone if user else None,
            "email": user.email if user else None,
        } if user else None,
        "spaces_count": len(booking.space_ids)
    }

# At the end of owners.py, export the auth function
__all__ = ['get_current_owner']