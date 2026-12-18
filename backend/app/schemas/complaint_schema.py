from typing import Literal

from pydantic import BaseModel, Field


class ComplaintCreate(BaseModel):
    reason: Literal[
        "unsafe_behavior", "harassment", "fraud_or_payment", "poor_service",
        "property_damage", "discrimination", "other",
    ]
    details: str = Field(min_length=10, max_length=4000)


class ComplaintDecision(BaseModel):
    status: Literal["reviewing", "resolved", "dismissed"]
    note: str | None = Field(default=None, max_length=4000)
