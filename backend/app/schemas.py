from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from typing import Literal

class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class LoginIn(BaseModel):
    email: EmailStr
    password: str
    

# =========================================================
# FORGOT PASSWORD SCHEMAS
# =========================================================

class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=20, max_length=256)

    new_password: str = Field(
        min_length=8,
        max_length=128
    )

class PropertyIn(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    property_type: str = "Apartment"

    area_sqft: float = Field(gt=100, le=50000)
    bedrooms: int = Field(ge=0, le=20)
    bathrooms: int = Field(ge=0, le=20)

    location: str
    locality: str = ""

    property_age: int = Field(default=0, ge=0, le=150)
    furnishing: str = "Unfurnished"
    floor_number: int = Field(default=0, ge=0, le=200)
    parking: bool = False

    amenities: list[str] = Field(default_factory=list)

    price: float = Field(gt=0)
    listing_type: Literal["Buy", "Rent"] = "Buy"


class PredictIn(BaseModel):
    area_sqft: float = Field(gt=100, le=50000)
    bedrooms: int = Field(ge=0, le=20)
    bathrooms: int = Field(ge=0, le=20)
    location: str
    property_type: str = "Apartment"
    property_age: int = 0
    furnishing: str = "Unfurnished"
    floor_number: int = 0
    parking: bool = False
    amenities: list[str] = []

class InvestmentIn(BaseModel):
    property_price: float = Field(gt=0)
    monthly_rent: float = Field(gt=0)
    annual_expenses: float = Field(default=0, ge=0)
    down_payment_percent: float = Field(default=20, gt=0, le=100)

from pydantic import BaseModel, Field
from typing import Literal


class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    text: str


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatHistoryItem] = Field(default_factory=list)
class PropertyOut(PropertyIn):
    id: int
    image_url: Optional[str] = None

    class Config:
        from_attributes = True