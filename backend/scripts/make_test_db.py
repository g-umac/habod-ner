"""Create a local test copy of the database with every ordering lock released.

The real database is never modified. All filled-in values are marked "TEST"
and must not be used as real menu, tax or allergen data.

Usage (from the backend directory):
    ../.venv/bin/python scripts/make_test_db.py
    DATABASE_URL=sqlite+aiosqlite:///./test.db ../.venv/bin/uvicorn app.main:app --reload --port 8000
"""

import shutil
import sqlite3
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
SOURCE = BACKEND_DIR / "habodoner.db"
TARGET = BACKEND_DIR / "test.db"
# Outdated demo entries that app startup keeps hidden (see app.main).
DEMO_PRODUCTS = ("Klassischer Döner", "Döner-Teller", "Pasta-Menü", "Ayran")


def main() -> None:
    if not SOURCE.exists():
        sys.exit(f"Source database not found: {SOURCE}")
    shutil.copyfile(SOURCE, TARGET)

    with sqlite3.connect(TARGET) as db:
        products = db.execute(
            """
            UPDATE products
            SET is_available = 1,
                needs_review = 0,
                is_sample = 0,
                vat_rate = COALESCE(vat_rate, 7),
                allergens = CASE WHEN TRIM(COALESCE(allergens, '')) = '' THEN 'TEST' ELSE allergens END,
                additives = CASE WHEN TRIM(COALESCE(additives, '')) = '' THEN 'TEST' ELSE additives END
            WHERE NOT (is_sample = 1 AND name IN (?, ?, ?, ?))
            """,
            DEMO_PRODUCTS,
        ).rowcount

        db.execute("UPDATE option_groups SET is_sample = 0")
        choices = db.execute(
            """
            UPDATE option_choices
            SET is_active = 1,
                allergens = CASE WHEN TRIM(COALESCE(allergens, '')) = '' THEN 'TEST' ELSE allergens END
            """
        ).rowcount

        # Open every day around the clock so ordering works at any test time.
        for weekday in range(7):
            db.execute(
                """
                INSERT INTO opening_hours (weekday, opens_at, closes_at, is_closed)
                VALUES (?, '00:00', '23:59', 0)
                ON CONFLICT(weekday) DO UPDATE
                SET opens_at = '00:00', closes_at = '23:59', is_closed = 0
                """,
                (weekday,),
            )
        db.execute("DELETE FROM holiday_closures")

        db.execute(
            """
            INSERT INTO delivery_zones (postal_code, minimum_order, delivery_fee, is_active)
            VALUES ('12345', 10, 2.50, 1)
            ON CONFLICT(postal_code) DO UPDATE
            SET minimum_order = 10, delivery_fee = 2.50, is_active = 1
            """
        )

    print(f"Test database written to {TARGET}")
    print(f"  {products} products released, {choices} option choices activated")
    print("  Open 00:00-23:59 every day; delivery postcode 12345 (min 10 EUR, fee 2.50 EUR)")


if __name__ == "__main__":
    main()
