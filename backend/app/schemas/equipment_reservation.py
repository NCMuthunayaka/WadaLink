from typing import Literal, Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, model_validator


class ReservationCreate(BaseModel):
    equipment_id: int
    related_request_id: Optional[int] = Field(default=None, gt=0)
    start_date: datetime
    end_date: datetime
    handover_method: Literal["pickup", "delivery"] = "pickup"
    handover_location: Optional[str] = Field(default=None, max_length=500)
    customer_note: Optional[str] = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date <= self.start_date:
            raise ValueError("end_date must be strictly after start_date")
        if self.handover_method == "delivery" and not (self.handover_location or "").strip():
            raise ValueError("A delivery address is required")
        return self


class ReservationStatusUpdate(BaseModel):
    status: str = Field(
        ...,
        description="Allowed statuses: 'reserved' (provider accepts), 'in_rent', 'return_pending', 'returned', 'cancelled'"
    )
    notes: Optional[str] = None


class ReservationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    equipment_id: int
    related_request_id: Optional[int] = None
    overdue: bool = False
    equipment_name: Optional[str] = None
    equipment_image_url: Optional[str] = None
    renter_id: int
    renter_name: Optional[str] = None
    start_date: datetime
    end_date: datetime
    total_days: int
    daily_price: float
    total_price: float
    hold_amount: float
    delivery_fee: float
    handover_method: str = "pickup"
    handover_location: Optional[str] = None
    customer_note: Optional[str] = None
    owner_name: Optional[str] = None
    owner_business_name: Optional[str] = None
    owner_phone: Optional[str] = None
    renter_phone: Optional[str] = None
    status: str
    pickup_location: Optional[str] = None
    return_location: Optional[str] = None
    payment_cleared: bool = False
    notes: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

