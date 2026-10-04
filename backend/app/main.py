import asyncio
import hmac
import json
import os
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, HTTPException, Request as FastAPIRequest, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.admin import ADMIN_OTP_SECRET, require_admin, verify_otp
from app.db import AsyncSessionLocal, init_db, ping_db
from app.menu_seed import MENU_ROWS
from app.models import (
    AppSetting,
    Category,
    DeliveryZone,
    HolidayClosure,
    OpeningHour,
    OptionChoice,
    OptionGroup,
    Order,
    OrderItem,
    OrderItemOption,
    Product,
)
from app.schemas import (
    AdminLoginRequest,
    CategoryCreate,
    CategoryRead,
    DeliveryZoneCreate,
    HolidayClosureCreate,
    OpeningHourUpdate,
    OptionGroupCreate,
    OptionGroupRead,
    OptionGroupUpdate,
    OptionChoiceCreate,
    OptionChoiceUpdate,
    OrderCreate,
    OrderRead,
    OrderStatusUpdate,
    ProductCreate,
    ProductRead,
    ProductUpdate,
    StockUpdate,
)

ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "")
MOLLIE_API_URL = "https://api.mollie.com/v2/payments"


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    await init_db()
    await _seed_example_menu()
    await _ensure_extra_ingredients()
    yield


app = FastAPI(title="Habo Döner API", version="2.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def _seed_example_menu() -> None:
    async with AsyncSessionLocal() as session:
        imported = await session.get(AppSetting, "owner_menu_v1_imported")
        if imported:
            return

        prior_demo_products = list(
            (
                await session.scalars(
                    select(Product).where(
                        Product.is_sample.is_(True),
                        Product.name.in_(
                            ("Klassischer Döner", "Döner-Teller", "Pasta-Menü", "Ayran")
                        ),
                    )
                )
            ).all()
        )
        for product in prior_demo_products:
            product.number = None
            product.is_available = False
            product.needs_review = True
            product.review_note = "Veralteter technischer Demo-Eintrag; durch die aktuelle Speisekarte ersetzen."

        category_names = list(dict.fromkeys(row[0] for row in MENU_ROWS))
        categories: dict[str, Category] = {}
        for name in category_names:
            category = await session.scalar(select(Category).where(Category.name == name))
            if category is None:
                slug = (
                    name.lower()
                    .replace("ä", "ae")
                    .replace("ö", "oe")
                    .replace("ü", "ue")
                    .replace("ß", "ss")
                    .replace("ø", "o")
                    .replace("(", "")
                    .replace(")", "")
                    .replace(" ", "-")
                )
                category = Category(name=name, slug=slug)
                session.add(category)
            categories[name] = category
        await session.flush()

        group_definitions = {
            "Sauce nach Wahl": (
                False,
                0,
                1,
                ("Knoblauch", "Kräuter", "Scharf", "Cocktail"),
            ),
            "Nudelsorte nach Wahl": (
                True,
                1,
                1,
                ("Penne", "Spaghetti", "Fusilli"),
            ),
            "Beilage nach Wahl": (
                True,
                1,
                1,
                ("Pommes frites", "Reis", "Salat"),
            ),
            "Beilage nach Wahl (Pommes/Couscous)": (
                True,
                1,
                1,
                ("Pommes frites", "Couscous"),
            ),
        }
        groups: dict[str, OptionGroup] = {}
        for name, (required, minimum, maximum, choices) in group_definitions.items():
            group = await session.scalar(
                select(OptionGroup)
                .where(OptionGroup.name == name)
                .options(selectinload(OptionGroup.choices))
            )
            if group is None:
                group = OptionGroup(
                    name=name,
                    is_required=required,
                    is_sample=True,
                    min_selections=minimum,
                    max_selections=maximum,
                    choices=[OptionChoice(name=value, price_delta=0) for value in choices],
                )
                session.add(group)
            else:
                group.is_sample = True
            groups[name] = group
        await session.flush()

        used_numbers = {
            number
            for number in (await session.scalars(select(Product.number))).all()
            if number is not None
        }
        products: list[Product] = []
        for category_name, number, name, description, price, group_names, note in MENU_ROWS:
            review_note = note
            product_number = number
            if product_number is not None and product_number in used_numbers:
                review_note = (
                    f"{review_note} " if review_note else ""
                ) + f"Nr. {product_number} ist bereits vergeben; bitte Nummernzuordnung klären."
                product_number = None
            if product_number is not None:
                used_numbers.add(product_number)

            product = Product(
                number=product_number,
                name=name,
                description=description or None,
                price=price,
                category=categories[category_name],
                option_groups=[groups[group_name] for group_name in group_names],
                is_available=True,
                is_sample=False,
                needs_review=bool(review_note),
                review_note=review_note,
            )
            products.append(product)
        session.add_all(products)
        session.add(AppSetting(key="owner_menu_v1_imported", value="true"))
        await session.commit()


async def _ensure_extra_ingredients() -> None:
    async with AsyncSessionLocal() as session:
        if await session.get(AppSetting, "category_option_groups_v3"):
            return

        category_group_names = {
            "Pizza (Ø 32 cm)": "Pizza Extras",
            "Pasta": "Pasta Extras",
            "Lahmacun": "Lahmacun Extras",
            "Drehspieß": "Döner Extras",
        }
        categories = list(
            (
                await session.scalars(
                    select(Category).where(Category.name.in_(category_group_names))
                )
            ).all()
        )
        for category in categories:
            name = category_group_names[category.name]
            group = await session.scalar(
                select(OptionGroup)
                .where(OptionGroup.name == name)
                .options(selectinload(OptionGroup.categories))
            )
            if group is None:
                group = OptionGroup(
                    name=name,
                    is_required=False,
                    is_sample=True,
                    min_selections=0,
                    max_selections=10,
                    categories=[category],
                    choices=[
                        OptionChoice(
                            name="Zutat (bitte bestätigen)",
                            price_delta=0,
                            is_active=False,
                            allergens=None,
                        )
                    ],
                )
                session.add(group)
                await session.flush()
            elif category.id not in {bound_category.id for bound_category in group.categories}:
                group.categories.append(category)

        legacy_group = await session.scalar(
            select(OptionGroup)
            .where(OptionGroup.name == "Extra-Zutaten")
            .options(selectinload(OptionGroup.products))
        )
        if legacy_group is not None:
            legacy_group.is_sample = True
            for product in list(legacy_group.products):
                legacy_group.products.remove(product)

        sauce_group = await session.scalar(
            select(OptionGroup)
            .where(OptionGroup.name == "Sauce nach Wahl")
            .options(selectinload(OptionGroup.categories), selectinload(OptionGroup.products))
        )
        sauce_category_names = ("Drehspieß", "Lahmacun", "Salate", "Falafel")
        sauce_categories = list(
            (
                await session.scalars(
                    select(Category).where(Category.name.in_(sauce_category_names))
                )
            ).all()
        )
        if sauce_group is not None:
            for category in sauce_categories:
                if category not in sauce_group.categories:
                    sauce_group.categories.append(category)
            category_ids = {category.id for category in sauce_categories}
            for product in list(sauce_group.products):
                if product.category_id in category_ids:
                    sauce_group.products.remove(product)

        session.add(AppSetting(key="category_option_groups_v3", value="true"))
        await session.commit()


def _load_products():
    return (
        select(Product)
        .options(
            selectinload(Product.option_groups).selectinload(OptionGroup.choices),
            selectinload(Product.option_groups).selectinload(OptionGroup.categories),
            selectinload(Product.category)
            .selectinload(Category.option_groups)
            .selectinload(OptionGroup.choices),
            selectinload(Product.category)
            .selectinload(Category.option_groups)
            .selectinload(OptionGroup.categories),
            selectinload(Product.excluded_option_groups),
        )
        .order_by(Product.number.asc(), Product.id.asc())
    )


def _effective_option_groups(product: Product) -> list[OptionGroup]:
    groups = {group.id: group for group in product.category.option_groups}
    groups.update({group.id: group for group in product.option_groups})
    excluded_ids = set(product.excluded_option_group_ids)
    return [
        group
        for group in groups.values()
        if group.id not in excluded_ids
    ]


def _product_read(product: Product) -> ProductRead:
    product_read = ProductRead.model_validate(product)
    effective_groups = []
    for group in _effective_option_groups(product):
        group_read = OptionGroupRead.model_validate(group)
        group_read.choices = [
            choice
            for choice in sorted(group_read.choices, key=lambda item: (item.sort_order, item.id))
            if choice.is_active
        ]
        effective_groups.append(group_read)
    product_read.option_groups = effective_groups
    return product_read


def _load_orders():
    return (
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .order_by(Order.created_at.desc())
    )


@app.get("/")
async def read_root() -> dict:
    return {"message": "Habo Döner API is running"}


@app.get("/health")
async def healthcheck() -> dict:
    return await ping_db()


@app.get("/api/status")
async def api_status() -> dict:
    return {
        "app": "habodoner",
        "status": "online",
        "database": await ping_db(),
        "payments": {
            "mollie_configured": bool(os.getenv("MOLLIE_API_KEY")),
        },
        "legal_texts_confirmed": os.getenv("LEGAL_CONTENT_CONFIRMED", "").lower() == "true",
    }


@app.post("/api/admin/login")
async def admin_login(payload: AdminLoginRequest) -> dict:
    if (
        not ADMIN_API_KEY
        or not hmac.compare_digest(payload.api_key, ADMIN_API_KEY)
        or not verify_otp(ADMIN_OTP_SECRET, payload.otp)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin key or OTP",
        )
    return {"message": "Admin access granted", "role": "admin"}


@app.get("/api/categories", response_model=list[CategoryRead])
async def list_categories() -> list[Category]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Category)
            .options(selectinload(Category.option_groups))
            .order_by(Category.name.asc())
        )
        return list(result.scalars().all())


@app.post(
    "/api/admin/categories",
    response_model=CategoryRead,
    dependencies=[Depends(require_admin)],
)
async def create_category(payload: CategoryCreate) -> Category:
    slug = (payload.slug or payload.name).strip().lower().replace(" ", "-")
    async with AsyncSessionLocal() as session:
        existing = await session.scalar(select(Category).where(Category.slug == slug))
        if existing:
            raise HTTPException(status_code=400, detail="Category already exists")

        category = Category(name=payload.name.strip(), slug=slug)
        session.add(category)
        await session.commit()
        await session.refresh(category)
        return category


@app.get("/api/option-groups", response_model=list[OptionGroupRead])
async def list_option_groups() -> list[OptionGroup]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(OptionGroup)
            .options(
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            )
            .order_by(OptionGroup.name.asc())
        )
        groups = list(result.scalars().unique().all())
        for group in groups:
            group.choices.sort(key=lambda choice: (choice.sort_order, choice.id))
        return groups


@app.post(
    "/api/admin/option-groups",
    response_model=OptionGroupRead,
    dependencies=[Depends(require_admin)],
)
async def create_option_group(payload: OptionGroupCreate) -> OptionGroup:
    active_choice_count = sum(choice.is_active for choice in payload.choices)
    if payload.is_required and payload.min_selections == 0:
        payload.min_selections = 1
    if (
        payload.min_selections > payload.max_selections
        or payload.min_selections > active_choice_count
    ):
        raise HTTPException(
            status_code=400,
            detail="Minimum cannot exceed the maximum or number of options",
        )
    async with AsyncSessionLocal() as session:
        categories = list(
            (
                await session.scalars(
                    select(Category).where(Category.id.in_(payload.category_ids))
                )
            ).all()
        )
        if len(categories) != len(set(payload.category_ids)):
            raise HTTPException(status_code=400, detail="Unknown category")
        group = OptionGroup(
            name=payload.name.strip(),
            is_required=payload.is_required,
            is_sample=payload.is_sample,
            min_selections=payload.min_selections,
            max_selections=payload.max_selections,
            categories=categories,
            choices=[
                OptionChoice(
                    name=choice.name.strip(),
                    price_delta=choice.price_delta,
                    is_active=choice.is_active,
                    sort_order=choice.sort_order,
                    allergens=choice.allergens,
                )
                for choice in payload.choices
            ],
        )
        session.add(group)
        await session.commit()
        result = await session.execute(
            select(OptionGroup)
            .where(OptionGroup.id == group.id)
            .options(
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            )
        )
        return result.scalar_one()


@app.put(
    "/api/admin/option-groups/{group_id}",
    response_model=OptionGroupRead,
    dependencies=[Depends(require_admin)],
)
async def update_option_group(group_id: int, payload: OptionGroupUpdate) -> OptionGroup:
    active_choice_count = sum(choice.is_active for choice in payload.choices)
    if payload.is_required and payload.min_selections == 0:
        payload.min_selections = 1
    if (
        payload.min_selections > payload.max_selections
        or payload.min_selections > active_choice_count
    ):
        raise HTTPException(
            status_code=400,
            detail="Minimum cannot exceed the maximum or number of options",
        )
    async with AsyncSessionLocal() as session:
        group = await session.get(
            OptionGroup,
            group_id,
            options=[
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            ],
        )
        if group is None:
            raise HTTPException(status_code=404, detail="Option group not found")
        categories = list(
            (
                await session.scalars(
                    select(Category).where(Category.id.in_(payload.category_ids))
                )
            ).all()
        )
        if len(categories) != len(set(payload.category_ids)):
            raise HTTPException(status_code=400, detail="Unknown category")
        group.name = payload.name.strip()
        group.is_required = payload.is_required
        group.is_sample = payload.is_sample
        group.min_selections = payload.min_selections
        group.max_selections = payload.max_selections
        group.categories = categories
        group.choices.clear()
        group.choices.extend(
            OptionChoice(
                name=choice.name.strip(),
                price_delta=choice.price_delta,
                is_active=choice.is_active,
                sort_order=choice.sort_order,
                allergens=choice.allergens,
            )
            for choice in payload.choices
        )
        await session.commit()
        result = await session.execute(
            select(OptionGroup)
            .where(OptionGroup.id == group_id)
            .options(
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            )
        )
        return result.scalar_one()


@app.post(
    "/api/admin/option-groups/{group_id}/choices",
    response_model=OptionGroupRead,
    dependencies=[Depends(require_admin)],
)
async def create_option_choice(
    group_id: int, payload: OptionChoiceCreate
) -> OptionGroup:
    async with AsyncSessionLocal() as session:
        group = await session.get(
            OptionGroup, group_id, options=[selectinload(OptionGroup.choices)]
        )
        if group is None:
            raise HTTPException(status_code=404, detail="Option group not found")
        group.choices.append(
            OptionChoice(
                name=payload.name.strip(),
                price_delta=payload.price_delta,
                is_active=payload.is_active,
                sort_order=payload.sort_order,
                allergens=payload.allergens,
            )
        )
        await session.commit()
        result = await session.execute(
            select(OptionGroup)
            .where(OptionGroup.id == group_id)
            .options(
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            )
        )
        return result.scalar_one()


@app.patch(
    "/api/admin/option-choices/{choice_id}",
    response_model=OptionGroupRead,
    dependencies=[Depends(require_admin)],
)
async def update_option_choice(
    choice_id: int, payload: OptionChoiceUpdate
) -> OptionGroup:
    async with AsyncSessionLocal() as session:
        choice = await session.get(
            OptionChoice,
            choice_id,
            options=[
                selectinload(OptionChoice.group).selectinload(OptionGroup.choices)
            ],
        )
        if choice is None:
            raise HTTPException(status_code=404, detail="Option not found")
        values = payload.model_dump(exclude_unset=True)
        if values.get("is_active") is False:
            active_count = sum(
                item.is_active and item.id != choice_id for item in choice.group.choices
            )
            if active_count < choice.group.min_selections:
                raise HTTPException(
                    status_code=400,
                    detail="The option cannot be deactivated because the group's minimum selection would no longer be met.",
                )
        for field, value in values.items():
            setattr(choice, field, value)
        await session.commit()
        result = await session.execute(
            select(OptionGroup)
            .where(OptionGroup.id == choice.group_id)
            .options(
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            )
        )
        return result.scalar_one()


@app.delete(
    "/api/admin/option-choices/{choice_id}",
    response_model=OptionGroupRead,
    dependencies=[Depends(require_admin)],
)
async def delete_option_choice(choice_id: int) -> OptionGroup:
    async with AsyncSessionLocal() as session:
        choice = await session.get(
            OptionChoice,
            choice_id,
            options=[
                selectinload(OptionChoice.group).selectinload(OptionGroup.choices)
            ],
        )
        if choice is None:
            raise HTTPException(status_code=404, detail="Option not found")
        group = choice.group
        active_count = sum(
            item.is_active and item.id != choice_id for item in group.choices
        )
        if active_count < group.min_selections:
            raise HTTPException(
                status_code=400,
                detail="The option cannot be removed because the group's minimum selection would no longer be met.",
            )
        group.choices.remove(choice)
        await session.commit()
        result = await session.execute(
            select(OptionGroup)
            .where(OptionGroup.id == group.id)
            .options(
                selectinload(OptionGroup.choices),
                selectinload(OptionGroup.categories),
            )
        )
        return result.scalar_one()


@app.get("/api/products", response_model=list[ProductRead])
async def list_products() -> list[ProductRead]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(_load_products())
        products = list(result.scalars().unique().all())
        popularity_rows = await session.execute(
            select(OrderItem.product_id, func.sum(OrderItem.quantity))
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.status.in_(("accepted", "preparing", "ready", "completed")))
            .group_by(OrderItem.product_id)
        )
        popularity = {
            product_id: int(quantity or 0)
            for product_id, quantity in popularity_rows.all()
        }
        product_reads = [_product_read(product) for product in products]
        for product in product_reads:
            product.popularity_count = popularity.get(product.id, 0)
        return product_reads


@app.post(
    "/api/admin/products",
    response_model=ProductRead,
    dependencies=[Depends(require_admin)],
)
async def create_product(payload: ProductCreate) -> ProductRead:
    async with AsyncSessionLocal() as session:
        category = await session.get(Category, payload.category_id)
        if category is None:
            raise HTTPException(status_code=404, detail="Category not found")
        groups = list(
            (
                await session.scalars(
                    select(OptionGroup).where(OptionGroup.id.in_(payload.option_group_ids))
                )
            ).all()
        )
        if len(groups) != len(set(payload.option_group_ids)):
            raise HTTPException(status_code=400, detail="Unknown option group")
        excluded_groups = list(
            (
                await session.scalars(
                    select(OptionGroup).where(
                        OptionGroup.id.in_(payload.excluded_option_group_ids)
                    )
                )
            ).all()
        )
        if len(excluded_groups) != len(set(payload.excluded_option_group_ids)):
            raise HTTPException(status_code=400, detail="Unknown excluded option group")
        if payload.number is not None and await session.scalar(
            select(Product).where(Product.number == payload.number)
        ):
            raise HTTPException(status_code=400, detail="Product number already exists")

        product = Product(
            name=payload.name,
            description=payload.description,
            price=payload.price,
            category_id=payload.category_id,
            is_available=payload.is_available,
            number=payload.number,
            vat_rate=payload.vat_rate,
            allergens=payload.allergens,
            additives=payload.additives,
            deposit_amount=payload.deposit_amount,
            option_groups=groups,
            excluded_option_groups=excluded_groups,
        )
        session.add(product)
        await session.commit()
        result = await session.execute(
            _load_products().where(Product.id == product.id)
        )
        return _product_read(result.scalar_one())


@app.patch(
    "/api/admin/products/{product_id}",
    response_model=ProductRead,
    dependencies=[Depends(require_admin)],
)
async def update_product(product_id: int, payload: ProductUpdate) -> ProductRead:
    async with AsyncSessionLocal() as session:
        product = await session.get(
            Product,
            product_id,
            options=[
                selectinload(Product.option_groups),
                selectinload(Product.excluded_option_groups),
            ],
        )
        if product is None:
            raise HTTPException(status_code=404, detail="Product not found")
        values = payload.model_dump(exclude_unset=True)
        if "category_id" in values and values["category_id"] is not None:
            if await session.get(Category, values["category_id"]) is None:
                raise HTTPException(status_code=404, detail="Category not found")
        if "number" in values and values["number"] is not None:
            duplicate = await session.scalar(
                select(Product).where(
                    Product.number == values["number"],
                    Product.id != product_id,
                )
            )
            if duplicate:
                raise HTTPException(status_code=400, detail="Product number already exists")
        if "option_group_ids" in values and values["option_group_ids"] is not None:
            groups = list(
                (
                    await session.scalars(
                        select(OptionGroup).where(
                            OptionGroup.id.in_(values["option_group_ids"])
                        )
                    )
                ).all()
            )
            if len(groups) != len(set(values["option_group_ids"])):
                raise HTTPException(status_code=400, detail="Unknown option group")
            product.option_groups = groups
            values.pop("option_group_ids")
        if (
            "excluded_option_group_ids" in values
            and values["excluded_option_group_ids"] is not None
        ):
            excluded_ids = values.pop("excluded_option_group_ids")
            excluded_groups = list(
                (
                    await session.scalars(
                        select(OptionGroup).where(OptionGroup.id.in_(excluded_ids))
                    )
                ).all()
            )
            if len(excluded_groups) != len(set(excluded_ids)):
                raise HTTPException(status_code=400, detail="Unknown excluded option group")
            product.excluded_option_groups = excluded_groups
        for field, value in values.items():
            setattr(product, field, value)
        await session.commit()
        result = await session.execute(
            _load_products().where(Product.id == product_id)
        )
        return _product_read(result.scalar_one())


@app.patch(
    "/api/admin/products/{product_id}/availability",
    response_model=ProductRead,
    dependencies=[Depends(require_admin)],
)
async def update_product_availability(
    product_id: int, payload: StockUpdate
) -> ProductRead:
    async with AsyncSessionLocal() as session:
        product = await session.get(Product, product_id)
        if product is None:
            raise HTTPException(status_code=404, detail="Product not found")
        product.is_available = payload.is_available
        await session.commit()
        result = await session.execute(
            _load_products().where(Product.id == product_id)
        )
        return _product_read(result.scalar_one())


@app.get("/api/operating-status")
async def operating_status() -> dict:
    now = datetime.now(ZoneInfo("Europe/Berlin"))
    today = now.date()
    async with AsyncSessionLocal() as session:
        closure = await session.scalar(
            select(HolidayClosure).where(HolidayClosure.closed_on == today)
        )
        hours = await session.scalar(
            select(OpeningHour).where(OpeningHour.weekday == today.weekday())
        )
        configured = hours is not None
        is_open = False
        if hours and not hours.is_closed and hours.opens_at and hours.closes_at:
            open_at = time.fromisoformat(hours.opens_at)
            close_at = time.fromisoformat(hours.closes_at)
            current_time = now.time().replace(tzinfo=None)
            is_open = open_at <= current_time <= close_at
        if closure:
            is_open = False
        products = list(
            (
                await session.scalars(
                    _load_products().where(Product.is_available.is_(True))
                )
            ).all()
        )
        menu_ready = bool(products) and all(
            not product.is_sample
            and not product.needs_review
            and product.vat_rate is not None
            and bool(product.allergens and product.allergens.strip())
            and bool(product.additives and product.additives.strip())
            and all(
                not group.is_sample
                and sum(choice.is_active for choice in group.choices)
                >= max(group.min_selections, 1 if group.is_required else 0)
                and all(
                    not choice.is_active
                    or bool(choice.allergens and choice.allergens.strip())
                    for choice in group.choices
                )
                for group in _effective_option_groups(product)
            )
            for product in products
        )
        legal_confirmed = os.getenv("LEGAL_CONTENT_CONFIRMED", "").lower() == "true"
        return {
            "is_open": is_open,
            "schedule_configured": configured,
            "can_order": is_open and configured and menu_ready and legal_confirmed,
            "menu_ready": menu_ready,
            "legal_texts_confirmed": legal_confirmed,
            "holiday_note": closure.note if closure else None,
            "opens_at": hours.opens_at if hours else None,
            "closes_at": hours.closes_at if hours else None,
        }


@app.get("/api/delivery-zones/{postal_code}")
async def check_delivery_zone(postal_code: str) -> dict:
    async with AsyncSessionLocal() as session:
        zone = await session.scalar(
            select(DeliveryZone).where(
                DeliveryZone.postal_code == postal_code,
                DeliveryZone.is_active.is_(True),
            )
        )
    if zone is None:
        raise HTTPException(status_code=404, detail="Delivery is not available in this area")
    return {
        "postal_code": zone.postal_code,
        "minimum_order": float(zone.minimum_order),
        "delivery_fee": float(zone.delivery_fee),
    }


def _create_mollie_payment(order_id: int, amount: Decimal, payment_method: str) -> dict:
    api_key = os.getenv("MOLLIE_API_KEY")
    public_base_url = os.getenv("PUBLIC_BASE_URL")
    if not api_key or not public_base_url:
        raise HTTPException(
            status_code=503,
            detail="Online payment is not configured. Please choose cash or try again later.",
        )

    body = json.dumps(
        {
            "amount": {"currency": "EUR", "value": f"{amount:.2f}"},
            "description": f"Habo Döner Bestellung #{order_id}",
            "redirectUrl": f"{public_base_url.rstrip('/')}/bestellung",
            "webhookUrl": f"{public_base_url.rstrip('/')}/api/payments/mollie/webhook",
            "method": "creditcard" if payment_method == "card" else "paypal",
            "metadata": {"order_id": order_id},
        }
    ).encode()
    request = Request(
        MOLLIE_API_URL,
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=15) as response:
            return json.loads(response.read())
    except (HTTPError, URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="Payment provider request failed") from exc


@app.post("/api/orders")
async def create_order(payload: OrderCreate) -> dict:
    if not payload.legal_accepted:
        raise HTTPException(status_code=400, detail="Please accept the terms to continue")
    if payload.payment_method != "cash" and not os.getenv("MOLLIE_API_KEY"):
        raise HTTPException(status_code=503, detail="Online payments are not configured yet")
    if os.getenv("LEGAL_CONTENT_CONFIRMED", "").lower() != "true":
        raise HTTPException(
            status_code=503,
            detail="The legal pages must be completed and reviewed before accepting orders.",
        )
    if payload.delivery_type == "delivery" and not payload.postal_code:
        raise HTTPException(status_code=400, detail="A postal code is required for delivery")

    now = datetime.now(ZoneInfo("Europe/Berlin"))
    async with AsyncSessionLocal() as session:
        if await session.scalar(
            select(HolidayClosure).where(HolidayClosure.closed_on == now.date())
        ):
            raise HTTPException(status_code=400, detail="We are closed today")
        hours = await session.scalar(
            select(OpeningHour).where(OpeningHour.weekday == now.weekday())
        )
        if (
            hours is None
            or hours.is_closed
            or not hours.opens_at
            or not hours.closes_at
            or not (time.fromisoformat(hours.opens_at) <= now.time().replace(tzinfo=None) <= time.fromisoformat(hours.closes_at))
        ):
            raise HTTPException(status_code=400, detail="We are currently closed")

    async with AsyncSessionLocal() as session:
        delivery_fee = Decimal("0")
        zone = None
        if payload.delivery_type == "delivery":
            zone = await session.scalar(
                select(DeliveryZone).where(
                    DeliveryZone.postal_code == payload.postal_code,
                    DeliveryZone.is_active.is_(True),
                )
            )
            if zone is None:
                raise HTTPException(status_code=400, detail="Delivery is not available in this area")
            delivery_fee = Decimal(str(zone.delivery_fee))
        if Decimal(str(payload.expected_delivery_fee)).quantize(Decimal("0.01")) != delivery_fee.quantize(Decimal("0.01")):
            raise HTTPException(status_code=409, detail="Delivery fee changed. Please review your basket.")

        product_ids = {item.product_id for item in payload.items}
        result = await session.execute(
            _load_products().where(Product.id.in_(product_ids))
        )
        products = {product.id: product for product in result.scalars().unique().all()}
        if len(products) != len(product_ids):
            raise HTTPException(status_code=404, detail="A selected product no longer exists")

        total = delivery_fee
        food_subtotal = Decimal("0")
        order_items: list[OrderItem] = []
        for item in payload.items:
            product = products[item.product_id]
            if not product.is_available:
                raise HTTPException(status_code=400, detail=f"{product.name} is sold out")
            if product.is_sample:
                raise HTTPException(
                    status_code=400,
                    detail=f"{product.name} is an example entry and cannot be ordered.",
                )
            if product.needs_review:
                raise HTTPException(
                    status_code=400,
                    detail=f"{product.name} is awaiting menu review.",
                )
            option_groups = _effective_option_groups(product)
            if any(group.is_sample for group in option_groups):
                raise HTTPException(
                    status_code=400,
                    detail="A selected option group is still a draft.",
                )
            if (
                product.vat_rate is None
                or not product.allergens
                or not product.allergens.strip()
                or not product.additives
                or not product.additives.strip()
            ):
                raise HTTPException(
                    status_code=400,
                    detail=f"Tax, allergen and additive information is incomplete for {product.name}.",
                )
            selected_ids = item.option_choice_ids
            if len(selected_ids) != len(set(selected_ids)):
                raise HTTPException(status_code=400, detail="Duplicate option selection")

            valid_choices = {
                choice.id: (group, choice)
                for group in option_groups
                for choice in group.choices
                if choice.is_active
            }
            if any(choice_id not in valid_choices for choice_id in selected_ids):
                raise HTTPException(status_code=400, detail="An option is not available for this product")
            selected = [valid_choices[choice_id] for choice_id in selected_ids]
            for group in option_groups:
                chosen_count = sum(1 for selected_group, _ in selected if selected_group.id == group.id)
                minimum = max(group.min_selections, 1 if group.is_required else 0)
                if chosen_count < minimum or chosen_count > group.max_selections:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Please choose {minimum}–{group.max_selections} option(s) for {group.name}",
                    )
            if any(not choice.allergens or not choice.allergens.strip() for _, choice in selected):
                raise HTTPException(
                    status_code=400,
                    detail="Allergen information is missing for a selected option.",
                )
            option_total = sum((Decimal(str(choice.price_delta)) for _, choice in selected), Decimal("0"))
            unit_price = Decimal(str(product.price)) + option_total + Decimal(str(product.deposit_amount))
            if Decimal(str(item.expected_unit_price)).quantize(Decimal("0.01")) != unit_price.quantize(Decimal("0.01")):
                raise HTTPException(
                    status_code=409,
                    detail=f"The price for {product.name} changed. Please review your basket.",
                )
            total += unit_price * item.quantity
            food_subtotal += (
                Decimal(str(product.price)) + option_total
            ) * item.quantity
            selected_option_snapshots = [
                {
                    "group": group.name,
                    "name": choice.name,
                    "price_delta": float(choice.price_delta),
                    "allergens": choice.allergens,
                }
                for group, choice in selected
            ]
            order_items.append(
                OrderItem(
                    product_id=product.id,
                    product_name=product.name,
                    product_number=product.number,
                    vat_rate=product.vat_rate,
                    deposit_amount=product.deposit_amount,
                    allergens=product.allergens,
                    additives=product.additives,
                    quantity=item.quantity,
                    unit_price=unit_price,
                    selected_options=selected_option_snapshots,
                    option_snapshots=[
                        OrderItemOption(
                            group_name=group.name,
                            name=choice.name,
                            price_delta=choice.price_delta,
                            allergens=choice.allergens,
                        )
                        for group, choice in selected
                    ],
                )
            )

        if payload.delivery_type == "delivery" and food_subtotal < Decimal(str(zone.minimum_order)):
            raise HTTPException(
                status_code=400,
                detail=f"Minimum order for this postal code is {zone.minimum_order:.2f} EUR",
            )

        order = Order(
            customer_name=payload.customer_name.strip(),
            customer_phone=payload.customer_phone,
            customer_address=payload.customer_address,
            delivery_type=payload.delivery_type,
            delivery_postal_code=payload.postal_code,
            delivery_fee=delivery_fee,
            payment_method=payload.payment_method,
            payment_status="pending" if payload.payment_method != "cash" else "cash_due",
            status="awaiting_payment" if payload.payment_method != "cash" else "pending",
            total_price=total,
            legal_accepted_at=datetime.now(timezone.utc),
            items=order_items,
        )
        session.add(order)
        await session.commit()
        await session.refresh(order)
        order_id = order.id

    checkout_url = None
    if payload.payment_method != "cash":
        try:
            payment = await asyncio.to_thread(
                _create_mollie_payment, order_id, total, payload.payment_method
            )
        except HTTPException:
            async with AsyncSessionLocal() as session:
                failed_order = await session.get(Order, order_id)
                if failed_order:
                    failed_order.payment_status = "failed"
                    await session.commit()
            raise
        checkout_url = payment.get("_links", {}).get("checkout", {}).get("href")
        async with AsyncSessionLocal() as session:
            saved_order = await session.get(Order, order_id)
            if saved_order:
                saved_order.mollie_payment_id = payment["id"]
                await session.commit()

    return {
        "order_id": order_id,
        "total_price": float(total),
        "payment_status": "pending" if payload.payment_method != "cash" else "cash_due",
        "checkout_url": checkout_url,
    }


@app.post("/api/payments/mollie/webhook")
async def mollie_webhook(request: FastAPIRequest) -> dict:
    values = parse_qs((await request.body()).decode("utf-8"))
    payment_id = values.get("id", [None])[0]
    if not payment_id:
        raise HTTPException(status_code=400, detail="Missing payment id")
    api_key = os.getenv("MOLLIE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Mollie is not configured")
    fetch_request = Request(
        f"{MOLLIE_API_URL}/{payment_id}",
        headers={"Authorization": f"Bearer {api_key}"},
    )
    try:
        with urlopen(fetch_request, timeout=15) as response:
            payment = json.loads(response.read())
    except (HTTPError, URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="Could not verify payment") from exc

    order_id = int(payment.get("metadata", {}).get("order_id", 0))
    if not order_id:
        raise HTTPException(status_code=400, detail="Payment has no matching order")
    async with AsyncSessionLocal() as session:
        order = await session.get(Order, order_id)
        if order is None or order.mollie_payment_id != payment_id:
            raise HTTPException(status_code=404, detail="Order not found")
        if (
            payment.get("amount", {}).get("currency") != "EUR"
            or Decimal(payment.get("amount", {}).get("value", "0"))
            != Decimal(str(order.total_price))
        ):
            raise HTTPException(status_code=400, detail="Payment amount does not match the order")
        payment_status = payment.get("status", "pending")
        order.payment_status = payment_status
        if payment_status == "paid":
            order.status = "pending"
        elif payment_status in {"canceled", "expired", "failed"}:
            order.status = "rejected"
        await session.commit()
    return {"received": True}


@app.get(
    "/api/admin/orders",
    response_model=list[OrderRead],
    dependencies=[Depends(require_admin)],
)
async def admin_list_orders() -> list[Order]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(_load_orders())
        return list(result.scalars().unique().all())


@app.patch(
    "/api/admin/orders/{order_id}",
    response_model=OrderRead,
    dependencies=[Depends(require_admin)],
)
async def update_order(order_id: int, payload: OrderStatusUpdate) -> Order:
    async with AsyncSessionLocal() as session:
        order = await session.get(Order, order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")
        order.status = payload.status
        if payload.prep_minutes is not None:
            order.prep_minutes = payload.prep_minutes
        await session.commit()
        result = await session.execute(_load_orders().where(Order.id == order_id))
        return result.scalar_one()


@app.get(
    "/api/admin/products",
    response_model=list[ProductRead],
    dependencies=[Depends(require_admin)],
)
async def admin_list_products() -> list[ProductRead]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(_load_products())
        return [
            _product_read(product)
            for product in result.scalars().unique().all()
        ]


@app.get(
    "/api/admin/opening-hours",
    dependencies=[Depends(require_admin)],
)
async def admin_get_opening_hours() -> list[dict]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(OpeningHour).order_by(OpeningHour.weekday))
        return [
            {
                "weekday": hour.weekday,
                "opens_at": hour.opens_at,
                "closes_at": hour.closes_at,
                "is_closed": hour.is_closed,
            }
            for hour in result.scalars().all()
        ]


@app.put(
    "/api/admin/opening-hours",
    dependencies=[Depends(require_admin)],
)
async def save_opening_hours(payload: list[OpeningHourUpdate]) -> dict:
    if len({entry.weekday for entry in payload}) != len(payload):
        raise HTTPException(status_code=400, detail="Each weekday can only be configured once")
    for entry in payload:
        if not entry.is_closed:
            if not entry.opens_at or not entry.closes_at:
                raise HTTPException(status_code=400, detail="Open days need opening and closing times")
            try:
                opening = time.fromisoformat(entry.opens_at)
                closing = time.fromisoformat(entry.closes_at)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail="Opening hours are invalid") from exc
            if opening >= closing:
                raise HTTPException(status_code=400, detail="Closing time must be after opening time")
    async with AsyncSessionLocal() as session:
        for entry in payload:
            hour = await session.scalar(
                select(OpeningHour).where(OpeningHour.weekday == entry.weekday)
            )
            if hour is None:
                hour = OpeningHour(weekday=entry.weekday)
                session.add(hour)
            hour.opens_at = entry.opens_at
            hour.closes_at = entry.closes_at
            hour.is_closed = entry.is_closed
        await session.commit()
    return {"saved": len(payload)}


@app.get(
    "/api/admin/holiday-closures",
    dependencies=[Depends(require_admin)],
)
async def list_holiday_closures() -> list[dict]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(HolidayClosure).order_by(HolidayClosure.closed_on.asc())
        )
        return [
            {"id": closure.id, "closed_on": closure.closed_on, "note": closure.note}
            for closure in result.scalars().all()
        ]


@app.post(
    "/api/admin/holiday-closures",
    dependencies=[Depends(require_admin)],
)
async def create_holiday_closure(payload: HolidayClosureCreate) -> dict:
    async with AsyncSessionLocal() as session:
        if await session.scalar(
            select(HolidayClosure).where(HolidayClosure.closed_on == payload.closed_on)
        ):
            raise HTTPException(status_code=400, detail="This closure date already exists")
        closure = HolidayClosure(closed_on=payload.closed_on, note=payload.note)
        session.add(closure)
        await session.commit()
        await session.refresh(closure)
        return {"id": closure.id, "closed_on": closure.closed_on, "note": closure.note}


@app.delete(
    "/api/admin/holiday-closures/{closure_id}",
    dependencies=[Depends(require_admin)],
)
async def delete_holiday_closure(closure_id: int) -> dict:
    async with AsyncSessionLocal() as session:
        closure = await session.get(HolidayClosure, closure_id)
        if closure is None:
            raise HTTPException(status_code=404, detail="Closure date not found")
        await session.delete(closure)
        await session.commit()
    return {"deleted": closure_id}


@app.get(
    "/api/admin/delivery-zones",
    dependencies=[Depends(require_admin)],
)
async def admin_list_delivery_zones() -> list[dict]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(DeliveryZone).order_by(DeliveryZone.postal_code.asc())
        )
        return [
            {
                "id": zone.id,
                "postal_code": zone.postal_code,
                "minimum_order": float(zone.minimum_order),
                "delivery_fee": float(zone.delivery_fee),
                "is_active": zone.is_active,
            }
            for zone in result.scalars().all()
        ]


@app.post(
    "/api/admin/delivery-zones",
    dependencies=[Depends(require_admin)],
)
async def create_delivery_zone(payload: DeliveryZoneCreate) -> dict:
    async with AsyncSessionLocal() as session:
        zone = await session.scalar(
            select(DeliveryZone).where(DeliveryZone.postal_code == payload.postal_code)
        )
        if zone is None:
            zone = DeliveryZone(postal_code=payload.postal_code)
            session.add(zone)
        zone.minimum_order = payload.minimum_order
        zone.delivery_fee = payload.delivery_fee
        zone.is_active = payload.is_active
        await session.commit()
        await session.refresh(zone)
        return {
            "id": zone.id,
            "postal_code": zone.postal_code,
            "minimum_order": float(zone.minimum_order),
            "delivery_fee": float(zone.delivery_fee),
            "is_active": zone.is_active,
        }


@app.delete(
    "/api/admin/delivery-zones/{zone_id}",
    dependencies=[Depends(require_admin)],
)
async def delete_delivery_zone(zone_id: int) -> dict:
    async with AsyncSessionLocal() as session:
        zone = await session.get(DeliveryZone, zone_id)
        if zone is None:
            raise HTTPException(status_code=404, detail="Delivery zone not found")
        await session.delete(zone)
        await session.commit()
    return {"deleted": zone_id}


@app.get(
    "/api/admin/reports/daily",
    dependencies=[Depends(require_admin)],
)
async def daily_report(day: date | None = None) -> dict:
    report_day = day or date.today()
    start = datetime.combine(report_day, time.min, tzinfo=ZoneInfo("Europe/Berlin"))
    end = start + timedelta(days=1)
    async with AsyncSessionLocal() as session:
        orders = await session.scalars(
            select(Order).where(
                Order.created_at >= start,
                Order.created_at < end,
                Order.status != "rejected",
                or_(Order.payment_method == "cash", Order.payment_status == "paid"),
            )
        )
        rows = list(orders.all())
    return {
        "date": report_day.isoformat(),
        "orders_count": len(rows),
        "gross_revenue": round(sum(float(order.total_price) for order in rows), 2),
        "cash_orders": sum(1 for order in rows if order.payment_method == "cash"),
        "online_orders": sum(1 for order in rows if order.payment_method != "cash"),
    }
