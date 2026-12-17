from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.base import clone

DATA = Path(__file__).resolve().parents[1] / "data" / "housing.csv"
NUMERIC = ["area_sqft", "bedrooms", "bathrooms", "property_age", "floor_number", "parking"]
CATEGORICAL = ["location", "property_type", "furnishing"]

def load_dataset():
    return pd.read_csv(DATA)

def build_pipeline(estimator):
    prep = ColumnTransformer([
        ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scale", StandardScaler())]), NUMERIC),
        ("cat", Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("onehot", OneHotEncoder(handle_unknown="ignore"))]), CATEGORICAL)
    ])
    return Pipeline([("prep", prep), ("model", estimator)])

def train_models():
    data = load_dataset()
    X = data[NUMERIC + CATEGORICAL]
    y = data["price_inr"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=.2, random_state=42)
    candidates = {
        "Linear Regression": LinearRegression(),
        "Random Forest": RandomForestRegressor(n_estimators=180, max_depth=16, random_state=42, n_jobs=-1),
        "Gradient Boosting": GradientBoostingRegressor(n_estimators=150, learning_rate=.05, max_depth=3, random_state=42)
    }
    models, metrics = {}, []
    for name, estimator in candidates.items():
        pipe = build_pipeline(estimator)
        pipe.fit(X_train, y_train)
        pred = pipe.predict(X_test)
        models[name] = pipe
        metrics.append({
            "model": name,
            "mae": round(float(mean_absolute_error(y_test, pred)), 2),
            "rmse": round(float(np.sqrt(mean_squared_error(y_test, pred))), 2),
            "r2": round(float(r2_score(y_test, pred)), 4)
        })
    return models, metrics

MODELS, MODEL_METRICS = train_models()

def input_frame(payload):
    return pd.DataFrame([{
        "area_sqft": payload.area_sqft,
        "bedrooms": payload.bedrooms,
        "bathrooms": payload.bathrooms,
        "property_age": payload.property_age,
        "floor_number": payload.floor_number,
        "parking": int(payload.parking),
        "location": payload.location,
        "property_type": payload.property_type,
        "furnishing": payload.furnishing
    }])

def predict(payload, model_name="Random Forest"):
    model = MODELS.get(model_name, MODELS["Random Forest"])
    estimate = max(0.0, float(model.predict(input_frame(payload))[0]))
    # Indicative range, not a statistical prediction interval.
    spread = estimate * 0.10
    return estimate, max(0, estimate-spread), estimate+spread
