import os

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.models import Base

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite+aiosqlite:///./habodoner.db",
)

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def init_db() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
        await connection.run_sync(_add_legacy_columns)


def _add_legacy_columns(connection) -> None:
    inspector = inspect(connection)
    migrations = {
        "products": {
            "category_id": "INTEGER REFERENCES categories(id)",
            "is_sample": "BOOLEAN NOT NULL DEFAULT 0",
            "needs_review": "BOOLEAN NOT NULL DEFAULT 0",
            "review_note": "VARCHAR(500)",
            "number": "INTEGER",
            "vat_rate": "NUMERIC(5, 2)",
            "allergens": "VARCHAR(500)",
            "additives": "VARCHAR(500)",
            "deposit_amount": "NUMERIC(8, 2) NOT NULL DEFAULT 0",
        },
        "orders": {
            "customer_phone": "VARCHAR(30)",
            "customer_address": "VARCHAR(255)",
            "delivery_type": "VARCHAR(20) NOT NULL DEFAULT 'delivery'",
            "payment_method": "VARCHAR(30) NOT NULL DEFAULT 'cash'",
            "payment_status": "VARCHAR(30) NOT NULL DEFAULT 'pending'",
            "delivery_postal_code": "VARCHAR(10)",
            "delivery_fee": "NUMERIC(8, 2) NOT NULL DEFAULT 0",
            "prep_minutes": "INTEGER",
            "mollie_payment_id": "VARCHAR(100)",
            "legal_accepted_at": "TIMESTAMP",
        },
        "order_items": {
            "product_name": "VARCHAR(100)",
            "product_number": "INTEGER",
            "vat_rate": "NUMERIC(5, 2)",
            "deposit_amount": "NUMERIC(8, 2) NOT NULL DEFAULT 0",
            "allergens": "VARCHAR(500)",
            "additives": "VARCHAR(500)",
            "selected_options": "JSON NOT NULL DEFAULT '[]'",
        },
        "option_choices": {
            "is_active": "BOOLEAN NOT NULL DEFAULT 1",
            "sort_order": "INTEGER NOT NULL DEFAULT 0",
            "allergens": "VARCHAR(500)",
        },
    }

    for table_name, columns in migrations.items():
        existing = {column["name"] for column in inspector.get_columns(table_name)}
        for column_name, column_type in columns.items():
            if column_name not in existing:
                connection.execute(
                    text(
                        f"ALTER TABLE {table_name} ADD COLUMN "
                        f"{column_name} {column_type}"
                    )
                )

    connection.execute(
        text("CREATE UNIQUE INDEX IF NOT EXISTS ix_products_number ON products(number)")
    )
    option_group_columns = {
        column["name"] for column in inspect(connection).get_columns("option_groups")
    }
    if "is_sample" not in option_group_columns:
        connection.execute(
            text("ALTER TABLE option_groups ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT 0")
        )
    connection.execute(
        text(
            "UPDATE order_items SET product_name = "
            "(SELECT name FROM products WHERE products.id = order_items.product_id) "
            "WHERE product_name IS NULL"
        )
    )


async def ping_db() -> dict:
    try:
        async with engine.connect() as connection:
            result = await connection.execute(text("SELECT 1"))
            value = result.scalar_one()
        return {"status": "ok", "database": value}
    except Exception as exc:
        return {"status": "error", "message": str(exc)}
