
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
    user = get_current_user()
    if not user:
        return jsonify({"message": "User not found"}), 401

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                u.id,
                u.title,
                u.message,
                u.created_at,
                NOT EXISTS(
                    SELECT 1
                    FROM update_reads r
                    WHERE r.update_id = u.id
                      AND r.user_id = %s
                ) AS is_unread
            FROM updates u
            ORDER BY u.created_at DESC
        """, (user["id"],))
        updates = cursor.fetchall()

        for item in updates:
            item["created_at"] = item["created_at"].isoformat()

        return jsonify({"updates": updates}), 200

    finally:
        cursor.close()
        connection.close()


@update_bp.route("/read", methods=["PATCH"])
@jwt_required()
def mark_updates_read():
    user = get_current_user()

    if not user or user["role"] != "student":
        return jsonify({"message": "Student access required"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT IGNORE INTO update_reads (user_id, update_id)
            SELECT %s, id FROM updates
        """, (user["id"],))
        connection.commit()
        return jsonify({"message": "Updates marked as read"}), 200
    except Exception:
        connection.rollback()
        return jsonify({"message": "Could not mark updates as read"}), 500
    finally:
        cursor.close()
        connection.close()
