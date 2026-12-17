from typing import Any, Optional

from pydantic import BaseModel, Field, ConfigDict


class ClassificationDetails(BaseModel):
    model_config = ConfigDict(extra="allow")
    categories: list[str] = Field(default_factory=list)
    reason: Optional[str] = None
    riskHeadline: Optional[str] = None
    anomaly: Optional[str] = None
    rootCause: Optional[str] = None
    credentials: Optional[str] = None
    durationHours: Optional[dict[str, float]] = None
    costRange: Optional[dict[str, float]] = None
    safetyTips: list[str] = []


class ClassificationResponse(BaseModel):
    requestId: int
    categoryId: Optional[int] = None
    categoryName: str
    predictedUrgency: str
    confidence: float = Field(ge=0, le=1)
    status: str
    decisionState: str = "classified"
    mechanism: str = "user"
    modelName: str
    modelVersion: Optional[str] = None
    layer: str = "user"
    layersAttempted: list[dict[str, Any]] = Field(default_factory=list)
    details: ClassificationDetails


class ClassificationInput(BaseModel):
    title: Optional[str] = None
    description: str = Field(min_length=3, max_length=10000)
