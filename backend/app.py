
import os
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
from db import get_connection

app = Flask(__name__)
CORS(app)

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024

@app.get("/")
def home():
    return jsonify({"message": "Campus Placement API is running"})

@app.post("/api/upload")
def upload():
    file = request.files.get("file")

    if not file or not file.filename.lower().endswith(".csv"):
        return jsonify({"error": "Please upload a CSV file"}), 400

    try:
        df = pd.read_csv(file)

        required = [
            "CGPA", "Internships", "Projects",
            "Workshops/Certifications", "AptitudeTestScore",
            "SoftSkillsRating", "ExtracurricularActivities",
            "PlacementTraining", "SSC_Marks", "HSC_Marks",
            "PlacementStatus"
        ]

        missing = [col for col in required if col not in df.columns]

        if missing:
            return jsonify({
                "error": "Missing dataset columns",
                "missing_columns": missing
            }), 400

        df = df[required].copy()

        if df.isnull().any().any():
            return jsonify({
                "error": "Dataset contains missing values. Clean the CSV first."
            }), 400

        df.columns = [
            "cgpa", "internships", "projects",
            "workshops_certifications", "aptitude_test_score",
            "soft_skills_rating", "extracurricular_activities",
            "placement_training", "ssc_marks", "hsc_marks",
            "placement_status"
        ]

        records = list(df.itertuples(index=False, name=None))

        conn = get_connection()
        cur = conn.cursor()

        cur.execute("DELETE FROM students")

        query = """
            INSERT INTO students (
                cgpa, internships, projects,
                workshops_certifications, aptitude_test_score,
                soft_skills_rating, extracurricular_activities,
                placement_training, ssc_marks, hsc_marks,
                placement_status
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """

        cur.executemany(query, records)
        conn.commit()

        inserted = cur.rowcount

        cur.close()
        conn.close()

        return jsonify({
            "message": "Dataset uploaded successfully",
            "inserted_records": inserted
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.get("/api/dashboard")
def dashboard():
    try:
        conn = get_connection()
        cur = conn.cursor(dictionary=True)

        cur.execute("""
            SELECT
                COUNT(*) AS total_students,
                SUM(CASE
                    WHEN LOWER(placement_status) = 'placed'
                    THEN 1 ELSE 0
                END) AS placed_students,
                AVG(cgpa) AS average_cgpa
            FROM students
        """)

        result = cur.fetchone()
        cur.close()
        conn.close()

        total = result["total_students"] or 0
        placed = result["placed_students"] or 0

        result["placement_rate"] = (
            round(placed * 100 / total, 2) if total else 0
        )

        return jsonify(result)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.get("/api/students")
def students():
    try:
        conn = get_connection()
        cur = conn.cursor(dictionary=True)

        cur.execute("""
            SELECT * FROM students
            ORDER BY id DESC
            LIMIT 500
        """)

        rows = cur.fetchall()
        cur.close()
        conn.close()

        return jsonify(rows)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
