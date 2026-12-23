"""Bring the database schema up to date, whatever state it is in.

A deploy can die after creating the tables but before Alembic records its
version. The next start then runs `CREATE TABLE states` again and fails with
"relation already exists". This command inspects the database, prints the current
Alembic revision, and falls back to adopting the existing schema instead of
failing.

    python -m app.db.prepare_schema
"""

from pathlib import Path

from sqlalchemy import inspect

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from app.db.session import engine

API_ROOT = Path(__file__).resolve().parents[2]


def _config() -> Config:
    config = Config(str(API_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(API_ROOT / "alembic"))
    return config


def _current_revision() -> str | None:
    with engine.connect() as connection:
        return MigrationContext.configure(connection).get_current_revision()


def main() -> None:
    tables = set(inspect(engine).get_table_names())
    config = _config()
    revision = _current_revision() if "alembic_version" in tables else None
    print(f"schema: {len(tables)} tables, alembic revision = {revision}")

    if not tables:
        print("schema: empty database -> running all migrations")
        command.upgrade(config, "head")
        return

    if revision is None:
        print("schema: tables exist but no Alembic version -> adopting them (stamp head)")
        command.stamp(config, "head")
        return

    print("schema: Alembic is tracking this database -> applying any new migrations")
    try:
        command.upgrade(config, "head")
    except Exception as error:  # noqa: BLE001 - any DDL clash means "adopt it"
        message = str(error).lower()
        if "already exists" not in message and "duplicate" not in message:
            raise
        print("schema: a table already existed -> adopting the current schema (stamp head)")
        command.stamp(config, "head")

    print(f"schema: ready at revision {_current_revision()}")


if __name__ == "__main__":
    main()
