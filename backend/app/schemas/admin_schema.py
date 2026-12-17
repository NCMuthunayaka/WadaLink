from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class AdminDecisionRequest(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=1000)


class ReassignCategoryRequest(BaseModel):
    category_id: int = Field(gt=0)


class AdminCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=20)