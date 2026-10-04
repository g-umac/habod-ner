# Habo Döner

This project includes a Next.js frontend and a Python backend with PostgreSQL, all wired together with Docker Compose.

## Stack

- Frontend: Next.js + React + TypeScript + Tailwind CSS
- Backend: Python + FastAPI
- Database: PostgreSQL
- Containerization: Docker Compose

## Run the backend

From the project root:

```bash
docker compose up --build
```

Then open:

- API: http://localhost:8000
- Health check: http://localhost:8000/health
- PostgreSQL: localhost:5432

## Frontend

```bash
npm install
npm run dev
```

Then open:

- Frontend: http://localhost:3000

## Credentials

There are no default admin credentials. Set a unique, high-entropy
`ADMIN_API_KEY` and a private Base32 `ADMIN_OTP_SECRET` in `.env` before using
the admin API or Docker Compose. The example file intentionally leaves both
values blank. Keep the API and database bound to localhost during development;
do not expose the Compose development setup directly to the internet.

## Environment

Copy the sample env file if needed:

```bash
cp .env.example .env
```

Set these values in `.env` before starting the backend:

```dotenv
ADMIN_API_KEY=replace-with-a-long-random-admin-key
ADMIN_OTP_SECRET=replace-with-a-private-base32-totp-secret
CORS_ORIGINS=http://localhost:3000
MOLLIE_API_KEY=test_replace_with_mollie_test_key
PUBLIC_BASE_URL=https://your-public-test-domain.example
LEGAL_CONTENT_CONFIRMED=false
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

`PUBLIC_BASE_URL` must be reachable by Mollie's webhook; for local payment
testing, use a temporary HTTPS tunnel and put its URL here. Restart the API
after changing environment variables. Keep real credentials out of source
control. Mollie's card checkout can show Apple Pay or Google Pay only when
those wallet methods are enabled and verified in the Mollie account.

Generate a private TOTP secret locally and add it to `.env`. Enroll that secret
in an authenticator app using the `otpauth://totp/...` URI format (SHA1, 6
digits, 30 seconds), or enter the Base32 secret manually. Do not use the demo
secret outside a local development environment.

## Ordering and administration

- The German home page is a single-page menu with category filters, numbered
  products, shared option groups, cart, pickup/delivery, cash and Mollie checkout.
- New orders appear in `/admin`; enable the browser's audio alert there. Accept
  orders with an estimated preparation time, reject them, and print receipts.
- Configure all seven opening days, closure dates, and the delivery postcodes,
  minimum amounts and fees in the admin area. Online ordering is disabled until
  hours are configured.
- The supplied menu is imported once at first startup (108 products and shared
  option groups). Ambiguous products and unconfirmed option groups are marked
  for review; they cannot be ordered until an administrator verifies and
  releases them. Technical example products are hidden from the customer menu.
- In `/admin`, assign missing telephone order numbers and complete each
  product's tax rate, allergens, additives and deposit. An empty
  allergen/additive field is not treated as a verified "none" value. Use an
  explicit, verified value (for example, "Keine") only after checking the
  product.
- Sauces are option groups, not menu categories. The reusable `Sauce nach
  Wahl` group is bound to Drehspieß, Lahmacun, Salate and Falafel; pizza sauce
  remains attached to the relevant pizza products. Extras use four separate
  category groups (`Pizza Extras`, `Pasta Extras`, `Lahmacun Extras` and
  `Döner Extras`), so their prices can differ by category. Products can exclude
  a category group without copying it or changing other products.
- Extra ingredients, sauce names, prices and allergens are not assumed to be
  confirmed restaurant data. New extra groups are drafts with an inactive
  placeholder; the owner must enter and verify each choice, its price and
  allergen information in `/admin` before releasing the group. The admin can
  add, edit, disable, delete and reorder choices inline. Changes affect future
  orders; each placed order stores a name/price/allergen snapshot so later menu
  edits do not rewrite order history or receipts.
- Each product's VAT rate must be confirmed with the tax adviser. The app does
  not choose a German food/beverage tax rate on the business's behalf.

## Legal and go-live checklist

`/impressum`, `/datenschutz` and `/agb` are conspicuously marked as drafts and
contain placeholders because the business's legal name, address, contact,
hosting, retention practices, exact offer and other required details were not
provided. They are templates, not ready-to-publish legal advice. Replace and
review them with qualified counsel before launch. The backend rejects orders
until `LEGAL_CONTENT_CONFIRMED=true`; set it only after the actual legal pages
are complete and reviewed. The menu/order API also blocks checkout while an
available product is still an example, awaits review, has a draft option group,
or is missing its VAT, allergen or additive data.

The Mollie endpoint creates test/live payments according to the supplied API
key and verifies payment state through Mollie's webhook before passing an
online-paid order to the kitchen. Start with a Mollie test key. Configure the
live key only after the public domain, webhook, payment methods, legal pages,
menu and tax data have all been checked.

The `ADMIN_API_KEY` and `ADMIN_OTP_SECRET` defaults are for local demonstration
only. Before exposing the admin area, replace both with private values and
restrict `CORS_ORIGINS` to the deployed frontend origin.
# habod-ner
