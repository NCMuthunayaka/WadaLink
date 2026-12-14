from typing import Optional
from pydantic import BaseModel, Field


class AdminDecisionRequest(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=1000)


class ReassignCategoryRequest(BaseModel):
    category_id: int = Field(gt=0)
