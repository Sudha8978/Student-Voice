
from flask_jwt_extended import get_jwt_identity
from database import get_db_connection

def get_current_user():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT id, username, full_name, role FROM users WHERE id=%s",
            (get_jwt_identity(),)
        )
        return cursor.fetchone()
    finally:
        cursor.close()
        connection.close()
