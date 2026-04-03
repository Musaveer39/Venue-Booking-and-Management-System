from sqlalchemy import Column, String, Boolean, Date, Integer, ForeignKey, Text, DateTime, ARRAY, JSON, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.ext.declarative import declarative_base
import uuid
from datetime import datetime
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship

Base = declarative_base()


class City(Base):
    __tablename__ = "cities"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String)
    state = Column(String)


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=True)
    phone = Column(String, unique=True, index=True, nullable=True)

    password_hash = Column(String, nullable=False)

    role = Column(String, default="USER")  # USER | ADMIN | HALL_OWNER
    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    # Add this relationship
    bookings = relationship("Booking", back_populates="user", foreign_keys="Booking.user_id")


class Owner(Base):
    __tablename__ = "owners"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    phone = Column(String, unique=True, nullable=False)

    login_id = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)

    city_id = Column(UUID(as_uuid=True), ForeignKey("cities.id"))

    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    halls = relationship("Hall", back_populates="owner")


class Hall(Base):
    __tablename__ = "halls"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    owner_id = Column(
        UUID(as_uuid=True),
        ForeignKey("owners.id", ondelete="CASCADE"),
        nullable=False
    )

    name = Column(String, nullable=False)
    city_id = Column(UUID(as_uuid=True), ForeignKey("cities.id"))
    address = Column(Text)

    type = Column(String, nullable=True)

    is_approved = Column(Boolean, default=False)

    owner = relationship("Owner", back_populates="halls")
    
    # One Hall → Many Spaces
    spaces = relationship(
        "Space",
        back_populates="hall",
        cascade="all, delete-orphan"
    )
    
    # One Hall → Many Media files (images, PDFs)
    media = relationship(
        "HallMedia",
        back_populates="hall",
        cascade="all, delete-orphan",
        order_by="HallMedia.display_order, HallMedia.created_at"
    )
    
    # Keep this for backward compatibility during transition
    images = relationship(
        "HallMedia",
        viewonly=True,
        primaryjoin="and_(Hall.id==HallMedia.hall_id, HallMedia.category=='VENUE_GENERAL')"
    )
    
    # Helper properties
    @property
    def venue_images(self):
        return [m for m in self.media if m.category == "VENUE_GENERAL"]
    
    @property
    def menu_files(self):
        return [m for m in self.media if m.category == "MENU"]
    
    @property
    def rules_files(self):
        return [m for m in self.media if m.category == "RULES"]


# Keep HallImage for backward compatibility during transition
# You can remove this after confirming all code is updated
class HallImage(Base):
    __tablename__ = "hall_images"
    
    __table_args__ = {'extend_existing': True}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    hall_id = Column(
        UUID(as_uuid=True),
        ForeignKey("halls.id", ondelete="CASCADE"),
        nullable=False
    )

    image_url = Column(Text, nullable=False)
    is_cover = Column(Boolean, default=False)

    created_at = Column(DateTime, server_default=func.now())

    # Relationship back to hall
    hall = relationship("Hall", viewonly=True)


class HallMedia(Base):
    __tablename__ = "hall_media"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    hall_id = Column(
        UUID(as_uuid=True),
        ForeignKey("halls.id", ondelete="CASCADE"),
        nullable=False
    )
    
    space_id = Column(
        UUID(as_uuid=True),
        ForeignKey("spaces.id", ondelete="CASCADE"),
        nullable=True  # Null for general venue media
    )

    media_type = Column(String, nullable=False)  # 'IMAGE' or 'PDF'
    category = Column(String, nullable=False)  # 'VENUE_GENERAL', 'SPACE', 'MENU', 'RULES'
    
    file_url = Column(Text, nullable=False)
    file_name = Column(String, nullable=True)
    file_size = Column(Integer, nullable=True)  # Size in bytes
    
    is_cover = Column(Boolean, default=False)  # Only for VENUE_GENERAL images
    display_order = Column(Integer, default=0)  # For sorting

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())

    # Relationships
    hall = relationship("Hall", back_populates="media")
    space = relationship("Space", back_populates="media")

    __table_args__ = (
        # Ensure only VENUE_GENERAL can have cover images
        CheckConstraint(
            "(category != 'VENUE_GENERAL' AND is_cover = FALSE) OR category = 'VENUE_GENERAL'",
            name="check_cover_only_for_general"
        ),
    )


class Space(Base):
    __tablename__ = "spaces"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    hall_id = Column(
        UUID(as_uuid=True),
        ForeignKey("halls.id", ondelete="CASCADE"),
        nullable=False
    )

    name = Column(String, nullable=False)
    description = Column(Text)
    area_sqft = Column(Integer)
    capacity = Column(Integer)

    pricing_model = Column(String)  # per_person / per_day / mixed

    price_half_day = Column(Integer)
    price_full_day = Column(Integer)

    price_per_person_veg = Column(Integer)
    price_per_person_nonveg = Column(Integer)
    
    # NEW: Minimum booking amount required
    booking_amount = Column(Integer, default=0)  # Minimum advance payment required

    is_available = Column(Boolean, default=True)

    hall = relationship("Hall", back_populates="spaces")
    
    # Media relationship
    media = relationship(
        "HallMedia",
        back_populates="space",
        cascade="all, delete-orphan",
        order_by="HallMedia.display_order, HallMedia.created_at"
    )


class HallSlot(Base):
    __tablename__ = "hall_slots"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    hall_id = Column(UUID(as_uuid=True), ForeignKey("halls.id"))
    date = Column(Date)
    slot_type = Column(String)
    is_booked = Column(Boolean, default=False)


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    
    # Store multiple space IDs as an array
    space_ids = Column(ARRAY(UUID(as_uuid=True)), nullable=False)
    
    date = Column(Date, nullable=False)
    slot_type = Column(String, nullable=False)  # AFTERNOON | EVENING | FULL_DAY
    
    # Pricing info
    pricing_model = Column(String)  # Can be "RENT", "PER_PERSON", or "MIXED"
    
    # Per-space details (parallel arrays to space_ids)
    guest_counts = Column(ARRAY(Integer), nullable=True)
    food_types = Column(ARRAY(String), nullable=True)  # VEG | NON_VEG for each space
    
    # Total amount (can be overridden by owner)
    total_amount = Column(Integer, nullable=False)
    
    # Discount
    discount_amount = Column(Integer, default=0)
    
    # Payment history - array of payment objects
    payments = Column(JSON, default=[])
    
    # For backward compatibility and quick calculations - total paid amount
    amount_paid = Column(Integer, default=0)
    
    # NEW: Temporary lock fields
    is_temp_lock = Column(Boolean, default=False)
    lock_expiry = Column(DateTime, nullable=True)
    
    booked_by_owner = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="bookings", foreign_keys=[user_id])