from getpass import getpass

from database import get_db_connection
from werkzeug.security import generate_password_hash


def create_management_account(username, password, full_name):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT id, role FROM users WHERE username = %s",
            (username,)
        )
        existing_user = cursor.fetchone()

        if existing_user and existing_user["role"] != "management":
            raise ValueError(
                "That username already belongs to a non-management account."
            )

        cursor.execute(
            "SELECT id FROM users WHERE role = 'management' ORDER BY id"
        )
        management_users = cursor.fetchall()

        if len(management_users) > 1:
            raise ValueError(
                "Multiple management accounts exist. Remove extras before setup."
            )

        hashed_password = generate_password_hash(password)

        if existing_user:
            management_id = existing_user["id"]
            cursor.execute(
                """
                UPDATE users
                SET password = %s, full_name = %s
                WHERE id = %s
                """,
                (hashed_password, full_name, management_id)
            )
        elif management_users:
            management_id = management_users[0]["id"]
            cursor.execute(
                """
                UPDATE users
                SET username = %s, password = %s, full_name = %s
                WHERE id = %s
                """,
                (username, hashed_password, full_name, management_id)
            )
        else:
            cursor.execute(
                """
                INSERT INTO users (username, password, full_name, role)
                VALUES (%s, %s, %s, 'management')
                """,
                (username, hashed_password, full_name)
            )

        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()


def main():
    username = input("Management username: ").strip()
    password = getpass("Management password (minimum 6 characters): ")
    confirmation = getpass("Confirm management password: ")
    full_name = input("Management full name: ").strip() or username

    if not username:
        raise SystemExit("Management username cannot be empty.")

    if len(password) < 6:
        raise SystemExit("Password must be at least 6 characters.")

    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    try:
        create_management_account(username, password, full_name)
    except ValueError as error:
        raise SystemExit(str(error)) from error

    print("Management account is ready. Use these credentials to log in.")


if __name__ == "__main__":
    main()
