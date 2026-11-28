import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Text, Uuid
from app.db.base import Base


class PushSubscription(Base):
    """Stores browser Web Push (VAPID) device subscriptions for offline/background notifications."""
    __tablename__ = "push_subscriptions"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    endpoint = Column(Text, unique=True, nullable=False, index=True)
    p256dh = Column(String(255), nullable=False)
    auth = Column(String(255), nullable=False)
    language = Column(String(16), default="mr", nullable=False)
    user_agent = Column(String(512), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    last_notified_at = Column(DateTime(timezone=True), nullable=True)


class PushVapidConfig(Base):
    """Persists auto-generated VAPID keypair when not explicitly configured via environment variables."""
    __tablename__ = "push_vapid_config"

    id = Column(String(36), primary_key=True, default="default")
    public_key = Column(Text, nullable=False)
    private_key = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

