
from sqlalchemy import (
    String,
    Integer,
    Float,
    DateTime,
    ForeignKey,
    Text,
    Boolean
)

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship
)

from typing import Optional
from datetime import datetime

from app.database import Base


# =========================================================
# USER MODEL
# =========================================================

class User(Base):

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    full_name: Mapped[str] = mapped_column(
        String(120)
    )

    email: Mapped[str] = mapped_column(
        String(180),
        unique=True,
        index=True
    )

    password_hash: Mapped[str] = mapped_column(
        String(255)
    )

    role: Mapped[str] = mapped_column(
        String(20),
        default="customer"
    )

    plan: Mapped[str] = mapped_column(
        String(20),
        default="free"
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow
    )

    properties = relationship(
        "Property",
        back_populates="owner",
        cascade="all, delete-orphan"
    )

    predictions = relationship(
        "Prediction",
        back_populates="user",
        cascade="all, delete-orphan"
    )


# =========================================================
# PROPERTY MODEL
# =========================================================

class Property(Base):

    __tablename__ = "properties"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id")
    )

    title: Mapped[str] = mapped_column(
        String(180)
    )

    property_type: Mapped[str] = mapped_column(
        String(40),
        default="Apartment"
    )

    area_sqft: Mapped[float] = mapped_column(
        Float
    )

    bedrooms: Mapped[int] = mapped_column(
        Integer
    )

    bathrooms: Mapped[int] = mapped_column(
        Integer
    )

    location: Mapped[str] = mapped_column(
        String(100)
    )

    locality: Mapped[str] = mapped_column(
        String(120),
        default=""
    )

    property_age: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    furnishing: Mapped[str] = mapped_column(
        String(30),
        default="Unfurnished"
    )

    floor_number: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    parking: Mapped[bool] = mapped_column(
        Boolean,
        default=False
    )

    amenities: Mapped[str] = mapped_column(
        Text,
        default=""
    )

    # Existing property image field
    image_url: Mapped[Optional[str]] = mapped_column(
        String(500),
        nullable=True,
        default=None
    )

    # NEW: Property price
    price: Mapped[float] = mapped_column(
        Float,
        default=0.0,
        server_default="0"
    )

    # NEW: Buy or Rent
    listing_type: Mapped[str] = mapped_column(
        String(20),
        default="Buy",
        server_default="Buy"
    )

    # NEW: Public marketplace visibility
    is_published: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="0"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow
    )

    owner = relationship(
        "User",
        back_populates="properties"
    )


# =========================================================
# PREDICTION MODEL
# =========================================================

class Prediction(Base):

    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id")
    )

    property_id: Mapped[int | None] = mapped_column(
        ForeignKey("properties.id"),
        nullable=True
    )

    estimated_price: Mapped[float] = mapped_column(
        Float
    )

    low_estimate: Mapped[float] = mapped_column(
        Float
    )

    high_estimate: Mapped[float] = mapped_column(
        Float
    )

    model_name: Mapped[str] = mapped_column(
        String(80)
    )

    input_snapshot: Mapped[str] = mapped_column(
        Text
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow
    )

    user = relationship(
        "User",
        back_populates="predictions"
    )


# =========================================================
# SUBSCRIPTION MODEL
# =========================================================

class Subscription(Base):

    __tablename__ = "subscriptions"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    plan: Mapped[str] = mapped_column(
        String(30),
        default="free"
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="trial"
    )

    provider_reference: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow
    )



# =========================================================
# PASSWORD RESET TOKEN MODEL
# =========================================================

class PasswordResetToken(Base):

    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    token_hash: Mapped[str] = mapped_column(
        String(64),
        unique=True,
        index=True
    )

    expires_at: Mapped[datetime] = mapped_column(
        DateTime
    )

    used_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime,
        nullable=True,
        default=None
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow
    )
