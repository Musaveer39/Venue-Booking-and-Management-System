from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from sqlalchemy.orm import Session
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel
from typing import Optional, List
import uuid
import jwt
from fastapi.security import OAuth2PasswordBearer

from app.database import SessionLocal
from app.models import Hall, Space, HallMedia, Owner
from app.core.supabase import supabase

router = APIRouter(prefix="/media", tags=["Media"])

SECRET_KEY = "CHANGE_THIS_SECRET"
ALGORITHM = "HS256"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/owner-login", auto_error=False)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class SetCoverRequest(BaseModel):
    image_id: UUID

# Custom auth function for protected endpoints only
async def get_current_owner(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Owner:
    """
    Get current owner from token (for protected endpoints only)
    """
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        owner_id = payload.get("owner_id") or payload.get("sub")
        
        if not owner_id:
            raise HTTPException(status_code=401, detail="Invalid token: no owner identifier")
            
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")

    owner = db.query(Owner).filter(
        Owner.id == owner_id,
        Owner.is_active == True,
    ).first()

    if not owner:
        raise HTTPException(status_code=401, detail="Owner not found")

    return owner

# ==================== PUBLIC ENDPOINTS (No Auth Required) ====================

# Get all media for a hall (PUBLIC - no auth required)
@router.get("/hall/{hall_id}")
def get_hall_media(
    hall_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get all media for a hall organized by category (PUBLIC)
    """
    try:
        print(f"\n🔍 GET PUBLIC HALL MEDIA - Hall ID: {hall_id}")
        
        # Get hall (no auth check needed)
        hall = db.query(Hall).filter(
            Hall.id == hall_id,
        ).first()

        if not hall:
            # Return empty result instead of error for public endpoint
            return {
                "venue_general": [],
                "spaces": {},
                "menus": [],
                "rules": []
            }

        # Get all media for the hall
        media = db.query(HallMedia).filter(
            HallMedia.hall_id == hall_id
        ).order_by(
            HallMedia.display_order,
            HallMedia.created_at
        ).all()

        # Organize by category
        result = {
            "venue_general": [],
            "spaces": {},
            "menus": [],
            "rules": []
        }

        # Get space names
        spaces = {str(s.id): s.name for s in hall.spaces}

        for m in media:
            media_item = {
                "id": str(m.id),
                "url": m.file_url,
                "file_name": m.file_name,
                "media_type": m.media_type,
                "is_cover": m.is_cover,
                "display_order": m.display_order,
                "created_at": m.created_at.isoformat() if m.created_at else None
            }

            if m.category == "VENUE_GENERAL":
                result["venue_general"].append(media_item)
            elif m.category == "MENU":
                result["menus"].append(media_item)
            elif m.category == "RULES":
                result["rules"].append(media_item)
            elif m.category == "SPACE" and m.space_id:
                space_key = str(m.space_id)
                if space_key not in result["spaces"]:
                    result["spaces"][space_key] = {
                        "space_id": space_key,
                        "space_name": spaces.get(space_key, "Unknown Space"),
                        "images": []
                    }
                result["spaces"][space_key]["images"].append(media_item)

        return result
        
    except Exception as e:
        print(f"Error in get_hall_media: {str(e)}")
        # Return empty result on error for public endpoint
        return {
            "venue_general": [],
            "spaces": {},
            "menus": [],
            "rules": []
        }

# Get media for a specific space (PUBLIC - no auth required)
@router.get("/space/{space_id}")
def get_space_media(
    space_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get media for a specific space (PUBLIC)
    """
    try:
        media = db.query(HallMedia).filter(
            HallMedia.space_id == space_id,
            HallMedia.category == "SPACE"
        ).order_by(
            HallMedia.display_order,
            HallMedia.created_at
        ).all()

        return [
            {
                "id": str(m.id),
                "url": m.file_url,
                "file_name": m.file_name,
                "display_order": m.display_order,
                "created_at": m.created_at.isoformat() if m.created_at else None
            }
            for m in media
        ]
    except Exception as e:
        print(f"Error in get_space_media: {str(e)}")
        return []

# Get upload limits (PUBLIC - no auth required)
@router.get("/limits")
def get_upload_limits():
    """
    Get upload limits for each media category (PUBLIC)
    """
    return {
        "venue_general": {
            "max_files": 8,
            "max_size_mb": 5,
            "formats": ["JPEG", "PNG", "WebP"]
        },
        "space": {
            "max_files_per_space": 5,
            "max_size_mb": 5,
            "formats": ["JPEG", "PNG", "WebP"]
        },
        "menu": {
            "max_files": 3,
            "max_size_mb": 10,
            "formats": ["JPEG", "PNG", "PDF"]
        },
        "rules": {
            "max_files": 3,
            "max_size_mb": 10,
            "formats": ["JPEG", "PNG", "PDF"]
        }
    }

# ==================== PROTECTED ENDPOINTS (Auth Required) ====================

# Upload media (PROTECTED - owner only)
@router.post("/upload")
async def upload_media(
    hall_id: UUID = Form(...),
    category: str = Form(...),
    space_id: Optional[UUID] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    """
    Upload media files (images or PDFs) for a hall (OWNER ONLY)
    """
    try:
        # Verify hall ownership
        hall = db.query(Hall).filter(
            Hall.id == hall_id,
            Hall.owner_id == owner.id,
        ).first()

        if not hall:
            raise HTTPException(status_code=403, detail="Unauthorized")

        # Validate category
        valid_categories = ["VENUE_GENERAL", "SPACE", "MENU", "RULES"]
        if category not in valid_categories:
            raise HTTPException(status_code=400, detail="Invalid category")

        # If space-specific, verify space belongs to hall
        if category == "SPACE":
            if not space_id:
                raise HTTPException(status_code=400, detail="space_id required for SPACE category")
            
            space = db.query(Space).filter(
                Space.id == space_id,
                Space.hall_id == hall_id
            ).first()
            
            if not space:
                raise HTTPException(status_code=404, detail="Space not found")

        # Get file extension and create path
        ext = file.filename.split(".")[-1]
        path = f"halls/{hall_id}/{category}/{uuid.uuid4()}.{ext}"

        # Read file content
        content = await file.read()

        # Upload to Supabase
        try:
            supabase.storage.from_("hall-images").upload(
                path,
                content,
                {"content-type": file.content_type},
            )
        except Exception as e:
            print(f"Supabase upload error: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to upload file: {str(e)}")

        # Get public URL
        public_url = supabase.storage.from_("hall-images").get_public_url(path)

        # Check if this is the first venue general image (for cover)
        is_cover = False
        if category == "VENUE_GENERAL":
            existing_count = db.query(HallMedia).filter(
                HallMedia.hall_id == hall_id,
                HallMedia.category == "VENUE_GENERAL"
            ).count()
            is_cover = existing_count == 0

        # Determine media type
        media_type = "PDF" if file.content_type == "application/pdf" else "IMAGE"

        # Create media record
        media = HallMedia(
            hall_id=hall_id,
            space_id=space_id if category == "SPACE" else None,
            media_type=media_type,
            category=category,
            file_url=public_url,
            file_name=file.filename,
            file_size=len(content),
            is_cover=is_cover,
            display_order=0
        )

        db.add(media)
        db.commit()
        db.refresh(media)

        return {
            "success": True,
            "media_id": str(media.id),
            "url": public_url,
            "category": media.category,
            "is_cover": media.is_cover,
            "file_name": file.filename
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Unexpected error in upload_media: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

# Set cover image (PROTECTED - owner only)
@router.post("/set-cover/{media_id}")
def set_cover_image(
    media_id: UUID,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    """
    Set a venue general image as the cover image (OWNER ONLY)
    """
    media = db.query(HallMedia).join(Hall).filter(
        HallMedia.id == media_id,
        Hall.owner_id == owner.id
    ).first()

    if not media:
        raise HTTPException(status_code=404, detail="Media not found")

    if media.category != "VENUE_GENERAL":
        raise HTTPException(status_code=400, detail="Only venue general images can be set as cover")

    # Remove cover from all other venue general images
    db.query(HallMedia).filter(
        HallMedia.hall_id == media.hall_id,
        HallMedia.category == "VENUE_GENERAL",
        HallMedia.is_cover == True
    ).update({"is_cover": False})

    # Set new cover
    media.is_cover = True
    db.commit()

    return {"success": True, "message": "Cover image updated"}

# Delete media (PROTECTED - owner only)
@router.delete("/{media_id}")
def delete_media(
    media_id: UUID,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    """
    Delete a media item (OWNER ONLY)
    """
    media = db.query(HallMedia).join(Hall).filter(
        HallMedia.id == media_id,
        Hall.owner_id == owner.id
    ).first()

    if not media:
        raise HTTPException(status_code=404, detail="Media not found")

    hall_id = media.hall_id
    was_cover = media.is_cover

    # Delete from storage
    try:
        path = media.file_url.split("/storage/v1/object/public/hall-images/")[-1]
        supabase.storage.from_("hall-images").remove([path])
    except Exception as e:
        print(f"Error deleting from storage: {e}")

    # Delete from database
    db.delete(media)

    # If this was cover, set next image as cover
    if was_cover:
        next_cover = db.query(HallMedia).filter(
            HallMedia.hall_id == hall_id,
            HallMedia.category == "VENUE_GENERAL"
        ).first()
        if next_cover:
            next_cover.is_cover = True

    db.commit()

    return {"success": True}