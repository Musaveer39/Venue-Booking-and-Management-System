from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text, func

from app.database import SessionLocal
from app.models import Hall, Space, HallMedia

router = APIRouter(prefix="/halls", tags=["Halls"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# =========================================================
# OPTIMIZED LIST HALLS BY CITY WITH FILTERS
# =========================================================

@router.get("/")
def list_halls(
    city_id: str,
    db: Session = Depends(get_db),
    # Pagination
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=48),
    # Filters
    venue_type: str = Query(None, description="Filter by venue type"),
    max_capacity: int = Query(None, ge=1, description="Maximum capacity"),
    min_price: int = Query(None, ge=0, description="Minimum price"),
    max_price: int = Query(None, ge=0, description="Maximum price"),
    price_model: str = Query(None, description="RENT or PER_PERSON"),
    # Search
    search: str = Query(None, description="Search by name or address"),
    # Sorting
    sort_by: str = Query("default", description="price_low, price_high, capacity_low, capacity_high, name_asc"),
):
    """
    Optimized halls listing with server-side filtering, sorting, and pagination
    """
    offset = (page - 1) * page_size
    
    # Base CTE for halls with aggregated data
    base_query = text("""
        WITH hall_aggregates AS (
            SELECT 
                h.id,
                h.name,
                h.address,
                h.type,
                h.is_approved,
                h.city_id,
                COALESCE(SUM(s.capacity), 0) as total_capacity,
                MIN(s.price_half_day) as min_half_day,
                MIN(s.price_full_day) as min_full_day,
                MIN(s.price_per_person_veg) as min_veg,
                MIN(s.price_per_person_nonveg) as min_nonveg,
                COUNT(s.id) as spaces_count,
                -- Determine primary pricing model
                MODE() WITHIN GROUP (ORDER BY s.pricing_model NULLS LAST) as primary_pricing_model,
                -- Get cover image from HallMedia (VENUE_GENERAL category with is_cover=true)
                (
                    SELECT hm.file_url 
                    FROM hall_media hm 
                    WHERE hm.hall_id = h.id 
                      AND hm.category = 'VENUE_GENERAL' 
                      AND hm.is_cover = true 
                    LIMIT 1
                ) as cover_image
            FROM halls h
            LEFT JOIN spaces s ON s.hall_id = h.id
            WHERE h.city_id = :city_id AND h.is_approved = true
            GROUP BY h.id
        )
        SELECT 
            *,
            -- Calculate starting price based on available prices
            LEAST(
                COALESCE(min_half_day, 999999999),
                COALESCE(min_full_day, 999999999),
                COALESCE(min_veg, 999999999),
                COALESCE(min_nonveg, 999999999)
            ) as starting_price
        FROM hall_aggregates
        WHERE 1=1
    """)
    
    # Build filter conditions
    filters = []
    params = {"city_id": city_id}
    
    if venue_type:
        filters.append("type = :venue_type")
        params["venue_type"] = venue_type
    
    if max_capacity:
        filters.append("total_capacity <= :max_capacity OR total_capacity = 0")
        params["max_capacity"] = max_capacity
    
    if price_model:
        filters.append("primary_pricing_model = :price_model")
        params["price_model"] = price_model
    
    if min_price:
        filters.append("""
            (min_half_day >= :min_price OR min_full_day >= :min_price 
             OR min_veg >= :min_price OR min_nonveg >= :min_price)
        """)
        params["min_price"] = min_price
    
    if max_price:
        filters.append("""
            (min_half_day <= :max_price OR min_full_day <= :max_price 
             OR min_veg <= :max_price OR min_nonveg <= :max_price)
        """)
        params["max_price"] = max_price
    
    if search:
        filters.append("(name ILIKE :search OR address ILIKE :search)")
        params["search"] = f"%{search}%"
    
    # Add filters to query
    filter_clause = " AND ".join(filters) if filters else "1=1"
    full_query = base_query.text.replace("WHERE 1=1", f"WHERE {filter_clause}")
    
    # Get total count for pagination
    count_query = text(f"""
        SELECT COUNT(*) FROM ({full_query}) as filtered
    """)
    total = db.execute(count_query, params).scalar() or 0
    
    # Add sorting
    order_clause = "ORDER BY "
    if sort_by == "price_low":
        order_clause += "starting_price ASC NULLS LAST"
    elif sort_by == "price_high":
        order_clause += "starting_price DESC NULLS LAST"
    elif sort_by == "capacity_low":
        order_clause += "total_capacity ASC NULLS LAST"
    elif sort_by == "capacity_high":
        order_clause += "total_capacity DESC NULLS LAST"
    elif sort_by == "name_asc":
        order_clause += "name ASC"
    else:
        order_clause += "name ASC"  # default
    
    # Add pagination
    final_query = text(f"""
        {full_query}
        {order_clause}
        LIMIT :limit OFFSET :offset
    """)
    params["limit"] = page_size
    params["offset"] = offset
    
    results = db.execute(final_query, params).fetchall()
    
    # Transform results
    halls = []
    for row in results:
        # Determine pricing model and prices
        pricing_model = row.primary_pricing_model
        price_half = row.min_half_day
        price_full = row.min_full_day
        price_veg = row.min_veg
        price_nonveg = row.min_nonveg
        
        halls.append({
            "id": str(row.id),
            "name": row.name,
            "address": row.address,
            "type": row.type,
            "capacity": row.total_capacity if row.total_capacity > 0 else None,
            "pricing_model": pricing_model,
            "price_half_day": price_half,
            "price_full_day": price_full,
            "price_per_person_veg": price_veg,
            "price_per_person_nonveg": price_nonveg,
            "image_url": row.cover_image,
            "spaces_count": row.spaces_count,
            "starting_price": row.starting_price if row.starting_price != 999999999 else None
        })
    
    return {
        "halls": halls,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size
    }


# =========================================================
# GET SINGLE HALL DETAILS (UPDATED TO USE HallMedia)
# =========================================================

@router.get("/{hall_id}")
def get_hall_details(hall_id: str, db: Session = Depends(get_db)):
    """
    Get detailed information about a specific hall including spaces and all media
    """
    hall = (
        db.query(Hall)
        .filter(Hall.id == hall_id, Hall.is_approved == True)
        .first()
    )

    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")

    # Get spaces
    spaces = db.query(Space).filter(Space.hall_id == hall.id).all()
    
    # Get all media for the hall using HallMedia
    all_media = db.query(HallMedia).filter(HallMedia.hall_id == hall.id).all()

    total_capacity = sum(s.capacity or 0 for s in spaces)

    # Get pricing model from spaces
    pricing_model = None
    for s in spaces:
        if s.pricing_model:
            pricing_model = s.pricing_model
            break

    half_prices = [s.price_half_day for s in spaces if s.price_half_day]
    full_prices = [s.price_full_day for s in spaces if s.price_full_day]
    veg_prices = [s.price_per_person_veg for s in spaces if s.price_per_person_veg]
    nonveg_prices = [s.price_per_person_nonveg for s in spaces if s.price_per_person_nonveg]

    # Get cover image from HallMedia (VENUE_GENERAL category with is_cover=true)
    cover = next(
        (m for m in all_media if m.category == "VENUE_GENERAL" and m.is_cover), 
        None
    )

    # Organize media by category
    venue_general_images = [
        {
            "id": str(m.id),
            "url": m.file_url,
            "file_name": m.file_name,
            "is_cover": m.is_cover,
            "display_order": m.display_order,
            "created_at": m.created_at.isoformat() if m.created_at else None
        }
        for m in all_media if m.category == "VENUE_GENERAL"
    ]
    
    # Sort venue images: cover first, then by display order
    venue_general_images.sort(key=lambda x: (not x["is_cover"], x["display_order"]))
    
    # Get space-specific images
    space_images = {}
    for space in spaces:
        space_media = [
            {
                "id": str(m.id),
                "url": m.file_url,
                "file_name": m.file_name,
                "display_order": m.display_order
            }
            for m in all_media 
            if m.category == "SPACE" and m.space_id == space.id
        ]
        space_media.sort(key=lambda x: x["display_order"])
        
        if space_media:
            space_images[str(space.id)] = {
                "space_id": str(space.id),
                "space_name": space.name,
                "images": space_media
            }
    
    # Get menu files
    menus = [
        {
            "id": str(m.id),
            "url": m.file_url,
            "file_name": m.file_name,
            "media_type": m.media_type
        }
        for m in all_media if m.category == "MENU"
    ]
    
    # Get rules files
    rules = [
        {
            "id": str(m.id),
            "url": m.file_url,
            "file_name": m.file_name,
            "media_type": m.media_type
        }
        for m in all_media if m.category == "RULES"
    ]

    # Build spaces detail with their images
    spaces_detail = []
    for space in spaces:
        space_media = space_images.get(str(space.id), {}).get("images", [])
        
        spaces_detail.append({
            "id": str(space.id),
            "name": space.name,
            "capacity": space.capacity,
            "pricing_model": space.pricing_model,
            "price_half_day": space.price_half_day,
            "price_full_day": space.price_full_day,
            "price_per_person_veg": space.price_per_person_veg,
            "price_per_person_nonveg": space.price_per_person_nonveg,
            "images": space_media
        })

    return {
        "id": str(hall.id),
        "name": hall.name,
        "address": hall.address,
        "type": hall.type,
        "capacity": total_capacity if total_capacity > 0 else None,
        "pricing_model": pricing_model,
        "price_half_day": min(half_prices) if half_prices else None,
        "price_full_day": min(full_prices) if full_prices else None,
        "price_per_person_veg": min(veg_prices) if veg_prices else None,
        "price_per_person_nonveg": min(nonveg_prices) if nonveg_prices else None,
        "cover_image": cover.file_url if cover else None,
        "images": venue_general_images,
        "spaces": spaces_detail,
        "menus": menus,
        "rules": rules
    }


# =========================================================
# HALL IMAGES (UPDATED TO USE HallMedia)
# =========================================================

@router.get("/{hall_id}/images")
def get_hall_images(
    hall_id: str, 
    db: Session = Depends(get_db)
):
    """
    Get all venue general images for a hall (for backward compatibility)
    """
    query = text("""
        SELECT 
            id,
            file_url as image_url,
            is_cover,
            file_name,
            display_order
        FROM hall_media
        WHERE hall_id = :hall_id 
          AND category = 'VENUE_GENERAL'
        ORDER BY is_cover DESC, display_order ASC, created_at ASC
    """)
    
    results = db.execute(query, {"hall_id": hall_id}).fetchall()
    
    return {
        "images": [
            {
                "id": str(row.id),
                "url": row.image_url,
                "is_cover": row.is_cover,
                "file_name": row.file_name
            }
            for row in results
        ]
    }


# =========================================================
# NEW ENDPOINT: GET ALL MEDIA BY CATEGORY
# =========================================================

@router.get("/{hall_id}/media")
def get_hall_media_by_category(
    hall_id: str,
    category: str = Query(None, description="Filter by category: VENUE_GENERAL, SPACE, MENU, RULES"),
    db: Session = Depends(get_db)
):
    """
    Get media for a hall filtered by category
    """
    query = db.query(HallMedia).filter(HallMedia.hall_id == hall_id)
    
    if category:
        query = query.filter(HallMedia.category == category)
    
    query = query.order_by(HallMedia.category, HallMedia.display_order, HallMedia.created_at)
    
    results = query.all()
    
    return [
        {
            "id": str(m.id),
            "url": m.file_url,
            "file_name": m.file_name,
            "media_type": m.media_type,
            "category": m.category,
            "space_id": str(m.space_id) if m.space_id else None,
            "is_cover": m.is_cover,
            "display_order": m.display_order,
            "created_at": m.created_at.isoformat() if m.created_at else None
        }
        for m in results
    ]