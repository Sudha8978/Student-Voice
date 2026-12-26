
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

        cursor.execute("SELECT COUNT(*) AS total_votes FROM votes")
        votes = cursor.fetchone()

        cursor.execute("""
            SELECT c.name AS category, COUNT(p.id) AS total
            FROM problem_categories c
            LEFT JOIN problems p ON c.id=p.category_id
            GROUP BY c.id, c.name
        """)
        categories = cursor.fetchall()

        return jsonify({
            "totals": totals,
            "total_votes": votes["total_votes"],
            "categories": categories
        }), 200

    finally:
        cursor.close()
        connection.close()
