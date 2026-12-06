import base64
import json
import logging
import os
import threading
import time
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid
from pywebpush import WebPushException, webpush
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.push_subscription import PushSubscription, PushVapidConfig

logger = logging.getLogger(__name__)


def _generate_vapid_keypair() -> Tuple[str, str]:
    """Generate a URL-safe base64 VAPID (public, private) keypair."""
    vapid = Vapid()
    vapid.generate_keys()
    raw_pub = vapid.public_key.public_bytes(
        serialization.Encoding.X962,
        serialization.PublicFormat.UncompressedPoint,
    )
    pub_b64 = base64.urlsafe_b64encode(raw_pub).rstrip(b"=").decode("ascii")
    raw_priv = vapid.private_key.private_numbers().private_value.to_bytes(32, "big")
    priv_b64 = base64.urlsafe_b64encode(raw_priv).rstrip(b"=").decode("ascii")
    return pub_b64, priv_b64


def get_vapid_keys(db: Session) -> Tuple[str, str]:
    """Return (public_key, private_key) from env config or persistent DB config."""
    if settings.VAPID_PUBLIC_KEY.strip() and settings.VAPID_PRIVATE_KEY.strip():
        return settings.VAPID_PUBLIC_KEY.strip(), settings.VAPID_PRIVATE_KEY.strip()

    cfg = db.scalar(select(PushVapidConfig).where(PushVapidConfig.id == "default"))
    if cfg and cfg.public_key and cfg.private_key:
        return cfg.public_key, cfg.private_key

    pub, priv = _generate_vapid_keypair()
    if cfg:
        cfg.public_key = pub
        cfg.private_key = priv
    else:
        cfg = PushVapidConfig(id="default", public_key=pub, private_key=priv)
        db.add(cfg)
    db.commit()
    return pub, priv


def subscribe_device(
    db: Session,
    endpoint: str,
    p256dh: str,
    auth: str,
    language: str = "mr",
    user_agent: Optional[str] = None,
) -> PushSubscription:
    """Register or reactivate a browser push subscription."""
    existing = db.scalar(select(PushSubscription).where(PushSubscription.endpoint == endpoint))
    if existing:
        existing.p256dh = p256dh
        existing.auth = auth
        existing.language = (language or "mr")[:16]
        existing.user_agent = user_agent[:512] if user_agent else existing.user_agent
        existing.is_active = True
        existing.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(existing)
        return existing

    sub = PushSubscription(
        endpoint=endpoint,
        p256dh=p256dh,
        auth=auth,
        language=(language or "mr")[:16],
        user_agent=user_agent[:512] if user_agent else None,
        is_active=True,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return sub


def unsubscribe_device(db: Session, endpoint: str) -> bool:
    """Deactivate a browser push subscription by endpoint."""
    existing = db.scalar(select(PushSubscription).where(PushSubscription.endpoint == endpoint))
    if not existing:
        return False
    existing.is_active = False
    existing.updated_at = datetime.now(timezone.utc)
    db.commit()
    return True


def get_active_subscriber_count(db: Session) -> int:
    """Return total number of active push subscribers."""
    return db.scalar(
        select(func.count(PushSubscription.id)).where(PushSubscription.is_active == True)
    ) or 0


def send_push_batch_to_all(
    db: Session,
    items: List[Dict[str, Optional[str]]],
) -> Dict[str, int]:
    """Send one or more distinct Web Push notifications to all active subscribers."""
    if not items:
        return {"sent": 0, "failed": 0, "deactivated": 0}

    subs = list(
        db.scalars(select(PushSubscription).where(PushSubscription.is_active == True)).all()
    )
    if not subs:
        return {"sent": 0, "failed": 0, "deactivated": 0}

    _, private_key = get_vapid_keys(db)
    claims_sub = settings.VAPID_CLAIMS_EMAIL or "mailto:nirbhidnews.admin@gmail.com"
    if not claims_sub.startswith("mailto:"):
        claims_sub = f"mailto:{claims_sub}"

    sent = 0
    failed = 0
    deactivated = 0
    now = datetime.now(timezone.utc)
    is_testing = settings.APP_ENV == "testing" or bool(os.environ.get("PYTEST_CURRENT_TEST"))

    for idx, item in enumerate(items):
        if idx > 0 and not is_testing:
            # Brief stagger so mobile OS / FCM doesn't drop rapid-fire notifications
            time.sleep(0.35)
        raw_img = item.get("image_url")
        safe_img = raw_img if (raw_img and raw_img.startswith("http")) else None
        payload = json.dumps({
            "title": (item.get("title") or "Nirbhid News")[:160],
            "body": (item.get("body") or "Tap to read on Nirbhid News.")[:300],
            "url": item.get("url") or "/",
            "image": safe_img,
            "tag": item.get("tag") or f"nirbhid-{int(now.timestamp())}",
        })

        for sub in subs:
            if not sub.is_active:
                continue
            try:
                webpush(
                    subscription_info={
                        "endpoint": sub.endpoint,
                        "keys": {
                            "p256dh": sub.p256dh,
                            "auth": sub.auth,
                        },
                    },
                    data=payload,
                    vapid_private_key=private_key,
                    vapid_claims={"sub": claims_sub},
                    ttl=86400,
                    headers={"Urgency": "high"},
                )
                sub.last_notified_at = now
                sent += 1
            except WebPushException as exc:
                status_code = exc.response.status_code if exc.response is not None else None
                if status_code in (404, 410):
                    sub.is_active = False
                    deactivated += 1
                else:
                    failed += 1
                    logger.warning("WebPush delivery failed (%s): %s", status_code, exc)
            except Exception as exc:
                failed += 1
                logger.warning("Unexpected WebPush error: %s", exc)

    db.commit()
    return {"sent": sent, "failed": failed, "deactivated": deactivated}


def send_push_to_all(
    db: Session,
    title: str,
    body: str,
    url: str = "/",
    image_url: Optional[str] = None,
    tag: str = "nirbhid-news",
) -> Dict[str, int]:
    """Send a Web Push notification to all active subscribers and prune expired endpoints."""
    return send_push_batch_to_all(
        db,
        [{
            "title": title,
            "body": body,
            "url": url,
            "image_url": image_url,
            "tag": tag,
        }],
    )


def trigger_articles_batch_push_async(items: List[Dict[str, Optional[str]]]) -> None:
    """Fire-and-forget background push notifications for a batch of newly published stories."""
    if not items or settings.APP_ENV == "testing" or os.environ.get("PYTEST_CURRENT_TEST"):
        return

    def _worker():
        db = SessionLocal()
        try:
            result = send_push_batch_to_all(db, items)
            logger.info("Batch push notification dispatch result (%d stories): %s", len(items), result)
        except Exception as exc:
            logger.error("Background batch push dispatch failed: %s", exc)
        finally:
            db.close()

    threading.Thread(target=_worker, daemon=True, name="WebPushBatchDispatch").start()


def trigger_article_push_async(
    title: str,
    body: str,
    url: str,
    image_url: Optional[str] = None,
    tag: str = "nirbhid-breaking",
) -> None:
    """Fire-and-forget background push notification when a story is published."""
    trigger_articles_batch_push_async([{
        "title": title,
        "body": body,
        "url": url,
        "image_url": image_url,
        "tag": tag,
    }])

