from datetime import datetime

from pydantic import BaseModel

from app.models.media_asset import MediaAsset


class MediaResponse(BaseModel):
    id: str
    contentType: str
    sizeBytes: int
    url: str
    createdAt: datetime


def media_response(asset: MediaAsset) -> dict:
    visibility = "private" if asset.request_id is not None else "public"
    return {
        "id": asset.media_id,
        "contentType": asset.content_type,
        "sizeBytes": asset.size_bytes,
        "url": f"/api/v1/media/{visibility}/{asset.media_id}",
        "createdAt": asset.created_at,
    }
