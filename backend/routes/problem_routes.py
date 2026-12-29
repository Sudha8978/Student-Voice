
import os
import uuid
import base64

from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required
from database import get_db_connection
from utils.auth_helper import get_current_user

problem_bp = Blueprint("problems", __name__)


# --------------------------------
# 1. STUDENT SUBMIT PROBLEM
# --------------------------------
@problem_bp.route("/", methods=["POST"])
@jwt_required()
def submit_problem():

    user = get_current_user()

    if not user or user["role"] != "student":
        return jsonify({
            "message": "Student access required"
        }), 403

    data = request.get_json() or {}

    title = data.get("title", "").strip()
    description = data.get("description", "").strip()
    category = data.get("category", "").strip()
    image_data = data.get("image")

    if not title or not description or not category:
        return jsonify({
            "message": "All required fields must be filled"
        }), 400

    image_path = None

    # Handle optional image
    if image_data:
        try:
            if "," in image_data:
                header, image_data = image_data.split(",", 1)
                extension = "png" if "png" in header.lower() else "jpg"
            else:
                extension = "jpg"

            image_bytes = base64.b64decode(
                image_data,
                validate=True
            )

            if len(image_bytes) > 5 * 1024 * 1024:
                return jsonify({
                    "message": "Image too large. Maximum size is 5 MB"
                }), 400

            image_path = uuid.uuid4().hex + "." + extension

            path = os.path.join(
                current_app.config["UPLOAD_FOLDER"],
                image_path
            )

            os.makedirs(
                current_app.config["UPLOAD_FOLDER"],
                exist_ok=True
            )

            with open(path, "wb") as file:
                file.write(image_bytes)

        except Exception:
            return jsonify({
                "message": "Invalid image"
            }), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT id
            FROM problem_categories
            WHERE name = %s
            """,
            (category,)
        )

        category_row = cursor.fetchone()

        if not category_row:
            return jsonify({
                "message": "Invalid category"
            }), 400

        cursor.execute(
            """
            INSERT INTO problems
            (user_id, title, description, category_id, image)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                user["id"],
                title,
                description,
                category_row[0],
                image_path
            )
        )

        problem_id = cursor.lastrowid

        cursor.execute(
            "SELECT id FROM users WHERE role IN ('management', 'student')"
        )
        recipients = cursor.fetchall()

        for recipient in recipients:
            cursor.execute(
                """
                INSERT INTO notifications
                (user_id, title, message, problem_id)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    recipient[0],
                    "New Problem Submitted",
                    user["username"] + " submitted a new problem: " + title,
                    problem_id
                )
            )

        connection.commit()

        return jsonify({
            "message": "Problem submitted successfully"
        }), 201

    except Exception as e:
        connection.rollback()
        print("Submit Problem Error:", e)

        return jsonify({
            "message": "Unable to submit problem"
        }), 500

    finally:
        cursor.close()
        connection.close()


# --------------------------------
# 2. GET ALL PROBLEMS
# --------------------------------
def _list_problems(include_all):
    user = get_current_user()

    if not user:
        return jsonify({
            "message": "User not found"
        }), 401

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                p.id,
                p.title,
                p.description,
                c.name AS category,
                p.image AS image_path,
                p.status,
                p.student_feedback,
                p.created_at,
                u.username AS author,
                COUNT(DISTINCT v.id) AS vote_count,
                EXISTS(
                    SELECT 1
                    FROM votes user_vote
                    WHERE user_vote.problem_id = p.id
                      AND user_vote.user_id = %s
                ) AS has_voted

            FROM problems p

            JOIN users u
                ON p.user_id = u.id

            LEFT JOIN problem_categories c
                ON p.category_id = c.id

            LEFT JOIN votes v

                ON p.id = v.problem_id

            WHERE (%s = 1 OR %s = 'management' OR p.user_id = %s)

            GROUP BY p.id

            ORDER BY p.created_at DESC
            """,
            (user["id"], int(include_all), user["role"], user["id"])
        )

        problems = cursor.fetchall()

        for problem in problems:

            if problem["created_at"]:
                problem["created_at"] = (
                    problem["created_at"].isoformat()
                )

            problem["image"] = (
                "/api/problems/uploads/" + problem["image_path"]
                if problem["image_path"]
                else None
            )

            # Identify whether the logged-in student owns this problem
            problem["is_owner"] = (
                user["role"] == "student"
                and problem["author"] == user["username"]
            )

        return jsonify({
            "problems": problems
        }), 200

    except Exception as e:
        print("Get Problems Error:", e)

        return jsonify({
            "message": "Unable to fetch problems"
        }), 500

    finally:
        cursor.close()
        connection.close()


@problem_bp.route("/", methods=["GET"])
@jwt_required()
def get_problems():
    return _list_problems(include_all=False)


@problem_bp.route("/feed", methods=["GET"])
@jwt_required()
def get_problem_feed():
    return _list_problems(include_all=True)


@problem_bp.route("/<int:problem_id>/feedback", methods=["POST"])
@jwt_required()
def submit_problem_feedback(problem_id):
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
            WHERE user_id=%s AND title='Problem Solved' AND problem_id=%s
        """, (feedback, problem_id, user["id"], problem_id))

        cursor.execute("""
            SELECT id FROM users WHERE role='management'
        """)
        for manager in cursor.fetchall():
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
    except Exception as error:
        connection.rollback()
        print("Submit Problem Feedback Error:", error)
        return jsonify({"message": "Could not submit feedback"}), 500
    finally:
        cursor.close()
        connection.close()


# --------------------------------
# 3. DELETE OWN PROBLEM
# --------------------------------
@problem_bp.route("/<int:problem_id>", methods=["DELETE"])
@jwt_required()
def delete_problem(problem_id):

    user = get_current_user()

    if not user or user["role"] != "student":
        return jsonify({
            "message": "Student access required"
        }), 403

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    image_path = None

    try:

        # Check whether the problem belongs to this student
        cursor.execute(
            """
            SELECT id, image
            FROM problems
            WHERE id = %s AND user_id = %s
            """,
            (problem_id, user["id"])
        )

        problem = cursor.fetchone()

        if not problem:
            return jsonify({
                "message": "Problem not found or you cannot delete this problem"
            }), 404

        image_path = problem["image"]

        # Delete votes related to this problem
        cursor.execute(
            """
            DELETE FROM votes
            WHERE problem_id = %s
            """,
            (problem_id,)
        )

        # Delete the student's problem
        cursor.execute(
            """
            DELETE FROM problems
            WHERE id = %s AND user_id = %s
            """,
            (problem_id, user["id"])
        )

        connection.commit()

        # Remove uploaded image from uploads folder
        if image_path:

            file_path = os.path.join(
                current_app.config["UPLOAD_FOLDER"],
                image_path
            )

            if os.path.isfile(file_path):
                os.remove(file_path)

        return jsonify({
            "message": "Problem deleted successfully"
        }), 200

    except Exception as e:

        connection.rollback()

        print("Delete Problem Error:", e)

        return jsonify({
            "message": "Unable to delete problem"
        }), 500

    finally:
        cursor.close()
        connection.close()


# --------------------------------
# 4. MANAGEMENT SOLVE PROBLEM
# --------------------------------
@problem_bp.route("/<int:problem_id>/solve", methods=["PATCH"])
@jwt_required()
def solve_problem(problem_id):

    user = get_current_user()

    if not user or user["role"] != "management":
        return jsonify({
            "message": "Management access required"
        }), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:

        cursor.execute(
            """
            SELECT user_id, title
            FROM problems
            WHERE id = %s
            """,
            (problem_id,)
        )

        problem = cursor.fetchone()

        if not problem:
            return jsonify({
                "message": "Problem not found"
            }), 404

        cursor.execute(
            """
            UPDATE problems
            SET status = 'Solved'
            WHERE id = %s
            """,
            (problem_id,)
        )

        cursor.execute(
            """
            INSERT INTO notifications
            (user_id, title, message, problem_id)
            VALUES (%s, %s, %s, %s)
            """,
            (
                problem[0],
                "Problem Solved",
                "Your problem '" + problem[1] + "' has been solved.",
                problem_id
            )
        )

        connection.commit()

        return jsonify({
            "message": "Problem marked as solved"
        }), 200

    except Exception as e:

        connection.rollback()

        print("Solve Problem Error:", e)

        return jsonify({
            "message": "Unable to update problem status"
        }), 500

    finally:
        cursor.close()
        connection.close()


@problem_bp.route("/solve-category", methods=["PATCH"])
@jwt_required()
def solve_problems_by_category():
    user = get_current_user()

    if not user or user["role"] != "management":
        return jsonify({
            "message": "Management access required"
        }), 403

    data = request.get_json(silent=True) or {}
    category = data.get("category")

    if not isinstance(category, str) or not category.strip():
        return jsonify({
            "message": "Problem category is required"
        }), 400

    category = category.strip()
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT p.id, p.user_id, p.title
            FROM problems p
            JOIN problem_categories c ON c.id=p.category_id
            WHERE c.name=%s AND p.status='Pending'
            ORDER BY p.id
            FOR UPDATE
        """, (category,))
        problems = cursor.fetchall()

        if not problems:
            connection.rollback()
            return jsonify({
                "message": "No pending problems found for this category"
            }), 404

        cursor.execute("""
            UPDATE problems p
            JOIN problem_categories c ON c.id=p.category_id
            SET p.status='Solved'
            WHERE c.name=%s AND p.status='Pending'
        """, (category,))

        if cursor.rowcount != len(problems):
            raise RuntimeError("Problem count changed while solving category")

        for problem in problems:
            cursor.execute("""
                INSERT INTO notifications
                (user_id, title, message, problem_id)
                VALUES (%s, %s, %s, %s)
            """, (
                problem["user_id"],
                "Problem Solved",
                "Your problem '" + problem["title"] + "' has been solved.",
                problem["id"]
            ))

        connection.commit()
        return jsonify({
            "message": "Category problems marked as solved",
            "solved_count": len(problems)
        }), 200
    except Exception as error:
        connection.rollback()
        print("Solve Problems by Category Error:", error)
        return jsonify({
            "message": "Unable to solve problems for this category"
        }), 500
    finally:
        cursor.close()
        connection.close()


# --------------------------------
# 5. DISPLAY UPLOADED IMAGES
# --------------------------------
@problem_bp.route("/uploads/<path:filename>", methods=["GET"])
def uploaded_image(filename):

    return send_from_directory(
        current_app.config["UPLOAD_FOLDER"],
        filename
    )
