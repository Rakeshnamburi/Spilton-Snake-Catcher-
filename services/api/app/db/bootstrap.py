"""Prepare the database on a host that has no shell (for example Render's free plan).

Free web services cannot open an interactive Shell, so the usual
`load_lgd` + `seed` step has to happen during startup instead. This command is
idempotent: it only loads what is missing, so a normal restart costs two counts.

    python -m app.db.bootstrap
"""

from sqlalchemy import func, select

from app.db import load_lgd, seed
from app.db.session import SessionLocal
from app.models.entities import State, User


def main() -> None:
    with SessionLocal() as db:
        states = db.scalar(select(func.count()).select_from(State)) or 0
        users = db.scalar(select(func.count()).select_from(User)) or 0

    if not states:
        print("bootstrap: location directory is empty -> loading the bundled LGD data")
        load_lgd.main()
    else:
        print(f"bootstrap: {states} states already loaded, skipping the directory import")

    if not users:
        print("bootstrap: no accounts yet -> seeding demo data and the owner account")
        seed.seed()
    else:
        print(f"bootstrap: {users} accounts already exist, skipping the seed")


if __name__ == "__main__":
    main()
