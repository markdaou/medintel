from sqlalchemy.ext.asyncio import AsyncSession

from app.models.case import AuditLog


async def log_audit(db: AsyncSession, user_id: int | None, action: str, entity: str, entity_id: int | None = None, metadata: dict | None = None) -> None:
    entry = AuditLog(user_id=user_id, action=action, entity=entity, entity_id=entity_id, meta=metadata)
    db.add(entry)
    await db.flush()
