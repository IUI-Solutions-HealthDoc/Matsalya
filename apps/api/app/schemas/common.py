from typing import Any, Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class PaginationMeta(BaseModel):
    page: int
    page_size: int
    total: int


class DataEnvelope(BaseModel, Generic[T]):
    """Standard success response envelope for a single item."""

    data: T


class PaginatedDataEnvelope(BaseModel, Generic[T]):
    """Standard success response envelope for paginated list endpoints."""

    data: list[T]
    meta: PaginationMeta


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Any | None = None


class ErrorEnvelope(BaseModel):
    """Standard error response envelope."""

    error: ErrorDetail
