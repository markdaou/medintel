import asyncio
import sys

from sqlalchemy import text

sys.path.append(".")

from app.db.session import AsyncSessionLocal  # noqa: E402


TABLES = [
    "appointments",
    "doctor_notes",
    "prescriptions",
    "audit_logs",
    "cases",
    "patients",
    "doctors",
    "users",
]


async def main() -> None:
    async with AsyncSessionLocal() as db:
        # Fast, safe reset for presentation runs.
        # Uses CASCADE to respect FK constraints (PostgreSQL).
        stmt = text("TRUNCATE " + ", ".join(TABLES) + " RESTART IDENTITY CASCADE;")
        await db.execute(stmt)
        await db.commit()
    print("Reset complete. All accounts, profiles, cases, and appointments removed.")


if __name__ == "__main__":
    asyncio.run(main())

