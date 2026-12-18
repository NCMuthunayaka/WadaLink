"""ServiceLink SQLAlchemy models.

Importing every model here registers all tables on ``Base.metadata`` so that
relationships resolve and Alembic can autogenerate migrations.
"""
from .base import Base

from .user import AccountStatus, User, UserRole
from .customer import Customer
from .provider import ApprovalStatus, Provider, provider_service_categories
from .provider_scope_change import ProviderScopeChange, ProviderScopeStatus
from .job_dispatch_event import JobDispatchEvent
from .service_category import ServiceCategory
from .service_request import RequestStatus, ServiceRequest, UrgencyLevel
from .service_appointment import AppointmentStatus, ServiceAppointment
from .classification_log import ClassificationLog, ClassificationStatus
from .provider_score import ProviderScore
from .quotation import Quotation, QuotationStatus
from .equipment import Equipment, EquipmentStatus
from .equipment_reservation import EquipmentReservation, ReservationStatus
from .message import Message
from .notification import DeliveryStatus, Notification, NotificationChannel
from .notification_delivery import NotificationPreference, PushDevice, NotificationDelivery
from .password_reset import PasswordResetToken
from .review import Review
from .admin_log import AdminLog
from .media_asset import MediaAsset
from .ai_review import CategoryProposal, LabeledRequest, ReviewQueueStatus, UnmatchedRequest, ModelRegistry
from .ai_job import AITrainingJob
from .complaint import Complaint, ComplaintStatus
from .app_feedback import AppFeedback

__all__ = [
    "Base",
    # models
    "User", "Customer", "Provider", "ServiceCategory", "ServiceRequest",
    "ClassificationLog", "ProviderScore", "Quotation", "ServiceAppointment", "Equipment",
    "EquipmentReservation", "Message", "Notification", "Review", "AdminLog", "MediaAsset",
    "ProviderScopeChange",
    "JobDispatchEvent",
    "PasswordResetToken", "Complaint", "AppFeedback",
    # enums
    "UserRole", "AccountStatus", "ApprovalStatus", "UrgencyLevel", "RequestStatus",
    "ClassificationStatus", "QuotationStatus", "EquipmentStatus",
    "ReservationStatus", "NotificationChannel", "DeliveryStatus",
    "AppointmentStatus", "ProviderScopeStatus", "ComplaintStatus",
]
