# SmartEstate AI — Full Stack Premium Starter

A runnable full-stack real-estate valuation application:
- React + Vite frontend
- FastAPI backend
- MySQL + SQLAlchemy
- JWT authentication and customer/admin roles
- Linear Regression, Random Forest and Gradient Boosting model comparison
- Property profile management and prediction history
- Indicative valuation PDF reports
- Rental yield / down-payment calculator
- Built-in property guidance assistant (LLM integration is not connected)
- Admin overview and subscription-plan display scaffold

## 1. Requirements
- Python 3.10+ (Python 3.11 or 3.12 recommended)
- Node.js 18+
- MySQL Server 8+

## 2. Create MySQL database
Open MySQL Workbench or MySQL command line:

```sql
CREATE DATABASE smartestate_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 3. Start backend (Windows PowerShell)
```powershell
cd backend
python -m venv venv
.env\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
Edit `backend/.env` and set your MySQL password and a strong `SECRET_KEY`.
Example:
`DATABASE_URL=mysql+pymysql://root:YOUR_PASSWORD@127.0.0.1:3306/smartestate_ai`

Generate demo data and create tables on first API startup:
```powershell
python generate_dataset.py
uvicorn app.main:app --reload
```
Backend: http://localhost:8000
Swagger docs: http://localhost:8000/docs

### Create an admin account
Open a second backend terminal, activate venv, then:
```powershell
python -m app.create_admin
```
Use the email/password you create to sign in. Do not use a shared or default admin password.

## 4. Start frontend
Open another terminal:
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```
Open http://localhost:5173

## 5. Main workflow
1. Register a normal customer account.
2. Sign in.
3. Open Property Analysis and submit property features.
4. View estimate, indicative range and algorithm comparison.
5. Download PDF valuation report.
6. Save property profiles in My Properties.
7. Use Investment Analyzer for gross/net rental yield.
8. Sign in as the admin account to access Admin Console.

## 6. API overview
- POST `/api/auth/register`, `/api/auth/login`
- GET `/api/auth/me`
- POST/GET/DELETE `/api/properties`
- POST/GET `/api/predictions`
- GET `/api/models`
- POST `/api/predict/compare`
- POST `/api/investment/analyze`
- POST `/api/reports/{prediction_id}/pdf`
- POST `/api/assistant/chat`
- GET `/api/admin/overview`
- GET `/api/plans`

## 7. Important production-readiness notes
This is a complete learning/demo starter, not a certified commercial valuation product.
- The included dataset is synthetic and generated from illustrative assumptions. Do not market its predictions as real market valuations.
- The low/high estimate is a simple ±10% display band, not a calibrated confidence interval.
- Location field currently captures city/locality text. Nearby schools, hospitals, metro stops and map intelligence are not connected to a live provider yet.
- Assistant currently uses deterministic built-in guidance. Add a vetted LLM provider, prompt protections, usage limits and privacy controls before calling it an AI chatbot.
- Subscription tiers are displayed, but no payment gateway or paid-plan enforcement is connected. Integrate a payment provider and verify webhooks server-side before accepting payments.
- Add Alembic migrations, automated tests, rate limiting, audit logs, HTTPS, secrets management, backups, monitoring and security review before production deployment.
- Prediction API currently uses Random Forest as the saved estimate; comparison endpoint returns all three models. Evaluate against a real, representative holdout dataset before choosing a production model.

## 8. Suggested next upgrades
- Upload real licensed property sales/listing data and build location-specific models.
- Add geocoding and nearby-place APIs with attribution and verified distances.
- Add listing images and cloud object storage.
- Add Alembic migrations and pytest integration tests.
- Add provider-backed LLM assistant with transparent citations and safety guardrails.
- Add payment checkout, signed webhook verification, invoices and subscription enforcement.
