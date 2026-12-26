
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from database import get_db_connection
from utils.auth_helper import get_current_user

update_bp = Blueprint("updates", __name__)

@update_bp.route("/", methods=["POST"])
@jwt_required()
def create_update():
    user = get_current_user()

    if not user or user["role"] != "management":
        return jsonify({"message": "Management access required"}), 403

    data = request.get_json() or {}
    title = data.get("title", "").strip()
    message = data.get("message", "").strip()

    if not title or not message:
        return jsonify({"message": "Title and message required"}), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT INTO updates (management_id, title, message)
            VALUES (%s, %s, %s)
        """, (user["id"], title, message))

        cursor.execute("SELECT id FROM users WHERE role='student'")
        students = cursor.fetchall()

        for student in students:
            cursor.execute("""
                INSERT INTO notifications (user_id, title, message)
                VALUES (%s, %s, %s)
            """, (student[0], title, message))

        connection.commit()
        return jsonify({"message": "Update published successfully"}), 201

    except Exception:
        connection.rollback()
        return jsonify({"message": "Could not publish update"}), 500

    finally:
        cursor.close()
        connection.close()


@update_bp.route("/", methods=["GET"])
@jwt_required()
def get_updates():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT id, title, message, created_at
            FROM updates ORDER BY created_at DESC
        """)
        updates = cursor.fetchall()

        for item in updates:
            item["created_at"] = item["created_at"].isoformat()

        return jsonify({"updates": updates}), 200

    finally:
        cursor.close()
        connection.close()
