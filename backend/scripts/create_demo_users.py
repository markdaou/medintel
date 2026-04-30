import asyncio
import sys

from sqlalchemy import select

sys.path.append(".")

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.models.profile import Doctor  # noqa: E402
from app.models.user import User  # noqa: E402
from app.schemas.auth import UserCreate  # noqa: E402
from app.services.auth import AuthService  # noqa: E402
from app.core.security import get_password_hash, verify_password  # noqa: E402


DEMO_PASSWORD = "Demo123!"
DEMO_USERS = [
    {
        "email": "doctor@medintel.demo",
        "full_name": "Dr. Ada Lovelace",
        "role": "doctor",
        "specialty": "Family Medicine",
    },
    {
        "email": "patient@medintel.demo",
        "full_name": "Alex Patient",
        "role": "patient",
    },
]


async def main() -> None:
    async with AsyncSessionLocal() as db:
        service = AuthService(db)

        for u in DEMO_USERS:
            email = u["email"].strip().lower()
            res = await db.execute(select(User).where(User.email == email))
            existing = res.scalar_one_or_none()

            if existing:
                user = existing
                # Keep demo logins stable even if a previous run created different credentials.
                try:
                    ok = verify_password(DEMO_PASSWORD, user.hashed_password)
                except Exception:
                    ok = False
                if not ok:
                    user.hashed_password = get_password_hash(DEMO_PASSWORD)
                    await db.commit()
            else:
                created = await service.register_user(
                    UserCreate(
                        role=u["role"],
                        full_name=u["full_name"],
                        email=email,
                        password=DEMO_PASSWORD,
                    )
                )
                res2 = await db.execute(select(User).where(User.id == created.id))
                user = res2.scalar_one()

            if user.role == "doctor" and u.get("specialty"):
                dres = await db.execute(select(Doctor).where(Doctor.user_id == user.id))
                doc = dres.scalar_one_or_none()
                if doc and doc.specialty != u["specialty"]:
                    doc.specialty = u["specialty"]
                    await db.commit()

    print("Demo accounts ready:")
    for u in DEMO_USERS:
        print(f"- {u['role']}: {u['email']} / {DEMO_PASSWORD}")


if __name__ == "__main__":
    asyncio.run(main())

