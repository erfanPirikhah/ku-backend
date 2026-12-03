# Stage 2.2 — Independent Code Review & Stage 2 Approval Audit

- **Review date:** 2026-12-03
- **Scope:** Independent source-level review of Stage 2 and the Stage 2.1 fixes (B1–B5), verification of every important claim in `STAGE_2_AUDIT.md` and `STAGE_2_1_FIXES.md` against the actual code, database and tests, and re-execution of the whole verification chain.
- **Method:** static review of every source file listed in section 2, `git diff` inspection of the Stage 2.1 change set, build/unit/E2E runs, fresh-database migration and migration up/down round-trips on disposable databases, a live API instance exercised with 97 independent HTTP assertions, SQL integrity queries on a populated database, a Docker image build (both Compose and runtime targets), and a live reproduction of the R1 operational risk.
- **Result:** **APPROVED_WITH_NON_BLOCKING_ISSUES** — Stage 2 and Stage 2.1 are verified and ready for the project owner to mark complete; only documented, non-blocking issues remain (B6, R1 and the pre-existing known gaps).
- **Safety:** no application source file, migration, dependency or configuration was modified. The main `kureban` database was never written to (verified before, during and after: 1 migration recorded, 0 domain rows). All testing used disposable `kureban_test`, `kureban_migtest` and `kureban_empty_test` databases, all dropped afterwards.

---

## 1. Executive summary

The Stage 2 domain implementation is correct and the five Stage 2.1 fixes are genuinely present in the
code, minimal, and covered by real HTTP-level regression tests. Nothing in the reports was found to be
overstated: the `git diff` of the change set contains exactly the changes the fix report describes and
nothing else, the previous migration is byte-identical to `HEAD`, and all five defects were re-tested
against a live instance.

Verified end to end on this machine:

| Area | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npm test` | 3 suites / 15 tests pass |
| `npm run test:e2e` (isolated `kureban_test`) | 2 suites / 18 tests pass |
| Migrations on a fresh database | both applied, `[X] 1`, `[X] 2` |
| Migration up/down on `kureban_migtest` | 80 → 64 → tables dropped; 6 → 1 tables |
| Live HTTP assertions (independent script) | **97/97 pass** |
| Concurrency (two `OUT 60` from 100 kg) | one 201, one 409, balance 40, `consistent: true` |
| SQL integrity on 10 batches / 24 transactions | 0 violations of six checks |
| Docker image (runtime **and** `development` targets) | **builds successfully** — the previously unverified item is now closed |
| Main `kureban` database | untouched (1 migration, 0 rows) |

The only defects I found are informational/operational and were already documented as open (B6 generic
Swagger responses, R1 manual migrations), plus five small behavioural observations in section 9 that do
not affect the Stage 2 requirements.

**Stage 2 and Stage 2.1 are verified. Stage 2 is ready to be marked complete by the project owner.**

---

## 2. Files and modules inspected

**Reports and configuration**

`PROJECT_PROGRESS.md`, `STAGE_2_AUDIT.md` (sections A–J), `STAGE_2_1_FIXES.md`, `package.json`,
`docker-compose.yml`, `Dockerfile`, `test/jest-e2e.json`.

**Application bootstrap and shared code**

`src/main.ts`, `src/app.module.ts`, `src/app.setup.ts`,
`src/config/environment.ts`, `src/database/database-options.ts`, `src/database/data-source.ts`,
`src/common/api-response.ts`, `src/common/database-errors.ts`, `src/common/date-only.ts`,
`src/common/pagination.ts`, `src/common/numeric.transformer.ts`, `src/common/rounding.ts`,
`src/common/patch-fields.ts`, `src/common/dto/pagination-query.dto.ts`,
`src/common/filters/http-exception.filter.ts`, `src/common/interceptors/response.interceptor.ts`,
`src/common/validators/is-date-only.constraint.ts`,
`src/common/validators/is-not-future-date.constraint.ts`.

**Materials**

`src/modules/materials/{material-categories,materials}.service.ts`,
`src/modules/materials/{material-categories,materials}.controller.ts`,
`src/modules/materials/dto/{material-category,raw-material}.dto.ts`,
`src/modules/materials/entities/{material-category,raw-material}.entity.ts`,
`src/modules/materials/materials.module.ts`.

**Batches**

`src/modules/batches/batches.service.ts`, `src/modules/batches/{batches,material-batches}.controller.ts`,
`src/modules/batches/dto/batch.dto.ts`, `src/modules/batches/entities/material-batch.entity.ts`,
`src/modules/batches/enums/batch-status.enum.ts`, `src/modules/batches/batches.module.ts`.

**Analyses**

`src/modules/analyses/chemical-analyses.service.ts`,
`src/modules/analyses/{analyses,batch-analyses}.controller.ts`,
`src/modules/analyses/dto/chemical-analysis.dto.ts`,
`src/modules/analyses/analysis-value.ts`, `src/modules/analyses/analysis-value.spec.ts`,
`src/modules/analyses/entities/chemical-analysis.entity.ts`,
`src/modules/analyses/enums/{analysis-source,analysis-validity}.enum.ts`.

**Inventory**

`src/modules/inventory/inventory.service.ts`, `src/modules/inventory/inventory-quantity.ts`,
`src/modules/inventory/inventory-quantity.spec.ts`,
`src/modules/inventory/{batch-inventory,inventory-summary}.controller.ts`,
`src/modules/inventory/dto/inventory-transaction.dto.ts`,
`src/modules/inventory/entities/inventory-transaction.entity.ts`,
`src/modules/inventory/enums/inventory-transaction-type.enum.ts`.

**Health, migrations, tests**

`src/modules/health/health.controller.ts`, `src/modules/health/health.module.ts`,
`src/database/migrations/1764550000000-InitialMaterialsInventorySchema.ts`,
`src/database/migrations/1764550000001-WidenInventoryTransactionReferenceCode.ts`,
`test/app.e2e-spec.ts`, `test/materials-inventory.e2e-spec.ts`.

---

## 3. Stage 2 implementation review

### 3.1 Materials and categories

- **CRUD** — categories and materials support create, list, retrieve, update and deactivate
  (`DELETE`; no hard delete). Services mark `isActive = false` only when currently active, so the
  delete is idempotent. Retrieval still works after deactivation (verified live).
- **DTO validation** — `code` is trimmed and upper-cased and checked against
  `^[A-Z0-9][A-Z0-9_-]*$` with `@Length(1,40)`; names are length-bounded; `categoryId` is `@IsUUID()`;
  descriptions are `≤ 2000` chars. The global pipe uses `whitelist` + `forbidNonWhitelisted`, so
  unknown properties are rejected with 400 (verified).
- **Unique constraints** — both tables have `UNIQUE(code)` plus `CHECK(code = upper(code))` in the
  database, and the services map `23505` to `409 RAW_MATERIAL_CODE_TAKEN` /
  `MATERIAL_CATEGORY_CODE_TAKEN` via `isUniqueViolation()` (verified live and in E2E).
- **Active/inactive behaviour** — creating a material or a batch under an inactive category is
  refused with `409 MATERIAL_CATEGORY_INACTIVE` (`getActiveCategoryOrFail`), and batch creation for an
  inactive material with `409 RAW_MATERIAL_INACTIVE` (`BatchesService.create`). Both are correct.
- **Relationships** — `raw_materials.category_id` is NOT NULL with `ON DELETE RESTRICT`; category is
  eager-loaded through `innerJoinAndSelect`/`relations` and always present in responses.
- **Observation (informational):** `getActiveCategoryOrFail` is used both when creating a material and
  when moving a material to another category, so a material can never point at an inactive category.
  This is consistent with the documented rule.

### 3.2 Batches

- **Creation** — `BatchesService.create` validates the material, rounds the quantity to 3 dp, inserts
  the row and, for `initialQuantityKg > 0`, inserts the opening `IN` ledger row with
  `referenceCode = batchNumber` and `occurredAt` derived from `receivedAt` — all inside one
  `dataSource.transaction`. A zero-quantity batch writes no ledger row (documented decision 12).
- **Listing** — `findAll` validates the material (404 for unknown, 400 for a non-UUID path param),
  then filters on `batch.status` and `ILIKE` search over `batch_number`/`supplier_name`, orders by
  `batch.receivedAt DESC, batch.batchNumber ASC` and paginates with `skip`/`take`. Response items
  carry the joined `material { id, name, code }` and `meta { page, limit, total, totalPages }`.
- **Status handling** — defaults to `NO_VALID_INFORMATION`; `@IsEnum(BatchStatus)` restricts the four
  documented values; the DB CHECK duplicates the enum. Transitions are unrestricted by design
  (documented known issue).
- **Chemical analyses** — separate append-only rows per batch; `elementSymbol` normalised to upper case
  and format-checked only (`^[A-Z]{1,3}$`, no fixed element list); `percentage` 0–100 with ≤ 4
  decimals; `validityStatus` mandatory (`@IsEnum`, no default); `source` enum; history filters by
  element/validity/source with pagination and stable ordering.
- **Pagination/filtering/search** — verified live: totals are correct with filters applied, ordering is
  `receivedAt` descending with `batchNumber` as tie-breaker, `page=2&limit=1` returns the expected item
  and `totalPages`.

### 3.3 Inventory

- **IN / OUT / ADJUSTMENT** — `inventory-quantity.ts` keeps the rules pure: `signedQuantity()` maps
  IN → +q, OUT → −q, ADJUSTMENT → q; `assertValidTransactionQuantity()` requires IN/OUT > 0 and
  ADJUSTMENT ≠ 0 (after rounding); `nextBalanceKg()` refuses a negative result with
  `INSUFFICIENT_INVENTORY`. `InventoryService.record` maps `INVALID_QUANTITY` → 400 and
  `INSUFFICIENT_INVENTORY` → 409.
- **Opening inventory** — see 3.2; the batch balance is explained by a real ledger row, never
  initialised implicitly.
- **Balance calculation and consistency** — `getBalance` recomputes the signed ledger sum in SQL
  (`CASE` per type) and returns `ledgerQuantityKg` plus `consistent: currentQuantityKg === ledgerQuantityKg`.
- **Negative inventory** — impossible through the API for every status (unit rule + service check), and
  additionally protected by `CHECK (current_quantity_kg >= 0)` in the schema.
- **Transactions and concurrency** — the batch row is loaded with `lock: { mode: 'pessimistic_write' }`
  inside `dataSource.transaction`; the ledger insert and the balance update share that transaction, so a
  rejected movement rolls back both. Two concurrent `OUT 60` against 100 kg produced one 201 and one 409
  with a final balance of 40 and a consistent ledger (reproduced independently).
- **History** — paginated, newest-first by `occurred_at, created_at`, with `type`/`from`/`to` filters;
  there are no PATCH/DELETE routes for transactions (verified live: 404 on both).
- **Summary** — starts from `raw_materials` with a left join to batches, so materials without batches
  appear with zeros; totals and per-status subtotals are computed in SQL and rounded to 3 dp.
- **Minor observation (informational):** the `to` history filter binds `new Date(query.to)`, so a
  date-only value means UTC midnight and excludes later entries on that day (section 9, F7).

### 3.4 Data integrity

| Check | Implementation | Verified |
| --- | --- | --- |
| Foreign keys | all four FKs `ON DELETE RESTRICT` in migration `…0000` | `pg_constraint` listing + 0 orphans |
| Unique constraints | `material_categories.code`, `raw_materials.code`, `(material_id, batch_number)` | constraint names present; 409 behaviour live |
| Numeric precision | `numeric(14,3)` kg, `numeric(8,4)` %, `decimalTransformer` converts to/from numbers | `information_schema` shows numeric; no float columns |
| CHECK constraints | code upper case, quantities ≥ 0, status/type/source/validity enums, quantity signs, element regex, percentage range | `pg_constraint` listing |
| Indexes | `raw_materials(category_id)`, `material_batches(material_id)`, `(status)`, `chemical_analyses(batch_id, element_symbol)`, `(batch_id, analysis_date)`, `inventory_transactions(batch_id, occurred_at)` | `pg_indexes` |
| Migration consistency | `synchronize: false` (`database-options.ts`); entity lengths match the schema after both migrations (`reference_code` 80) | `information_schema` = 80; entity = 80 |
| Append-only | no update/delete routes for analyses or transactions | live 404; **no DB triggers** (`pg_trigger` count = 0 on both tables) — enforcement is API-only, as documented |

---

## 4. B1–B5 verification table

| ID | Required behaviour | Implementation verified | Independent evidence | Verdict |
| --- | --- | --- | --- | --- |
| **B1** | Batch listing works (filters, search, pagination, empty, unknown material) | `BatchesService.findAll` orders by entity paths `batch.receivedAt`, `batch.batchNumber`; `where('batch.material_id = …')` and `innerJoinAndSelect('batch.material','material')` | Live: no filter 200 / total 3 / newest-first `A-3, A-2, A-1`; `status=APPROVED` total 2; `search=Zulu` total 1; `search=A-2` total 1; `page=2&limit=1` item `A-1`, `totalPages 2`; empty material `items: []`; unknown material 404; non-UUID 400. E2E test `lists batches with status filters, search and pagination (B1 regression)` asserts the same through HTTP | **PASS** |
| **B2** | Explicit `null` for non-nullable fields → 400; omitted fields unchanged; nullable fields clearable | `rejectNullFields(dto, fields)` throws `BadRequestException({code:'BAD_REQUEST'})` naming the field; called in the three update methods. Non-nullable sets: category `name, code, isActive`; material `name, code, categoryId, isActive`; batch `batchNumber, receivedAt, status`. `initialQuantityKg` keeps its `IMMUTABLE_QUANTITY` 400. Nullable `description`, `notes`, `supplierName` use `?.trim() \|\| null` | Live: 400 `BAD_REQUEST` for all nine field cases, message contains the field name; `description: null`, `notes: null`, `supplierName: null`, category `description: null` → 200 and cleared; partial update `{supplierName}` → 200 with `batchNumber` unchanged; wrong types (`description: 5`, `notes: {}`, `supplierName: []`) → 400, never 500; `initialQuantityKg: null` → 400. No other PATCH route exists | **PASS** |
| **B3** | Migration `…0001` widens `reference_code` to 80; original migration untouched; entity 80; 80-char batch number copies fully; public API limit stays 64; rollback documented | New migration `WidenInventoryTransactionReferenceCode1764550000001`; `git diff HEAD -- …0000…` reports **UNCHANGED**; entity length 80; DTO `referenceCode` `@MaxLength(64)` | `information_schema` after migrations: `varchar(80)`; live: 80-char batch → 201 and opening ledger `referenceCode` exactly 80 chars; 81 chars → 400; `referenceCode` of 65 chars → 400; up/down: 80 → 64 after revert | **PASS** |
| **B4** | IN and positive ADJUSTMENT allowed in all statuses; OUT and negative ADJUSTMENT only on APPROVED; negative inventory impossible | `isConsumption = type === OUT \|\| (type === ADJUSTMENT && roundKg(quantityKg) < 0)`; gate uses `CONSUMABLE_BATCH_STATUSES = [APPROVED]`; `nextBalanceKg` still guards negatives | Live, for each of the four statuses: IN 201, positive ADJUSTMENT 201; OUT and negative ADJUSTMENT 201 only for APPROVED, 409 `BATCH_NOT_APPROVED` otherwise; balances 110 / 112 and `consistent: true`; overspend `OUT 11` of 10 → 409 `INSUFFICIENT_INVENTORY`, balance unchanged; SQL: 0 consumption rows on non-approved batches | **PASS** |
| **B5** | Future `occurredAt` → 400; past/current accepted; invalid formats rejected; omitted defaults to now | `IsNotFutureDateConstraint` (returns true for undefined/null, false for non-strings, rejects `NaN` and `timestamp > Date.now()`), registered via `@Validate` on `occurredAt` next to `@IsDateString()`; service defaults to `new Date()` | Live: backdated `2026-01-15T08:00:00.000Z` → 201 preserved exactly; current ISO timestamp → 201; +1 h → 400 with "current server time" in the message; `not-a-date` → 400; omitted → 201; `null` → 201 (treated as omitted); rejected calls wrote nothing (row count and balance unchanged) | **PASS** |
| B6 | — | No response DTO annotations | `/api/docs-json`: `GET /materials` 200 has **no** schema, `GET /batches/{batchId}/inventory` is `{"type":"object"}`; request bodies are `$ref` DTOs (12 paths total) | **Open (documentation)** |
| R1 | — | Migrations not applied at startup; health is `SELECT 1` only | Live on an unmigrated database: `/api/health` → **200**, `GET /api/materials` → **500** `INTERNAL_ERROR`, `POST /api/material-categories` → **500** | **Open (operational)** |

---

## 5. Test execution results

Environment: Windows 10, Git Bash, Node v24.15.0 (host) / Node v22.23.5 (image), PostgreSQL 16 Alpine in
the project's Compose container published on host port **5433** (5432 is occupied by an unrelated
PostgreSQL container on this machine). Credentials came from the project `.env`; the host/port/database
were overridden per command.

### 5.1 Commands and results

| # | Command | Result |
| --- | --- | --- |
| 1 | `npm run build` | **PASS** — `nest build`, exit 0 (no output) |
| 2 | `npm test` | **PASS** — `Test Suites: 3 passed, 3 total`, `Tests: 15 passed, 15 total` |
| 3 | `npm run test:e2e` with `DATABASE_HOST=127.0.0.1 DATABASE_PORT=5433 DATABASE_NAME=kureban_test DATABASE_SSL=false DATABASE_LOGGING=false` | **PASS** — `Test Suites: 2 passed, 2 total`, `Tests: 18 passed, 18 total`, exit 0 |
| 4 | `npm run migration:run` on an empty `kureban_test`, then `npm run typeorm -- migration:show -d src/database/data-source.ts` | **PASS** — both migrations executed; `[X] 1 InitialMaterialsInventorySchema1764550000000`, `[X] 2 WidenInventoryTransactionReferenceCode1764550000001` |
| 5 | `npm run migration:run` → `npm run migration:revert` ×2 on `kureban_migtest` | **PASS** — up: `reference_code` length **80**, 6 tables; revert 1: length **64**; revert 2: 1 table (`migrations`); all commands exit 0 |
| 6 | Two simultaneous `OUT 60` against a 100 kg APPROVED batch (live instance) | **PASS** — `[201, 409]`, balance **40**, `consistent: true`, ledger rows 2 |
| 7 | Six SQL integrity queries on the populated database (1 category / 2 materials / 10 batches / 24 transactions) | **PASS** — negative balances 0; balance ≠ ledger sum 0; orphan analyses 0; orphan transactions 0; batches with initial > 0 and no opening row 0; consumption on non-approved batches 0 |
| 8 | Independent live API audit script (97 assertions: materials, categories, B1 listing, B2 null/wrong-type, B3 lengths, B4 four statuses, B5 dates, concurrency, overspend, append-only, summary, health, Swagger) | **PASS** — `RESULT 97 passed, 0 failed` |
| 9 | `docker build` (default → `runtime`) and `docker build --target development` | **PASS** — both exit 0; runtime image reports `v22.23.5` and contains `dist/database/data-source.js`, `dist/main.js`, and both compiled migrations |
| 10 | R1 reproduction: fresh empty database `kureban_empty_test`, API on port 3101 | **Observed** — `GET /api/health` 200 with `database: "up"`, while `GET /api/materials` and `POST /api/material-categories` return 500 `INTERNAL_ERROR` |
| 11 | Swagger response-schema inspection from `/api/docs-json` | **Observed** — responses untyped (`{"type":"object"}` or absent); request DTOs are `$ref` schemas |
| 12 | `SELECT` counts on the main `kureban` database | **Untouched** — 1 migration recorded, 0 rows across all five domain tables |

### 5.2 Environment cleanup

Both temporary API processes were stopped by PID, `kureban_test`, `kureban_migtest` and
`kureban_empty_test` were dropped, the two local images built for the review were removed, the
temporary script directory was deleted, and the Compose database container was returned to its
original stopped state. `docker ps` afterwards shows `kureban-db` and `kureban-api` exited, as before
the review.

---

## 6. Test quality assessment

**Strengths**

- The E2E suite drives real HTTP through `supertest` against the same `AppModule` and the same
  `configureApp`/`setupSwagger` used in production bootstrap, so routing, pipes, interceptors and the
  exception filter are all exercised — not mocked.
- Both success and failure paths are asserted, and failure assertions check status **and** the error
  code/message (`BATCH_NOT_APPROVED`, `INSUFFICIENT_INVENTORY`, `INVALID_QUANTITY`, `BAD_REQUEST`,
  `BATCH_NUMBER_TAKEN`, `RAW_MATERIAL_INACTIVE`, `IMMUTABLE_QUANTITY`).
- Assertions read response bodies and then cross-check state through other endpoints
  (`/inventory` `currentQuantityKg`, `ledgerQuantityKg`, `consistent`) plus ledger row counts, so a
  write that silently failed cannot pass.
- The B2 test asserts all nine non-nullable fields individually, that nullable fields clear, that
  omitted fields stay unchanged, and that rejected requests did not corrupt data.
- The B1 test covers ordering, status filter, search by both supplier and batch number, pagination
  combined with a filter, an empty material and a 404 — i.e. the whole route, not just the crash.
- The B3 test asserts the boundary on both sides (80 accepted and stored in the ledger, 81 rejected).
- The B4 test loops over all four statuses and checks balance and consistency after each, then adds an
  overspend case; the concurrency test issues genuinely parallel requests with `Promise.all`.
- Test-database protection is effective: the domain suite throws before any truncation unless
  `DATABASE_NAME` ends with `_test`, and it truncates all five tables in `beforeEach`, so tests do not
  depend on leftover rows. The suite is `--runInBand`, avoiding cross-suite interference.

**Gaps (minor, do not block approval)**

1. The suite requires a pre-migrated external database; it does not create the schema itself (documented).
   A missing migration produces a setup failure rather than a meaningful test result.
2. Database state is asserted only through the API; there are no direct SQL assertions in the tests.
   I closed this gap for the review with queries 7 above (all clean).
3. No E2E case for clearing a **category** `description` with `null` (materials and batch notes are
   covered) and no case for the public `referenceCode` 64-character cap. Both pass live; only
   regression coverage is missing.
4. No test asserts 400 (rather than 500) for wrong-typed PATCH values (`description: 5`, `notes: {}`).
   I verified these live; adding them to the suite would be cheap.
5. The B5 test uses the real wall clock. Margins are large (1 hour), so it is stable, but it is not
   frozen-clock deterministic.
6. `rejectNullFields()` and `IsNotFutureDateConstraint` have no dedicated unit tests; they are covered
   only at the HTTP level.

---

## 7. Remaining risks and severity

| ID | Risk | Classification | Reasoning |
| --- | --- | --- | --- |
| B6 | Swagger success responses are untyped (`object` / absent) | **NON_BLOCKING** | Documentation quality only; no runtime or data effect. Request DTOs are fully typed, the envelope is uniform, and Stage 2 endpoints are all present. Should be closed before generating clients. |
| R1 | Migrations are not applied at container start; health reports "up" on an unmigrated schema | **NON_BLOCKING** | Reproduced: health 200 while domain routes 500. However `PROJECT_PROGRESS.md` §13 explicitly instructs `docker compose run --rm api npm run migration:run` before `docker compose up --build` and states migrations are not automatic, so the deployment procedure is correct today. The residual risk is operator error and the absence of a schema-aware readiness check; recommended before any production deployment, not a Stage 2 code defect. |
| — | Docker image build previously unverified | **CLOSED** | Rebuilt during this review: both the Compose `development` target and the `runtime` target build successfully on `node:22-alpine` (Node v22.23.5), and the runtime image contains `dist/database/data-source.js` plus both migrations, confirming the documented `migration:run:prod` path exists. |
| — | Append-only enforced by the API only | **INFORMATIONAL** | `pg_trigger` count is 0 on `inventory_transactions` and `material_batches`; a DB-level actor could rewrite history. Explicitly documented as a known limitation; no auth exists yet at this stage. |
| — | Denormalised `current_quantity_kg` without a trigger | **INFORMATIONAL** | The API updates it transactionally under a row lock and exposes `consistent`; the design deliberately reports drift rather than preventing out-of-band edits. Documented. |
| — | Unrestricted batch status transitions | **NON_BLOCKING** | Any status may follow any status; documented as a pending product decision. No Stage 2 requirement defines a workflow, and the transactional ledger is unaffected (a status change mid-movement cannot corrupt the balance because consumption re-reads the row under lock). |
| — | No batch deletion | **INFORMATIONAL** | Intentional: permanent history with `ON DELETE RESTRICT`. Documented. |
| — | Offset-only pagination | **INFORMATIONAL** | Deep pages scan/skip; irrelevant at MVP data volumes and documented. |
| — | No authentication | **INFORMATIONAL (out of scope)** | Stage 2 scope excludes auth; every endpoint is public by design. |
| — | `DATABASE_SSL=true` disables certificate verification | **INFORMATIONAL** | `rejectUnauthorized: false`; already documented. Only relevant when TLS is enabled. |

**R1 assessment specifically requested:** the deployment instructions *do* clearly require migrations
first (`PROJECT_PROGRESS.md` §13: "Migrations are **not** run automatically at container start; run the
command above after pulling schema changes", with the command shown in the Compose sequence), and
`STAGE_2_1_FIXES.md` §3 repeats it for the new migration. The gap is that nothing enforces it and
`/api/health` cannot tell the difference. That is an operational hardening recommendation, not a
missing instruction, so it does not block approval.

---

## 8. Differences between the reports and the actual implementation

| Report claim | Finding |
| --- | --- |
| `STAGE_2_1_FIXES.md` §2: modified files | **Accurate.** `git diff --stat` shows exactly `PROJECT_PROGRESS.md`, `batches.service.ts`, `inventory-transaction.dto.ts`, `inventory-transaction.entity.ts`, `inventory.service.ts`, `material-categories.service.ts`, `materials.service.ts`, `test/materials-inventory.e2e-spec.ts` (+266 lines). The three new source files are the two helpers and the migration. No unreported change exists. |
| `STAGE_2_1_FIXES.md` §1: "previous migration not modified" | **Accurate.** `git diff HEAD -- …1764550000000-…` is empty. |
| B1 fix description | **Accurate.** Only the two `orderBy` strings changed, plus an explanatory comment; filtering/search untouched. |
| B2 fix description | **Accurate.** The guard is in the services (not the DTOs) exactly as explained, with the same field lists. |
| B3 fix description | **Accurate.** Migration body is `ALTER COLUMN … TYPE varchar(80)`; entity 64 → 80; DTO still 64 (verified: 65-char reference → 400). |
| B4 fix description | **Accurate.** The gate is exactly the documented `isConsumption` expression using `roundKg`. |
| B5 fix description | **Accurate.** Validator as described, applied with `@Validate` alongside `@IsDateString`. |
| "E2E 18/18", "unit 15/15", "migration up/down", "78/78 live checks" | **Reproduced, with one caveat.** Build, unit and E2E counts match exactly; migration up/down matches exactly; my independent 97-assertion suite passes 97/97. The original 78-check script was deleted with the temporary files, so it cannot be re-run verbatim — its subject matter is covered by my suite and the E2E regressions. |
| "Docker image rebuild: not verified (registry 403)" | **Superseded.** The registry responded normally today; both image targets build successfully. This is an improvement, not an error, in the earlier report. |
| `STAGE_2_AUDIT.md` §J: B1–B5 FIXED, R2 addressed | **Accurate.** Confirmed in source, live behaviour and the five named regression tests. |
| `PROJECT_PROGRESS.md` §3: "Stage 2 … COMPLETE. Awaiting approval for Stage 3." | **Minor inconsistency.** "Complete" and "awaiting approval" are both stated before approval had been given. With this review the wording is now consistent; only an audit reference and final status were added, historical text preserved. |
| `STAGE_2_1_FIXES.md` §5: "all 11 documented paths present" | **Accurate** (11 Stage 2 paths; `/api/docs-json` totals 12 including health). |
| `PROJECT_PROGRESS.md` §7/§8/§11/§14 schema, migration and validation entries | **Accurate.** Database matches: `reference_code varchar(80)`, `numeric(14,3)`/`numeric(8,4)`, all CHECKs and indexes; `occurredAt` rule documented as implemented. |

---

## 9. Issues discovered during independent review

None of these contradicts a Stage 2 requirement; all are informational. No code was changed.

### F1 — `occurredAt` date-only values are interpreted as UTC midnight (INFORMATIONAL)

- **Where:** `src/common/validators/is-not-future-date.constraint.ts` (`validate`), with
  `@IsDateString()` on `CreateInventoryTransactionDto.occurredAt`.
- **Observed:** `@IsDateString()` accepts a bare `YYYY-MM-DD`; `new Date('2026-12-04')` is
  `2026-12-04T00:00:00Z` and is compared to `Date.now()`. Live: `"2026-01-16"` → 201,
  `"2026-12-04"` (tomorrow in server-local terms) → 400.
- **Why it matters:** a client in a timezone ahead of UTC that sends its local *today* as a bare date
  between 00:00 and its UTC offset can receive 400 for a timestamp that feels like "now". Clients
  sending full ISO timestamps (as documented and as the tests do) are unaffected.
- **Evidence:** validator reads `timestamp <= Date.now()`; live checks above; E2E B5 regression uses a
  full ISO timestamp.

### F2 — Renaming a batch leaves the opening ledger reference at the old number (INFORMATIONAL)

- **Where:** `BatchesService.update` (allows `batchNumber`), `BatchesService.create` (writes
  `referenceCode: batch.batchNumber`).
- **Observed:** create `ORIG-…` → PATCH to `RENAMED-…` returns 200; `GET /batches/:id/inventory-transactions`
  still shows `referenceCode: "ORIG-…"`.
- **Why it matters:** this is consistent with an append-only ledger (the row records what was true then)
  but it means the opening reference no longer equals the current batch number. Reporting that joins
  ledger references to batch numbers should use the batch id. Renaming to an existing number correctly
  returns `409 BATCH_NUMBER_TAKEN`.
- **Evidence:** live probe output: `PATCH batchNumber -> 200`, `opening ledger referenceCode after
  rename: ORIG-…`, `PATCH to existing number -> 409 BATCH_NUMBER_TAKEN`.

### F3 — `receivedAt` can be changed after the opening ledger timestamp is derived from it (INFORMATIONAL)

- **Where:** `BatchesService.update` permits `receivedAt`; `create` sets the opening `occurredAt` from it.
- **Observed:** the batch receipt date and the opening ledger timestamp can diverge after a PATCH.
- **Why it matters:** reporting that assumes `occurredAt == receivedAt` for the opening row would be
  wrong after an edit. Both values remain visible in the API, and the ledger itself is append-only.
- **Evidence:** code paths cited; B2 tests confirm `receivedAt` is updatable and only `null` is rejected.

### F4 — `null` is treated as "omitted" in POST bodies while it is rejected in PATCH (INFORMATIONAL)

- **Where:** DTO defaults (`isActive ?? true`, `status ?? NO_VALID_INFORMATION`,
  `dto.occurredAt ? … : new Date()`) with `@IsOptional()` skipping `null`.
- **Observed:** `POST /batches` with `status: null` → 201 with `NO_VALID_INFORMATION`;
  `isActive: null` → `true`; `occurredAt: null` → now. None of these returns 500.
- **Why it matters:** PATCH rejects explicit `null` for the same non-nullable fields, so the same value
  is treated differently by verb. It is safe (no database error) and consistent with "optional field",
  but worth a documented convention.
- **Evidence:** live `occurredAt: null` → 201; B2 behaviour 400 for PATCH `null`.

### F5 — `search` passes SQL wildcards through (INFORMATIONAL)

- **Where:** `BatchesService.findAll`, `MaterialsService.findAll`,
  `MaterialCategoriesService.findAll` (`ILIKE '%' || :search || '%'`).
- **Observed:** the value is a bound parameter (no injection possible), but `%` and `_` inside the input
  act as wildcards; `search=%` matches everything.
- **Why it matters:** results can be broader than the operator expects; harmless for correctness and
  safety. Escaping would be a small future improvement.
- **Evidence:** parameterised query text in the services; no string interpolation of user input anywhere
  in the reviewed queries.

### F6 — History `to` filter excludes part of the final day for date-only input (INFORMATIONAL)

- **Where:** `InventoryService.findHistory` (`occurred_at <= new Date(query.to)`).
- **Observed:** `to=2026-11-30` means `2026-11-30T00:00:00Z`, so entries later that day are excluded.
- **Why it matters:** reporting windows may silently drop same-day afternoon movements unless clients
  send a full timestamp.
- **Evidence:** code path; the DTO accepts any ISO 8601 string including date-only.

### F7 — Index declarations are duplicated between entities and the migration (INFORMATIONAL)

- **Where:** `MaterialBatch`/`InventoryTransaction` `@Index`/`@Unique` decorators vs. migration `…0000`.
- **Observed:** names match the created indexes, and `synchronize: false` means nothing is generated at
  runtime; the duplication only matters if `migration:generate` is used later.
- **Why it matters:** none today; noted so a future generated migration does not try to re-create them.
- **Evidence:** entity decorators and `pg_indexes` share the same index names.

---

## 10. Final recommendation

**Decision: `APPROVED_WITH_NON_BLOCKING_ISSUES`**

Stage 2 and Stage 2.1 are verified against the actual source, schema and running application:

- B1–B5 are implemented exactly as documented, with no collateral change, and are covered by five
  genuine HTTP-level regression tests that fail-shaped defects could not pass.
- The Stage 2 domain itself (materials, categories, batches, analyses, ledger, balances, summary,
  concurrency, append-only history, validation, constraints, indexes, migrations) matches
  `PROJECT_PROGRESS.md` and is backed by reproduced evidence, including 97/97 independent live
  assertions and six clean SQL integrity checks on populated data.
- No blocking issue remains. The open items are the previously documented **B6** (untyped Swagger
  responses) and **R1** (migrations applied manually, health not schema-aware), plus the known gaps in
  `PROJECT_PROGRESS.md` §18 (API-only append-only, denormalised balance, unrestricted status
  transitions, no batch deletion, offset pagination, no auth). The previously unverified Docker image
  build now passes for both targets and is no longer an open item.

**Stage 2 is ready to be marked complete by the project owner.** Stage 3 was not started, no
application source, migration, dependency or configuration was modified by this review, and the only
project changes are this report and the short audit reference plus final status added to
`PROJECT_PROGRESS.md`.

Recommended, non-blocking follow-ups for later stages (not implemented here): add a `migrate` step or
schema-aware readiness check (R1); annotate success responses with response DTOs (B6); add the few
missing regression cases listed in section 6; document the `null`-in-POST convention and the date-only
`occurredAt` interpretation.
