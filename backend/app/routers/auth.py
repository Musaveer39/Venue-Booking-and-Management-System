from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime, timedelta
from typing import Optional
from jose import jwt
import bcrypt

from app.database import SessionLocal
from app.models import Owner, User
from .security import (
    hash_password,
    verify_password,
    create_access_token,
)

router = APIRouter(prefix="/auth", tags=["Auth"])

# ================= Configuration =================
SECRET_KEY = "CHANGE_THIS_SECRET"  # Make sure this matches your security.py
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ================= Helper Functions for backward compatibility =================
def get_password_hash(password: str) -> str:
    """Hash a password using bcrypt"""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def verify_password_bcrypt(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash using bcrypt"""
    try:
        return bcrypt.checkpw(
            plain_password.encode('utf-8'), 
            hashed_password.encode('utf-8')
        )
    except Exception as e:
        print(f"Password verification error: {e}")
        return False

# ================= Authentication Functions for other routers =================
async def get_current_user(
    token: Optional[str] = None,
    db: Session = Depends(get_db)
) -> Optional[User]:
    """
    Get current user from token (used by other routers)
    """
    if not token:
        return None
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("user_id")
        role: str = payload.get("role")
        
        if user_id is None or role not in ["USER", "ADMIN"]:
            return None
        
        user = db.query(User).filter(User.id == user_id).first()
        return user
    except:
        return None

async def get_required_current_user(
    token: str,
    db: Session = Depends(get_db)
) -> User:
    """
    Get current user from token (required)
    """
    user = await get_current_user(token, db)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

async def get_current_owner(
    token: Optional[str] = None,
    db: Session = Depends(get_db)
) -> Optional[Owner]:
    """
    Get current owner from token (used by other routers)
    """
    if not token:
        return None
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        owner_id: str = payload.get("owner_id")
        role: str = payload.get("role")
        
        if owner_id is None or role != "OWNER":
            return None
        
        owner = db.query(Owner).filter(Owner.id == owner_id).first()
        return owner
    except:
        return None

async def get_required_current_owner(
    token: str,
    db: Session = Depends(get_db)
) -> Owner:
    """
    Get current owner from token (required)
    """
    owner = await get_current_owner(token, db)
    if not owner:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return owner

# ================= OTP (DUMMY) =================
class SendOtpRequest(BaseModel):
    email: str | None = None
    phone: str | None = None

class VerifyOtpRequest(BaseModel):
    email: str | None = None
    phone: str | None = None
    otp: str

@router.post("/send-otp")
def send_otp(data: SendOtpRequest):
    if not data.email and not data.phone:
        raise HTTPException(status_code=400, detail="email or phone required")

    return {"success": True, "otp": "123456", "message": "OTP sent (dummy)"}

@router.post("/verify-otp")
def verify_otp(data: VerifyOtpRequest):
    if data.otp != "123456":
        raise HTTPException(status_code=400, detail="Invalid OTP")

    return {"success": True, "message": "OTP verified"}

# ================= PASSWORD LOGIN =================
@router.post("/login")
async def login(request: Request, db: Session = Depends(get_db)):
    body = await request.json()

    login_id = body.get("login_id")
    password = body.get("password")

    if not login_id or not password:
        raise HTTPException(status_code=400, detail="login_id and password required")

    print(f"Login attempt for: {login_id}")

    # 1️⃣ Try USER
    user = (
        db.query(User)
        .filter(
            (User.email == login_id) | (User.phone == login_id),
            User.is_active == True,
        )
        .first()
    )

    if user:
        print(f"User found: {user.email}")
        # Try both verification methods for backward compatibility
        if verify_password(password, user.password_hash) or verify_password_bcrypt(password, user.password_hash):
            token = create_access_token(
                {"user_id": str(user.id), "role": user.role}
            )

            return {
                "success": True,
                "token": token,
                "role": user.role,
                "user": {
                    "id": str(user.id),
                    "name": user.name,
                    "email": user.email,
                    "phone": user.phone,
                },
            }
        else:
            print("Password verification failed for user")

    # 2️⃣ Try OWNER
    owner = (
        db.query(Owner)
        .filter(
            (Owner.email == login_id) | (Owner.phone == login_id),
            Owner.is_active == True,
        )
        .first()
    )

    if owner:
        print(f"Owner found: {owner.email}")
        # Try both verification methods for backward compatibility
        if verify_password(password, owner.password_hash) or verify_password_bcrypt(password, owner.password_hash):
            token = create_access_token(
                {"owner_id": str(owner.id), "role": "OWNER"}
            )

            return {
                "success": True,
                "token": token,
                "role": "OWNER",
                "owner": {
                    "id": str(owner.id),
                    "full_name": owner.full_name,
                    "email": owner.email,
                    "phone": owner.phone,
                },
            }
        else:
            print("Password verification failed for owner")

    raise HTTPException(status_code=401, detail="Invalid credentials")

# ================= OWNER LOGIN =================
class OwnerLoginRequest(BaseModel):
    login_id: str
    password: str

@router.post("/owner-login")
def owner_login(data: OwnerLoginRequest, db: Session = Depends(get_db)):
    print(f"Owner login attempt for: {data.login_id}")
    
    owner = (
        db.query(Owner)
        .filter(
            (Owner.login_id == data.login_id) | 
            (Owner.email == data.login_id) | 
            (Owner.phone == data.login_id),
            Owner.is_active == True,
        )
        .first()
    )

    if not owner:
        print("Owner not found")
        raise HTTPException(status_code=401, detail="Invalid credentials")

    print(f"Owner found: {owner.email}")
    print(f"Stored hash: {owner.password_hash[:20]}...")

    # Try both verification methods for backward compatibility
    if not (verify_password(data.password, owner.password_hash) or 
            verify_password_bcrypt(data.password, owner.password_hash)):
        print("Password verification failed")
        raise HTTPException(status_code=401, detail="Invalid credentials")

    print("Password verified successfully")

    token = create_access_token({"owner_id": str(owner.id), "role": "OWNER"})

    return {
        "success": True,
        "token": token,
        "role": "OWNER",
        "owner": {
            "id": str(owner.id),
            "full_name": owner.full_name,
            "email": owner.email,
            "phone": owner.phone,
        },
    }

# ================= Debug Endpoints (Remove in production) =================
@router.get("/debug-users")
def debug_users(db: Session = Depends(get_db)):
    """Temporary endpoint to check users (REMOVE AFTER DEBUGGING)"""
    users = db.query(User).all()
    return [
        {
            "id": str(u.id),
            "email": u.email,
            "name": u.name,
            "password_hash_preview": u.password_hash[:20] + "..." if u.password_hash else None
        }
        for u in users
    ]

@router.get("/debug-owners")
def debug_owners(db: Session = Depends(get_db)):
    """Temporary endpoint to check owners (REMOVE AFTER DEBUGGING)"""
    owners = db.query(Owner).all()
    return [
        {
            "id": str(o.id),
            "email": o.email,
            "login_id": o.login_id,
            "full_name": o.full_name,
            "password_hash_preview": o.password_hash[:20] + "..." if o.password_hash else None
        }
        for o in owners
    ]

@router.post("/debug-hash")
def debug_hash(password: str):
    """Test password hashing"""
    from .security import hash_password as old_hash
    old_hashed = old_hash(password)
    new_hashed = get_password_hash(password)
    old_verified = verify_password(password, old_hashed)
    new_verified = verify_password_bcrypt(password, new_hashed)
    
    return {
        "password": password,
        "old_hash": old_hashed,
        "old_hash_verified": old_verified,
        "new_hash": new_hashed,
        "new_hash_verified": new_verified,
        "cross_verify_old_with_new": verify_password_bcrypt(password, old_hashed),
        "cross_verify_new_with_old": verify_password(password, new_hashed)
    }