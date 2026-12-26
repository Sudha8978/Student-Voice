
from flask import Blueprint, request, jsonify
from database import get_db_connection
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token
from extensions import limiter, auth_rate_limit_key

auth_bp = Blueprint("auth", __name__)


# STUDENT REGISTRATION
@auth_bp.route("/register", methods=["POST"])
@limiter.limit("5 per hour", key_func=auth_rate_limit_key)
def register():

    data = request.get_json() or {}

    username = data.get("username", "").strip()
    password = data.get("password", "")
    full_name = data.get("full_name", "").strip()

    if not username or not password:
        return jsonify({
            "message": "Username and password required"
        }), 400

    if len(password) < 6:
        return jsonify({
            "message": "Password must be at least 6 characters"
        }), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Check whether username already exists
        cursor.execute(
            "SELECT id FROM users WHERE username = %s",
            (username,)
        )

        if cursor.fetchone():
            return jsonify({
                "message": "Username already exists"
            }), 409

        hashed_password = generate_password_hash(password)

        cursor.execute(
            """
            INSERT INTO users
            (username, password, full_name, role)
            VALUES (%s, %s, %s, 'student')
            """,
            (username, hashed_password, full_name)
        )

        connection.commit()

        return jsonify({
            "message": "Registration successful"
        }), 201

    except Exception as e:
        connection.rollback()
        print("Registration Error:", e)

        return jsonify({
            "message": "Registration failed"
        }), 500

    finally:
        cursor.close()
        connection.close()


# USER LOGIN
@auth_bp.route("/login", methods=["POST"])
@limiter.limit("5 per minute", key_func=auth_rate_limit_key)
def login():

    data = request.get_json() or {}

    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not username or not password:
        return jsonify({
            "message": "Username and password required"
        }), 400

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:

        cursor.execute(
            """
            SELECT id, username, password, full_name, role
            FROM users
            WHERE username = %s
            """,
            (username,)
        )

        user = cursor.fetchone()

        # Username must exist
        if not user:
            return jsonify({
                "message": "Username not found"
            }), 401

        # Password must match the stored hash
        stored_password = user["password"]

        if not check_password_hash(stored_password, password):
            return jsonify({
                "message": "Incorrect password"
            }), 401

        # Record successful login
        cursor.execute(
            """
            INSERT INTO login_history
            (user_id, username)
            VALUES (%s, %s)
            """,
            (user["id"], user["username"])
        )

        connection.commit()

        # Generate token only after password verification
        token = create_access_token(
            identity=str(user["id"])
        )

        return jsonify({
            "message": "Login successful",
            "token": token,
            "user": {
                "id": user["id"],
                "username": user["username"],
                "full_name": user["full_name"],
                "role": user["role"]
            }
        }), 200

    except Exception as e:

        connection.rollback()
        print("Login Error:", e)

        return jsonify({
            "message": "Login failed"
        }), 500

    finally:
        cursor.close()
        connection.close()
  