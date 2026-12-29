
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from database import get_db_connection
from utils.auth_helper import get_current_user

voting_bp = Blueprint("voting", __name__)

@voting_bp.route("/<int:problem_id>", methods=["POST"])
@jwt_required()
def vote(problem_id):
    user = get_current_user()

    if not user or user["role"] != "student":
        return jsonify({"message": "Student access required"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "INSERT INTO votes (problem_id, user_id) VALUES (%s, %s)",
            (problem_id, user["id"])
        )
        connection.commit()
        return jsonify({"message": "Vote submitted"}), 201

    except Exception:
        connection.rollback()
        return jsonify({"message": "Already voted or invalid problem"}), 409

    finally:
        cursor.close()
        connection.close()


@voting_bp.route("/<int:problem_id>", methods=["DELETE"])
@jwt_required()
def remove_vote(problem_id):
    user = get_current_user()

    if not user or user["role"] != "student":
        return jsonify({"message": "Student access required"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "DELETE FROM votes WHERE problem_id=%s AND user_id=%s",
            (problem_id, user["id"])
        )

        if cursor.rowcount == 0:
            connection.rollback()
            return jsonify({"message": "Vote not found"}), 404

        connection.commit()
        return jsonify({"message": "Vote removed"}), 200
    except Exception as error:
        connection.rollback()
        print("Remove Vote Error:", error)
        return jsonify({"message": "Unable to remove vote"}), 500
    finally:
        cursor.close()
        connection.close()


@voting_bp.route("/<int:problem_id>/status", methods=["GET"])
@jwt_required()
def vote_status(problem_id):
    user = get_current_user()

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT COUNT(*) AS vote_count,
            EXISTS(
                SELECT id FROM votes
                WHERE problem_id=%s AND user_id=%s
            ) AS has_voted
            FROM votes WHERE problem_id=%s
        """, (problem_id, user["id"], problem_id))

        return jsonify(cursor.fetchone()), 200

    finally:
        cursor.close()
        connection.close()
