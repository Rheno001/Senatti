# Senatti Backend — E-Commerce & Paystack Implementation Roadmap

> **Scope:** Backend-only (`senatti-backend`). Designed to keep the API contract predictable, well-documented, and easy for the frontend (`senatti-frontend`) and admin (`senatti-admin`) developers to integrate phase by phase.
>
> **Payment architecture:** Direct **Paystack** payment gateway + existing **Senatti Vouchers** (no customer wallet).
>
> **Conventions inherited from existing backend:**
> - Base path: `/api/v1`
> - Validation: **Zod** schemas with `{ status: "error", message, errors: [{ field, message }] }`
> - Success envelope: `{ status: "success", ... }`
> - Monetary values: **integer minor units** (kobo for `NGN`, matching `vouchers` and Paystack's `amount` in kobo)
> - Financial safety: `idempotencyKey` on all mutating/monetary operations + DB transactions + `req.rawBody` webhook signature verification

---

## Phase 0 — Baseline Cleanup & Config Alignment

Fix existing gaps before adding new modules so local dev, docs, and tests are reliable.

### Backend Tasks
1. **Environment & `.gitignore` alignment**
   - Add `VOUCHER_CODE_SECRET` (≥ 32 chars) to `senatti-backend/.env` so existing `/api/v1/admin/vouchers/*` routes work locally without returning `503`.
   - Reconcile `senatti-backend/.gitignore` (currently ignores `.env.example` while the template is `.example.env`).
2. **Testing foundation**
   - Add `vitest` + `supertest` to `senatti-backend/package.json` for route, auth, voucher, and Paystack webhook tests.
3. **Docs baseline**
   - Replace the stale `senatti-backend/docs/openapi.json` (currently only 3 endpoints) with the full current `/api/v1` contract.
   - Keep `senatti-backend/postman/Senatti.postman_collection.json` updated at the end of every phase.

---

## Phase 1 — Customer Accounts & Authentication

Required so saved shipping addresses, order history, and checkout belong to customer accounts (with optional guest checkout if desired later).

### Database Schema (`senatti-backend/database/schema/`)
- **`customers`**: `id` (uuid PK), `first_name`, `last_name`, `email` (unique), `phone`, `password_hash` (`scrypt$salt$hash`), `is_active`, `email_verified_at`, `session_version` (int, for instant logout/invalidation), `last_login_at`, `created_at`, `updated_at`.
- **`customer_addresses`**: `id` (uuid PK), `customer_id` (FK → `customers`), `label`, `recipient_name`, `phone`, `line1`, `line2`, `city`, `state`, `postal_code`, `country`, `is_default`, `created_at`, `updated_at`.
- **`password_reset_tokens`**: `id` (uuid PK), `customer_id` (FK → `customers`), `token_hash` (HMAC-SHA256), `expires_at`, `used_at`, `created_at`.

### Endpoints to Add
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/api/v1/auth/register` | Public | Register customer account (returns 201, sets session cookie) |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) | Login customer (`scrypt` verify, sets `senatti_customer_session` HttpOnly cookie) |
| `POST` | `/api/v1/auth/logout` | Customer | Clear cookie & bump `session_version` |
| `GET` | `/api/v1/auth/me` | Customer | Return current customer profile |
| `POST` | `/api/v1/auth/forgot-password` | Public (rate-limited) | Send reset email via Resend (always returns 200 to prevent enumeration) |
| `POST` | `/api/v1/auth/reset-password` | Public | Verify token & update password |
| `PATCH` | `/api/v1/customers/me` | Customer | Update name / phone |
| `GET` / `POST` | `/api/v1/customers/me/addresses` | Customer | List / add shipping address |
| `PATCH` / `DELETE` | `/api/v1/customers/me/addresses/:id` | Customer | Update / delete shipping address |

### Frontend Handoff Notes
- Use `credentials: 'include'` on fetch/axios calls (same pattern as `senatti-admin/src/services/adminApi.js`), or `Authorization: Bearer <token>` if non-cookie clients are added later.

---

## Phase 2 — Product Catalog & Inventory (Public + Admin)

Moves product data (`Conviction`, `Growth`, `Clarity`, edition limits, pricing, sizes) from hardcoded frontend JSX into PostgreSQL.

### Database Schema
- **`products`**: `id` (uuid PK), `slug` (unique, e.g. `conviction`), `name`, `collection_name` (e.g. `Collection 001 — Becoming`), `look_number`, `colour_name`, `colour_hex`, `price_minor` (int), `currency` (default `NGN`), `story`, `details`, `is_made_to_order` (bool), `edition_limit` (int, e.g. 50), `is_active` (bool), `created_at`, `updated_at`.
- **`product_variants`**: `id` (uuid PK), `product_id` (FK → `products`), `sku` (unique), `size` (e.g. `S`, `M`, `L`, `XL`, `Bespoke`), `stock_qty` (int, ≥ 0), `reserved_qty` (int, ≥ 0), `price_override_minor` (nullable int), `is_active` (bool).

### Endpoints to Add
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/v1/products` | Public | List active products with variants & availability |
| `GET` | `/api/v1/products/:slug` | Public | Single product detail + variants |
| `POST` | `/api/v1/admin/products` | Admin | Create product |
| `GET` | `/api/v1/admin/products` | Admin | List all products (including inactive) |
| `PATCH` | `/api/v1/admin/products/:id` | Admin | Update product metadata/price/status |
| `DELETE` | `/api/v1/admin/products/:id` | Admin | Soft-disable or archive product |
| `POST` | `/api/v1/admin/products/:id/variants` | Admin | Add variant/SKU & stock |
| `PATCH` | `/api/v1/admin/products/:id/variants/:variantId` | Admin | Update stock/price/status |

### Frontend Handoff Notes
- Public product pages read `priceMinor` and `currency` from `/api/v1/products/:slug` and format for display (e.g. `18500000` kobo → `₦185,000`).

---

## Phase 3 — Cart ("Add to Cart")

Supports both **guest carts** (via signed cart cookie or `x-cart-token`) and **authenticated customer carts**, with automatic merge on login.

### Database Schema
- **`carts`**: `id` (uuid PK), `customer_id` (nullable FK → `customers`), `guest_token_hash` (nullable unique text), `currency` (default `NGN`), `status` (`active | converted | abandoned`), `expires_at`, `created_at`, `updated_at`.
- **`cart_items`**: `id` (uuid PK), `cart_id` (FK → `carts` cascade), `product_id` (FK → `products`), `variant_id` (FK → `product_variants`), `quantity` (int > 0), `unit_price_minor` (int snapshot), `measurements` (jsonb, optional for bespoke/made-to-order), `created_at`, `updated_at`. Unique index on `(cart_id, variant_id)`.

### Endpoints to Add
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/v1/cart` | Public (cart token) or Customer | Get active cart with line items & computed subtotal |
| `POST` | `/api/v1/cart/items` | Public (cart token) or Customer | Add item (`variantId`, `quantity`, optional `measurements`) |
| `PATCH` | `/api/v1/cart/items/:itemId` | Public (cart token) or Customer | Update item quantity |
| `DELETE` | `/api/v1/cart/items/:itemId` | Public (cart token) or Customer | Remove item |
| `DELETE` | `/api/v1/cart` | Public (cart token) or Customer | Clear cart |
| `POST` | `/api/v1/cart/merge` | Customer | Merge guest cart into authenticated customer cart after login |

### Frontend Handoff Notes
- If the user is not logged in, `POST /api/v1/cart/items` returns/sets a cart token so the frontend can persist guest carts and call `POST /api/v1/cart/merge` right after login.

---

## Phase 4 — Checkout, Orders & Paystack Payment Gateway

Connects **Cart + Existing Vouchers + Paystack** into an atomic order and payment lifecycle.

### Database Schema
- **`orders`**: `id` (uuid PK), `order_number` (unique, e.g. `SEN-2026-0001`), `customer_id` (FK → `customers`), `status` (`pending_payment | paid | processing | shipped | delivered | cancelled | refunded`), `currency` (default `NGN`), `subtotal_minor`, `shipping_minor`, `voucher_discount_minor`, `total_minor`, `shipping_address_snapshot` (jsonb), `voucher_id` (nullable FK → `vouchers`), `idempotency_key` (unique), `paid_at`, `created_at`, `updated_at`.
- **`order_items`**: `id` (uuid PK), `order_id` (FK → `orders` cascade), `product_id`, `variant_id`, `product_name_snapshot`, `sku_snapshot`, `size_snapshot`, `quantity`, `unit_price_minor`, `line_total_minor`, `measurements` (jsonb).
- **`payments`**: `id` (uuid PK), `customer_id` (FK → `customers`), `order_id` (FK → `orders`), `provider` (default `paystack`), `provider_reference` (unique), `access_code`, `authorization_url`, `amount_minor`, `currency`, `status` (`pending | succeeded | failed | refunded`), `raw_event` (jsonb), `paid_at`, `created_at`, `updated_at`.

### Endpoints to Add
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/api/v1/checkout/quote` | Customer | Dry-run calculation: cart subtotal + shipping − optional `voucherCode` = `totalMinor` |
| `POST` | `/api/v1/checkout` | Customer | Atomic checkout: validate & reserve stock, redeem voucher if provided, create `order` (`pending_payment`), call Paystack `POST /transaction/initialize` (amount in kobo), return `authorizationUrl`, `accessCode`, `reference`, `order` |
| `GET` | `/api/v1/orders` | Customer | List customer orders (paginated) |
| `GET` | `/api/v1/orders/:id` | Customer | Order details + items + payment status |
| `POST` | `/api/v1/orders/:id/verify-payment` | Customer | Server-side fallback check calling Paystack `GET /transaction/verify/:reference` if user returns from Paystack before webhook arrives |
| `POST` | `/api/v1/orders/:id/cancel` | Customer | Cancel unpaid order & release reserved stock |
| `POST` | `/api/v1/webhooks/paystack` | Paystack signature | Verify `x-paystack-signature` (HMAC-SHA512 of `req.rawBody` with `PAYSTACK_SECRET_KEY`), handle `charge.success` / `charge.failed` / `refund.processed` idempotently, mark order `paid`, convert cart, finalize stock deduction |
| `GET` | `/api/v1/admin/orders` | Admin | List/filter orders by status, date, customer |
| `GET` | `/api/v1/admin/orders/:id` | Admin | Full order + payment + voucher trace |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Admin | Update fulfillment status (`processing`, `shipped`, `delivered`) |
| `POST` | `/api/v1/admin/orders/:id/refund` | Admin | Trigger Paystack `POST /refund` and mark order `refunded` |

### New Environment Variables (`src/config/env.js`)
- `PAYSTACK_SECRET_KEY` (starts with `sk_test_` or `sk_live_`; used for Paystack API calls and `x-paystack-signature` webhook verification)
- `PAYSTACK_CALLBACK_URL` (frontend URL Paystack redirects to after checkout, e.g. `https://senatti.co/checkout/callback`)
- `CUSTOMER_AUTH_SECRET` (≥ 32 chars, separate from `ADMIN_AUTH_SECRET`)

### Frontend Handoff Notes
- Frontend never computes prices or verifies Paystack directly.
- On `POST /api/v1/checkout`, redirect the customer to `data.payment.authorizationUrl` (or open Paystack Inline with `data.payment.accessCode`).
- On callback return, call `POST /api/v1/orders/:id/verify-payment` (or poll `GET /api/v1/orders/:id`) to confirm `status === "paid"`.
- Always pass a client-generated `idempotencyKey` (UUID) on `POST /api/v1/checkout`.

---

## Phase 5 — Transactional Emails, OpenAPI & Full Postman Docs

1. **Transactional emails (Resend, reusing `src/services/email.service.js` shell):**
   - Customer welcome / password reset
   - Order confirmation & Paystack payment receipt
   - Order shipped / delivered / refunded notifications
2. **Full API Documentation:**
   - Regenerate `senatti-backend/docs/openapi.json` covering all endpoints (Waitlist, Customer Auth, Catalog, Cart, Vouchers, Checkout/Orders, Paystack Webhooks, Admin).
   - Update `senatti-backend/postman/Senatti.postman_collection.json` with ordered end-to-end folders (`01 Health` → `02 Customer Auth` → `03 Catalog` → `04 Cart` → `05 Checkout & Orders` → `06 Admin` → `07 Webhooks`) plus test scripts that auto-save IDs/tokens (`customer_token`, `cart_id`, `order_id`, `paystack_reference`, `voucher_id`) so the frontend developer can run the full flow in Postman in one click.

---

## Suggested Build Order Summary

```text
Phase 0 (Env/Tests/Docs)
  └─► Phase 1 (Customer Auth)
        └─► Phase 2 (Catalog)
              └─► Phase 3 (Cart)
                    └─► Phase 4 (Checkout, Orders & Paystack)
                          └─► Phase 5 (Emails, OpenAPI & Full Postman Collection)
```
