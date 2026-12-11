# Training template: update target/features to match your real dataset.
# Use only pre-placement features. Exclude salary/post-placement columns.
from pathlib import Path
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score

data_path = Path(__file__).parents[1] / "uploads" / "training_data.csv"
if not data_path.exists():
    raise SystemExit(f"Put training_data.csv here: {data_path}")
df = pd.read_csv(data_path)
target = "placement_status"
features = [c for c in ["cgpa", "internships", "degree", "specialization"] if c in df.columns]
if target not in df or not features:
    raise SystemExit(f"Update target/features. Available columns: {list(df.columns)}")
df = df[features + [target]].dropna(subset=[target])
X, y = df[features], df[target]
cats = X.select_dtypes(include=["object", "category"]).columns.tolist()
nums = [c for c in features if c not in cats]
prep = ColumnTransformer([
 ("num", Pipeline([("impute",SimpleImputer(strategy="median")),("scale",StandardScaler())]), nums),
 ("cat", Pipeline([("impute",SimpleImputer(strategy="most_frequent")),("encode",OneHotEncoder(handle_unknown="ignore"))]), cats)])
model = Pipeline([("prep",prep),("clf",RandomForestClassifier(random_state=42))])
Xtr,Xte,ytr,yte = train_test_split(X,y,test_size=.2,random_state=42,stratify=y)
model.fit(Xtr,ytr)
pred = model.predict(Xte)
print("Accuracy:", accuracy_score(yte,pred))
print(classification_report(yte,pred))
joblib.dump(model, Path(__file__).parent / "placement_model.joblib")
