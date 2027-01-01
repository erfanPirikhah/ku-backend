# Kureban — Project Progress

This file is the single source of truth for the project. It is updated at the end of every
development stage; completed-stage information and decisions are kept, not removed.

Last updated: 2026-12-04 (Stage 3.4 Swagger contract fixes — NEW-01 and NEW-02 resolved)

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

**Stage 3 — Grades, chemical elements, furnaces and calculation parameters: COMPLETE and
APPROVED_WITH_NON_BLOCKING_ISSUES by the independent Stage 3.1 audit (2026-12-03); its non-blocking
findings were remediated in Stage 3.2 (2026-12-03). Ready for the project owner to mark complete.
Stage 2 is complete and verified by the Stage 2.2 code review.**

Change sets in the working tree: Stage 2.1 (B1–B5 fixes, reviewed), Stage 3 (configuration
modules) and Stage 3.2 (audit remediation). Stage 3 and Stage 3.2 did not change Stage 1 or Stage 2
business behaviour.

Stage 1 (infrastructure) is complete and unchanged; Stage 2 adds raw materials, material
categories, batches, chemical analyses and the inventory ledger. No metallurgical calculation,
melting order, furnace, quantometer-for-melts or correction logic exists yet.

### Stage 2 audit (2026-12-03)

An independent audit of the Stage 2 implementation was performed against an isolated database; the
full report is [`STAGE_2_AUDIT.md`](./STAGE_2_AUDIT.md). Result: **READY_AFTER_MINOR_FIXES** — the
inventory ledger, concurrency control, validation and schema were verified, but one P1 defect
(`GET /api/materials/:id/batches` returns 500), three P2 defects and one documented policy mismatch
must be fixed. The Stage 2 completion status above is unchanged pending those fixes.

### Stage 2.1 fixes (2026-12-03)

The audit findings B1–B5 were fixed in a contained change set; the report is
[`STAGE_2_1_FIXES.md`](./STAGE_2_1_FIXES.md). Batch listing now works, explicit `null` in PATCH
returns 400, `inventory_transactions.reference_code` is widened to `varchar(80)` by a new migration,
the adjustment policy follows §10 rule 11, and future `occurredAt` values are rejected. Build, unit
tests, E2E (18/18), migration up/down and 78 live API checks all pass. The audit verdict is now
**READY_FOR_APPROVAL**; Stage 2 approval and any Stage 3 work remain with the project owner.

### Stage 2.2 independent code review (2026-12-03)

An independent source-level review re-verified Stage 2 and the B1–B5 fixes against the code, the
schema and a live instance; the report is
[`STAGE_2_2_CODE_REVIEW.md`](./STAGE_2_2_CODE_REVIEW.md). Build, unit tests (15), E2E (18), fresh-database
migrations, migration up/down, 97 live HTTP assertions, concurrency and SQL integrity checks all pass,
and the Docker image now builds for both the `development` and `runtime` targets (the previously
unverified item). Final result: **APPROVED_WITH_NON_BLOCKING_ISSUES** — Stage 2 and Stage 2.1 are
verified, and **Stage 2 is ready to be marked complete by the project owner**. The only open items are
the non-blocking B6 (untyped Swagger success responses) and R1 (migrations are applied manually and
health is not schema-aware). Stage 3 was not started.

### Stage 3 implementation (2026-12-03)

Stage 3 added four configuration modules, the report is [`STAGE_3_REPORT.md`](./STAGE_3_REPORT.md):

1. **Grades** — `grades` table (unique upper-case code, name, nullable description, active flag),
   CRUD with deactivation instead of hard delete. The migration seeds **only** the GG25 identity
   (code, name, description); no chemical limit is seeded or assumed.
2. **Chemical elements** — `chemical_elements` table (unique upper-case 1–3 letter symbol, name,
   description, active flag). The element list is not seeded and not restricted to a fixed set.
3. **Grade composition limits** — `grade_element_limits` with nullable minimum/maximum/target
   percentages (`numeric(8,4)`), unique per (grade, element), range/relationship CHECK constraints,
   and an "at least one bound" constraint. A missing bound stays `NULL`; a deleted row means the
   element is unconfigured.
4. **Furnaces** — `furnaces` table (unique upper-case code, `numeric(14,3)` nominal capacity with
   `> 0`, description, active flag); deactivation only.
5. **Calculation parameters** — `calculation_parameters` table storing configuration only
   (`numeric_value numeric(18,6) NOT NULL`, optional unit, optional grade/furnace scope). Code
   uniqueness is enforced per scope by a unique expression index that treats `NULL` as its own scope.

No metallurgical calculation, melting order, charge calculation, correction formula or reporting
endpoint exists; Stage 4 was not started. Stage 1 and Stage 2 behaviour is unchanged by Stage 3.

### Stage 3.1 independent code review (2026-12-03)

An independent audit of Stage 3 was performed against the actual source, an isolated database and a live
API; the report is [`STAGE_3_1_CODE_REVIEW.md`](./STAGE_3_1_CODE_REVIEW.md). Build, 23 unit tests,
25 E2E tests, fresh-database migrations, migration revert/re-apply, 110+ live HTTP assertions,
concurrency races and both Docker image targets passed, and the main `kureban` database remained
untouched. Result: **APPROVED_WITH_NON_BLOCKING_ISSUES** — no P0/P1/P2 defect, three P3
documentation/defence-in-depth findings (generic Swagger response schemas and undocumented 4xx
responses; no upper-case CHECK on `calculation_parameters.code`; report wording about the uncommitted
Stage 2.1 change set) and several documented INFO observations. Stage 3 is ready for the project owner
to mark complete; Stage 4 was not started.

### Stage 3.2 audit remediation (2026-12-03)

The non-blocking findings from the Stage 3.1 audit were resolved in a contained change set; the
report is [`STAGE_3_2_REMEDIATION_REPORT.md`](./STAGE_3_2_REMEDIATION_REPORT.md).

1. **F-01 — Swagger responses.** Every Stage 3 operation now documents a concrete success schema
   (the `{ success, data }` envelope; `data.items` + `data.meta` for lists; the
   `{ id, deleted }` payload for limit deletion) and its 400/404/409 error responses using the real
   error shape. Response schemas are documentation-only classes; the API payloads are unchanged.
2. **F-02 — parameter code CHECK.** New migration
   `AddCalculationParameterCodeConstraint1764550000003` adds
   `ck_calculation_parameters_code_upper` (`code = upper(code)`). The original Stage 3 migration
   is untouched and the scoped uniqueness index is unchanged.
3. **F-03 — documentation accuracy.** `STAGE_3_REPORT.md` now states that the working tree also
   contains the uncommitted, independently reviewed Stage 2.1 fix set and that Stage 3 itself did
   not modify Stage 1/2 behaviour.
4. **I-01 — inactive element policy.** Recorded below and in §18 as an unresolved foundry
   decision; behaviour was not changed.
5. **I-06 — PATCH coverage.** Six PATCH permutations added to the Stage 3 E2E suite.

Verification: `npm run build` exit 0; `npm test` 4 suites / 23 tests; `npm run test:e2e` 3
suites / 26 tests; migration up/revert/up on the isolated `kureban_stage3_2_test` database; direct
SQL shows lower-case codes rejected and upper-case accepted; both Docker image targets build.
Stage 4 was not started.

### Stage 3.3 independent audit (2026-12-03)

An independent audit of the Stage 3.2 remediation re-checked every finding against the source, a
freshly migrated isolated database (`kureban_stage3_3_audit_test`), a live instance of the built API
and the Docker images; the report is [`STAGE_3_3_INDEPENDENT_AUDIT.md`](./STAGE_3_3_INDEPENDENT_AUDIT.md).

Result: **APPROVED_WITH_NON_BLOCKING_ISSUES**. F-02, F-03, I-01 and I-06 are resolved. F-01 is
**partially resolved**: the envelope, list, delete, nullable and error documentation is in place and
matches live payloads on every single-resource route, but two contract-only defects remain —
`ApiErrorResponseDto.error.details` references an unregistered `ApiErrorDetailDto` schema (dangling
`$ref`, P2), and the element-limit list is documented as `data: { items }` while the endpoint returns
`data: [ ... ]` (P3, known issue 25). No P0/P1 defect, no runtime regression, no Stage 1/2/3 behaviour
change and no Stage 4 work was found; both defects are confined to the generated OpenAPI document.
They should be fixed before the document is used to generate clients. Stage 4 was not started.

### Stage 3.4 Swagger contract fixes (2026-12-04)

The two contract-only defects found by the Stage 3.3 independent audit were fixed without changing
any runtime payload; the report is
[`STAGE_3_4_REMEDIATION_REPORT.md`](./STAGE_3_4_REMEDIATION_REPORT.md).

1. **NEW-01 — dangling `$ref`.** `ApiErrorResponseDto.error` is now typed by a real
   `ApiErrorBodyDto` class in `src/common/swagger/api-response.dto.ts`, whose `details` property
   declares `type: () => ApiErrorDetailDto, isArray: true`. Both `ApiErrorBodyDto` and
   `ApiErrorDetailDto` are published in `components.schemas`, and every `$ref` in the generated
   document resolves. The exception filter and the error payload are unchanged.
2. **NEW-02 — element-limit list shape.** `GradeElementLimitListEnvelopeDto.data` is now an array of
   `GradeElementLimitResponseDto`; the obsolete `{ items }` wrapper class was removed and the
   response description now states `{ success, data: [...] }`. The endpoint still returns the same
   unpaginated array from an unchanged service.
3. **NEW-04 — Swagger E2E coverage.** `test/configuration.e2e-spec.ts` now resolves every `$ref` in
   `/api/docs-json`, asserts `ApiErrorDetailDto` is registered, asserts that the element-limit list
   schema and its live payload are arrays under `data`, and compares documented property names
   **and types** with live single-resource, list and error payloads. The existing
   path/method/status/schema assertions are unchanged; a deliberate contract regression
   (documenting the list as an object) was confirmed to fail the new test.
4. **NEW-03 / NEW-05 — documentation.** `STAGE_3_2_REMEDIATION_REPORT.md` §4 now distinguishes
   schema-reference presence from payload conformance and records that Stage 3.3 found, and Stage
   3.4 fixed, NEW-01/NEW-02. Known issue 11 is scoped to the earlier Stage 2 Swagger documentation,
   and known issue 24 references the Pending decisions subsection precisely.

Verification: `npm run build` exit 0; `npm test` 4 suites / 23 tests; `npm run test:e2e` 3 suites /
27 tests; fresh migrations 0000→0003 on `kureban_stage3_4_audit_test`; 38/38 live
`/api/docs-json`-vs-payload assertions against the built API and against the runtime container; both
Docker image targets built and the runtime container started healthy on the isolated database.
Stage 4 was not started.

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
│   │   ├── patch-fields.ts             # PATCH null rejection helper
│   │   ├── rounding.ts                 # kg (3 dp) / percent (4 dp) rounding
│   │   ├── dto/pagination-query.dto.ts
│   │   ├── filters/http-exception.filter.ts
│   │   ├── interceptors/response.interceptor.ts
│   │   └── validators/
│   │       ├── is-date-only.constraint.ts
│   │       └── is-not-future-date.constraint.ts
│   ├── config/
│   │   ├── environment.ts
│   │   └── environment.spec.ts
│   ├── database/
│   │   ├── database-options.ts
│   │   ├── data-source.ts              # TypeORM CLI entry point
│   │   ├── migrations/1764550000000-InitialMaterialsInventorySchema.ts
│   │   └── migrations/1764550000001-WidenInventoryTransactionReferenceCode.ts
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
│       ├── chemical-elements/
│       │   ├── entities/chemical-element.entity.ts
│       │   ├── dto/chemical-element.dto.ts
│       │   ├── chemical-elements.service.ts
│       │   ├── chemical-elements.controller.ts
│       │   └── chemical-elements.module.ts
│       ├── grades/
│       │   ├── entities/grade.entity.ts
│       │   ├── entities/grade-element-limit.entity.ts
│       │   ├── dto/grade.dto.ts
│       │   ├── dto/grade-element-limit.dto.ts
│       │   ├── composition-limits.ts      # pure limit validation + spec
│       │   ├── grade-element-limit-response.ts # response mapper (no cycles)
│       │   ├── grades.service.ts
│       │   ├── grades.controller.ts
│       │   ├── grade-element-limits.service.ts
│       │   ├── grade-element-limits.controller.ts
│       │   └── grades.module.ts
│       ├── furnaces/
│       │   ├── entities/furnace.entity.ts
│       │   ├── dto/furnace.dto.ts
│       │   ├── furnaces.service.ts
│       │   ├── furnaces.controller.ts
│       │   └── furnaces.module.ts
│       └── calculation-parameters/
│           ├── entities/calculation-parameter.entity.ts
│           ├── dto/calculation-parameter.dto.ts
│           ├── calculation-parameters.service.ts
│           ├── calculation-parameters.controller.ts
│           └── calculation-parameters.module.ts
└── test/
    ├── app.e2e-spec.ts                 # infrastructure (Stage 1)
    ├── materials-inventory.e2e-spec.ts # Stage 2 domain
    ├── configuration.e2e-spec.ts        # Stage 3 domain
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
| `grades` | 1 → N `grade_element_limits`, 1 → N `calculation_parameters` |
| `chemical_elements` | 1 → N `grade_element_limits` |
| `furnaces` | 1 → N `calculation_parameters` |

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
`reference_code` varchar(80) NULL, `created_at` timestamptz.

- CHECK type ∈ `IN`, `OUT`, `ADJUSTMENT`.
- CHECK `(IN and quantity > 0) OR (OUT and quantity > 0) OR (ADJUSTMENT and quantity <> 0)`.
- Index `(batch_id, occurred_at)`.
- Append-only through the API (no update/delete endpoints).

### `grades` (Stage 3)

`id` uuid PK, `name` varchar(160), `code` varchar(40) unique and upper-case (CHECK),
`description` text NULL, `is_active` boolean, timestamps. Only the GG25 identity is seeded.

### `chemical_elements` (Stage 3)

`id` uuid PK, `name` varchar(120), `symbol` varchar(8) unique and upper-case,
`description` text NULL, `is_active` boolean, timestamps.
CHECK `symbol ~ '^[A-Z]{1,3}$'` — format only, **no fixed element list**.

### `grade_element_limits` (Stage 3)

`id` uuid PK, `grade_id` uuid NOT NULL (FK, `ON DELETE RESTRICT`), `chemical_element_id` uuid
NOT NULL (FK, `ON DELETE RESTRICT`), `minimum_percentage` / `maximum_percentage` /
`target_percentage` **numeric(8,4) NULL** (all three may be absent independently except at least
one), `notes` text NULL, timestamps.

- Unique `(grade_id, chemical_element_id)`.
- CHECKs: each bound in 0–100; `min <= max`; `target >= min`; `target <= max`; and at least one of
  the three bounds is not NULL (an all-NULL row would look configured while specifying nothing).
- Index on `chemical_element_id`.

### `furnaces` (Stage 3)

`id` uuid PK, `name` varchar(160), `code` varchar(40) unique and upper-case,
`nominal_capacity_kg` **numeric(14,3)**, `description` text NULL, `is_active` boolean, timestamps.
CHECK capacity `> 0`. No furnace-specific technical parameters were added.

### `calculation_parameters` (Stage 3)

`id` uuid PK, `code` varchar(80), `name` varchar(160), `numeric_value` **numeric(18,6) NOT NULL**,
`unit` varchar(32) NULL, `description` text NULL, `is_active` boolean, `grade_id` uuid NULL (FK,
`ON DELETE RESTRICT`), `furnace_id` uuid NULL (FK, `ON DELETE RESTRICT`), timestamps.

- Unique **expression** index `(code, COALESCE(grade_id, zero-uuid), COALESCE(furnace_id,
  zero-uuid))`: PostgreSQL treats NULLs as distinct in unique indexes, so the sentinel maps "no
  scope" to its own scope value. A code is therefore unique per (grade, furnace) scope.
- Indexes on `grade_id` and `furnace_id`.
- `numeric_value` is NOT NULL: a parameter without a value is never created, so a missing value can
  never be read as zero.
- CHECK `ck_calculation_parameters_code_upper` (`code = upper(code)`) — Stage 3.2, added by a
  separate migration (the Stage 3 migration was not edited).

No floating-point columns are used for stored quantities or percentages.

---

## 8. Database migrations

- File: `src/database/migrations/1764550000000-InitialMaterialsInventorySchema.ts`
  (`InitialMaterialsInventorySchema1764550000000`).
- Creates the five domain tables, foreign keys, CHECK constraints, unique constraints and indexes
  listed above, in dependency order.
- `down()` drops the tables in reverse order; verified (`migration:revert` removed all five tables).
- File: `src/database/migrations/1764550000001-WidenInventoryTransactionReferenceCode.ts`
  (`WidenInventoryTransactionReferenceCode1764550000001`) — Stage 2.1. Widens
  `inventory_transactions.reference_code` from `varchar(64)` to `varchar(80)` so an 80-character
  batch number can be stored as the opening-inventory reference. Existing values are preserved;
  `down()` narrows the column back to 64 (this fails if 65–80 character values exist, as expected).
- File: `src/database/migrations/1764550000003-AddCalculationParameterCodeConstraint.ts`
  (`AddCalculationParameterCodeConstraint1764550000003`) — Stage 3.2. Adds the
  `ck_calculation_parameters_code_upper` CHECK; `down()` removes only that constraint. Does not
  edit migration 0002 and does not change the scoped uniqueness index.
- File: `src/database/migrations/1764550000002-GradeChemicalFurnaceConfiguration.ts`
  (`GradeChemicalFurnaceConfiguration1764550000002`) — Stage 3. Creates `grades`,
  `chemical_elements`, `furnaces`, `grade_element_limits` and `calculation_parameters` with their
  constraints and indexes, then seeds only the GG25 grade identity (`ON CONFLICT (code) DO NOTHING`).
  `down()` drops the five tables; the seed disappears with `grades`. Verified on a fresh database,
  and `up` → `revert` → `up` on an existing Stage 2 schema.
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
| POST | `/api/grades` | Create a grade (identity only) |
| GET | `/api/grades` | List grades (filters: `isActive`, `search`, pagination) |
| GET | `/api/grades/:id` | Retrieve a grade **with** its configured composition limits |
| PATCH | `/api/grades/:id` | Update a grade |
| DELETE | `/api/grades/:id` | Deactivate a grade (no hard delete) |
| POST | `/api/grades/:gradeId/element-limits` | Configure a composition limit |
| GET | `/api/grades/:gradeId/element-limits` | List configured limits |
| GET | `/api/grades/:gradeId/element-limits/:id` | Retrieve one limit |
| PATCH | `/api/grades/:gradeId/element-limits/:id` | Update a limit (`null` clears a bound) |
| DELETE | `/api/grades/:gradeId/element-limits/:id` | Delete a limit (element unconfigured) |
| POST | `/api/chemical-elements` | Create a chemical element |
| GET | `/api/chemical-elements` | List elements (filters: `isActive`, `search`, pagination) |
| GET | `/api/chemical-elements/:id` | Retrieve an element |
| PATCH | `/api/chemical-elements/:id` | Update an element |
| DELETE | `/api/chemical-elements/:id` | Deactivate an element |
| POST | `/api/furnaces` | Create a furnace |
| GET | `/api/furnaces` | List furnaces (filters: `isActive`, `search`, pagination) |
| GET | `/api/furnaces/:id` | Retrieve a furnace |
| PATCH | `/api/furnaces/:id` | Update a furnace |
| DELETE | `/api/furnaces/:id` | Deactivate a furnace |
| POST | `/api/calculation-parameters` | Store a calculation parameter |
| GET | `/api/calculation-parameters` | List parameters (filters: `code`, `isActive`, `gradeId`, `furnaceId`, `search`, pagination) |
| GET | `/api/calculation-parameters/:id` | Retrieve a parameter |
| PATCH | `/api/calculation-parameters/:id` | Update a parameter |
| DELETE | `/api/calculation-parameters/:id` | Deactivate a parameter |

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
| `GRADE_CODE_TAKEN` | 409 | Duplicate grade code (Stage 3) |
| `GRADE_NOT_FOUND` | 404 | Unknown grade (Stage 3) |
| `GRADE_ELEMENT_LIMIT_EXISTS` | 409 | The grade already has a limit for that element (Stage 3) |
| `GRADE_ELEMENT_LIMIT_NOT_FOUND` | 404 | Unknown limit for that grade (Stage 3) |
| `INVALID_COMPOSITION_LIMIT` | 400 | Composition bounds inconsistent or empty (Stage 3) |
| `CHEMICAL_ELEMENT_SYMBOL_TAKEN` | 409 | Duplicate element symbol (Stage 3) |
| `CHEMICAL_ELEMENT_NOT_FOUND` | 404 | Unknown chemical element (Stage 3) |
| `FURNACE_CODE_TAKEN` | 409 | Duplicate furnace code (Stage 3) |
| `FURNACE_NOT_FOUND` | 404 | Unknown furnace (Stage 3) |
| `CALCULATION_PARAMETER_CODE_TAKEN` | 409 | Duplicate code within the grade/furnace scope (Stage 3) |
| `CALCULATION_PARAMETER_NOT_FOUND` | 404 | Unknown calculation parameter (Stage 3) |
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
| Transaction `occurredAt` | optional ISO 8601, defaults to now; not later than the server time (backdating allowed) |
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

### Stage 2.1 (2026-12-03) — audit fixes B1–B5

| Check | Result |
| --- | --- |
| `npm run build` | **Passed** (exit 0) |
| Unit tests (`npm test`) | **3 suites / 15 tests passed** |
| E2E tests (`npm run test:e2e`, isolated `kureban_test`) | **2 suites / 18 tests passed** (5 new regression tests) |
| Fresh-database migrations | **Passed** — both migrations applied, `migration:show` lists 1 and 2 |
| Migration up/down | **Passed** — `reference_code` 80 after `up`, 64 after `revert`, 6 tables → 1 table after both reverts |
| Batch listing `GET /api/materials/:id/batches` | 200 with no filter, status filter, search and pagination |
| PATCH with explicit `null` | 400 `BAD_REQUEST` for categories, materials and batches; omitted fields still optional |
| 80-character batch number | 201, opening ledger `referenceCode` stored in full |
| Adjustment policy | `IN` and positive `ADJUSTMENT` allowed in every status; `OUT` and negative `ADJUSTMENT` only on `APPROVED` |
| Future `occurredAt` | 400 with a validation message; past and current timestamps accepted |
| Live API audit | **78/78 checks pass** (the previous 66/73 suite, extended) |
| SQL integrity (test DB) | 0 negative balances, 0 ledger mismatches, 0 orphans, 0 batches missing an opening entry |
| Concurrency (`OUT 60` twice from 100) | One 201, one 409, balance 40, ledger consistent |
| Main `kureban` database | Untouched: 0 domain rows, 1 migration recorded |
| `docker build` / full Compose run | **Not verified** — container registry still returns 403 here |

### Stage 3 (2026-12-03) — configuration modules

| Check | Result |
| --- | --- |
| `npm run build` | **Passed** (exit 0) |
| Unit tests (`npm test`) | **4 suites / 23 tests passed** (8 new composition-limit tests) |
| E2E tests (`npm run test:e2e`, isolated `kureban_stage3_test`) | **3 suites / 25 tests passed** (Stage 1 + Stage 2 18 unchanged, 7 new Stage 3) |
| Fresh-database migrations | **Passed** — 0000, 0001, 0002 applied; GG25 seeded with **0** composition limits |
| Migration up → revert → up on existing schema | **Passed** — revert left exactly the Stage 2 tables |
| Database constraints (direct SQL) | **Passed** — duplicate grade code, `min > max`, all-NULL limit, unknown-grade FK, zero capacity and missing parameter value are all rejected by PostgreSQL |
| Scoped parameter uniqueness | Duplicate global code 409; same code per grade accepted; scope cleared with `null` |
| Grade detail after limit deletion | The deleted element is **absent** (unconfigured), not reported as zero |
| Swagger | All 10 Stage 3 paths documented; `/api/grades` GET+POST, `/api/grades/{id}` GET+PATCH+DELETE |
| `docker build` (runtime target) | **Passed** (exit 0) |
| `docker build --target development` | **Passed** (exit 0) |
| Main `kureban` database | Untouched by this stage's verification (all runs used `_test` databases) |
| Live API audit (`kureban_stage3_audit_test`) | **Passed** — 110+ assertions, 0 server errors; invalid bodies, explicit `null`, invalid UUIDs, unknown IDs, duplicates, pagination, search, filters and deactivations behave as specified |
| Concurrency (8-way duplicate races, racing limit PATCHes) | **Passed** — 1 success + 7×409 per race, 0×500; 0 invalid composition-limit rows after 10 racing pairs |
| Inactive references | **Verified** — deactivated grade/furnace/element still usable for configuration writes; only grade/furnace documented |
| Docker container startup | **Passed** — runtime and development images both start on the isolated DB; health 200, `/api/grades` 200, `/api/docs-json` 200 |
| Production migration CLI (`migration:show` in image) | **Passed** — all three migrations listed as executed |
| Stage 3 independent audit verdict | **APPROVED_WITH_NON_BLOCKING_ISSUES** (P3/INFO only) |

### Stage 3.2 (2026-12-03) — audit remediation

| Check | Result |
| --- | --- |
| `npm run build` | **Passed** (exit 0) |
| Unit tests (`npm test`) | **4 suites / 23 tests passed** |
| E2E tests (`npm run test:e2e`, isolated `kureban_stage3_2_test`) | **3 suites / 26 tests passed** (1 new PATCH suite + extended constraint/Swagger tests) |
| Migration 0003 up (fresh schema) | **Passed** — constraint present, existing rows valid |
| Migration 0003 revert | **Passed** — only the new constraint removed |
| Migration 0003 re-run | **Passed** — constraint restored, GG25 still exactly one row |
| Direct SQL: lower-case / mixed-case parameter code | **Rejected** by `ck_calculation_parameters_code_upper` |
| Direct SQL: upper-case parameter code | **Accepted** |
| Swagger `/api/docs-json` | **Partially verified** — schema references, envelope/`items`/`meta` names and 400/404/409 responses were asserted on all Stage 3 operations, but live payload conformance and reference resolution were not checked at that time (Stage 3.3 found NEW-01/NEW-02; fixed in Stage 3.4) |
| Docker runtime build | **Passed** (exit 0) |
| Docker development build | **Passed** (exit 0) |
| Main `kureban` database | Inspected only; not migrated or modified |
| Stage 4 | **Not started** |

### Stage 3.3 (2026-12-03) — independent audit of the Stage 3.2 remediation

| Check | Result |
| --- | --- |
| `npm run build` | **Passed** (exit 0) |
| Unit tests (`npm test`) | **4 suites / 23 tests passed** |
| E2E tests (`npm run test:e2e`, isolated `kureban_stage3_3_audit_test`) | **3 suites / 26 tests passed** |
| Fresh migrations 0000→0003 | **Passed** — 11 tables, GG25 present once, no invented limits |
| Migration 0003 up/revert/up | **Passed** — revert removes only the CHECK; uniqueness index and data retained |
| Direct SQL: lower/mixed case rejected, upper case accepted | **Passed** |
| Live API vs `/api/docs-json` | **50 of 52 assertions pass** — 2 contract defects (dangling `ApiErrorDetailDto` `$ref`; element-limit list documented as `{ items }` but returned as an array) |
| Independent PATCH + direct-SQL row checks (I-06) | **24 of 24 assertions pass**, including rejected PATCH leaving the row byte-identical |
| Docker runtime / development builds | **Passed** (exit 0) |
| Runtime container startup on the isolated DB | **Passed** — healthy after 3 s, health `database: up`, `/api/grades` 200, `/api/docs-json` 200 |
| Main `kureban` database | Unchanged (1 migration, 6 tables) |
| Final decision | **APPROVED_WITH_NON_BLOCKING_ISSUES** — F-02/F-03/I-01/I-06 resolved, F-01 partially resolved |
| Stage 4 | **Not started** |

### Stage 3.4 (2026-12-04) — Swagger contract fixes

| Check | Result |
| --- | --- |
| `npm run build` | **Passed** (exit 0) |
| Unit tests (`npm test`) | **4 suites / 23 tests passed** |
| E2E tests (`npm run test:e2e`, isolated `kureban_stage3_4_audit_test`) | **3 suites / 27 tests passed** (26 previous + 1 new contract-conformance test) |
| Fresh migrations 0000→0003 | **Passed** on a newly created isolated database |
| `/api/docs-json`: every `$ref` resolves | **Passed** — 0 unresolved references; `ApiErrorDetailDto` and `ApiErrorBodyDto` registered |
| Element-limit list contract vs live response | **Passed** — `data` is an array in both the schema and the payload |
| Live API vs documented payloads (built API and runtime container) | **38 of 38 assertions pass** on each |
| Negative check: list documented as an object | **Test fails as intended** (contract drift is detected) |
| Docker runtime / development builds | **Passed** (exit 0) |
| Runtime container startup on the isolated DB | **Passed** — health `database: up`, `/api/grades` 200, `/api/docs-json` 200, 38/38 probe assertions |
| Main `kureban` database | Unchanged (1 migration, 6 tables) |
| Final decision | **APPROVED_WITH_NON_BLOCKING_ISSUES** — NEW-01/NEW-02 resolved; only INFO observations remain |
| Stage 4 | **Not started** |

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
- Stage 2.1 regressions: batch listing with status filter, search and pagination (B1); explicit
  `null` rejection in category/material/batch PATCH (B2); 80-character batch number and opening
  reference (B3); adjustment policy across all four batch statuses (B4); backdated, current and
  future transaction timestamps (B5).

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
| 3 | GG25 grade, chemical elements, furnaces and calculation parameters | Complete — approved with non-blocking issues by the Stage 3.1 audit (2026-12-03), Stage 3.2 remediation, and the Stage 3.3 independent audit; the two Swagger contract defects were fixed and verified in Stage 3.4 (2026-12-04); ready to be marked complete |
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
11. **Response schemas in Swagger are generic *for the Stage 2 endpoints*.** Request DTOs are fully
    documented, but the success response bodies of the Stage 2 modules (raw materials, batches,
    chemical analyses, inventory) are not annotated with response DTO classes. This issue does
    **not** describe the Stage 3 responses: those have documented concrete schemas since Stage 3.2
    (F-01) and had their two contract defects corrected in Stage 3.4 (NEW-01/NEW-02).
12. **Migrations are not automatic in Docker.** The Compose command must be run explicitly after
    schema changes.
13. **Offset pagination only** — no cursor pagination; deep pages scan/skip rows.
14. **No concurrency test for status changes racing with consumption**; the balance itself is
    covered by the parallel OUT test.
15. **`DATABASE_SSL=true` accepts self-signed certificates** (`rejectUnauthorized: false`).
16. **No rate limiting, request IDs or structured logging.**
17. **Stage 3 deletions are API-level only.** Grades, elements, furnaces and parameters are
    deactivated, but direct SQL could still delete them; composition-limit rows *are* deletable through
    the API by design.
18. **Inactive furnaces can still be referenced by a calculation parameter.** The "not available for
    future melting orders" rule belongs to the future melting-order stage.
19. **Scoped uniqueness relies on a `COALESCE` sentinel UUID** in an expression index because
    PostgreSQL treats `NULL`s as distinct in unique indexes. It is a convention, not a semantic
    constraint, and it cannot be expressed on the entity with TypeORM's `@Index`.
20. **`GET /api/grades` omits composition limits** (the detail route returns them) to avoid a
    one-to-many join under `take`, which can truncate related rows; limit lists are unpaginated.
21. **Parameters accept a free-form numeric value with an optional unit.** Units, ranges and the set of
    real parameters are not modelled; inactive grades may still receive new limits/parameters.
22. **~~Stage 3 Swagger success responses are generic objects/arrays and no 4xx response is
documented.~~ Resolved in Stage 3.2 (F-01).** Every Stage 3 operation now documents a concrete
success schema (envelope, `items`/`meta`, delete payload) and its 400/404/409 responses. The
request DTOs are unchanged.
23. **~~`calculation_parameters.code` has no upper-case/format CHECK.~~ Resolved in Stage 3.2
(F-02).** Migration 0003 adds `ck_calculation_parameters_code_upper`; the API already normalises
codes, so no API behaviour changed.
24. **Deactivated chemical elements can still receive composition limits** (verified). Inactive grades
    and furnaces are documented; **Stage 3.2 recorded the element case as an unresolved foundry
    decision** — see the **Pending decisions** subsection at the end of this section, last bullet,
    "May a deactivated (inactive) chemical element still receive new grade composition limits?".
    Behaviour was not changed.
25. **~~The element-limit list is documented as `{ items }` but returns an array.~~ Resolved in
    Stage 3.4 (Stage 3.3 audit NEW-02, P3).** `GET /api/grades/{gradeId}/element-limits` returns
    `data: [ ... ]`, and `GradeElementLimitListEnvelopeDto.data` now documents an array of
    `GradeElementLimitResponseDto`; the obsolete `{ items }` wrapper class was removed. No pagination
    was added and the endpoint behaviour is unchanged (known issue 20).
26. **~~The generated OpenAPI document contains an unresolvable `$ref`.~~ Resolved in Stage 3.4
    (Stage 3.3 audit NEW-01, P2).** `ApiErrorResponseDto.error` is now a real `ApiErrorBodyDto`
    schema whose `details` property uses `type: () => ApiErrorDetailDto, isArray: true`, so
    `ApiErrorDetailDto` is registered and every reference in `/api/docs-json` resolves. The
    exception filter and the error payload were not changed.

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
- **May a deactivated (inactive) chemical element still receive new grade composition limits?**
  Verified current behaviour: yes, a limit can be created for an inactive element (HTTP 201), just
  as inactive grades/furnaces can still be referenced. This is recorded by the Stage 3.1 audit
  (I-01) and Stage 3.2 and needs a foundry decision; no validation rule was added.
- Do reports need approved-only vs total inventory as separate endpoints in later stages?

## Stage 4 — Foundry operations · 2027-01-01

**PARTIALLY_COMPLETED**. Review checkpoint. Prior stage entries above describe their original releases.

- 4.0 Baseline and gap review. Existing 23 unit and 27 HTTP checks passed.
- 4.1 Added migration 1764550000004-Operations, versioned policy, QC, standards, targets and equipment. Tested up/down/up on disposable PostgreSQL 16 and repeated rollback/reapply after integration.
- 4.2 Products, devices, single active trips, locked sequences, melt states and ordered history.
- 4.3 Decimal mass and element balance, approved recipe search, fresh readings, correction, reservation and consumption. Charge and correction share the planner. No production coefficients seeded.
- 4.4 Device input contracts, XLSX preview/confirm, weight records, approval, override, audit, notifications, archive and reports. Business endpoints now require bearer credentials. See KUREBAN_ADMIN_TOKEN in .env.example.
- 4.5 Combined verification passed Nest build, 40 unit and 29 HTTP tests. Development and runtime Docker targets built using an offline npm cache with a temporary build input. Six runtime HTTP probes passed. Default online builds failed. Intermediate stages were verified in groups.
- Physical equipment, plant-approved models, policy and external providers remain blocked. Additional software gaps and acceptance limits are itemized in [the implementation report](KUREBAN_BACKEND_IMPLEMENTATION_REPORT.md). No production migration or frontend changes. Development paused for owner review.

## Stage 5 — Plant controls and recalculation

Implemented automatic revalidation and recalculation, configurable material pools and rules, actual balances, laboratory samples, target adoption, trip inspections, role-based notification receipts, independent approvals, expiring credentials, additional roles and filtered quality reports. Added migration 1764550000005-PlantControls. Passed 44 unit tests, 30 HTTP tests, migration up/down/up and six offline-built container probes. Direct quantometer connection was excluded. Plant acceptance, vendor protocols and approved configuration remain open. See [Stage 5 report](KUREBAN_BACKEND_IMPLEMENTATION_REPORT.md) and [document alignment](docs/EDE-FOUNDRY-AI-01.md).
