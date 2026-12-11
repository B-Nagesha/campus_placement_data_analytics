# Campus Placement Data Analytics
Starter full-stack app: React + Vite frontend, Flask backend, MySQL, Pandas and scikit-learn.

## Setup
1. Run `database/schema.sql` in MySQL Workbench.
2. Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials.
3. Backend: `cd backend` -> create/activate venv -> `pip install -r requirements.txt` -> `python app.py`
4. Frontend: `cd frontend` -> `npm install` -> `npm run dev`
5. Open http://localhost:5173. Flask API runs at http://127.0.0.1:5000.

This is a starter scaffold. Match schema and ML feature columns to your actual Kaggle dataset. Model training is a template and must be run/evaluated with real data. Do not use salary or other post-placement fields to predict placement status.
