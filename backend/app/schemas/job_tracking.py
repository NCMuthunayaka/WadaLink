from pydantic import BaseModel, Field


class ProviderLocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    eta_minutes: int | None = Field(default=None, ge=0, le=1440)
    message: str | None = Field(default=None, max_length=500)
