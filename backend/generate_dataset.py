import numpy as np
import pandas as pd
from pathlib import Path

rng=np.random.default_rng(42)
premium={"Pune":900000,"Mumbai":4500000,"Bengaluru":1800000,"Hyderabad":1200000,
         "Delhi":2200000,"Chennai":1100000,"Nagpur":400000,"Nashik":250000}
rows=[]
for _ in range(1800):
    area=int(rng.integers(400,3501))
    beds=int(np.clip(round(area/650+rng.normal(0,.8)),1,6))
    baths=int(np.clip(round(beds*.75+rng.normal(0,.5)),1,5))
    city=str(rng.choice(list(premium)))
    ptype=str(rng.choice(["Apartment","Villa","Independent House"],p=[.7,.15,.15]))
    age=int(rng.integers(0,31))
    furnishing=str(rng.choice(["Unfurnished","Semi-furnished","Fully-furnished"]))
    floor=int(rng.integers(0,21))
    parking=int(rng.choice([0,1],p=[.35,.65]))
    p=area*5200+beds*650000+baths*350000+premium[city]-age*35000+parking*250000
    p+= {"Apartment":0,"Villa":2200000,"Independent House":1200000}[ptype]
    p+= {"Unfurnished":0,"Semi-furnished":350000,"Fully-furnished":700000}[furnishing]
    p+=rng.normal(0,1000000)
    rows.append([area,beds,baths,age,floor,parking,city,ptype,furnishing,max(600000,round(p/10000)*10000)])
out=Path(__file__).parent/"data"/"housing.csv"
out.parent.mkdir(exist_ok=True)
pd.DataFrame(rows,columns=["area_sqft","bedrooms","bathrooms","property_age","floor_number","parking","location","property_type","furnishing","price_inr"]).to_csv(out,index=False)
print("Generated",out)
