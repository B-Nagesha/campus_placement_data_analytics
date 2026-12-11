# Campus Placement Data Analytics

A full-stack campus placement analytics project built with React, Vite, Flask, MySQL, Pandas, and scikit-learn. It provides a faculty dashboard for placement insights, a student view for individual placement status, CSV dataset inspection, branch-wise summaries, and a machine-learning training template.

> **Current application mode:** the frontend is a browser-based demonstration. Uploaded datasets, accounts, and sessions are stored in `localStorage`; the frontend does not currently call the Flask API. The Flask/MySQL backend is a separate server-side implementation for database-backed upload and analytics.

## Project Overview

The application is designed to help placement teams understand student outcomes and allow students to check their placement status.

### Faculty features

- View total students, placed students, placement rate, average CGPA, and offer-letter totals.
- See placed versus not-placed outcomes in bar and pie charts.
- Review placement performance by branch.
- Estimate placements for a projected cohort size using historical branch placement rates.
- Upload and inspect a CSV dataset.
- Review placed student records and other student details.
- Use a local demo faculty account.

### Student features

- Register and sign in with a local demo account.
- Match a registration number against the uploaded dataset.
- View placement status, branch, registration number, and offer-letter count.
- Receive a placement result or a message explaining that no matching record was found.

### Backend features

- Validate a CSV upload against the required schema.
- Replace the MySQL `students` table contents with uploaded records.
- Return aggregate dashboard statistics.
- Return up to 500 recent student records.
- Provide CORS support for browser-based API access.
- Enforce a 20 MB request-size limit.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, Chart.js, React Chart.js 2 |
| Backend | Python, Flask, Flask-CORS |
| Database | MySQL |
| Data processing | Pandas, NumPy |
| Machine learning | scikit-learn, joblib |
| Configuration | python-dotenv |

## Repository Structure

```text
Campus_Placement_Data_Analytics/
├── backend/
│   ├── app.py                 # Flask API routes and CSV-to-MySQL upload
│   ├── db.py                  # MySQL connection configuration
│   ├── requirements.txt       # Python dependencies
│   ├── .env.example           # Example database environment variables
│   ├── uploads/               # Upload directory and ignored CSV files
│   └── ml/
│       └── train_model.py      # scikit-learn training template
├── database/
│   └── schema.sql             # Database and students table definition
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # UI, CSV parser, local demo auth, charts
│   │   ├── main.jsx           # React entry point
│   │   └── styles.css         # Application styling
│   ├── package.json           # Frontend dependencies and scripts
│   └── vite.config.js         # Vite/React configuration
└── README.md
```

## How the Application Works

### Frontend workflow

1. A user registers or signs in as a student or faculty member.
2. Accounts and the active session are saved in browser `localStorage`.
3. Faculty users can select a CSV file.
4. The browser validates the required columns and row values.
5. The parsed dataset is saved in `localStorage`.
6. Dashboard metrics and charts are calculated from the saved rows.
7. Student accounts match their registration number against the uploaded records.

The frontend parser accepts the 11 required columns listed below. It also recognizes optional columns for richer records:

- `StudentName` or `Name`
- `RegisterNo`, `RegistrationNo`, `RegisterNumber`, or `RegNo`
- `Branch` or `Department`
- `OfferLetters`, `OfferLettersCount`, or `Offer_Letters`
- `Salary` (parsed for display but not used by the placement-status model)

### Backend workflow

1. The Flask server receives a multipart CSV upload at `POST /api/upload`.
2. Pandas reads and validates the CSV.
3. Required fields are checked and missing values are rejected.
4. Column names are normalized to the MySQL schema.
5. Existing rows in `students` are deleted.
6. New rows are inserted in a transaction.
7. Dashboard and student routes query MySQL and return JSON.

## Required Dataset Columns

The backend requires these exact column names:

| CSV column | MySQL column | Description |
| --- | --- | --- |
| `CGPA` | `cgpa` | Student CGPA |
| `Internships` | `internships` | Number of internships |
| `Projects` | `projects` | Number of projects |
| `Workshops/Certifications` | `workshops_certifications` | Workshops or certifications |
| `AptitudeTestScore` | `aptitude_test_score` | Aptitude test score |
| `SoftSkillsRating` | `soft_skills_rating` | Soft-skills rating |
| `ExtracurricularActivities` | `extracurricular_activities` | Extracurricular activity value |
| `PlacementTraining` | `placement_training` | Placement-training value |
| `SSC_Marks` | `ssc_marks` | Secondary school marks |
| `HSC_Marks` | `hsc_marks` | Higher secondary marks |
| `PlacementStatus` | `placement_status` | Placement outcome, such as `Placed` |

The frontend currently requires the same 11 columns. It also rejects empty values in required fields. The backend rejects any row containing a missing value.

## Database Schema

The database schema creates a `campus_placement` database and a `students` table:

```sql
CREATE DATABASE IF NOT EXISTS campus_placement;
USE campus_placement;

CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cgpa FLOAT,
    internships INT,
    projects INT,
    workshops_certifications INT,
    aptitude_test_score INT,
    soft_skills_rating FLOAT,
    extracurricular_activities VARCHAR(10),
    placement_training VARCHAR(10),
    ssc_marks INT,
    hsc_marks INT,
    placement_status VARCHAR(30)
);
```

The table stores placement information only. Optional student identity and branch columns are handled by the frontend parser but are not included in the current backend schema.

## Local Setup

### Prerequisites

- Python 3.10 or later
- Node.js and npm
- MySQL Server
- MySQL Workbench or another MySQL client

### 1. Prepare MySQL

Run [`database/schema.sql`](database/schema.sql) in MySQL Workbench or execute it with a MySQL client. This creates the database and table.

### 2. Configure the backend

From the repository root:

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env`:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=campus_placement
```

Never commit `.env`. It is excluded by `.gitignore`.

### 3. Create and activate a Python environment

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

The Flask development server runs at:

```text
http://127.0.0.1:5000
```

### 4. Start the frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The Vite development server normally runs at:

```text
http://localhost:5173
```

The frontend can be run without MySQL because its current demo mode uses browser storage. MySQL and Flask are required only for the server-side backend routes.

## Backend API

### `GET /`

Health-check route.

Example response:

```json
{
  "message": "Campus Placement API is running"
}
```

### `POST /api/upload`

Accepts a multipart CSV file named `file`.

Behavior:

- Requires a `.csv` filename.
- Validates all required columns.
- Rejects missing values.
- Deletes existing student rows.
- Inserts the validated records.

Example success response:

```json
{
  "message": "Dataset uploaded successfully",
  "inserted_records": 100
}
```

### `GET /api/dashboard`

Returns aggregate placement statistics.

Example response:

```json
{
  "total_students": 100,
  "placed_students": 72,
  "average_cgpa": 7.85,
  "placement_rate": 72.0
}
```

### `GET /api/students`

Returns the latest 500 records from the `students` table, ordered by descending ID.

## Frontend Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `frontend/dist` |
| `npm run preview` | Preview the production build |

## Machine-Learning Training Template

[`backend/ml/train_model.py`](backend/ml/train_model.py) is a scikit-learn training template. It:

- Reads `backend/uploads/training_data.csv`.
- Selects a target and available feature columns.
- Separates numeric and categorical features.
- Applies median/mode imputation, scaling, and one-hot encoding.
- Trains a `RandomForestClassifier`.
- Prints accuracy and a classification report.
- Saves `backend/ml/placement_model.joblib`.

The template is not connected to the Flask API or frontend. It also uses a configurable feature list and must be adapted to the real dataset.

### Model safety and evaluation

- Use only pre-placement features.
- Do not use salary or any post-placement field to predict placement status.
- Review class balance and data quality before training.
- Evaluate with held-out data and report accuracy, precision, recall, and F1 score.
- The template's current feature list must be aligned with the real CSV schema.

## Browser Demo Storage

The frontend stores the following values in browser `localStorage`:

| Key | Contents |
| --- | --- |
| `campus-pulse-placement-data` | Parsed dataset and calculated statistics |
| `campus-pulse-demo-accounts` | Demo account records and SHA-256 password hashes |
| `campus-pulse-demo-session` | Current demo session |

The browser demo is not production authentication. Password hashing alone does not provide secure server-side authentication, authorization, account recovery, or protection against local tampering. Use a secure backend authentication system before deploying this application for real users.

## Current Limitations

- The frontend demo and Flask/MySQL backend are separate; the frontend currently does not call the backend API.
- Demo accounts and datasets are browser-local and are not shared across devices.
- The backend schema does not currently store student name, registration number, branch, or offer-letter count.
- The backend upload replaces all existing records rather than merging.
- The ML template is not integrated into the running application.
- Flask's built-in development server is not intended for production.
- There is no production authentication, authorization, CSRF protection, or database migration system.

## Production Considerations

Before production deployment:

1. Connect the frontend to the Flask API or replace the browser demo with a database-backed application.
2. Add secure server-side authentication and role-based authorization.
3. Add a complete database schema for identity, branch, offer, and audit fields.
4. Add database migrations and transactional error handling.
5. Add automated tests for CSV validation, API routes, authentication, and UI behavior.
6. Use a production WSGI server such as Gunicorn behind a reverse proxy.
7. Use HTTPS, secure environment-variable management, rate limiting, and input sanitization.
8. Validate and evaluate the ML model with real, representative data before using predictions.

## Troubleshooting

### MySQL connection fails

- Confirm MySQL is running.
- Confirm `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` are correct.
- Confirm `database/schema.sql` was executed.

### CSV upload is rejected

- Check exact column spelling and capitalization.
- Remove empty required values.
- Confirm the file is `.csv`.
- Keep the file under 20 MB.

### Frontend has no data

- Upload a CSV from the faculty workspace.
- Confirm the required columns are present.
- Clear the relevant browser `localStorage` keys only if corrupted demo data is preventing loading.

### Student cannot find a record

- Register with the exact registration number present in `RegisterNo`, `RegistrationNo`, `RegisterNumber`, or `RegNo`.
- Confirm the uploaded CSV includes an identity column.

## License

No license has been added to this repository. Add a license file if the project is intended for reuse or distribution.
