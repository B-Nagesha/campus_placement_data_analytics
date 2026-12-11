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