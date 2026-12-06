from types import SimpleNamespace
from unittest.mock import patch
from fastapi.testclient import TestClient
from pywebpush import WebPushException
from sqlalchemy.orm import Session

from app.services import push_service


def test_vapid_public_key_endpoint_and_persistence(client: TestClient, db_session: Session):
    res1 = client.get("/api/v1/push/vapid-public-key")
    assert res1.status_code == 200
    pub1 = res1.json()["public_key"]
    assert isinstance(pub1, str) and len(pub1) >= 80

    # Calling again returns the exact same persisted public key
    res2 = client.get("/api/v1/push/vapid-public-key")
    assert res2.status_code == 200
    assert res2.json()["public_key"] == pub1


def test_subscribe_and_unsubscribe_flow(client: TestClient, db_session: Session):
    payload = {
        "endpoint": "https://fcm.googleapis.com/fcm/send/test-device-token-123",
        "keys": {
            "p256dh": "BTestPublicKey1234567890",
            "auth": "TestAuthSecret12",
        },
        "language": "mr",
    }
    sub_res = client.post("/api/v1/push/subscribe", json=payload)
    assert sub_res.status_code == 201
    assert sub_res.json()["status"] == "subscribed"
    assert push_service.get_active_subscriber_count(db_session) == 1

    # Re-subscribing with same endpoint updates instead of duplicating
    sub_res2 = client.post("/api/v1/push/subscribe", json={**payload, "language": "en"})
    assert sub_res2.status_code == 201
    assert push_service.get_active_subscriber_count(db_session) == 1

    # Unsubscribing deactivates it
    unsub_res = client.post("/api/v1/push/unsubscribe", json={"endpoint": payload["endpoint"]})
    assert unsub_res.status_code == 200
    assert unsub_res.json()["status"] == "unsubscribed"
    assert push_service.get_active_subscriber_count(db_session) == 0


def test_send_push_to_all_prunes_gone_subscriptions(db_session: Session):
    push_service.subscribe_device(
        db_session,
        endpoint="https://push.example.com/active-1",
        p256dh="BActiveKey1234567890",
        auth="AuthActive12",
    )
    push_service.subscribe_device(
        db_session,
        endpoint="https://push.example.com/expired-2",
        p256dh="BExpiredKey123456789",
        auth="AuthExpired2",
    )

    def fake_webpush(subscription_info, data, vapid_private_key, vapid_claims, ttl, headers=None):
        assert headers == {"Urgency": "high"}
        assert ttl == 86400
        if "expired-2" in subscription_info["endpoint"]:
            raise WebPushException("Gone", response=SimpleNamespace(status_code=410))
        return SimpleNamespace(status_code=201)

    with patch("app.services.push_service.webpush", side_effect=fake_webpush):
        result = push_service.send_push_to_all(
            db_session,
            title="Breaking News",
            body="Test story body",
            url="/news/test-story",
        )

    assert result == {"sent": 1, "failed": 0, "deactivated": 1}
    assert push_service.get_active_subscriber_count(db_session) == 1


def test_send_push_batch_to_all_sends_each_story_separately(db_session: Session):
    push_service.subscribe_device(
        db_session,
        endpoint="https://push.example.com/active-batch",
        p256dh="BActiveBatchKey12345",
        auth="AuthBatch12",
    )

    sent_payloads = []

    def fake_webpush(subscription_info, data, vapid_private_key, vapid_claims, ttl, headers=None):
        sent_payloads.append(data)
        return SimpleNamespace(status_code=201)

    with patch("app.services.push_service.webpush", side_effect=fake_webpush):
        result = push_service.send_push_batch_to_all(
            db_session,
            items=[
                {"title": "Story 1", "body": "Body 1", "url": "/news/s1", "tag": "article-1"},
                {"title": "Story 2", "body": "Body 2", "url": "/news/s2", "tag": "article-2"},
                {"title": "Story 3", "body": "Body 3", "url": "/news/s3", "tag": "article-3"},
            ],
        )

    assert result == {"sent": 3, "failed": 0, "deactivated": 0}
    assert len(sent_payloads) == 3

