from app.database import SessionLocal, Base, engine
from app.models import User
from app.security import hash_password

Base.metadata.create_all(bind=engine)
email=input("Admin email: ").strip().lower()
name=input("Admin full name: ").strip()
password=input("Admin password (min 8 chars): ")
if len(password)<8: raise SystemExit("Password must be at least 8 characters")
db=SessionLocal()
try:
    if db.query(User).filter(User.email==email).first():
        raise SystemExit("This email already exists")
    db.add(User(full_name=name,email=email,password_hash=hash_password(password),role="admin",plan="business"))
    db.commit()
    print("Admin created successfully")
finally:
    db.close()
