# Stage 2 Audit — Raw Materials and Inventory

- **Audit date:** 2026-12-03
- **Scope:** Stage 2 implementation (raw materials, categories, batches, chemical analyses, inventory ledger), API behaviour, database schema, migrations, automated tests, Swagger, concurrency.
- **Method:** full static review of the Stage 2 source, build/unit/e2e execution, a separate API instance against an isolated `kureban_test` database with 73 live API assertions, SQL integrity queries, and a migration up/down round-trip.
- **Out of scope:** Stage 3, metallurgical calculations, authentication, UI, load/performance testing, Docker image rebuild.

No application source file was modified during this audit. The project's main `kureban` database was not written to (verified: all five domain tables still have 0 rows and migration `1764550000000` is recorded).

**Environment note:** at the start of the audit the Compose stack was stopped. It was started for testing using `POSTGRES_PORT=5433` because host port 5432 is occupied by an unrelated PostgreSQL container on this machine; this changed only runtime environment variables, not project files. A throw-away `kureban_test` database was created, migrated and dropped at the end. Connection settings in commands below use `<db-password>` as a placeholder rather than the real value.

---

## A. Executive Summary

**Result at audit time: READY_AFTER_MINOR_FIXES.**

**Resolution (2026-12-03, Stage 2.1): all findings B1–B5 are fixed and verified. The current verdict is READY_FOR_APPROVAL.** See section J for the per-finding resolution status and [`STAGE_2_1_FIXES.md`](./STAGE_2_1_FIXES.md) for the change set.

The Stage 2 domain is substantially complete and the core accounting logic is correct. Batch creation with an opening ledger entry, IN/OUT/ADJUSTMENT movements, negative-stock rejection, approval gating, row-level locking under concurrency, append-only history, balance/ledger consistency, decimal handling and grouped summary all passed live tests. The schema matches the documented design (foreign keys, unique constraints, CHECK constraints, numeric precision, indexes) and the migration applies and reverts cleanly.

However, the audit found **one P1 functional defect and three P2 defects**, plus one documentation/code policy mismatch:

| ID | Severity | Finding | Effect |
| --- | --- | --- | --- |
| B1 | **P1** | `GET /api/materials/:materialId/batches` always returns 500 | There is no working way to list batches of a material (no global batch list route exists) |
| B2 | **P2** | `null` for required fields in PATCH returns 500 instead of 400 | Category/material `name`, batch `status`, `batchNumber`, `receivedAt` produce database constraint errors |
| B3 | **P2** | Batch numbers of 65–80 characters return 500 | `batch_number` allows 80 chars but the opening ledger `reference_code` is `varchar(64)`; the whole batch creation rolls back |
| B4 | **P2** | Positive `ADJUSTMENT` is rejected on non-`APPROVED` batches (409) | Contradicts documented rule 11 (`IN` and positive `ADJUSTMENT` allowed in any status) |
| B5 | P3 | Future `occurredAt` values are accepted | No date guard; affects history ordering and reporting windows |
| B6 | P3 | Swagger success responses are untyped | Request DTOs are documented; response bodies are a generic object |

The project's own test suite does **not** cover B1, B2 or B3, which is why it passes 13/13 while a primary listing endpoint is broken. Automated results: build ✅, unit 15/15 ✅, e2e 13/13 ✅, migration up/down ✅, 73 live API checks with 66 pass / 7 fail (the 7 failures map to B1–B5).

Stage 2 should not be approved until B1 is fixed; B2–B4 are small, contained fixes that should ship in the same pass. No architectural change is required.

---

## B. Implemented Features

Verified in code and, where noted, by live execution:

1. **Material categories** — create, list (search/active filter/pagination), retrieve, update, deactivate (no hard delete); unique upper-case code enforced by API validation and a DB CHECK.
2. **Raw materials** — create, list (active/category/search filters), retrieve, update, deactivate; unique code; category must exist and be active for writes; batch creation rejected for inactive materials.
3. **Material batches** — create for an existing active material; per-material unique batch number; optional supplier/notes; status defaulting to `NO_VALID_INFORMATION`; retrieval; metadata/status PATCH; `initialQuantityKg` immutable through the API.
4. **Opening inventory** — a batch created with `initialQuantityKg > 0` writes an `IN` ledger row in the same DB transaction, with the batch number as reference; zero quantity creates no ledger row (empty ledger sums to zero).
5. **Chemical analyses** — append-only inserts per batch; free-form 1–3 letter element symbols normalised to upper case (no fixed element list); percentage 0–100 with 4 decimals; explicit `validityStatus`; source enum; history listing with filters; retrieval by ID.
6. **Inventory ledger** — `IN`/`OUT`/`ADJUSTMENT`; signed handling; zero and sign validation; balance updated under `pessimistic_write` in the same transaction; negative balance rejected; append-only (no PATCH/DELETE routes).
7. **Inventory queries** — per-batch balance with `ledgerQuantityKg` and `consistent`; paginated history with type/date filters; grouped summary per material and status, including materials with no batches.
8. **Persistence and migrations** — explicit TypeORM migration with all tables, FKs, uniques, CHECKs and indexes; `synchronize: false` everywhere; migration run/revert scripts for source and compiled builds.
9. **API contract** — global `/api` prefix, success/error envelopes, validation pipe (whitelist + forbid unknown), UUID path validation, Swagger UI and document.

---

## C. Missing or Incomplete Features

| Item | Status | Notes |
| --- | --- | --- |
| List batches of a material | **Broken (P1)** | Route exists and is documented but always returns 500 (B1). |
| Batch update validation for `null` | **Incomplete** | `null` bypasses validation and reaches the database (B2). |
| Batch number length consistency | **Incomplete** | DTO/schema allow 80; opening ledger reference allows only 64 (B3). |
| Positive adjustment on non-approved stock | **Inconsistent** | Documented as allowed; code blocks every ADJUSTMENT (B4). |
| Future-dated movements | **Undefined policy** | Accepted (B5); document or reject. |
| Batch deletion/archival | Not implemented (by design) | Documented as permanent history. |
| Status transition workflow/history | Not implemented (by design) | Any status may follow any status; listed as a pending decision in `PROJECT_PROGRESS.md`. |
| Authentication/authorization | Not implemented (by design) | Stage 2 scope excludes auth. |
| Automatic migration on container start | Not implemented (by design) | Operational risk: `docker compose up` alone leaves domain routes failing with 500 if migrations were never run. |
| Typed Swagger responses | Incomplete | Request DTOs documented; response schemas are `object` (B6). |
| Test coverage for batch listing / null input / long batch numbers | Missing | The e2e suite has no cases for the three defects. |

---

## D. Automated Test Results

All commands were actually executed on this machine.

| Check | Command | Result |
| --- | --- | --- |
| TypeScript build | `npm run build` | **PASS** — exit 0 |
| Unit tests | `npm test` | **PASS** — 3 suites / 15 tests |
| E2E tests | `npm run test:e2e` (isolated `kureban_test`, PostgreSQL 16) | **PASS** — 2 suites / 13 tests |
| Migration run (fresh DB) | `npm run migration:run` | **PASS** — exit 0, migration recorded |
| Migration status | `npm run typeorm -- migration:show -d src/database/data-source.ts` | `[X] 1 InitialMaterialsInventorySchema1764550000000` |
| Migration up/down | run then `npm run migration:revert` on a scratch DB | **PASS** — 6 tables after `up`; only `migrations` after `down`; scratch DB dropped |
| Database connection | `GET /api/health` | **200**, `database: "up"` |
| Database unavailable | stop DB, `GET /api/health`, restart | **503** `DATABASE_UNAVAILABLE`, then **200** after recovery |
| Swagger UI | `GET /api/docs` | **200** |
| OpenAPI document | `GET /api/docs-json` | **200**, all 12 Stage 2 paths present |
| Docker image build | not run | Existing `kur-api` image was used; registry access (403) remains unverified in this environment |

Notes:
- E2E was run against a dedicated database created for the audit; it refuses non-`*_test` names and truncates its tables. The database was dropped afterwards.
- The build used a locally installed Node 24 toolchain; the container image is Node 22, consistent with earlier stages.

---

## E. API Functional Test Results

A separate API instance was started from the compiled build against `kureban_test`, and 73 assertions were executed with `fetch` (unique data per run). **66 PASS / 7 FAIL.** The failures are exactly B1–B5 (B2 produces three separate 500s).

### E.1 Raw materials and categories

| # | Endpoint | Method | Input (example) | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/material-categories` | POST | `{"name":"Audit Cat","code":"aud-xxxx"}` | 201, code upper-cased | 201, `AUD-XXXX` | PASS |
| 2 | `/materials` | POST | `{"name":"Audit Scrap","code":"rm-xxxx","categoryId":"..."}` | 201 | 201 | PASS |
| 3 | `/materials/:id` | GET | — | 200 | 200 | PASS |
| 4 | `/materials?page=1&limit=10` | GET | — | 200, `items` + `meta` | 200 | PASS |
| 5 | `/materials/:id` | PATCH | `{"name":"Audit Scrap Updated"}` | 200 | 200 | PASS |
| 6 | `/materials` | POST | duplicate code | 409 `RAW_MATERIAL_CODE_TAKEN` | 409 | PASS |
| 7 | `/materials` | POST | `code:"has space"` | 400 | 400 | PASS |
| 8 | `/materials` | POST | unknown `categoryId` | 404 | 404 | PASS |
| 9 | `/materials/:id` | DELETE | — | 200, `isActive:false` | 200, false | PASS |
| 10 | `/materials/:id` | GET | after deactivation | 200, still retrievable | 200, false | PASS |
| 11 | `/materials/:id` | DELETE | repeated | 200 (idempotent) | 200 | PASS |
| 12 | `/materials/:id/batches` | POST | batch for inactive material | 409 `RAW_MATERIAL_INACTIVE` | 409 | PASS |
| 13 | `/materials?isActive=false` | GET | — | deactivated material present | present | PASS |
| 14 | `/materials/:id` | PATCH | `{"name":null}` | 400 | **500** | **FAIL (B2)** |
| 15 | `/materials` | POST | `{"foo":1}` extra property | 400 | 400 | PASS |
| 16 | `/materials/not-a-uuid` | GET | — | 400 | 400 | PASS |
| 17 | `/materials?page=0` / `?limit=101` | GET | — | 400 | 400 | PASS |
| 18 | `/material-categories/:id` | PATCH | `{"name":null}` | 400 | **500** | **FAIL (B2)** |

### E.2 Batches

| # | Endpoint | Method | Input (example) | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/materials/:id/batches` | POST | `{"batchNumber":"B-1","initialQuantityKg":100,"receivedAt":"2026-11-30"}` | 201; `currentQuantityKg=100`; default status `NO_VALID_INFORMATION` | 201, as expected | PASS |
| 2 | `/batches/:id` | GET | — | 200 | 200 | PASS |
| 3 | `/materials/:id/batches` | GET | no filter | 200, paginated list | **500 `INTERNAL_ERROR`** | **FAIL (B1)** |
| 4 | `/materials/:id/batches` | POST | second batch `initialQuantityKg:0` | 201, current 0 | 201 | PASS |
| 5 | `/materials/:id/batches` | POST | duplicate number, same material | 409 `BATCH_NUMBER_TAKEN` | 409 | PASS |
| 6 | `/materials/:otherId/batches` | POST | same number, other material | 201 (unique per material) | 201 | PASS |
| 7 | `/materials/<unknown>/batches` | POST | — | 404 | 404 | PASS |
| 8 | `/materials/:id/batches` | POST | `receivedAt:"2026-02-31"` | 400 | 400 | PASS |
| 9 | `/materials/:id/batches` | POST | 80-character `batchNumber` | 201 (DTO and column allow 80) | **500** (`value too long for varchar(64)`) | **FAIL (B3)** |
| 10 | `/batches/:id` | PATCH | `{"initialQuantityKg":50}` | 400 `IMMUTABLE_QUANTITY` | 400 (covered by project e2e) | PASS |
| 11 | `/batches/:id` | PATCH | `{"status":null}` | 400 | **500** | **FAIL (B2)** |

### E.3 Chemical analyses

| # | Endpoint | Method | Input (example) | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/batches/:id/analyses` | POST | `{"elementSymbol":"c","percentage":3.4,...}` | 201, symbol normalised to `C` | 201, `C` | PASS |
| 2 | `/batches/:id/analyses` | POST | `Si 2.1234` | 201 | 201 | PASS |
| 3 | `/batches/:id/analyses` | POST | `Mn 0.65`, source `SUPPLIER_CERTIFICATE`, validity `PENDING` | 201 | 201 | PASS |
| 4 | `/batches/:id/analyses` | GET | — | 200, 3 records | 200, 3 | PASS |
| 5 | `/batches/:id/analyses` | GET | check element `P` | `P` absent (not zero-filled) | absent | PASS |
| 6 | `/batches/:id/analyses` | POST | second `C` record | 201, history preserved | 201; filter returns 2 `C` records | PASS |
| 7 | `/batches/:id/analyses` | POST | `percentage:101` | 400 | 400 | PASS |
| 8 | `/batches/:id/analyses` | POST | `percentage:-0.1` | 400 | 400 | PASS |
| 9 | `/batches/:id/analyses` | POST | `percentage:0.12345` | 400 | 400 | PASS |
| 10 | `/batches/:id/analyses` | POST | missing `validityStatus` | 400 | 400 | PASS |
| 11 | `/batches/:id/analyses` | POST | `elementSymbol:"SI2"` | 400 | 400 | PASS |
| 12 | `/batches/<unknown>/analyses` | POST | — | 404 | 404 | PASS |
| 13 | `/analyses/:id` | GET | — | 200 | 200 | PASS |

### E.4 Inventory workflow (requested scenario)

| Step | Endpoint | Method | Input | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/materials/:id/batches` | POST | opening `100` kg | 201, balance 100, opening `IN` row | 201, 100, `consistent:true` | PASS |
| 2 | `/batches/:id/inventory-transactions` | POST | `IN 50` | 201 | 201 | PASS |
| 3 | `/batches/:id/inventory` | GET | — | 150 kg, ledger 150, consistent | 150 / 150 / true | PASS |
| 4 | `/batches/:id/inventory-transactions` | POST | `OUT 1` while `NO_VALID_INFORMATION` | 409 `BATCH_NOT_APPROVED` | 409 | PASS |
| 5 | `/batches/:id` | PATCH | `{"status":"APPROVED"}` | 200 | 200 | PASS |
| 6 | `/batches/:id/inventory-transactions` | POST | `OUT 30` | 201 | 201 | PASS |
| 7 | `/batches/:id/inventory` | GET | — | 120 kg | 120 | PASS |
| 8 | `/batches/:id/inventory-transactions` | POST | `ADJUSTMENT -10` | 201 | 201 | PASS |
| 9 | `/batches/:id/inventory` | GET | — | 110 kg | 110 | PASS |
| 10 | `/batches/:id/inventory-transactions` | POST | `OUT 120` | 409 `INSUFFICIENT_INVENTORY` | 409 | PASS |
| 11 | `/batches/:id/inventory` | GET | after rejection | 110 kg, unchanged, consistent | 110, true | PASS |
| 12 | `/batches/:id/inventory-transactions` | POST | `OUT 0` / `ADJUSTMENT 0` | 400 `INVALID_QUANTITY` (both) | 400 / 400 | PASS |
| 13 | `/materials/:id/batches` | POST | batch `10.125` kg, status `APPROVED` | 201 | 201 | PASS |
| 14 | `/batches/:id/inventory-transactions` | POST | `OUT 0.125` | 201 | 201 | PASS |
| 15 | `/batches/:id/inventory` | GET | — | 10 kg exactly | 10 | PASS |

Note: approval gating means an OUT/negative adjustment cannot be posted on a newly created batch until its status is set to `APPROVED`; this is documented behaviour and was required to continue the scenario.

### E.5 History, consistency and summary

| # | Endpoint | Method | Check | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/batches/:id/inventory-transactions` | GET | record count | 4 (opening, IN, OUT, ADJ) | 4 | PASS |
| 2 | `/batches/:id/inventory-transactions` | GET | ordering | newest first | newest first | PASS |
| 3 | `/batches/:id/inventory-transactions` | GET | failed OUT not recorded | 4 rows, no overspend row | 4, absent | PASS |
| 4 | `/batches/:id/inventory-transactions?type=ADJUSTMENT` | GET | filter | 1 row | 1 | PASS |
| 5 | `/batches/:id/inventory-transactions/:txId` | PATCH / DELETE | no mutation routes | 404 | 404 / 404 | PASS |
| 6 | `/batches/:zeroId/inventory` | GET | zero-quantity batch | 0 / 0 / consistent | 0 / 0 / true | PASS |
| 7 | `/inventory/summary` | GET | grouping | material present, 3 batches, 120 kg | as expected | PASS |
| 8 | `/batches/:id/inventory-transactions` | POST | two concurrent `OUT 60` from 100 | one 201, one 409, balance 40 | 201/409, balance 40 | PASS |
| 9 | `/batches/:id/inventory-transactions` | POST | `occurredAt:"2030-01-01T00:00:00Z"` | unspecified | **201 accepted** | **FAIL (B5 policy)** |
| 10 | `/batches/<quarantine>/inventory-transactions` | POST | `ADJUSTMENT +1` on `QUARANTINE` | 201 per documented rule 11 | **409 `BATCH_NOT_APPROVED`** | **FAIL (B4)** |

### E.6 Envelope, errors and Swagger

| Check | Expected | Actual | Result |
| --- | --- | --- | --- |
| Success envelope | `{success:true,data:...}` | consistent on all successful calls | PASS |
| Error envelope | `{success:false,error:{statusCode,code,message},timestamp,path}` | consistent, including validation details | PASS |
| Unknown route | 404 envelope | 404 | PASS (project e2e) |
| OpenAPI paths | all 12 Stage 2 paths | all present | PASS |
| Ledger methods in Swagger | GET/POST only | `get,post` | PASS |
| Request DTO schemas | referenced for POSTs | `CreateRawMaterialDto`, `CreateBatchDto`, `CreateInventoryTransactionDto`, etc. | PASS |
| Response schemas | typed per endpoint | generic `{type:"object"}` | **FAIL (B6, documentation)** |

---

## F. Database Review

### Entities and relationships

- `material_categories` 1 → N `raw_materials` (category required).
- `raw_materials` 1 → N `material_batches`.
- `material_batches` 1 → N `chemical_analyses` and 1 → N `inventory_transactions`.

All FKs are `ON DELETE RESTRICT`; no orphan rows were found.

### Constraints verified in the live schema

| Table | Constraints |
| --- | --- |
| `material_categories` | PK; `UNIQUE(code)`; `CHECK(code = upper(code))` |
| `raw_materials` | PK; `UNIQUE(code)`; upper-case CHECK; FK `category_id` → categories (RESTRICT) |
| `material_batches` | PK; `UNIQUE(material_id, batch_number)`; `initial_quantity_kg >= 0`; `current_quantity_kg >= 0`; status IN (4 values); FK material (RESTRICT) |
| `chemical_analyses` | PK; element symbol regex `^[A-Z]{1,3}$`; percentage 0–100; source IN (4 values); validity IN (3 values); FK batch (RESTRICT) |
| `inventory_transactions` | PK; type IN (IN/OUT/ADJUSTMENT); quantity CHECK (`IN>0 OR OUT>0 OR ADJUSTMENT<>0`); FK batch (RESTRICT) |

### Column types and nullability

- `initial_quantity_kg`, `current_quantity_kg`, `quantity_kg`: `numeric(14,3)` — fixed-point, as required.
- `percentage`: `numeric(8,4)`.
- Required columns are NOT NULL as documented; only descriptions, notes, supplier name and `reference_code` are nullable.
- `received_at` / `analysis_date`: `date`; `occurred_at`: `timestamptz`.
- Indexes present: `raw_materials(category_id)`, `material_batches(material_id)`, `material_batches(status)`, `chemical_analyses(batch_id, element_symbol)`, `chemical_analyses(batch_id, analysis_date)`, `inventory_transactions(batch_id, occurred_at)`, plus unique indexes.

### Migrations

- Single explicit migration creates all five tables in dependency order with constraints and indexes.
- `synchronize: false` is set in `src/database/database-options.ts` (line 30); no implicit schema changes are possible.
- Verified on a scratch database: `up` created 6 tables (5 domain + `migrations`); `down` removed the five domain tables, leaving only `migrations`; the scratch database was then dropped.
- Operational gap: Compose does not run migrations at startup. `GET /api/health` only executes `SELECT 1`, so a container with an empty schema reports healthy while every domain route returns 500. This audit did not reproduce that state because the schema was already applied, but the design risk remains (documented in `PROJECT_REVIEW_REPORT.md`).

### Concurrency

`InventoryService.record` opens a transaction, loads the batch with `pessimistic_write`, computes the next balance, inserts the ledger row and updates the batch inside the same transaction. Live test: two concurrent `OUT 60` requests against a 100 kg batch produced exactly one 201 and one 409, with a final balance of 40 and a consistent ledger. No lost update was observed.

### Data integrity queries (on the audit database, 24 batches / 774 kg at check time)

| Query | Result |
| --- | --- |
| Negative balances | 0 |
| Batches whose balance ≠ signed ledger sum | 0 |
| Orphan analyses | 0 |
| Orphan transactions | 0 |
| Batches with initial > 0 but no opening entry | 0 |
| Duplicate element/date rows (allowed, informational) | 0 |

---

## G. Bugs and Risks

### B1 — P1: batch listing always fails

- **Where:** `src/modules/batches/batches.service.ts:126-127`
- **Code:** `.orderBy('batch.received_at','DESC').addOrderBy('batch.batch_number','ASC')` on a joined query builder.
- **Evidence:** `GET /api/materials/<id>/batches` → 500 `INTERNAL_ERROR` on every attempt (no filter, status filter, search). Container log: `TypeError: Cannot read properties of undefined (reading 'databaseName')` at `SelectQueryBuilder.createOrderByCombinedWithSelectExpression`.
- **Cause:** TypeORM expects entity property paths (`batch.receivedAt`, `batch.batchNumber`) in `orderBy` when a join is present; raw column names yield undefined column metadata.
- **Impact:** no endpoint can list batches; `GET /api/batches` does not exist by design, so batch discovery is impossible through the API.
- **Test gap:** the e2e suite never calls this route.

### B2 — P2: `null` in PATCH reaches the database

- **Where:** `material-categories.service.ts:95`, `materials.service.ts:105`, `batches.service.ts:166-171`.
- **Evidence:** `PATCH` with `{"name":null}` (category/material) and `{"status":null}` (batch) → 500. Logs: `null value in column "name"... violates not-null constraint`, `null value in column "status"...`.
- **Cause:** `PartialType` + `@IsOptional()` skip validation for `null`, and services accept values with `!== undefined`.
- **Impact:** client input errors surface as 500 instead of 400; affects `name`, `code`, `isActive` for categories/materials and `batchNumber`, `status`, `receivedAt` for batches.

### B3 — P2: long batch numbers break creation

- **Where:** `batches.service.ts:97` (`referenceCode: batch.batchNumber`) vs migration `inventory_transactions.reference_code varchar(64)`; `material_batches.batch_number varchar(80)`.
- **Evidence:** 80-character batch number → 500 `value too long for type character varying(64)`; entire transaction rolls back.
- **Impact:** valid input according to the DTO and schema cannot be stored.

### B4 — P2: adjustment policy differs from documentation

- **Where:** `inventory.service.ts:112-120`.
- **Evidence:** `ADJUSTMENT +1` on a `QUARANTINE` batch → 409 `BATCH_NOT_APPROVED`; `IN +10` on the same batch → 201.
- **Documented rule:** `PROJECT_PROGRESS.md` §10 rule 11 allows `IN` and positive `ADJUSTMENT` in any status.
- **Impact:** either the docs or the code is wrong; operators cannot correct quarantine stock upward.

### B5 — P3: future transaction dates

- **Evidence:** `occurredAt: "2030-01-01T00:00:00.000Z"` → 201.
- **Impact:** history ordering and reporting ranges can include implausible future events. Product decision required.

### B6 — P3: untyped Swagger responses

- **Evidence:** `/api/docs-json` responses for POSTs are `{"type":"object"}`; only request DTOs are schemas.
- **Impact:** generated clients cannot rely on response types; documentation quality only, no runtime effect.

### Risk R1 — operational: migrations are manual

Compose starts the API without applying migrations, and health checks only the connection. A fresh volume therefore looks healthy while all domain endpoints 500. Recommend an entrypoint/migrate service and a readiness check that verifies the `migrations` table and pending migrations.

### Risk R2 — regressions undetected

The e2e suite passes while B1–B3 are broken. Add coverage for listing batches, `null` PATCH values and boundary-length batch numbers.

---

## H. Recommended Fixes

Minimum changes; none were applied during this audit.

1. **B1 (required before approval):** change the two ordering calls to entity properties:
   `.orderBy('batch.receivedAt','DESC').addOrderBy('batch.batchNumber','ASC')`, and add an e2e test for `GET /api/materials/:id/batches` with and without filters.
2. **B2:** reject `null` for non-nullable PATCH fields. Either add an `IsOptionalButNotNull` decorator (so `@IsString`/`@IsEnum` reject `null`) or guard in the services (`if (dto.name === null) throw new BadRequestException(...)`). Cover category, material and batch PATCH in e2e.
3. **B3:** align the lengths. Preferred: new migration widening `inventory_transactions.reference_code` to `varchar(80)` (matches `batch_number`); alternatively cap `batchNumber` at 64. Add a boundary test at the maximum length.
4. **B4:** decide the policy. If `PROJECT_PROGRESS.md` is authoritative, gate only `OUT` and negative `ADJUSTMENT`:
   ```ts
   const isConsumption =
     dto.type === InventoryTransactionType.OUT ||
     (dto.type === InventoryTransactionType.ADJUSTMENT && dto.quantityKg < 0);
   ```
   Otherwise update rule 11 and keep the current behaviour. Add a test for the chosen rule.
5. **B5:** define a date policy. If future dates are invalid, add a validator (e.g. not later than today + a small tolerance) on `occurredAt`; otherwise document the acceptance explicitly.
6. **B6:** annotate success responses with response DTO classes (`@ApiOkResponse`/`@ApiCreatedResponse`) when convenient; not required for Stage 2 correctness.
7. **R1:** add a migration step to container startup (entrypoint or a `migrate` Compose service) and extend readiness to detect a missing/pending schema.
8. **R2:** add the missing e2e cases listed above so these defects cannot return.

---

## I. Final Assessment

**READY_AFTER_MINOR_FIXES**

Reasons:
- All Stage 2 scope items exist; the ledger model, transactional balance update, concurrency locking, append-only history, validation and schema constraints were verified with live evidence.
- The defects are localized: one ordering bug, one validation gap repeated in three services, one column-length mismatch, and one policy mismatch. None requires redesign or data migration beyond widening one column.
- The P1 batch-listing failure is user-facing and must be fixed before Stage 2 is approved; B2–B4 should be fixed in the same small change set, with regression tests for all of them.
- Stage 2's completion status in `PROJECT_PROGRESS.md` is left unchanged, with an audit reference added, per the audit instructions.

**Environment cleanup:** the temporary API instance was stopped, `kureban_test` was dropped, the
Compose stack was returned to its original stopped state, and all temporary scripts/logs were
removed. The only project change is this report plus the audit reference in `PROJECT_PROGRESS.md`.

---

## J. Resolution status — Stage 2.1 (2026-12-03)

All required findings were fixed without changing the architecture or the Stage 2 scope. Full change
details, test additions and command output are in [`STAGE_2_1_FIXES.md`](./STAGE_2_1_FIXES.md).

| ID | Finding | Status | Fix | Verification |
| --- | --- | --- | --- | --- |
| B1 | Batch listing 500 | **FIXED** | `orderBy('batch.receivedAt')` / `addOrderBy('batch.batchNumber')` — entity property paths instead of raw column names (`batches.service.ts`) | 200 for no filter, status filter, search, pagination and an empty material; new E2E test |
| B2 | `null` in PATCH → 500 | **FIXED** | Shared `rejectNullFields()` guard in the category, material and batch update services; nullable columns (`description`, `notes`, `supplierName`) now accept `null` and clear the value instead of throwing | 400 `BAD_REQUEST` for `name`, `code`, `isActive`, `categoryId`, `batchNumber`, `receivedAt`, `status`; omitted fields still optional; new E2E test |
| B3 | 65–80 char batch number → 500 | **FIXED** | New migration `1764550000001-WidenInventoryTransactionReferenceCode` widens `inventory_transactions.reference_code` to `varchar(80)`; entity updated to match; previous migration untouched | 80-char batch number creates 201 with a full-length opening reference; 81 chars still 400; `up`/`down` verified on a scratch DB |
| B4 | Positive ADJUSTMENT blocked on non-approved batches | **FIXED** | Consumption gate now applies only to `OUT` and negative `ADJUSTMENT`; `IN` and positive `ADJUSTMENT` are allowed in every status | E2E covers `APPROVED`, `CONDITIONAL`, `QUARANTINE`, `NO_VALID_INFORMATION`; live audit confirms 201 for a positive correction on quarantine stock and 409 for a negative one |
| B5 | Future `occurredAt` accepted | **FIXED** | `IsNotFutureDateConstraint` validator on `CreateInventoryTransactionDto.occurredAt`; rejects timestamps later than server time with a validation message | Past and current timestamps 201; future 400; rejected requests write nothing |
| B6 | Untyped Swagger responses | **Open (P3, documentation)** | Not in the Stage 2.1 scope; no runtime effect | — |
| R1 | Migrations are manual | **Open (operational)** | Not in the Stage 2.1 scope; still recommended before deployment | — |
| R2 | Regressions undetected | **ADDRESSED** | Five E2E regression tests added for B1–B5 | E2E 18/18 pass |

### Verification after the fixes

| Check | Result |
| --- | --- |
| TypeScript build | **PASS** — exit 0 |
| Unit tests | **PASS** — 3 suites / 15 tests |
| E2E tests (isolated `kureban_test`) | **PASS** — 2 suites / 18 tests (was 13) |
| Migrations on a fresh database | **PASS** — both applied; `migration:show` lists 1 and 2 |
| Migration up/down | **PASS** — `reference_code` 80 → 64; 6 → 1 tables after both reverts |
| Live API audit | **PASS** — 78/78 checks (previously 66/73) |
| Inventory concurrency | **PASS** — one 201, one 409, balance 40, ledger consistent |
| SQL integrity (test DB) | **PASS** — 0 negative balances, 0 ledger mismatches, 0 orphans, 0 batches missing an opening entry |
| Main `kureban` database | Untouched — 0 domain rows, 1 migration recorded |
| Docker image rebuild | **Not verified** — registry access still returns 403 in this environment |

**Updated verdict: READY_FOR_APPROVAL.** The P1 defect and all P2 defects found by this audit are
resolved and covered by regression tests. B6 and R1 remain documentation/operational improvements
and do not block Stage 2 approval. Approval itself and any Stage 3 work are the project owner's
decision.

