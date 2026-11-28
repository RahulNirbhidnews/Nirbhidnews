from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_admin
from app.db.session import get_db
from app.models.user import User
from app.schemas.push import (
    PushBroadcastRequest,
    PushStatsResponse,
    PushSubscribeRequest,
    PushUnsubscribeRequest,
    VapidPublicKeyResponse,
)
from app.services import push_service

router = APIRouter(prefix="/push", tags=["Push Notifications"])


@router.get("/vapid-public-key", response_model=VapidPublicKeyResponse, status_code=status.HTTP_200_OK)
def get_vapid_public_key(db: Session = Depends(get_db)):
    """Return the server's VAPID public key for browser PushManager subscription."""
    public_key, _ = push_service.get_vapid_keys(db)
    return VapidPublicKeyResponse(public_key=public_key)


@router.post("/subscribe", status_code=status.HTTP_201_CREATED)
def subscribe_push(
    payload: PushSubscribeRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Register or update a browser Web Push subscription."""
    user_agent = request.headers.get("user-agent")
    push_service.subscribe_device(
        db=db,
        endpoint=payload.endpoint,
        p256dh=payload.keys.p256dh,
        auth=payload.keys.auth,
        language=payload.language or "mr",
        user_agent=user_agent,
    )
    return {"status": "subscribed", "message": "Notifications enabled for this device."}


@router.post("/unsubscribe", status_code=status.HTTP_200_OK)
def unsubscribe_push(
    payload: PushUnsubscribeRequest,
    db: Session = Depends(get_db),
):
    """Deactivate a browser Web Push subscription."""
    removed = push_service.unsubscribe_device(db=db, endpoint=payload.endpoint)
    return {"status": "unsubscribed" if removed else "not_found"}


@router.get("/stats", response_model=PushStatsResponse, status_code=status.HTTP_200_OK)
def get_push_stats(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    """Get count of active Web Push subscribers (Admin only)."""
    return PushStatsResponse(active_subscribers=push_service.get_active_subscriber_count(db))


@router.post("/broadcast", status_code=status.HTTP_200_OK)
def broadcast_push_notification(
    payload: PushBroadcastRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    """Send a custom push notification to all active subscribers (Admin only)."""
    result = push_service.send_push_to_all(
        db=db,
        title=payload.title,
        body=payload.body,
        url=payload.url or "/",
        image_url=payload.image_url,
        tag="nirbhid-admin-broadcast",
    )
    return {"status": "sent", **result}

