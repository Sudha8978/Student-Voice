
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from database import get_db_connection
from utils.auth_helper import get_current_user

notification_bp = Blueprint("notifications", __name__)

@notification_bp.route("/", methods=["GET"])
@jwt_required()
def get_notifications():
    user = get_current_user()

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                n.id,
                n.title,
                n.message,
                n.problem_id,
                n.feedback,
                n.is_read,
                n.created_at,
                (SELECT COUNT(*)
                 FROM votes v
                 WHERE v.problem_id=n.problem_id) AS vote_count,
                EXISTS(
                    SELECT 1
                    FROM votes user_vote
                    WHERE user_vote.problem_id=n.problem_id
                      AND user_vote.user_id=%s
                ) AS has_voted
            FROM notifications n
            WHERE n.user_id=%s
            ORDER BY n.created_at DESC
        """, (user["id"], user["id"]))

        notifications = cursor.fetchall()

        for item in notifications:
            item["created_at"] = item["created_at"].isoformat()

        return jsonify({"notifications": notifications}), 200

    finally:
        cursor.close()
        connection.close()


@notification_bp.route("/<int:notification_id>/read", methods=["PATCH"])
@jwt_required()
def mark_read(notification_id):
    user = get_current_user()

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            UPDATE notifications SET is_read=TRUE
            WHERE id=%s AND user_id=%s
        """, (notification_id, user["id"]))

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({"message": "Notification not found"}), 404

        return jsonify({"message": "Marked as read"}), 200

    finally:
        cursor.close()
        connection.close()


@notification_bp.route("/read-all", methods=["PATCH"])
@jwt_required()
def mark_all_read():
    user = get_current_user()
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            UPDATE notifications SET is_read=TRUE
            WHERE user_id=%s AND is_read=FALSE
        """, (user["id"],))
        connection.commit()
        return jsonify({"message": "All notifications marked as read"}), 200
    finally:
        cursor.close()
        connection.close()


def _save_feedback(notification_id):
    user = get_current_user()

    if not user or user["role"] != "student":
        return jsonify({"message": "Student access required"}), 403

    data = request.get_json() or {}
    feedback = data.get("feedback", "").strip()

    if not feedback:
        return jsonify({"message": "Feedback is required"}), 400

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT id, problem_id, title, message
            FROM notifications
            WHERE id=%s AND user_id=%s
        """, (notification_id, user["id"]))
        notification = cursor.fetchone()

        if not notification:
            return jsonify({"message": "Solved problem notification not found"}), 404

        problem_id = notification["problem_id"]
        if not problem_id and notification["title"] == "Problem Solved":
            prefix = "Your problem '"
            suffix = "' has been solved."
            message = notification["message"] or ""

            if message.startswith(prefix) and message.endswith(suffix):
                problem_title = message[len(prefix):-len(suffix)]
                cursor.execute("""
                    SELECT id
                    FROM problems
                    WHERE user_id=%s AND title=%s AND status='Solved'
                    ORDER BY created_at DESC
                    LIMIT 1
                """, (user["id"], problem_title))
                legacy_problem = cursor.fetchone()
                if legacy_problem:
                    problem_id = legacy_problem["id"]
                    cursor.execute("""
                        UPDATE notifications SET problem_id=%s
                        WHERE id=%s AND user_id=%s
                    """, (problem_id, notification_id, user["id"]))

        if not problem_id:
            return jsonify({"message": "Solved problem notification not found"}), 404

        cursor.execute("""
            SELECT id, title
            FROM problems
            WHERE id=%s AND user_id=%s AND status='Solved'
        """, (problem_id, user["id"]))
        problem = cursor.fetchone()

        if not problem:
            return jsonify({"message": "Solved problem not found"}), 404

        cursor.execute("""
            UPDATE problems SET student_feedback=%s
            WHERE id=%s AND user_id=%s
        """, (feedback, problem_id, user["id"]))

        cursor.execute("""
            UPDATE notifications SET feedback=%s, problem_id=%s
            WHERE id=%s AND user_id=%s
        """, (feedback, problem_id, notification_id, user["id"]))

        cursor.execute("""
            SELECT id
            FROM users
            WHERE role='management'
        """)
        managers = cursor.fetchall()

        for manager in managers:
            cursor.execute("""
                INSERT INTO notifications
                (user_id, title, message, problem_id, feedback)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                manager["id"],
                "Student Feedback",
                "Feedback for '" + problem["title"] + "': " + feedback,
                problem_id,
                feedback
            ))

        connection.commit()
        return jsonify({"message": "Thank you for your feedback"}), 200
    except Exception:
        connection.rollback()
        return jsonify({"message": "Could not submit feedback"}), 500
    finally:
        cursor.close()
        connection.close()


@notification_bp.route("/<int:notification_id>/feedback", methods=["POST"])
@jwt_required()
def submit_feedback(notification_id):
    return _save_feedback(notification_id)


@notification_bp.route("/feedback", methods=["POST"])
@jwt_required()
def submit_feedback_legacy():
    data = request.get_json(silent=True) or {}
    notification_id = data.get("notification_id")

    if not isinstance(notification_id, int):
        return jsonify({"message": "Notification ID is required"}), 400

    return _save_feedback(notification_id)
