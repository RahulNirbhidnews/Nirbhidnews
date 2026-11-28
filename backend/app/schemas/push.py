from typing import Optional
from pydantic import BaseModel, Field


class PushKeysSchema(BaseModel):
    p256dh: str = Field(..., min_length=10, max_length=255)
    auth: str = Field(..., min_length=6, max_length=255)


class PushSubscribeRequest(BaseModel):
    endpoint: str = Field(..., min_length=10)
    keys: PushKeysSchema
    language: Optional[str] = Field("mr", max_length=16)


class PushUnsubscribeRequest(BaseModel):
    endpoint: str = Field(..., min_length=10)


class PushBroadcastRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    body: str = Field(..., min_length=2, max_length=400)
    url: Optional[str] = Field("/", max_length=512)
    image_url: Optional[str] = Field(None, max_length=1024)


class VapidPublicKeyResponse(BaseModel):
    public_key: str


class PushStatsResponse(BaseModel):
    active_subscribers: int

