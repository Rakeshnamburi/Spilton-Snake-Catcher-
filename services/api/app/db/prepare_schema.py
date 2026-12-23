"""Bring the database schema up to date, tolerating a half-initialised database.

Why this exists: if a deploy creates the tables but dies before Alembic records
its version, the next deploy runs `CREATE TABLE states` again and fails with
"relation already exists". This command detects that state and adopts the existing
schema (`alembic stamp head`) instead of trying to recreate it.

    python -m app.db.prepare_schema
"""

from pathlib import Path

from sqlalchemy import inspect

from alembic import command
from alembic.config import Config
from app.db.session import engine

API_ROOT = Path(__file__).resolve().parents[2]


def _config() -> Config:
    config = Config(str(API_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(API_ROOT / "alembic"))
    return config


def main() -> None:
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    config = _config()

    if not tables:
        print("schema: empty database -> running all migrations")
        command.upgrade(config, "head")
        return

    if "alembic_version" not in tables:
        print("schema: tables exist but Alembic has no version recorded -> adopting them")
        command.stamp(config, "head")
        return

    print("schema: Alembic is tracking this database -> applying any new migrations")
    command.upgrade(config, "head")


if __name__ == "__main__":
    main()
