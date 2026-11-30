# Kureban — Project Progress

This file is the single source of truth for the project. It is updated at the end of every
development stage; completed-stage information and decisions are kept, not removed.

Last updated: 2026-11-30 (Stage 2 complete)

---

## 1. Project overview

Kureban is a backend-only MVP for managing **GG25 cast iron melting** in a foundry. It is a REST
API built as a modular monolith with NestJS and PostgreSQL.

The MVP will eventually support:

1. Raw material and inventory management
2. GG25 grade configuration
3. Furnace configuration
4. Melting order management
5. Initial charge calculation
6. Manual spectrometer (quantometer) analysis entry
7. Chemical composition correction calculation
8. Melting history, reports and archive

**Guiding constraint:** the application performs real metallurgical calculations. No formula,
recovery coefficient, material composition or target range is invented by the code. Anything not
approved by the foundry must be reported as *pending configuration*, never assumed.

---

## 2. Technology stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js 22 in Docker (verified locally on Node 24) |
| Framework | NestJS 11 |
| Language | TypeScript 5 (strict) |
| Database | PostgreSQL 16 Alpine in Docker (14+ required) |
| ORM | TypeORM 0.3, `synchronize: false`, explicit migrations |
| Migrations | TypeORM CLI via `ts-node` (dev) / compiled data source (prod image) |
| API docs | Swagger / OpenAPI at `/api/docs` |
| Validation | `class-validator` + `class-transformer` via global `ValidationPipe` |
| Configuration | `@nestjs/config`, validated at bootstrap |
| Containers | Multi-stage Dockerfile + Docker Compose (Postgres + API) |
| Package manager | npm |
| Tests | Jest (unit) + Supertest (e2e) |

No authentication, no authorization, no message broker, no Redis, no AI.

---

## 3. Current development stage

**Stage 2 — Raw material and inventory management: COMPLETE. Awaiting approval for Stage 3.**

Stage 1 (infrastructure) is complete and unchanged; Stage 2 adds raw materials, material
categories, batches, chemical analyses and the inventory ledger. No metallurgical calculation,
melting order, furnace, quantometer-for-melts or correction logic exists yet.

### Scope note (2026-11-30)

Before the Stage 1 instructions were issued, a provisional scaffold had been generated with
tentative domain modules. The approved Stage 1 excluded domain entities, so that code was removed
and the project rebuilt to the approved scope. Stage 2 then implemented the domain from scratch
against the expanded specification. This note is kept for traceability.

---

## 4. Stage 1 — completed tasks (infrastructure)

1. **NestJS initialization** — standard structure, TypeScript strict mode, npm scripts,
   `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`.
2. **PostgreSQL / TypeORM** — connection configured from environment variables through
   `src/database/database-options.ts`; `synchronize: false` everywhere.
3. **Docker** — multi-stage `Dockerfile` (`development` and `runtime` targets),
   `docker-compose.yml` with Postgres, named volume, `pg_isready` health check, API waiting for the
   database, source bind mounts and an isolated `node_modules` volume; `.dockerignore`,
   `.env.example`.
4. **Swagger** — OpenAPI document and UI at `/api/docs` (`/api/docs-json`), set up from a helper
   shared by bootstrap and tests.
5. **Health endpoint** — `GET /api/health` executes `SELECT 1` on the live connection and returns
   503 `DATABASE_UNAVAILABLE` when the database is unreachable (verified by stopping Postgres).
6. **Project configuration** — global prefix `/api`, validated environment, global `ValidationPipe`
   (whitelist, reject unknown properties), consistent success/error envelopes, graceful shutdown.
7. **Documentation** — this file.

---

## 5. Stage 2 — completed tasks (materials and inventory)

1. **Material categories** — user-managed table with CRUD-style management (create, list, retrieve,
   update, deactivate). No categories are seeded and no metallurgical category list is hardcoded.
2. **Raw materials** — definitions with unique code, category, optional description and active flag;
   deactivation instead of hard delete; codes normalised to upper case.
3. **Material batches** — per-material batch numbers (unique per material), optional supplier,
   initial/current quantity, receipt date, notes and one of four statuses.
4. **Opening inventory** — creating a batch with a positive initial quantity writes an `IN` ledger
   transaction in the same database transaction, referencing the batch number.
5. **Chemical analyses** — append-only records per batch; element symbols are free-form 1–3 letter
   symbols (no fixed list), percentages are decimals, validity must be supplied explicitly.
6. **Inventory ledger** — append-only `IN` / `OUT` / `ADJUSTMENT` transactions; balance updated under
   a row-level write lock in the same database transaction as the ledger insert.
7. **Inventory queries** — per-batch balance with ledger consistency flag, per-batch history with
   filters and pagination, and overall inventory grouped by raw material and status.
8. **Migration tooling** — TypeORM CLI scripts (dev and compiled/production variants), single-export
   data source, initial schema migration with constraints and indexes.
9. **Validation and documentation** — DTOs with `class-validator`, Swagger tags/operations for all
   endpoints, and tests.

---

## 6. Project structure

```
kur/
├── .dockerignore
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── nest-cli.json
├── package.json
├── package-lock.json
├── PROJECT_PROGRESS.md
├── tsconfig.json
├── tsconfig.build.json
├── src/
│   ├── main.ts                         # bootstrap: app setup, Swagger, listen
│   ├── app.module.ts                   # config, TypeORM, all feature modules
│   ├── app.setup.ts                    # prefix, CORS, pipes, filters, Swagger
│   ├── common/
│   │   ├── api-response.ts
│   │   ├── database-errors.ts          # 23505 / 23503 helpers
│   │   ├── date-only.ts                # YYYY-MM-DD parsing/validation helpers
│   │   ├── numeric.transformer.ts      # numeric columns <-> numbers
│   │   ├── pagination.ts               # { items, meta }
│   │   ├── rounding.ts                 # kg (3 dp) / percent (4 dp) rounding
│   │   ├── dto/pagination-query.dto.ts
│   │   ├── filters/http-exception.filter.ts
│   │   ├── interceptors/response.interceptor.ts
│   │   └── validators/is-date-only.constraint.ts
│   ├── config/
│   │   ├── environment.ts
│   │   └── environment.spec.ts
│   ├── database/
│   │   ├── database-options.ts
│   │   ├── data-source.ts              # TypeORM CLI entry point
│   │   └── migrations/1764550000000-InitialMaterialsInventorySchema.ts
│   └── modules/
│       ├── health/
│       │   ├── health.controller.ts
│       │   └── health.module.ts
│       ├── materials/
│       │   ├── entities/material-category.entity.ts
│       │   ├── entities/raw-material.entity.ts
│       │   ├── dto/material-category.dto.ts
│       │   ├── dto/raw-material.dto.ts
│       │   ├── material-categories.service.ts
│       │   ├── material-categories.controller.ts
│       │   ├── materials.service.ts
│       │   ├── materials.controller.ts
│       │   └── materials.module.ts
│       ├── batches/
│       │   ├── entities/material-batch.entity.ts
│       │   ├── enums/batch-status.enum.ts
│       │   ├── dto/batch.dto.ts
│       │   ├── batches.service.ts
│       │   ├── batches.controller.ts
│       │   ├── material-batches.controller.ts
│       │   └── batches.module.ts
│       ├── analyses/
│       │   ├── entities/chemical-analysis.entity.ts
│       │   ├── enums/analysis-source.enum.ts
│       │   ├── enums/analysis-validity.enum.ts
│       │   ├── dto/chemical-analysis.dto.ts
│       │   ├── analysis-value.ts       # pure normalisation + spec
│       │   ├── chemical-analyses.service.ts
│       │   ├── batch-analyses.controller.ts
│       │   ├── analyses.controller.ts
│       │   └── analyses.module.ts
│       └── inventory/
│           ├── entities/inventory-transaction.entity.ts
│           ├── enums/inventory-transaction-type.enum.ts
│           ├── dto/inventory-transaction.dto.ts
│           ├── inventory-quantity.ts   # pure ledger rules + spec
│           ├── inventory.service.ts
│           ├── batch-inventory.controller.ts
│           ├── inventory-summary.controller.ts
│           └── inventory.module.ts
└── test/
    ├── app.e2e-spec.ts                 # infrastructure (Stage 1)
    ├── materials-inventory.e2e-spec.ts # Stage 2 domain
    └── jest-e2e.json
```

---

## 7. Data model

### Tables and relationships

| Table | Relationship |
| --- | --- |
| `material_categories` | 1 → N `raw_materials` (category is required) |
| `raw_materials` | 1 → N `material_batches` |
| `material_batches` | 1 → N `chemical_analyses`, 1 → N `inventory_transactions` |

### `material_categories`

`id` uuid PK, `name` varchar(120), `code` varchar(40) unique and upper-case (CHECK),
`description` text NULL, `is_active` boolean (default true), `created_at` / `updated_at` timestamptz.

### `raw_materials`

`id` uuid PK, `name` varchar(160), `code` varchar(40) unique and upper-case (CHECK),
`category_id` uuid NOT NULL (FK → categories, `ON DELETE RESTRICT`), `description` text NULL,
`is_active` boolean, timestamps. Index on `category_id`.

### `material_batches`

`id` uuid PK, `material_id` uuid NOT NULL (FK → materials, `ON DELETE RESTRICT`),
`batch_number` varchar(80), `supplier_name` varchar(160) NULL,
`initial_quantity_kg` **numeric(14,3)**, `current_quantity_kg` **numeric(14,3)**,
`received_at` date, `notes` text NULL, `status` varchar(32), timestamps.

- Unique `(material_id, batch_number)`.
- CHECK both quantities `>= 0`.
- CHECK status ∈ `APPROVED`, `CONDITIONAL`, `QUARANTINE`, `NO_VALID_INFORMATION`.
- Indexes on `material_id` and `status`.

### `chemical_analyses`

`id` uuid PK, `batch_id` uuid NOT NULL (FK, `ON DELETE RESTRICT`), `element_symbol` varchar(8),
`percentage` **numeric(8,4)**, `analysis_date` date, `source` varchar(32),
`validity_status` varchar(32), `notes` text NULL, `created_at` timestamptz.

- CHECK `element_symbol ~ '^[A-Z]{1,3}$'` (format only, **no fixed element list**).
- CHECK `percentage BETWEEN 0 AND 100`.
- CHECK source ∈ `SUPPLIER_CERTIFICATE`, `LABORATORY`, `MANUAL_ENTRY`, `OTHER`.
- CHECK validity ∈ `VALID`, `INVALID`, `PENDING`.
- Indexes `(batch_id, element_symbol)` and `(batch_id, analysis_date)`.
- Records are insert-only through the API.

### `inventory_transactions`

`id` uuid PK, `batch_id` uuid NOT NULL (FK, `ON DELETE RESTRICT`), `type` varchar(16),
`quantity_kg` **numeric(14,3)**, `occurred_at` timestamptz, `reason` varchar(500),
`reference_code` varchar(64) NULL, `created_at` timestamptz.

- CHECK type ∈ `IN`, `OUT`, `ADJUSTMENT`.
- CHECK `(IN and quantity > 0) OR (OUT and quantity > 0) OR (ADJUSTMENT and quantity <> 0)`.
- Index `(batch_id, occurred_at)`.
- Append-only through the API (no update/delete endpoints).

No floating-point columns are used for stored quantities or percentages.

---

## 8. Database migrations

- File: `src/database/migrations/1764550000000-InitialMaterialsInventorySchema.ts`
  (`InitialMaterialsInventorySchema1764550000000`).
- Creates the five domain tables, foreign keys, CHECK constraints, unique constraints and indexes
  listed above, in dependency order.
- `down()` drops the tables in reverse order; verified (`migration:revert` removed all five tables).
- `src/database/data-source.ts` is the **single** exported `DataSource` (the CLI rejects files with
  more than one export). It reads `.env` through `dotenv/config` and reuses the application's
  environment validation and `buildDataSourceOptions`.
- `synchronize` remains `false`; the schema is only created by migrations.
- Verified: `migration:run` (ts-node), `migration:revert`, and `migration:run:prod`
  (compiled `dist/database/data-source.js`, the path available in the production image).

Scripts:

| Script | Purpose |
| --- | --- |
| `npm run migration:run` | Apply pending migrations from TypeScript source |
| `npm run migration:revert` | Revert the most recent migration |
| `npm run migration:run:prod` | Apply migrations using the compiled build |
| `npm run migration:revert:prod` | Revert using the compiled build |
| `npm run typeorm -- <command>` | Raw TypeORM CLI |

---

## 9. API endpoints

Base URL: `http://localhost:3000` (or `PORT`). Global prefix: `/api`. All responses use the
existing envelope.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Application + live database status |
| GET | `/api/docs` | Swagger UI |
| GET | `/api/docs-json` | OpenAPI document |
| POST | `/api/material-categories` | Create a material category |
| GET | `/api/material-categories` | List categories (filters: `isActive`, `search`, pagination) |
| GET | `/api/material-categories/:id` | Retrieve a category |
| PATCH | `/api/material-categories/:id` | Update a category |
| DELETE | `/api/material-categories/:id` | Deactivate a category |
| POST | `/api/materials` | Create a raw material |
| GET | `/api/materials` | List materials (filters: `isActive`, `categoryId`, `search`, pagination) |
| GET | `/api/materials/:id` | Retrieve a raw material |
| PATCH | `/api/materials/:id` | Update a raw material |
| DELETE | `/api/materials/:id` | Deactivate a raw material |
| POST | `/api/materials/:materialId/batches` | Create a batch + opening ledger entry |
| GET | `/api/materials/:materialId/batches` | List batches (filters: `status`, `search`, pagination) |
| GET | `/api/batches/:id` | Retrieve a batch |
| PATCH | `/api/batches/:id` | Update batch metadata/status (not quantities) |
| POST | `/api/batches/:batchId/analyses` | Register a chemical analysis record |
| GET | `/api/batches/:batchId/analyses` | Analysis history (filters: element, validity, source) |
| GET | `/api/analyses/:id` | Retrieve an analysis record |
| GET | `/api/batches/:batchId/inventory` | Current inventory + ledger consistency |
| GET | `/api/batches/:batchId/inventory-transactions` | Ledger history (filters: type, from, to) |
| POST | `/api/batches/:batchId/inventory-transactions` | Post IN / OUT / ADJUSTMENT |
| GET | `/api/inventory/summary` | Inventory grouped by raw material and status |

### Example — create a material

```http
POST /api/materials
{ "name": "Steel scrap", "code": "rm-scrap-01", "categoryId": "<uuid>" }
```

```json
{
  "success": true,
  "data": {
    "id": "…",
    "name": "Steel scrap",
    "code": "RM-SCRAP-01",
    "category": { "id": "…", "name": "Foundry scrap", "code": "SCRAP", "isActive": true },
    "description": null,
    "isActive": true,
    "createdAt": "…",
    "updatedAt": "…"
  }
}
```

### Example — create a batch (opening IN is automatic)

```http
POST /api/materials/<materialId>/batches
{ "batchNumber": "B-2026-001", "initialQuantityKg": 1000.5, "receivedAt": "2026-11-30" }
```

Response includes `initialQuantityKg: 1000.5`, `currentQuantityKg: 1000.5`,
`status: "NO_VALID_INFORMATION"`. The ledger then contains one `IN` entry with
`reason: "Opening inventory for batch B-2026-001"`.

### Example — post an inventory movement

```http
POST /api/batches/<batchId>/inventory-transactions
{ "type": "OUT", "quantityKg": 250, "reason": "Charged to furnace", "referenceCode": "MO-1001" }
```

### Example — batch inventory with consistency flag

```json
{
  "batchId": "…",
  "material": { "id": "…", "name": "Steel scrap", "code": "RM-SCRAP-01" },
  "status": "APPROVED",
  "isApprovedInventory": true,
  "initialQuantityKg": 1000.5,
  "currentQuantityKg": 750.5,
  "ledgerQuantityKg": 750.5,
  "consistent": true,
  "checkedAt": "…"
}
```

### Example — grouped inventory

```json
{
  "unit": "kg",
  "generatedAt": "…",
  "materials": [
    {
      "materialId": "…",
      "code": "RM-SCRAP-01",
      "name": "Steel scrap",
      "isActive": true,
      "batchCount": 2,
      "totalQuantityKg": 150,
      "approvedQuantityKg": 100,
      "quantitiesByStatus": {
        "APPROVED": 100,
        "CONDITIONAL": 0,
        "QUARANTINE": 50,
        "NO_VALID_INFORMATION": 0
      }
    }
  ]
}
```

Materials with no batches are included with zero quantities.

### Error codes added in Stage 2

| Code | Status | Meaning |
| --- | --- | --- |
| `MATERIAL_CATEGORY_CODE_TAKEN` | 409 | Duplicate category code |
| `MATERIAL_CATEGORY_INACTIVE` | 409 | Category is inactive for a write |
| `MATERIAL_CATEGORY_NOT_FOUND` | 404 | Unknown category |
| `RAW_MATERIAL_CODE_TAKEN` | 409 | Duplicate material code |
| `RAW_MATERIAL_INACTIVE` | 409 | Batch creation for an inactive material |
| `RAW_MATERIAL_NOT_FOUND` | 404 | Unknown raw material |
| `BATCH_NUMBER_TAKEN` | 409 | Duplicate batch number for the material |
| `MATERIAL_BATCH_NOT_FOUND` | 404 | Unknown batch |
| `IMMUTABLE_QUANTITY` | 400 | Attempt to change `initialQuantityKg` via PATCH |
| `CHEMICAL_ANALYSIS_NOT_FOUND` | 404 | Unknown analysis record |
| `INVALID_QUANTITY` | 400 | IN/OUT not positive, or ADJUSTMENT zero |
| `INSUFFICIENT_INVENTORY` | 409 | Movement would make the balance negative |
| `BATCH_NOT_APPROVED` | 409 | OUT / negative ADJUSTMENT on a non-approved batch |
| `BAD_REQUEST` | 400 | Validation failure (`error.details[]`) |
| `NOT_FOUND` | 404 | Unknown route |

---

## 10. Inventory rules

1. Every transaction references an existing batch (FK, `ON DELETE RESTRICT`).
2. `IN` increases the balance; the stored quantity must be positive.
3. `OUT` decreases the balance; the stored quantity is positive and the direction comes from the
   type.
4. `ADJUSTMENT` stores an explicit signed quantity; zero is rejected (400 `INVALID_QUANTITY`).
5. A movement that would make the balance negative is rejected (409 `INSUFFICIENT_INVENTORY`) and
   nothing is written.
6. Transactions cannot be updated or deleted through the API — there are no such routes.
7. The batch's `current_quantity_kg` is updated in the same database transaction as the ledger
   insert, after locking the batch row (`SELECT … FOR UPDATE`), so concurrent movements serialise.
   Concurrent test: two 60 kg OUT requests against 100 kg yield exactly one 201 and one 409,
   leaving 40 kg.
8. The batch balance must equal the signed ledger sum. `GET /api/batches/:id/inventory` exposes
   `ledgerQuantityKg` and `consistent` (recomputed from `inventory_transactions`).
9. Creating a batch with `initialQuantityKg > 0` writes an opening `IN` transaction with the batch
   number as `referenceCode`, in the same database transaction as the batch row.
10. A batch created with `initialQuantityKg = 0` gets no opening row; the empty ledger sums to 0,
    which is consistent. (Decision below; a zero-value ledger row is not allowed by the quantity
    CHECK.)
11. **Approval gating:** only `APPROVED` batches are treated as consumable inventory. `OUT` and
    negative `ADJUSTMENT` are refused with `BATCH_NOT_APPROVED` for `CONDITIONAL`, `QUARANTINE` and
    `NO_VALID_INFORMATION` batches. `IN` and positive `ADJUSTMENT` are allowed in any status, so
    material can be received into quarantine and corrected before approval.
12. Quantities are `numeric(14,3)` and rounded to 3 decimals in memory; percentages are
    `numeric(8,4)`. No floating-point storage.

---

## 11. Validation rules (Stage 2)

| Field | Rule |
| --- | --- |
| Category/material `code` | 1–40 chars, `^[A-Z0-9][A-Z0-9_-]*$`, upper-cased, unique |
| Names | trimmed, 1–120 (category) / 1–160 (material) |
| Descriptions / notes | optional, trimmed, ≤ 2000 chars, empty becomes `null` |
| `categoryId`, `materialId`, `batchId` path params | UUID |
| Batch `batchNumber` | trimmed, 1–80, unique per material |
| `initialQuantityKg` | number, 0–1 000 000 000, ≤ 3 decimals, immutable after creation |
| `receivedAt`, `analysisDate` | real calendar date, `YYYY-MM-DD` only (`2026-02-31` rejected) |
| Batch `status` | enum, defaults to `NO_VALID_INFORMATION` |
| Analysis `elementSymbol` | 1–3 letters, normalised to upper case; **no fixed element list** |
| Analysis `percentage` | number 0–100, ≤ 4 decimals |
| Analysis `validityStatus` | required enum `VALID` / `INVALID` / `PENDING`; never defaulted |
| Analysis `source` | enum `SUPPLIER_CERTIFICATE` / `LABORATORY` / `MANUAL_ENTRY` / `OTHER` |
| Transaction `type` | enum `IN` / `OUT` / `ADJUSTMENT` |
| Transaction `quantityKg` | ≤ 3 decimals, ±1 000 000 000; sign rules per type (§10) |
| Transaction `occurredAt` | optional ISO 8601, defaults to now |
| Transaction `reason` | required, 1–500 chars |
| `referenceCode` | optional, ≤ 64 chars |
| `page` / `limit` | integers; page ≥ 1, limit 1–100 (default 20) |
| Unknown body/query properties | rejected with 400 (`forbidNonWhitelisted`) |

---

## 12. Environment variables

Reference: `.env.example`. Copy to `.env` before running locally or with Compose.

| Variable | Purpose | Default |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | API host port (`0` = system-assigned) | `3000` |
| `API_PREFIX` | Global route prefix (docs at `/<prefix>/docs`) | `api` |
| `CORS_ORIGIN` | `*` or comma-separated allowed origins | `*` |
| `DATABASE_HOST` | PostgreSQL host | required |
| `DATABASE_PORT` | PostgreSQL port | required |
| `DATABASE_USER` | PostgreSQL user | required |
| `DATABASE_PASSWORD` | PostgreSQL password | required |
| `DATABASE_NAME` | PostgreSQL database | required |
| `DATABASE_SSL` | Enable TLS to PostgreSQL | `false` |
| `DATABASE_LOGGING` | Log SQL queries | `false` |
| `POSTGRES_PORT` | Host port published for the Compose Postgres | `5432` |

The migration CLI reads the same `DATABASE_*` variables (from the environment or `.env`).

---

## 13. How to run

### Local development

```bash
cp .env.example .env          # adjust credentials
npm install
docker compose up -d db       # or use an existing PostgreSQL and set DATABASE_*
npm run migration:run         # creates/updates the schema
npm run start:dev
```

- API: http://localhost:3000/api
- Swagger: http://localhost:3000/api/docs
- Health: http://localhost:3000/api/health

### Docker Compose (application + database)

```bash
cp .env.example .env
docker compose up -d db
docker compose run --rm api npm run migration:run   # one-off migration in the dev image
docker compose up --build
```

- The migration uses the Compose service environment (`DATABASE_HOST=db`).
- The API container waits for the Postgres health check.
- Source changes in `src/` reload automatically (bind mount + `nest start --watch`).
- Rebuild after changing `package.json`: `docker compose up --build`.
- Migrations are **not** run automatically at container start; run the command above after pulling
  schema changes.

```bash
docker compose down       # stop, keep data
docker compose down -v    # stop and delete the database volume
```

### Tests

```bash
npm run build
npm test                  # unit tests (no database)
npm run test:e2e          # requires PostgreSQL with migrations applied
```

E2E notes: the domain suite truncates its tables between tests and refuses to run unless
`DATABASE_NAME` ends with `_test`.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run build` | Compile to `dist/` |
| `npm run start` | Start once from source |
| `npm run start:dev` | Watch mode |
| `npm run start:prod` | Run compiled build (`node dist/main`) |
| `npm test` | Unit tests |
| `npm run test:e2e` | E2E tests (external PostgreSQL) |
| `npm run migration:run` | Apply migrations (ts-node) |
| `npm run migration:revert` | Revert last migration (ts-node) |
| `npm run migration:run:prod` | Apply migrations (compiled) |
| `npm run migration:revert:prod` | Revert last migration (compiled) |

---

## 14. Verification results

### Stage 1 (2026-11-30) — at the time

| Check | Result |
| --- | --- |
| `npm run build` | Passed |
| Unit tests | 1 suite / 7 tests passed |
| E2E tests | 3 tests passed |
| Health with database up | 200, `database: "up"` |
| Health after stopping database | 503 `DATABASE_UNAVAILABLE` |
| Swagger UI / document | 200 / 200 |
| Error envelope for unknown route | 404 |
| `docker compose config` | Passed |
| `docker build` | **Not verified** — Docker Hub returned 403 in this environment |

### Stage 2 (2026-11-30)

| Check | Result |
| --- | --- |
| `npm run build` | **Passed** |
| Unit tests (`npm test`) | **3 suites / 15 tests passed** |
| E2E tests (`npm run test:e2e`, real PostgreSQL 16) | **2 suites / 13 tests passed** (10 Stage 2 + 3 Stage 1) |
| `npm run migration:run` (ts-node) | **Passed**; migration recorded in `migrations` |
| `npm run migration:revert` | **Passed**; all five domain tables removed |
| `npm run migration:run:prod` (compiled data source) | **Passed**; schema recreated |
| Boot with new modules | `/api/health` 200, `/api/docs` 200, `/api/docs-json` 200, `/api/materials` 200, `/api/inventory/summary` 200 |
| Inventory balances vs history | Verified by e2e (`consistent: true`) after every movement |
| Negative inventory | Rejected 409; balance and history unchanged |
| Non-approved consumption | Rejected 409 `BATCH_NOT_APPROVED` |
| Concurrent OUT (60 + 60 from 100) | One 201, one 409, final balance 40, ledger consistent |
| Swagger coverage | All Stage 2 paths present; transactions path exposes only GET/POST |
| `docker compose config` | Passed |
| `docker build` / full Compose run | **Not verified** — container registry still returns 403 here |

### Stage 2 test coverage

Unit:
- Quantity rounding (including negative ties), signed deltas, IN/OUT positivity, ADJUSTMENT zero,
  next-balance computation and negative-inventory guard.
- Element symbol normalisation (no fixed list) and percentage rounding.
- Environment validation (Stage 1).

E2E (`test/materials-inventory.e2e-spec.ts`):
- Create/retrieve/list/deactivate raw materials; duplicate code; missing category; inactive material.
- Batch creation with opening IN entry, duplicate batch number, zero-quantity batch, immutable
  initial quantity.
- Analysis registration/retrieval/filtering, missing elements not zero, mandatory validity,
  percentage and symbol validation, unknown batch.
- IN and OUT movements, history, overspend rejection, absence of ledger update/delete routes.
- Signed ADJUSTMENT and zero rejection.
- Quarantine/conditional batches blocked from consumption while receipts remain allowed.
- Concurrent OUT consistency.
- Grouped inventory including a material with no batches.
- Input validation (negative quantity, impossible date, unknown enum, extra property, code format).
- Swagger paths for every Stage 2 endpoint.

E2E infrastructure test (`test/app.e2e-spec.ts`) still passes unchanged.

---

## 15. Important technical decisions

### Stage 1

1. **Response envelope.** Success `{ success: true, data }`; error
   `{ success: false, error: { statusCode, code, message, details? }, timestamp, path }`.
   Controllers return plain values; an interceptor and an exception filter apply the contract.
2. **Validated, environment-driven configuration** with fail-fast startup; empty optional values
   fall back to defaults; `PORT=0` is accepted.
3. **No implicit schema changes.** `synchronize: false`; explicit migrations only.
4. **Health check is real** — `SELECT 1` through the TypeORM `DataSource`; 503 on failure.
5. **Shared Swagger setup** used by bootstrap and e2e tests.
6. **Strict validation** — unknown properties rejected; no implicit conversion.
7. **Development-friendly Compose** — watch mode, bind mounts, isolated `node_modules`, DB health
   check, persistent named volume.
8. **No authentication/authorization** at this stage.
9. **Minimal dependency set** (now plus migration CLI tooling).

### Stage 2

1. **Material categories are data, not code.** A separate table and endpoints avoid hardcoding
   metallurgical assumptions; no category rows are seeded.
2. **Materials carry no composition.** Chemical values belong to batches and their analysis
   records, because composition varies per delivery.
3. **Approval is explicit.** New batches default to `NO_VALID_INFORMATION`; analyses require
   `VALID` / `INVALID` / `PENDING` from the client.
4. **Consumption gating by status.** Only `APPROVED` stock can leave inventory; receipts and
   positive corrections are possible in any status so quarantine stock can be received and fixed.
5. **Opening balance is a ledger entry.** Batch creation and the opening `IN` share one database
   transaction; the balance is never "magically" initialised.
6. **Append-only ledger and analyses.** No update/delete endpoints; corrections are new
   `ADJUSTMENT` entries. Hard deletes are avoided for materials/categories (deactivate instead),
   and no delete routes exist for batches, analyses or transactions.
7. **Transactional balance update with a row lock.** Prevents lost updates under concurrent
   consumption; verified with a parallel e2e test.
8. **Ledger consistency is observable.** The balance endpoint recomputes the signed ledger sum and
   reports `ledgerQuantityKg` plus `consistent`.
9. **Fixed-point storage.** `numeric(14,3)` for kg and `numeric(8,4)` for percentages; API numbers
   are rounded to the same scale before persistence.
10. **Consistent list format.** `{ items, meta: { page, limit, total, totalPages } }` inside `data`,
    default page size 20, maximum 100.
11. **Initial quantity is immutable after creation.** Corrections go through `ADJUSTMENT`; PATCH
    with `initialQuantityKg` returns 400 `IMMUTABLE_QUANTITY`.
12. **Zero initial quantity needs no ledger row.** An empty ledger sums to 0 and remains consistent;
    zero-value ledger rows are forbidden by the quantity CHECK.
13. **Summary includes zero-stock materials.** The query starts from `raw_materials`, so definitions
    without batches appear with zeros.
14. **Element symbols are not restricted.** Only a 1–3 letter, upper-case format is enforced; the
    foundry decides which elements matter.

---

## 16. Pending stages

Stage numbering is indicative and requires approval before implementation.

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Project infrastructure | Complete |
| 2 | Raw materials, batches, analyses, inventory | Complete |
| 3 | GG25 grade and furnace configuration | Awaiting approval |
| 4 | Melting order management | Not started |
| 5 | Initial charge calculation | Not started; needs approved model |
| 6 | Manual spectrometer analysis entry for melts | Not started |
| 7 | Composition correction calculation | Not started; needs approved rules |
| 8 | Melting history, reports and archive | Not started |

Also pending (engineering): API versioning, authentication (only if requested), list-endpoint
conventions for the next modules, and whether inventory/ledger views need reporting endpoints.

---

## 17. Metallurgical formulas and assumptions still pending

No metallurgical logic exists in the codebase. Every item below requires foundry approval before the
corresponding stage can be implemented; none may be invented or defaulted.

| Item | Status |
| --- | --- |
| GG25 target composition per element (elements, min/max/aim, tolerances) | **Pending configuration** |
| Required element list for GG25 compliance checking | **Pending configuration** |
| Chemical composition of purchased materials (supplier/batch) | **Pending data entry** |
| Element recovery / absorption coefficients per charge material | **Not defined** |
| Initial charge calculation formula and melt-loss assumptions | **Not defined** |
| Correction calculation rules (addition types, efficiency, limits, rounding) | **Not defined** |
| Spectrometer element set, precision and rounding rules | **Not defined** |
| Alloying addition constraints (max per element, cost preference) | **Not defined** |

Any calculation implemented before these are supplied and approved must be surfaced as
*incomplete/pending configuration* in API responses.

---

## 18. Known issues and pending decisions

### Known issues

1. **Docker image/build still unverified.** The container registry returns 403 in this environment;
   only `docker compose config` passed. Run `docker compose up --build` where registry access works.
2. **No authentication or authorization.** Every endpoint is public.
3. **Append-only is enforced by the API only.** A database user with direct SQL access could still
   update or delete ledger rows; no triggers or restricted roles are in place yet.
4. **Balance consistency is reported, not enforced.** The API recomputes and exposes it, but there
   is no database trigger guaranteeing `current_quantity_kg = SUM(ledger)` if data is changed
   outside the application.
5. **`current_quantity_kg` is denormalised** on `material_batches` for fast reads; the consistency
   endpoint exists to detect drift.
6. **Status transitions are unrestricted.** Any status can follow any other (including back to
   quarantine); there is no workflow or status history table.
7. **No batch deletion or archival.** Batches, analyses and transactions are permanent.
8. **Quantities are exposed as JavaScript numbers.** Safe at the defined 3-decimal scale and current
   range, but this is not arbitrary-precision arithmetic; extreme values or added decimal places
   would need string transport.
9. **E2E tests need an external database and truncate it.** The suite refuses non-`*_test` database
   names, but still requires a running PostgreSQL with migrations applied.
10. **No service-level unit tests.** Business behaviour is covered by e2e; only pure rules have unit
    tests.
11. **Response schemas in Swagger are generic.** Request DTOs are fully documented, but success
    response bodies are not annotated with response DTO classes.
12. **Migrations are not automatic in Docker.** The Compose command must be run explicitly after
    schema changes.
13. **Offset pagination only** — no cursor pagination; deep pages scan/skip rows.
14. **No concurrency test for status changes racing with consumption**; the balance itself is
    covered by the parallel OUT test.
15. **`DATABASE_SSL=true` accepts self-signed certificates** (`rejectUnauthorized: false`).
16. **No rate limiting, request IDs or structured logging.**

### Pending decisions

- May `CONDITIONAL` stock ever be consumed, or only `APPROVED`? (Currently only `APPROVED`.)
- Should negative `ADJUSTMENT` be allowed on non-approved batches? (Currently blocked as
  consumption.)
- Is a formal batch status workflow (transitions, reasons, history) required?
- Should the foundry maintain an element catalogue for reporting, even though the API accepts any
  1–3 letter symbol?
- Is an explicit zero-value ledger row preferred for a zero-quantity batch creation? (Currently no
  row.)
- Should batches support deletion/archival, and under which conditions?
- Should inventory summary optionally exclude inactive materials?
- Do reports need approved-only vs total inventory as separate endpoints in later stages?
