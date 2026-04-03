from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel
from typing import Optional
import jwt

from app.database import SessionLocal
from app.models import Booking, User, Owner, Space, Hall

router = APIRouter(prefix="/payments", tags=["Payments"])

SECRET_KEY = "CHANGE_THIS_SECRET"  # Make sure this matches your owners.py
ALGORITHM = "HS256"

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class PaymentRequest(BaseModel):
    booking_id: UUID
    amount: int
    payment_method: str  # CASH | CARD | UPI | BANK_TRANSFER | ONLINE
    reference: Optional[str] = None
    paid_by: str  # "USER" or "OWNER"

async def get_token_from_request(request: Request) -> Optional[str]:
    """Extract token from Authorization header"""
    auth_header = request.headers.get("authorization")
    if not auth_header:
        return None
    
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    
    return parts[1]

async def get_optional_current_owner(
    request: Request,
    db: Session = Depends(get_db)
) -> Optional[Owner]:
    """Get current owner from request token if authenticated"""
    print(f"🔐 get_optional_current_owner called")
    
    token = await get_token_from_request(request)
    print(f"📦 Token from request: {token[:50]}..." if token else "❌ No token in request")
    
    if not token:
        return None
        
    try:
        # Decode the token
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        print(f"✅ Token payload: {payload}")
        
        owner_id = payload.get("owner_id")
        if not owner_id:
            print("❌ No owner_id in token")
            return None
            
        owner = db.query(Owner).filter(
            Owner.id == owner_id,
            Owner.is_active == True,
        ).first()
        
        if owner:
            print(f"✅ Found owner: {owner.id} - {owner.email}")
        else:
            print(f"❌ Owner not found for id: {owner_id}")
            
        return owner
    except jwt.ExpiredSignatureError:
        print("❌ Token expired")
        return None
    except Exception as e:
        print(f"❌ Error decoding token: {str(e)}")
        return None

async def get_optional_current_user(
    request: Request,
    db: Session = Depends(get_db)
) -> Optional[User]:
    """Get current user from request token if authenticated"""
    token = await get_token_from_request(request)
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub") or payload.get("user_id")
        if user_id:
            return db.query(User).filter(User.id == user_id).first()
    except:
        pass
    return None

@router.post("/add")
def add_payment(
    data: PaymentRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
    current_owner: Optional[Owner] = Depends(get_optional_current_owner)
):
    """
    Unified payment endpoint - works for both users and owners
    """
    print(f"💰 Payment request received: {data}")
    print(f"👤 Current user: {current_user.id if current_user else None}")
    print(f"👤 Current owner: {current_owner.id if current_owner else None}")
    
    # Get the booking
    booking = db.query(Booking).filter(Booking.id == data.booking_id).first()
    
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Verify authorization based on paid_by
    if data.paid_by == "USER":
        # For user payments, authentication is optional
        if current_user and current_user.id != booking.user_id:
            print(f"❌ User {current_user.id} doesn't own booking {booking.id}")
            raise HTTPException(status_code=403, detail="Unauthorized - not your booking")
            
    elif data.paid_by == "OWNER":
        # For owner payments, authentication is REQUIRED
        if not current_owner:
            print("❌ No owner authenticated for OWNER payment")
            raise HTTPException(status_code=403, detail="Owner authentication required")
        
        # Verify owner owns the hall
        if booking.space_ids and len(booking.space_ids) > 0:
            first_space = db.query(Space).filter(Space.id == booking.space_ids[0]).first()
            if first_space:
                hall = db.query(Hall).filter(Hall.id == first_space.hall_id).first()
                if not hall or hall.owner_id != current_owner.id:
                    print(f"❌ Owner {current_owner.id} doesn't own hall for booking {booking.id}")
                    raise HTTPException(status_code=403, detail="Unauthorized - not your hall")
            else:
                print("❌ Space not found for booking")
                raise HTTPException(status_code=403, detail="Booking space not found")
        else:
            print("❌ Booking has no spaces")
            raise HTTPException(status_code=400, detail="Booking has no spaces")
    else:
        raise HTTPException(status_code=400, detail="Invalid paid_by value")
    
    # Validate payment amount
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be positive")
    
    new_paid_amount = (booking.amount_paid or 0) + data.amount
    if new_paid_amount > booking.total_amount:
        raise HTTPException(status_code=400, detail="Payment exceeds total amount")
    
    # Initialize payments array if null or empty
    if not booking.payments:
        booking.payments = []
    
    # Create new payment record with payer info
    payer_name = "Customer"
    if current_user:
        payer_name = current_user.name
    elif current_owner:
        payer_name = current_owner.full_name
    
    new_payment = {
        "date": datetime.utcnow().isoformat(),
        "amount": data.amount,
        "mode": data.payment_method,
        "reference": data.reference,
        "paid_by": data.paid_by,
        "payer_id": str(current_user.id) if current_user else str(current_owner.id) if current_owner else None,
        "payer_name": payer_name
    }
    
    # Append new payment
    current_payments = list(booking.payments) if booking.payments else []
    current_payments.append(new_payment)
    booking.payments = current_payments
    
    # Update total paid amount
    booking.amount_paid = new_paid_amount
    booking.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(booking)
    
    # Get user details for response
    user = db.query(User).filter(User.id == booking.user_id).first() if booking.user_id else None
    
    pending_amount = booking.total_amount - (booking.amount_paid or 0)
    
    return {
        "success": True,
        "message": f"Payment of ₹{data.amount} recorded successfully",
        "booking": {
            "booking_id": str(booking.id),
            "total_amount": booking.total_amount,
            "amount_paid": booking.amount_paid,
            "discount_amount": booking.discount_amount,
            "pending_amount": pending_amount,
            "payment_status": "PAID" if pending_amount == 0 else "PARTIAL" if booking.amount_paid > 0 else "PENDING",
            "payments": booking.payments,
            "customer": {
                "name": user.name if user else None,
                "phone": user.phone if user else None,
                "email": user.email if user else None,
            } if user else None,
        }
    }

@router.get("/booking/{booking_id}")
def get_booking_payments(
    booking_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
    current_owner: Optional[Owner] = Depends(get_optional_current_owner)
):
    """
    Get payment history for a booking
    """
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Check authorization
    is_authorized = False
    
    # User authorization
    if current_user and current_user.id == booking.user_id:
        is_authorized = True
    
    # Owner authorization
    if current_owner and booking.space_ids and len(booking.space_ids) > 0:
        first_space = db.query(Space).filter(Space.id == booking.space_ids[0]).first()
        if first_space:
            hall = db.query(Hall).filter(Hall.id == first_space.hall_id).first()
            if hall and hall.owner_id == current_owner.id:
                is_authorized = True
    
    if not is_authorized:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    user = db.query(User).filter(User.id == booking.user_id).first() if booking.user_id else None
    
    pending_amount = booking.total_amount - (booking.amount_paid or 0)
    
    return {
        "booking_id": str(booking.id),
        "total_amount": booking.total_amount,
        "amount_paid": booking.amount_paid,
        "discount_amount": booking.discount_amount,
        "pending_amount": pending_amount,
        "payment_status": "PAID" if pending_amount == 0 else "PARTIAL" if booking.amount_paid > 0 else "PENDING",
        "payments": booking.payments or [],
        "customer": {
            "name": user.name if user else None,
            "phone": user.phone if user else None,
            "email": user.email if user else None,
        } if user else None,
    }