from pathlib import Path
from typing import Literal, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.dependencies import get_current_user, get_optional_current_user
from app.models.equipment import Equipment, EquipmentStatus
from app.models.media_asset import MediaAsset
from app.models.provider import ApprovalStatus, Provider
from app.models.service_request import ServiceRequest
from app.models.user import AccountStatus, User, UserRole
from app.schemas.media import MediaResponse, media_response

router = APIRouter(prefix="/media", tags=["Media"])

MAX_IMAGE_BYTES = 8 * 1024 * 1024
IMAGE_SIGNATURES = {
    "image/jpeg": (b"\xff\xd8\xff", ".jpg"),
    "image/png": (b"\x89PNG\r\n\x1a\n", ".png"),
    "image/webp": (b"RIFF", ".webp"),
}


def _detect_image_type(data: bytes) -> tuple[str, str] | None:
    for content_type, (prefix, extension) in IMAGE_SIGNATURES.items():
        if not data.startswith(prefix):
            continue
        if content_type == "image/webp" and data[8:12] != b"WEBP":
            continue
        return content_type, extension
    return None


def _validate_image(data: bytes, content_type: str) -> tuple[str, str]:
    normalized = content_type.strip().lower().split(";", 1)[0]
    if normalized == "image/jpg":
        normalized = "image/jpeg"
    detected = _detect_image_type(data)
    if normalized in IMAGE_SIGNATURES:
        prefix, extension = IMAGE_SIGNATURES[normalized]
        if data.startswith(prefix) and (normalized != "image/webp" or data[8:12] == b"WEBP"):
            return normalized, extension
        if detected is not None:
            return detected
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Uploaded file is not a valid supported image")
    if normalized in {"", "application/octet-stream"} and detected is not None:
        return detected
    raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Use a JPEG, PNG, or WebP image")


def _authorize_upload(
    db: Session,
    user: User,
    entity_type: Literal["service_request", "equipment", "provider"],
    entity_id: int,
) -> dict[str, int | None]:
    if entity_type == "service_request":
        request = db.get(ServiceRequest, entity_id)
        if request is None or user.user_id not in {
            request.customer_id,
            request.selected_provider_id,
        }:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Service request not found")
        return {"request_id": entity_id, "equipment_id": None, "provider_id": None}

    if user.role != UserRole.PROVIDER:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only providers can upload these images")
    if entity_type == "equipment":
        equipment = db.get(Equipment, entity_id)
        if equipment is None or equipment.owner_provider_id != user.user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment listing not found")
        return {"request_id": None, "equipment_id": entity_id, "provider_id": None}

    provider = db.get(Provider, entity_id)
    if provider is None or provider.provider_id != user.user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Provider profile not found")
    return {"request_id": None, "equipment_id": None, "provider_id": entity_id}


@router.post("/upload", response_model=MediaResponse, status_code=status.HTTP_201_CREATED)
async def upload_image(
    entity_type: Literal["service_request", "equipment", "provider"] = Form(...),
    entity_id: int = Form(..., gt=0),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    ownership = _authorize_upload(db, user, entity_type, entity_id)
    content_type = file.content_type or ""
    data = await file.read(MAX_IMAGE_BYTES + 1)
    await file.close()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image must be 8 MB or smaller")
    resolved_content_type, extension = _validate_image(data, content_type)

    media_id = str(uuid4())
    storage_key = f"{uuid4().hex}{extension}"
    root = Path(settings.MEDIA_ROOT).resolve()
    root.mkdir(parents=True, exist_ok=True)
    destination = root / storage_key
    try:
        destination.write_bytes(data)
        asset = MediaAsset(
            media_id=media_id,
            uploader_id=user.user_id,
            storage_key=storage_key,
            content_type=resolved_content_type,
            size_bytes=len(data),
            **ownership,
        )
        db.add(asset)
        db.commit()
        db.refresh(asset)
    except Exception:
        db.rollback()
        destination.unlink(missing_ok=True)
        raise
    return media_response(asset)


def _can_view_owner_asset(viewer: Optional[User], owner_id: int) -> bool:
    return viewer is not None and (viewer.user_id == owner_id or viewer.role == UserRole.ADMIN)


def _send_asset(
    db: Session,
    media_id: str,
    *,
    request_only: bool,
    viewer: Optional[User] = None,
):
    asset = db.get(MediaAsset, media_id)
    if asset is None or (request_only and asset.request_id is None) or (
        not request_only and asset.request_id is not None
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    if not request_only:
        if asset.provider_id is not None and not _can_view_owner_asset(viewer, asset.provider_id):
            _require_public_provider(db, asset.provider_id)
        if asset.equipment_id is not None:
            equipment = db.get(Equipment, asset.equipment_id)
            if equipment is None:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
            if not _can_view_owner_asset(viewer, equipment.owner_provider_id):
                if equipment.status == EquipmentStatus.SUSPENDED or equipment.approval_status != ApprovalStatus.APPROVED:
                    raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
                _require_public_provider(db, equipment.owner_provider_id)
    path = (Path(settings.MEDIA_ROOT).resolve() / asset.storage_key).resolve()
    if path.parent != Path(settings.MEDIA_ROOT).resolve() or not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    return FileResponse(path, media_type=asset.content_type)


def _require_public_provider(db: Session, provider_id: int) -> None:
    provider = db.get(Provider, provider_id)
    user = db.get(User, provider_id)
    if (
        provider is None
        or provider.approval_status != ApprovalStatus.APPROVED
        or user is None
        or user.account_status != AccountStatus.ACTIVE
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")


@router.get("/public/{media_id}")
def get_public_image(
    media_id: str,
    db: Session = Depends(get_db),
    viewer: Optional[User] = Depends(get_optional_current_user),
):
    return _send_asset(db, media_id, request_only=False, viewer=viewer)


@router.get("/private/{media_id}")
def get_private_image(
    media_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    asset = db.get(MediaAsset, media_id)
    if asset is None or asset.request_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    request = db.get(ServiceRequest, asset.request_id)
    if request is None or user.user_id not in {
        request.customer_id,
        request.selected_provider_id,
    }:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    return _send_asset(db, media_id, request_only=True)


@router.get("/requests/{request_id}", response_model=list[MediaResponse])
def list_request_images(
    request_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    request = db.get(ServiceRequest, request_id)
    if request is None or user.user_id not in {
        request.customer_id,
        request.selected_provider_id,
    }:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Service request not found")
    assets = (
        db.query(MediaAsset)
        .filter(MediaAsset.request_id == request_id)
        .order_by(MediaAsset.created_at.asc())
        .all()
    )
    return [media_response(asset) for asset in assets]


@router.get("/equipment/{equipment_id}", response_model=list[MediaResponse])
def list_equipment_images(
    equipment_id: int,
    db: Session = Depends(get_db),
    viewer: Optional[User] = Depends(get_optional_current_user),
):
    equipment = db.get(Equipment, equipment_id)
    if equipment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment listing not found")
    if not _can_view_owner_asset(viewer, equipment.owner_provider_id):
        if equipment.status == EquipmentStatus.SUSPENDED or equipment.approval_status != ApprovalStatus.APPROVED:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment listing not found")
        _require_public_provider(db, equipment.owner_provider_id)
    assets = (
        db.query(MediaAsset)
        .filter(MediaAsset.equipment_id == equipment_id)
        .order_by(MediaAsset.created_at.asc())
        .all()
    )
    return [media_response(asset) for asset in assets]


@router.get("/providers/{provider_id}", response_model=list[MediaResponse])
def list_provider_images(
    provider_id: int,
    db: Session = Depends(get_db),
    viewer: Optional[User] = Depends(get_optional_current_user),
):
    if not _can_view_owner_asset(viewer, provider_id):
        _require_public_provider(db, provider_id)
    assets = (
        db.query(MediaAsset)
        .filter(MediaAsset.provider_id == provider_id)
        .order_by(MediaAsset.created_at.asc())
        .all()
    )
    return [media_response(asset) for asset in assets]
