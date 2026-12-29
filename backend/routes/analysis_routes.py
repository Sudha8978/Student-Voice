
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from database import get_db_connection

analysis_bp = Blueprint("analysis", __name__)

@analysis_bp.route("/", methods=["GET"])
@jwt_required()
def get_analysis():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT COUNT(*) AS total_problems,
            COALESCE(SUM(status='Pending'), 0) AS pending_problems,
            COALESCE(SUM(status='Solved'), 0) AS solved_problems
            FROM problems
        """)
        totals = cursor.fetchone()

        cursor.execute("""
            SELECT COUNT(v.id) AS total_votes
            FROM votes v
            JOIN problems p ON p.id=v.problem_id
            WHERE p.status='Pending'
        """)
        votes = cursor.fetchone()

        cursor.execute("""
            SELECT c.name AS category, COUNT(p.id) AS total
            FROM problem_categories c
            LEFT JOIN problems p
              ON c.id=p.category_id AND p.status='Pending'
            GROUP BY c.id, c.name
        """)
        categories = cursor.fetchall()

        cursor.execute("""
            SELECT p.id, p.title, COUNT(v.id) AS vote_count
            FROM problems p
            LEFT JOIN votes v ON v.problem_id=p.id
            WHERE p.status='Pending'
            GROUP BY p.id, p.title, p.created_at
            ORDER BY p.created_at DESC
        """)
        problems = cursor.fetchall()

        return jsonify({
            "totals": totals,
            "total_votes": votes["total_votes"],
            "categories": categories,
            "problems": problems
        }), 200

    finally:
        cursor.close()
        connection.close()
