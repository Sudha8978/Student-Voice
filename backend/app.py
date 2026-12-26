
import os
import threading
import webbrowser

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from config import Config

from routes.auth_routes import auth_bp
from routes.problem_routes import problem_bp
from routes.voting_routes import voting_bp
from routes.notification_routes import notification_bp
from routes.analysis_routes import analysis_bp
from routes.update_routes import update_bp
from database import get_db_connection
from extensions import limiter


# FRONTEND BUILD PATH
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIST = os.path.abspath(
    os.path.join(BASE_DIR, "..", "frotned", "dist")
)

app = Flask(
    __name__,
    static_folder=os.path.join(FRONTEND_DIST, "assets"),
    static_url_path="/assets"
)

app.config.from_object(Config)

os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

CORS(app)
JWTManager(app)
limiter.init_app(app)


# API ROUTES
app.register_blueprint(auth_bp, url_prefix="/api/auth")
app.register_blueprint(problem_bp, url_prefix="/api/problems")
app.register_blueprint(voting_bp, url_prefix="/api/voting")
app.register_blueprint(notification_bp, url_prefix="/api/notifications")
app.register_blueprint(analysis_bp, url_prefix="/api/analysis")
app.register_blueprint(update_bp, url_prefix="/api/updates")

PROBLEM_CATEGORIES = [
    "Food",
    "Wi-Fi / Internet",
    "Cleaning",
    "Hostel",
    "Transport",
    "Classrooms",
    "Washrooms",
    "Drinking Water",
    "Electricity",
    "Library",
    "Other"
]


def initialize_problem_database():
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.executemany(
            "INSERT IGNORE INTO problem_categories (name) VALUES (%s)",
            [(category,) for category in PROBLEM_CATEGORIES]
        )

        cursor.execute(
            "SHOW COLUMNS FROM notifications LIKE %s",
            ("title",)
        )
        if not cursor.fetchall():
            cursor.execute(
                """
                ALTER TABLE notifications
                ADD COLUMN title VARCHAR(255) NOT NULL DEFAULT '' AFTER user_id
                """
            )

        cursor.execute(
            "SHOW COLUMNS FROM notifications LIKE %s",
            ("problem_id",)
        )
        if not cursor.fetchall():
            cursor.execute(
                """
                ALTER TABLE notifications
                ADD COLUMN problem_id INT NULL AFTER message
                """
            )

        cursor.execute(
            "SHOW COLUMNS FROM notifications LIKE %s",
            ("feedback",)
        )
        if not cursor.fetchall():
            cursor.execute(
                """
                ALTER TABLE notifications
                ADD COLUMN feedback TEXT NULL AFTER problem_id
                """
            )

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS update_reads (
                user_id INT NOT NULL,
                update_id INT NOT NULL,
                read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, update_id)
            ) ENGINE=InnoDB
        """)

        cursor.execute("""
            DELETE n
            FROM notifications n
            JOIN updates u
              ON n.title = u.title AND n.message = u.message
            JOIN users s ON s.id = n.user_id
            WHERE s.role = 'student' AND n.problem_id IS NULL
        """)

        cursor.execute(
            "SHOW COLUMNS FROM problems LIKE %s",
            ("student_feedback",)
        )
        if not cursor.fetchall():
            cursor.execute(
                """
                ALTER TABLE problems
                ADD COLUMN student_feedback TEXT NULL
                """
            )

        cursor.execute("""
            SELECT id, user_id, message
            FROM notifications
            WHERE title='Problem Solved' AND problem_id IS NULL
        """)
        for notification in cursor.fetchall():
            message = notification[2] or ""
            prefix = "Your problem '"
            suffix = "' has been solved."
            if message.startswith(prefix) and message.endswith(suffix):
                problem_title = message[len(prefix):-len(suffix)]
                cursor.execute("""
                    SELECT id
                    FROM problems
                    WHERE user_id=%s AND title=%s AND status='Solved'
                    ORDER BY created_at DESC
                    LIMIT 1
                """, (notification[1], problem_title))
                problem = cursor.fetchone()
                if problem:
                    cursor.execute("""
                        UPDATE notifications SET problem_id=%s
                        WHERE id=%s AND problem_id IS NULL
                    """, (problem[0], notification[0]))

        cursor.execute(
            """
            SELECT problem_id, user_id
            FROM votes
            GROUP BY problem_id, user_id
            HAVING COUNT(*) > 1
            LIMIT 1
            """
        )
        if cursor.fetchone():
            raise RuntimeError(
                "Duplicate votes exist; remove duplicates before starting the backend."
            )

        cursor.execute(
            "SHOW INDEX FROM votes WHERE Key_name = %s",
            ("uq_votes_problem_user",)
        )
        if not cursor.fetchall():
            cursor.execute(
                """
                CREATE UNIQUE INDEX uq_votes_problem_user
                ON votes (problem_id, user_id)
                """
            )

        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()


# BACKEND HEALTH CHECK
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "message": "KIET Student Voice Backend is running",
        "status": "success"
    }), 200


@app.errorhandler(429)
def rate_limit_exceeded(error):
    response = jsonify({
        "message": "Too many requests. Please wait before trying again."
    })
    response.status_code = 429

    retry_after = getattr(error, "retry_after", None)
    if retry_after is not None:
        response.headers["Retry-After"] = str(int(retry_after))

    return response


# OPEN REACT DASHBOARD
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def frontend(path):

    if not os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
        return jsonify({
            "message": "Frontend build not found. Run npm run build in frontend folder."
        }), 404

    file_path = os.path.join(FRONTEND_DIST, path)

    if path and os.path.isfile(file_path):
        return send_from_directory(FRONTEND_DIST, path)

    return send_from_directory(FRONTEND_DIST, "index.html")


if __name__ == "__main__":
    initialize_problem_database()

    # Automatically open website
    threading.Timer(
        1.5,
        lambda: webbrowser.open("http://127.0.0.1:5000/")
    ).start()

    app.run(debug=False, port=5000)
