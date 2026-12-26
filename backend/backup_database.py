import argparse
from datetime import datetime
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from config import Config


def find_mysql_tool(tool_name, override_name):
    override = os.getenv(override_name)
    if override:
        tool_path = Path(override)
        if tool_path.is_file():
            return str(tool_path)
        raise FileNotFoundError(f"{override_name} does not point to a file.")

    discovered = shutil.which(tool_name)
    if discovered:
        return discovered

    program_files = Path(os.getenv("ProgramFiles", r"C:\Program Files"))
    candidates = [
        program_files / "MySQL" / "MySQL Server 8.0" / "bin" / tool_name,
        program_files / "MySQL" / "MySQL Workbench 8.0" / tool_name
    ]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)

    raise FileNotFoundError(
        f"{tool_name} was not found. Add MySQL client tools to PATH or set {override_name}."
    )


def option_value(value):
    escaped = str(value).replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def create_mysql_options_file():
    descriptor, file_path = tempfile.mkstemp(
        prefix="kiet-mysql-",
        suffix=".cnf"
    )

    with os.fdopen(descriptor, "w", encoding="utf-8") as options_file:
        options_file.write(
            "[client]\n"
            f"host={option_value(Config.DB_HOST)}\n"
            f"user={option_value(Config.DB_USER)}\n"
            f"password={option_value(Config.DB_PASSWORD)}\n"
        )

    return Path(file_path)


def run_mysql_command(command, options_file, input_file=None):
    command.insert(1, f"--defaults-extra-file={options_file}")
    try:
        result = subprocess.run(
            command,
            stdin=input_file,
            capture_output=True,
            text=True,
            check=False
        )
    except OSError as error:
        raise RuntimeError(f"Could not run MySQL client: {error}") from error

    if result.returncode != 0:
        message = result.stderr.strip() or "MySQL client command failed."
        raise RuntimeError(message)


def backup_database():
    dump_tool = find_mysql_tool("mysqldump.exe", "MYSQLDUMP_PATH")
    backup_directory = Path(
        os.getenv(
            "DB_BACKUP_DIR",
            str(
                Path(os.getenv("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
                / "KIET Student Voice"
                / "backups"
            )
        )
    )
    backup_directory.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = backup_directory / f"{Config.DB_NAME}_{timestamp}.sql"
    options_file = create_mysql_options_file()

    try:
        run_mysql_command(
            [
                dump_tool,
                "--single-transaction",
                "--routines",
                "--triggers",
                "--no-tablespaces",
                "--databases",
                Config.DB_NAME,
                f"--result-file={backup_path}"
            ],
            options_file
        )
    except Exception:
        if backup_path.exists():
            backup_path.unlink()
        raise
    finally:
        options_file.unlink(missing_ok=True)

    if not backup_path.exists() or backup_path.stat().st_size == 0:
        raise RuntimeError("MySQL produced an empty backup file.")

    return backup_path


def restore_database(backup_path):
    backup_path = Path(backup_path)
    if not backup_path.is_file() or backup_path.suffix.lower() != ".sql":
        raise FileNotFoundError("Select an existing .sql backup file.")

    confirmation = input(
        f"This will replace data in database '{Config.DB_NAME}'. "
        "Type RESTORE to continue: "
    )
    if confirmation != "RESTORE":
        raise SystemExit("Restore cancelled.")

    mysql_tool = find_mysql_tool("mysql.exe", "MYSQL_PATH")
    options_file = create_mysql_options_file()

    try:
        with backup_path.open("r", encoding="utf-8") as backup_file:
            run_mysql_command(
                [
                    mysql_tool,
                    "--default-character-set=utf8mb4"
                ],
                options_file,
                input_file=backup_file
            )
    finally:
        options_file.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(
        description="Create or restore a local MySQL database backup."
    )
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("backup", help="Create a timestamped SQL backup.")
    restore_command = commands.add_parser(
        "restore",
        help="Restore a backup after explicit confirmation."
    )
    restore_command.add_argument("backup_file", help="Path to a .sql backup file.")
    args = parser.parse_args()

    if args.command == "backup":
        print(f"Database backup created: {backup_database()}")
    else:
        restore_database(args.backup_file)
        print("Database restore completed.")


if __name__ == "__main__":
    main()
