from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Table,
    Column,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


product_option_groups = Table(
    "product_option_groups",
    Base.metadata,
    Column("product_id", ForeignKey("products.id"), primary_key=True),
    Column("option_group_id", ForeignKey("option_groups.id"), primary_key=True),
)

category_option_groups = Table(
    "category_option_groups",
    Base.metadata,
    Column("category_id", ForeignKey("categories.id"), primary_key=True),
    Column("option_group_id", ForeignKey("option_groups.id"), primary_key=True),
)

product_option_exclusions = Table(
    "product_option_exclusions",
    Base.metadata,
    Column("product_id", ForeignKey("products.id"), primary_key=True),
    Column("option_group_id", ForeignKey("option_groups.id"), primary_key=True),
    Column("excluded", Boolean, default=True, nullable=False),
)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    products: Mapped[list["Product"]] = relationship(back_populates="category")
    option_groups: Mapped[list["OptionGroup"]] = relationship(
        secondary=category_option_groups, back_populates="categories"
    )

    @property
    def option_group_ids(self) -> list[int]:
        return [group.id for group in self.option_groups]


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), nullable=False, index=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    needs_review: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    review_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    number: Mapped[int | None] = mapped_column(Integer, unique=True, nullable=True)
    vat_rate: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    allergens: Mapped[str | None] = mapped_column(String(500), nullable=True)
    additives: Mapped[str | None] = mapped_column(String(500), nullable=True)
    deposit_amount: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    category: Mapped[Category] = relationship(back_populates="products")
    order_items: Mapped[list["OrderItem"]] = relationship(back_populates="product")
    option_groups: Mapped[list["OptionGroup"]] = relationship(
        secondary=product_option_groups, back_populates="products"
    )
    excluded_option_groups: Mapped[list["OptionGroup"]] = relationship(
        secondary=product_option_exclusions, back_populates="excluded_products"
    )

    @property
    def excluded_option_group_ids(self) -> list[int]:
        return [group.id for group in self.excluded_option_groups]


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    customer_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    customer_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    customer_address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    delivery_type: Mapped[str] = mapped_column(String(20), default="delivery", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    total_price: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(30), default="cash", nullable=False)
    payment_status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    delivery_postal_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    delivery_fee: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    prep_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    mollie_payment_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    legal_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), nullable=False)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    unit_price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    product_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    product_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    vat_rate: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    deposit_amount: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    allergens: Mapped[str | None] = mapped_column(String(500), nullable=True)
    additives: Mapped[str | None] = mapped_column(String(500), nullable=True)
    selected_options: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)

    order: Mapped[Order] = relationship(back_populates="items")
    product: Mapped[Product] = relationship(back_populates="order_items")
    option_snapshots: Mapped[list["OrderItemOption"]] = relationship(
        back_populates="order_item", cascade="all, delete-orphan"
    )


class OrderItemOption(Base):
    __tablename__ = "order_item_options"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_item_id: Mapped[int] = mapped_column(
        ForeignKey("order_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    group_name: Mapped[str] = mapped_column(String(100), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    price_delta: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    allergens: Mapped[str | None] = mapped_column(String(500), nullable=True)

    order_item: Mapped[OrderItem] = relationship(back_populates="option_snapshots")


class OptionGroup(Base):
    __tablename__ = "option_groups"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    is_required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    min_selections: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_selections: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    products: Mapped[list[Product]] = relationship(
        secondary=product_option_groups, back_populates="option_groups"
    )
    categories: Mapped[list[Category]] = relationship(
        secondary=category_option_groups, back_populates="option_groups"
    )
    excluded_products: Mapped[list[Product]] = relationship(
        secondary=product_option_exclusions, back_populates="excluded_option_groups"
    )
    choices: Mapped[list["OptionChoice"]] = relationship(
        back_populates="group", cascade="all, delete-orphan"
    )

    @property
    def category_ids(self) -> list[int]:
        return [category.id for category in self.categories]


class OptionChoice(Base):
    __tablename__ = "option_choices"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("option_groups.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    price_delta: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    allergens: Mapped[str | None] = mapped_column(String(500), nullable=True)
    group: Mapped[OptionGroup] = relationship(back_populates="choices")


class OpeningHour(Base):
    __tablename__ = "opening_hours"

    id: Mapped[int] = mapped_column(primary_key=True)
    weekday: Mapped[int] = mapped_column(Integer, nullable=False, unique=True)
    opens_at: Mapped[str | None] = mapped_column(String(5), nullable=True)
    closes_at: Mapped[str | None] = mapped_column(String(5), nullable=True)
    is_closed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class HolidayClosure(Base):
    __tablename__ = "holiday_closures"

    id: Mapped[int] = mapped_column(primary_key=True)
    closed_on: Mapped[date] = mapped_column(Date, nullable=False, unique=True)
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)


class DeliveryZone(Base):
    __tablename__ = "delivery_zones"

    id: Mapped[int] = mapped_column(primary_key=True)
    postal_code: Mapped[str] = mapped_column(String(10), nullable=False, unique=True, index=True)
    minimum_order: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    delivery_fee: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class AppSetting(Base):
    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(String(500), nullable=False)
