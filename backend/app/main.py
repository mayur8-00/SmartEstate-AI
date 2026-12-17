# =========================================================
# SMART ESTATE AI - MAIN BACKEND
# FastAPI + MySQL + SQLAlchemy + Gemini AI
# =========================================================

# =========================================================
# IMPORTS
# =========================================================

import os
import json
import hashlib
import secrets
import smtplib
import time
import random
from email.message import EmailMessage
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.security import decode_token

import os
from dotenv import load_dotenv
from openai import OpenAI

from pathlib import Path
from io import BytesIO
from datetime import datetime, timedelta
from uuid import uuid4

from dotenv import load_dotenv

from google import genai

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    UploadFile,
    File
)

from fastapi.security import OAuth2PasswordBearer
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr, Field

from sqlalchemy.orm import Session
from sqlalchemy import func, or_

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas


# =========================================================
# ENVIRONMENT CONFIGURATION
# =========================================================

# Project root = backend/
BASE_DIR = Path(__file__).resolve().parent.parent

# Correct .env location = backend/.env
ENV_PATH = BASE_DIR / ".env"

# Load environment variables
load_dotenv(
    dotenv_path=ENV_PATH,
    override=True
)

# Gemini configuration
GEMINI_API_KEY = (
    os.getenv("GEMINI_API_KEY") or ""
).strip()

GEMINI_MODEL = (
    os.getenv("GEMINI_MODEL") or "gemini-3.8-flash"
).strip()

# Debug configuration
print("\n====================================")
print("SMART ESTATE AI CONFIGURATION")
print("====================================")

print("ENV FILE:", ENV_PATH)
print("ENV FILE EXISTS:", ENV_PATH.exists())
print("Gemini API Key configured:", bool(GEMINI_API_KEY))
print("Gemini Model:", GEMINI_MODEL)

print("====================================\n")


# =========================================================
# OPENROUTER AI CONFIGURATION
# =========================================================

load_dotenv()

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")

OPENROUTER_MODEL = os.getenv(
    "OPENROUTER_MODEL",
    "nvidia/nemotron-3.5-lightning:free"
)

openrouter_client = None

if OPENROUTER_API_KEY:
    openrouter_client = OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=OPENROUTER_API_KEY,
        timeout=60,
    )

# =========================================================
# PROJECT IMPORTS
# =========================================================

from app.config import settings

from app.database import (
    Base,
    engine,
    get_db
)

from app.models import (
    User,
    Property,
    Prediction,
    Subscription,
    PasswordResetToken
)

from app.schemas import (
    RegisterIn,
    LoginIn,
    PropertyIn,
    PredictIn,
    InvestmentIn,
    ChatIn
)

from app.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_token
)

from app.ml import (
    MODELS,
    MODEL_METRICS,
    predict
)


# =========================================================
# FORGOT / RESET PASSWORD REQUEST SCHEMAS
# =========================================================

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=20, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


# =========================================================
# DATABASE INITIALIZATION
# =========================================================

Base.metadata.create_all(bind=engine)


# =========================================================
# FASTAPI APPLICATION
# =========================================================

app = FastAPI(
    title=settings.app_name,
    version="1.2.0",
    description=(
        "SmartEstate AI - Real Estate Marketplace "
        "and AI Valuation API"
    )
)


# =========================================================
# IMAGE UPLOAD CONFIGURATION
# =========================================================

UPLOAD_ROOT = BASE_DIR / "uploads"

UPLOAD_DIR = UPLOAD_ROOT / "properties"

UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True
)

app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOAD_ROOT)),
    name="uploads"
)


# =========================================================
# CORS CONFIGURATION
# =========================================================

origins = [
    origin.strip()
    for origin in settings.frontend_origins.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =========================================================
# AUTHENTICATION CONFIGURATION
# =========================================================

oauth2 = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login"
)


# =========================================================
# CURRENT USER
# =========================================================

def current_user(
    token: str = Depends(oauth2),
    db: Session = Depends(get_db)
):

    payload = decode_token(token)

    if not payload or not payload.get("sub"):

        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    try:

        user_id = int(payload["sub"])

    except (ValueError, TypeError):

        raise HTTPException(
            status_code=401,
            detail="Invalid token subject"
        )

    user = db.query(User).filter(
        User.id == user_id,
        User.is_active.is_(True)
    ).first()

    if not user:

        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    return user


# =========================================================
# ADMIN USER
# =========================================================

def admin_user(
    user: User = Depends(current_user)
):

    if user.role != "admin":

        raise HTTPException(
            status_code=403,
            detail="Admin access required"
        )

    return user


# =========================================================
# RESPONSE HELPER FUNCTIONS
# =========================================================

def property_dict(p):

    return {
        "id": p.id,

        "title": p.title,

        "property_type": p.property_type,

        "area_sqft": p.area_sqft,

        "bedrooms": p.bedrooms,

        "bathrooms": p.bathrooms,

        "location": p.location,

        "locality": p.locality,

        "property_age": p.property_age,

        "furnishing": p.furnishing,

        "floor_number": p.floor_number,

        "parking": p.parking,

        "amenities": [
            item.strip()
            for item in (p.amenities or "").split(",")
            if item.strip()
        ],

        "image_url": p.image_url,

        "price": p.price,

        "listing_type": p.listing_type,

        "is_published": p.is_published,

        "created_at": (
            p.created_at.isoformat()
            if p.created_at else None
        )
    }


def prediction_dict(p):

    return {
        "id": p.id,

        "estimated_price": p.estimated_price,

        "low_estimate": p.low_estimate,

        "high_estimate": p.high_estimate,

        "model_name": p.model_name,

        "input_snapshot": json.loads(
            p.input_snapshot
        ),

        "created_at": (
            p.created_at.isoformat()
            if p.created_at else None
        )
    }


# =========================================================
# ROOT API
# =========================================================

@app.get("/")
def root():

    return {
        "name": settings.app_name,
        "status": "online",
        "version": "1.2.0",
        "docs": "/docs"
    }


# =========================================================
# HEALTH CHECK API
# =========================================================

@app.get("/api/health")
def health():

    return {
        "status": "ok",
        "models": list(MODELS.keys()),
        "gemini_configured": bool(GEMINI_API_KEY),
        "gemini_model": GEMINI_MODEL
    }


# =========================================================
# AUTHENTICATION APIs
# =========================================================

# =========================================================
# GMAIL SMTP HELPER
# =========================================================

def send_password_reset_email(recipient_email: str, reset_link: str):
    """Send a one-time password reset link using Gmail SMTP."""
    mail_username = (os.getenv("MAIL_USERNAME") or "").strip()
    mail_password = (os.getenv("MAIL_PASSWORD") or "").strip()
    mail_from = (os.getenv("MAIL_FROM") or mail_username).strip()
    smtp_server = (os.getenv("SMTP_SERVER") or "smtp.gmail.com").strip()
    smtp_port = int(os.getenv("SMTP_PORT") or "587")

    if not mail_username or not mail_password:
        raise RuntimeError("Gmail SMTP credentials are missing in backend/.env")

    message = EmailMessage()
    message["Subject"] = "SmartEstate AI - Reset Your Password"
    message["From"] = mail_from
    message["To"] = recipient_email
    message.set_content(
        "Hello,\n\n"
        "We received a request to reset your SmartEstate AI password.\n\n"
        f"Use this link to reset your password: {reset_link}\n\n"
        "This link expires in 30 minutes and can be used only once.\n"
        "If you did not request this, you can ignore this email.\n\n"
        "Regards,\nSmartEstate AI Team"
    )

    with smtplib.SMTP(smtp_server, smtp_port, timeout=20) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(mail_username, mail_password)
        server.send_message(message)


# =========================================================
# FORGOT PASSWORD API
# =========================================================

@app.post("/api/auth/forgot-password")
def forgot_password(
    body: ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    email = str(body.email).strip().lower()

    user = db.query(User).filter(
        User.email == email,
        User.is_active.is_(True)
    ).first()

    # Do not reveal whether an email address is registered.
    generic_response = {
        "message": "If an account exists for this email, a password reset link will be sent."
    }

    if not user:
        return generic_response

    now = datetime.utcnow()

    # Invalidate any earlier unused reset links for this user.
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None)
    ).update(
        {PasswordResetToken.used_at: now},
        synchronize_session=False
    )

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=now + timedelta(minutes=30),
        used_at=None
    )

    try:
        db.add(reset_record)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create password reset request."
        )

    frontend_url = (os.getenv("FRONTEND_URL") or "http://localhost:5173").rstrip("/")
    reset_link = f"{frontend_url}/reset-password?token={raw_token}"

    try:
        send_password_reset_email(email, reset_link)
    except Exception as exc:
        print("PASSWORD RESET EMAIL ERROR:", type(exc).__name__, str(exc))
        raise HTTPException(
            status_code=503,
            detail="Unable to send reset email. Check Gmail SMTP settings in backend/.env."
        )

    return generic_response


# =========================================================
# RESET PASSWORD API
# =========================================================

@app.post("/api/auth/reset-password")
def reset_password(
    body: ResetPasswordRequest,
    db: Session = Depends(get_db)
):
    token_hash = hashlib.sha256(body.token.encode("utf-8")).hexdigest()
    now = datetime.utcnow()

    reset_record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.used_at.is_(None),
        PasswordResetToken.expires_at > now
    ).first()

    if not reset_record:
        raise HTTPException(
            status_code=400,
            detail="Invalid, expired or already used reset link."
        )

    user = db.query(User).filter(
        User.id == reset_record.user_id,
        User.is_active.is_(True)
    ).first()

    if not user:
        raise HTTPException(
            status_code=400,
            detail="Unable to reset password for this account."
        )

    try:
        user.password_hash = hash_password(body.new_password)

        # Mark every outstanding reset link for this user as used.
        db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None)
        ).update(
            {PasswordResetToken.used_at: now},
            synchronize_session=False
        )

        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Password reset failed. Please try again."
        )

    return {"message": "Password has been reset successfully. Please log in with your new password."}


@app.post("/api/auth/register")
def register(
    body: RegisterIn,
    db: Session = Depends(get_db)
):

    email = body.email.strip().lower()

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:

        raise HTTPException(
            status_code=409,
            detail="Email is already registered"
        )

    user = User(
        full_name=body.full_name,
        email=email,
        password_hash=hash_password(body.password)
    )

    try:

        db.add(user)

        db.flush()

        subscription = Subscription(
            user_id=user.id,
            plan="free",
            status="active"
        )

        db.add(subscription)

        db.commit()

        db.refresh(user)

    except Exception:

        db.rollback()
        raise

    return {
        "access_token": create_access_token(
            str(user.id),
            user.role
        ),

        "token_type": "bearer",

        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "plan": user.plan
        }
    }


# =========================================================
# LOGIN API
# =========================================================

@app.post("/api/auth/login")
def login(
    body: LoginIn,
    db: Session = Depends(get_db)
):

    email = body.email.strip().lower()

    user = db.query(User).filter(
        User.email == email
    ).first()

    if not user or not verify_password(
        body.password,
        user.password_hash
    ):

        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    if not user.is_active:

        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    return {
        "access_token": create_access_token(
            str(user.id),
            user.role
        ),

        "token_type": "bearer",

        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "plan": user.plan
        }
    }


# =========================================================
# CURRENT USER API
# =========================================================

@app.get("/api/auth/me")
def me(
    user: User = Depends(current_user)
):

    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "plan": user.plan
    }

# =========================================================
# AUTHENTICATION DEPENDENCY
# =========================================================

bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db)
):
    token = credentials.credentials

    payload = decode_token(token)

    if not payload:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication token"
        )

    try:
        user_id = int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid user ID in token"
        )

    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    return user


# =========================================================
# PRIVATE PROPERTY APIs
# =========================================================

@app.post("/api/properties")
def create_property(
    body: PropertyIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only admin can add properties."
        )

    try:
        data = body.model_dump()
        data["amenities"] = ",".join(data["amenities"])

        new_property = Property(
            **data,
            owner_id=current_user.id,
            is_published=True
        )

        db.add(new_property)
        db.commit()
        db.refresh(new_property)

        return property_dict(new_property)

    except Exception:
        db.rollback()
        raise



# =========================================================
# LIST MY PROPERTIES
# =========================================================

@app.get("/api/properties")
def list_properties(
    db: Session = Depends(get_db),
    user: User = Depends(current_user)
):

    properties = db.query(Property).filter(
        Property.owner_id == user.id
    ).order_by(
        Property.created_at.desc()
    ).all()

    return [
        property_dict(p)
        for p in properties
    ]


# =========================================================
# PUBLIC MARKETPLACE PROPERTIES API
# =========================================================

@app.get("/api/public/properties")
def public_properties(

    q: str | None = None,

    listing_type: str | None = None,

    property_type: str | None = None,

    location: str | None = None,

    min_price: float | None = None,

    max_price: float | None = None,

    bedrooms: int | None = None,

    sort: str = "newest",

    skip: int = 0,

    limit: int = 20,

    db: Session = Depends(get_db)

):

    # Validate price range
    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):

        raise HTTPException(
            status_code=400,
            detail="Minimum price cannot exceed maximum price"
        )

    if min_price is not None and min_price < 0:

        raise HTTPException(
            status_code=400,
            detail="Minimum price cannot be negative"
        )

    if max_price is not None and max_price < 0:

        raise HTTPException(
            status_code=400,
            detail="Maximum price cannot be negative"
        )

    # Only published properties from active users
    query = db.query(Property).join(
        User,
        Property.owner_id == User.id
    ).filter(
        Property.is_published.is_(True),
        User.is_active.is_(True)
    )

    # Search
    if q and q.strip():

        search_term = f"%{q.strip()}%"

        query = query.filter(
            or_(
                Property.title.ilike(search_term),
                Property.location.ilike(search_term),
                Property.locality.ilike(search_term),
                Property.property_type.ilike(search_term)
            )
        )

    # Buy / Rent filter
    if listing_type and listing_type.strip():

        listing_value = listing_type.strip().lower()

        if listing_value not in ["buy", "rent"]:

            raise HTTPException(
                status_code=400,
                detail="listing_type must be Buy or Rent"
            )

        query = query.filter(
            func.lower(Property.listing_type)
            == listing_value
        )

    # Property type filter
    if property_type and property_type.strip():

        query = query.filter(
            func.lower(Property.property_type)
            == property_type.strip().lower()
        )

    # Location filter
    if location and location.strip():

        location_term = f"%{location.strip()}%"

        query = query.filter(
            or_(
                Property.location.ilike(location_term),
                Property.locality.ilike(location_term)
            )
        )

    # Minimum price
    if min_price is not None:

        query = query.filter(
            Property.price >= min_price
        )

    # Maximum price
    if max_price is not None:

        query = query.filter(
            Property.price <= max_price
        )

    # Bedrooms
    if bedrooms is not None:

        if bedrooms < 0:

            raise HTTPException(
                status_code=400,
                detail="Bedrooms cannot be negative"
            )

        query = query.filter(
            Property.bedrooms == bedrooms
        )

    # Sorting
    sort_options = {
        "newest": Property.created_at.desc(),
        "price_low": Property.price.asc(),
        "price_high": Property.price.desc()
    }

    if sort not in sort_options:

        raise HTTPException(
            status_code=400,
            detail="Invalid sort option"
        )

    query = query.order_by(
        sort_options[sort],
        Property.id.desc()
    )

    # Pagination
    skip = max(0, skip)

    limit = min(
        max(1, limit),
        100
    )

    total = query.count()

    properties = query.offset(
        skip
    ).limit(
        limit
    ).all()

    items = []

    for p in properties:

        items.append({

            "id": p.id,

            "title": p.title,

            "property_type": p.property_type,

            "listing_type": p.listing_type,

            "price": p.price,

            "area_sqft": p.area_sqft,

            "bedrooms": p.bedrooms,

            "bathrooms": p.bathrooms,

            "location": p.location,

            "locality": p.locality,

            "property_age": p.property_age,

            "furnishing": p.furnishing,

            "floor_number": p.floor_number,

            "parking": p.parking,

            "amenities": [
                item.strip()
                for item in (p.amenities or "").split(",")
                if item.strip()
            ],

            "image_url": p.image_url,

            "created_at": (
                p.created_at.isoformat()
                if p.created_at else None
            ),

            "owner_name": (
                p.owner.full_name
                if p.owner else None
            )

        })

    return {
        "items": items,
        "total": total,
        "skip": skip,
        "limit": limit
    }


# =========================================================
# PROPERTY IMAGE UPLOAD API
# =========================================================

@app.post("/api/properties/{property_id}/image")
async def upload_property_image(
    property_id: int,
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(current_user)
):

    p = db.query(Property).filter(
        Property.id == property_id,
        Property.owner_id == user.id
    ).first()

    if not p:

        raise HTTPException(
            status_code=404,
            detail="Property not found"
        )

    allowed_types = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp"
    }

    if image.content_type not in allowed_types:

        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WEBP images are allowed"
        )

    contents = await image.read(
        5 * 1024 * 1024 + 1
    )

    if not contents:

        raise HTTPException(
            status_code=400,
            detail="Please select an image"
        )

    if len(contents) > 5 * 1024 * 1024:

        raise HTTPException(
            status_code=413,
            detail="Image size must be below 5 MB"
        )

    # Verify actual file signature
    is_jpeg = contents.startswith(
        b"\xff\xd8\xff"
    )

    is_png = contents.startswith(
        b"\x89PNG\r\n\x1a\n"
    )

    is_webp = (
        contents.startswith(b"RIFF")
        and contents[8:12] == b"WEBP"
    )

    valid_signatures = {
        "image/jpeg": is_jpeg,
        "image/png": is_png,
        "image/webp": is_webp
    }

    if not valid_signatures.get(
        image.content_type,
        False
    ):

        raise HTTPException(
            status_code=400,
            detail="Invalid image file"
        )

    extension = allowed_types[
        image.content_type
    ]

    filename = f"{uuid4().hex}{extension}"

    file_path = UPLOAD_DIR / filename

    old_image_url = p.image_url

    try:

        file_path.write_bytes(contents)

        p.image_url = (
            f"/uploads/properties/{filename}"
        )

        db.commit()

        db.refresh(p)

    except Exception:

        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail="Image upload failed"
        )

    # Delete previous image after successful upload
    if old_image_url:

        old_filename = Path(
            old_image_url
        ).name

        old_file = UPLOAD_DIR / old_filename

        if old_file.is_file():
            old_file.unlink()

    return {
        "message": "Property image uploaded successfully",
        "image_url": p.image_url,
        "property": property_dict(p)
    }


# =========================================================
# DELETE PROPERTY API
# =========================================================

@app.delete("/api/properties/{property_id}")
def delete_property(
    property_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(current_user)
):

    p = db.query(Property).filter(
        Property.id == property_id,
        Property.owner_id == user.id
    ).first()

    if not p:

        raise HTTPException(
            status_code=404,
            detail="Property not found"
        )

    if p.image_url:

        filename = Path(
            p.image_url
        ).name

        image_file = UPLOAD_DIR / filename

        if image_file.is_file():
            image_file.unlink()

    db.delete(p)

    db.commit()

    return {
        "message": "Property deleted successfully"
    }


# =========================================================
# PREDICTION APIs
# =========================================================

@app.post("/api/predictions")
def create_prediction(
    body: PredictIn,
    db: Session = Depends(get_db),
    user: User = Depends(current_user)
):

    selected_model = "Random Forest"

    estimate, low, high = predict(
        body,
        selected_model
    )

    snapshot = body.model_dump()

    record = Prediction(
        user_id=user.id,
        estimated_price=estimate,
        low_estimate=low,
        high_estimate=high,
        model_name=selected_model,
        input_snapshot=json.dumps(snapshot)
    )

    try:

        db.add(record)

        db.commit()

        db.refresh(record)

    except Exception:

        db.rollback()
        raise

    return prediction_dict(record)


# =========================================================
# PREDICTION HISTORY
# =========================================================

@app.get("/api/predictions")
def history(
    db: Session = Depends(get_db),
    user: User = Depends(current_user)
):

    rows = db.query(Prediction).filter(
        Prediction.user_id == user.id
    ).order_by(
        Prediction.created_at.desc()
    ).limit(100).all()

    return [
        prediction_dict(p)
        for p in rows
    ]


# =========================================================
# MODEL METRICS API
# =========================================================

@app.get("/api/models")
def model_metrics():

    return {
        "models": MODEL_METRICS,
        "selected_model": "Random Forest"
    }


# =========================================================
# MODEL COMPARISON API
# =========================================================

@app.post("/api/predict/compare")
def compare_models(
    body: PredictIn
):

    result = []

    from app.ml import input_frame

    for name, model in MODELS.items():

        val = max(
            0.0,
            float(
                model.predict(
                    input_frame(body)
                )[0]
            )
        )

        result.append({
            "model": name,
            "estimated_price": round(val, 2)
        })

    return result


# =========================================================
# INVESTMENT ANALYZER API
# =========================================================

@app.post("/api/investment/analyze")
def investment(
    body: InvestmentIn
):

    if body.property_price <= 0:

        raise HTTPException(
            status_code=400,
            detail="Property price must be greater than zero"
        )

    if body.monthly_rent < 0:

        raise HTTPException(
            status_code=400,
            detail="Monthly rent cannot be negative"
        )

    if body.annual_expenses < 0:

        raise HTTPException(
            status_code=400,
            detail="Annual expenses cannot be negative"
        )

    if not 0 <= body.down_payment_percent <= 100:

        raise HTTPException(
            status_code=400,
            detail="Down payment percentage must be between 0 and 100"
        )

    annual_rent = body.monthly_rent * 12

    gross = (
        annual_rent / body.property_price
    ) * 100

    net = (
        (annual_rent - body.annual_expenses)
        / body.property_price
    ) * 100

    down = (
        body.property_price
        * body.down_payment_percent
        / 100
    )

    return {
        "annual_rent": round(annual_rent, 2),

        "gross_yield_percent": round(gross, 2),

        "net_yield_percent": round(net, 2),

        "estimated_down_payment": round(down, 2),

        "monthly_rent": body.monthly_rent,

        "note": (
            "Indicative calculation only; excludes taxes, "
            "financing costs, vacancy and transaction fees."
        )
    }


# =========================================================
# PDF VALUATION REPORT API
# =========================================================

@app.post("/api/reports/{prediction_id}/pdf")
def pdf_report(
    prediction_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(current_user)
):

    p = db.query(Prediction).filter(
        Prediction.id == prediction_id,
        Prediction.user_id == user.id
    ).first()

    if not p:

        raise HTTPException(
            status_code=404,
            detail="Prediction not found"
        )

    snap = json.loads(
        p.input_snapshot
    )

    buff = BytesIO()

    c = canvas.Canvas(
        buff,
        pagesize=A4
    )

    width, height = A4

    # Header background
    c.setFillColorRGB(
        0.08,
        0.16,
        0.31
    )

    c.rect(
        0,
        height - 125,
        width,
        125,
        fill=1,
        stroke=0
    )

    # Header title
    c.setFillColorRGB(
        1,
        1,
        1
    )

    c.setFont(
        "Helvetica-Bold",
        22
    )

    c.drawString(
        48,
        height - 62,
        "SmartEstate AI"
    )

    c.setFont(
        "Helvetica",
        11
    )

    c.drawString(
        48,
        height - 84,
        "Property Valuation Report"
    )

    # Main content
    c.setFillColorRGB(
        0.12,
        0.17,
        0.25
    )

    y = height - 165

    c.setFont(
        "Helvetica-Bold",
        14
    )

    c.drawString(
        48,
        y,
        "Estimated market value"
    )

    c.setFont(
        "Helvetica-Bold",
        25
    )

    c.drawString(
        48,
        y - 38,
        f"INR {p.estimated_price:,.0f}"
    )

    c.setFont(
        "Helvetica",
        11
    )

    c.drawString(
        48,
        y - 63,
        (
            f"Indicative range: "
            f"INR {p.low_estimate:,.0f} - "
            f"INR {p.high_estimate:,.0f}"
        )
    )

    y -= 115

    c.setFont(
        "Helvetica-Bold",
        13
    )

    c.drawString(
        48,
        y,
        "Property details"
    )

    y -= 25

    c.setFont(
        "Helvetica",
        11
    )

    details = [
        (
            "Area",
            f'{snap["area_sqft"]:,.0f} sq ft'
        ),

        (
            "Bedrooms",
            str(snap["bedrooms"])
        ),

        (
            "Bathrooms",
            str(snap["bathrooms"])
        ),

        (
            "Location",
            str(snap["location"])
        ),

        (
            "Property type",
            str(snap["property_type"])
        ),

        (
            "Age",
            f'{snap["property_age"]} years'
        ),

        (
            "Furnishing",
            str(snap["furnishing"])
        ),

        (
            "Model",
            p.model_name
        )
    ]

    for label, value in details:

        c.drawString(
            55,
            y,
            f"{label}: {value}"
        )

        y -= 20

    y -= 12

    c.setFont(
        "Helvetica",
        9
    )

    c.drawString(
        48,
        y,
        (
            "This is an automated estimate based on "
            "the supplied details and demo/training data."
        )
    )

    c.drawString(
        48,
        y - 15,
        (
            "It is not a certified valuation, lending "
            "appraisal, or guarantee of sale price."
        )
    )

    c.drawString(
        48,
        45,
        (
            f"Generated: "
            f"{datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"
        )
    )

    c.save()

    buff.seek(0)

    return StreamingResponse(
        buff,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f"attachment; "
                f"filename=smartestate-report-{p.id}.pdf"
            )
        }
    )


# =========================================================
# GEMINI AI ASSISTANT SYSTEM PROMPT
# =========================================================

REAL_ESTATE_SYSTEM_PROMPT = """
You are SmartEstate AI, a helpful and intelligent
real-estate assistant.

Your responsibilities:

1. Answer questions about buying and selling properties.
2. Explain rental yield, ROI, property valuation and investment.
3. Explain real-estate terminology in simple language.
4. Help users understand property documents and home loans.
5. Discuss property locations, amenities and market research.
6. Help users understand property prices and comparisons.
7. Answer general questions naturally, including greetings.
8. Ask relevant follow-up questions when information is missing.

IMPORTANT RULES:

- Be conversational, friendly and professional.
- Give useful answers instead of repeating generic messages.
- Use examples and calculations where appropriate.
- Explain technical terms in simple language.
- If the user asks for real estate agents, ask for their
  preferred city or locality if missing.
- Never invent real estate agent names, phone numbers,
  addresses, property listings or live market prices.
- You do not have access to live property listings or verified
  agent directories unless a search tool is connected.
- Clearly distinguish estimates from verified facts.
- Do not claim to be a certified property valuer, lawyer
  or financial advisor.
- If a question is unrelated to real estate, answer politely
  if it is a general question.
- Respond in the language used by the user.
"""


# =========================================================
# OPENROUTER AI ASSISTANT API
# =========================================================

@app.post("/api/assistant/chat")
def assistant(
    body: ChatIn,
    user: User = Depends(current_user)
):
    print("\n========== OPENROUTER DEBUG ==========")
    print("Assistant endpoint called")
    print("API key configured:", bool(OPENROUTER_API_KEY))
    print("Model:", OPENROUTER_MODEL)
    print("User ID:", user.id)
    print("======================================\n")

    if not openrouter_client:
        raise HTTPException(
            status_code=503,
            detail="OpenRouter API key is not configured. Check backend/.env."
        )

    message = (body.message or "").strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    # -----------------------------------------------------
    # BUILD CONVERSATION HISTORY
    # -----------------------------------------------------

    transcript_parts = [
        "SYSTEM INSTRUCTIONS:\n",
        REAL_ESTATE_SYSTEM_PROMPT.strip(),
        "\n\nCONVERSATION HISTORY:\n",
    ]

    history_items = body.history or []

    for item in history_items[-12:]:
        text_value = (getattr(item, "text", "") or "").strip()

        if not text_value:
            continue

        item_role = getattr(item, "role", "user")

        speaker = (
            "Assistant"
            if item_role == "assistant"
            else "User"
        )

        transcript_parts.append(
            f"{speaker}: {text_value}\n"
        )

    transcript_parts.extend([
        "\nCURRENT USER MESSAGE:\n",
        message,
        "\n\nRespond to the current user message. "
        "Follow all system instructions and respond "
        "in the same language as the user."
    ])

    prompt = "".join(transcript_parts)

    # -----------------------------------------------------
    # CALL OPENROUTER
    # -----------------------------------------------------

    try:
        response = openrouter_client.chat.completions.create(
            model=OPENROUTER_MODEL,

            messages=[
                {
                    "role": "system",
                    "content": REAL_ESTATE_SYSTEM_PROMPT.strip()
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],

            max_tokens=900,
            temperature=0.2,

            extra_body={
                "reasoning": {
                    "max_tokens": 256,
                    "exclude": True
                }
            }
        )

        choice = response.choices[0]

        answer = (
            choice.message.content or ""
        ).strip()

        if not answer:
            raise RuntimeError(
                "OpenRouter returned an empty AI response."
            )

        if choice.finish_reason == "length":
            print(
                "WARNING: AI response may be incomplete."
            )

        print("\n========== OPENROUTER SUCCESS ==========")
        print("Model:", OPENROUTER_MODEL)
        print("Finish reason:", choice.finish_reason)
        print("Answer length:", len(answer))

        if response.usage:
            print("Token usage:", response.usage)

        print("========================================\n")

        return {
            "answer": answer,
            "mode": "openrouter-ai",
            "notice": (
                "AI-generated guidance. Verify property, "
                "legal and financial information independently."
            ),
        }

    except Exception as exc:

        print("\n========== OPENROUTER ERROR ==========")
        print("Error type:", type(exc).__name__)
        print("Error:", str(exc))
        print("======================================\n")

        status_code = getattr(exc, "status_code", None)

        if status_code == 429:
            raise HTTPException(
                status_code=503,
                detail=(
                    "The AI service is temporarily busy. "
                    "Please try again shortly."
                )
            )

        if status_code and status_code >= 500:
            raise HTTPException(
                status_code=503,
                detail=(
                    "The AI provider is temporarily unavailable. "
                    "Please try again."
                )
            )

        raise HTTPException(
            status_code=502,
            detail=(
                "The AI service could not process this request. "
                "Check the backend terminal for details."
            )
        )


# =========================================================
# ADMIN OVERVIEW API
# =========================================================

@app.get("/api/admin/overview")
def admin_overview(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_user)
):

    return {

        "users": db.query(
            func.count(User.id)
        ).scalar(),

        "properties": db.query(
            func.count(Property.id)
        ).scalar(),

        "predictions": db.query(
            func.count(Prediction.id)
        ).scalar(),

        "recent_users": [

            {
                "id": u.id,

                "name": u.full_name,

                "email": u.email,

                "role": u.role,

                "plan": u.plan
            }

            for u in db.query(User)
            .order_by(User.created_at.desc())
            .limit(8)
            .all()

        ]

    }


# =========================================================
# SUBSCRIPTION PLANS API
# =========================================================

@app.get("/api/plans")
def plans():

    return [

        {
            "name": "Free",

            "price_inr": 0,

            "features": [
                "Basic predictions",
                "Prediction history"
            ]
        },

        {
            "name": "Pro",

            "price_inr": 499,

            "features": [
                "Advanced reports",
                "Model comparison",
                "Investment analyzer"
            ]
        },

        {
            "name": "Business",

            "price_inr": 1999,

            "features": [
                "Team workflow",
                "Business analytics",
                "Priority support"
            ]
        }

    ]


# =========================================================
# END OF SMART ESTATE AI MAIN FILE
# =========================================================