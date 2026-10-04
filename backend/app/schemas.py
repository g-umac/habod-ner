from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CategoryBase(BaseModel):
    name: str
    slug: str | None = None


class CategoryCreate(CategoryBase):
    pass


class CategoryRead(CategoryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class ProductBase(BaseModel):
    name: str
    description: str | None = None
    price: float = Field(ge=0)
    category_id: int
    is_available: bool = True
    is_sample: bool = False
    needs_review: bool = False
    review_note: str | None = None
    number: int | None = Field(default=None, ge=1)
    vat_rate: float | None = Field(default=None, ge=0, le=100)
    allergens: str | None = None
    additives: str | None = None
    deposit_amount: float = Field(default=0, ge=0)


class ProductCreate(ProductBase):
    option_group_ids: list[int] = Field(default_factory=list)
    excluded_option_group_ids: list[int] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    number: int | None = Field(default=None, ge=1)
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = None
    price: float | None = Field(default=None, ge=0)
    category_id: int | None = None
    is_available: bool | None = None
    is_sample: bool | None = None
    needs_review: bool | None = None
    review_note: str | None = None
    vat_rate: float | None = Field(default=None, ge=0, le=100)
    allergens: str | None = None
    additives: str | None = None
    deposit_amount: float | None = Field(default=None, ge=0)
    option_group_ids: list[int] | None = None
    excluded_option_group_ids: list[int] | None = None


class OptionChoiceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    price_delta: float
    is_active: bool
    sort_order: int
    allergens: str | None = None


class OptionGroupRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    is_required: bool
    is_sample: bool
    min_selections: int
    max_selections: int
    category_ids: list[int] = Field(default_factory=list)
    choices: list[OptionChoiceRead]


class ProductRead(ProductBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    popularity_count: int = 0
    created_at: datetime
    option_groups: list[OptionGroupRead] = Field(default_factory=list)
    excluded_option_group_ids: list[int] = Field(default_factory=list)


class OptionChoiceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price_delta: float = Field(default=0, ge=0)
    is_active: bool = True
    sort_order: int = Field(default=0, ge=0)
    allergens: str | None = Field(default=None, max_length=500)


class OptionChoiceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    price_delta: float | None = Field(default=None, ge=0)
    is_active: bool | None = None
    sort_order: int | None = Field(default=None, ge=0)
    allergens: str | None = Field(default=None, max_length=500)


class OptionGroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    is_required: bool = False
    is_sample: bool = True
    min_selections: int = Field(default=0, ge=0)
    max_selections: int = Field(default=1, ge=1)
    category_ids: list[int] = Field(default_factory=list)
    choices: list[OptionChoiceCreate] = Field(min_length=1)


class OptionGroupUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    is_required: bool
    is_sample: bool = True
    min_selections: int = Field(ge=0)
    max_selections: int = Field(ge=1)
    category_ids: list[int] = Field(default_factory=list)
    choices: list[OptionChoiceCreate] = Field(min_length=1)


class OrderItemBase(BaseModel):
    product_id: int
    quantity: int = Field(..., ge=1)
    expected_unit_price: float = Field(ge=0)
    option_choice_ids: list[int] = Field(default_factory=list)


class OrderItemCreate(OrderItemBase):
    pass


class ProductSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str


class OrderItemRead(OrderItemBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    unit_price: float
    product_name: str | None = None
    product_number: int | None = None
    vat_rate: float | None = None
    deposit_amount: float = 0
    allergens: str | None = None
    additives: str | None = None
    selected_options: list[dict] = Field(default_factory=list)
    product: ProductSummary | None = None


class OrderBase(BaseModel):
    customer_name: str = Field(min_length=1, max_length=120)
    customer_phone: str | None = None
    customer_address: str | None = None
    delivery_type: Literal["delivery", "pickup"] = "delivery"
    postal_code: str | None = None
    payment_method: Literal["card", "paypal", "cash"] = "cash"


class OrderCreate(OrderBase):
    items: list[OrderItemCreate] = Field(min_length=1)
    legal_accepted: bool
    expected_delivery_fee: float = Field(default=0, ge=0)


class OrderRead(OrderBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    total_price: float
    created_at: datetime
    items: list[OrderItemRead]
    payment_status: str
    delivery_fee: float
    prep_minutes: int | None = None
    postal_code: str | None = Field(default=None, validation_alias="delivery_postal_code")


class OrderStatusUpdate(BaseModel):
    status: Literal[
        "pending",
        "awaiting_payment",
        "accepted",
        "rejected",
        "preparing",
        "ready",
        "completed",
    ]
    prep_minutes: int | None = Field(default=None, ge=1, le=240)


class StockUpdate(BaseModel):
    is_available: bool


class DeliveryZoneCreate(BaseModel):
    postal_code: str = Field(pattern=r"^\d{5}$")
    minimum_order: float = Field(default=0, ge=0)
    delivery_fee: float = Field(default=0, ge=0)
    is_active: bool = True


class OpeningHourUpdate(BaseModel):
    weekday: int = Field(ge=0, le=6)
    opens_at: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    closes_at: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    is_closed: bool


class HolidayClosureCreate(BaseModel):
    closed_on: date
    note: str | None = None


class AdminLoginRequest(BaseModel):
    api_key: str
    otp: str
