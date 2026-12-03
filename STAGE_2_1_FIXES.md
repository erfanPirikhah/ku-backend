# Stage 2.1 — Audit Fixes (B1–B5)

- **Date:** 2026-12-03
- **Scope:** Minimum fixes for the findings in [`STAGE_2_AUDIT.md`](./STAGE_2_AUDIT.md). No new business features, no architectural redesign, no Stage 3 work.
- **Result:** All required findings (B1, B2, B3, B4, B5) are fixed and verified. Stage 2 is **READY_FOR_APPROVAL**; approval and Stage 3 remain the project owner's decision.
- **Data safety:** the main `kureban` database was not written to. All testing used throw-away `kureban_test` / `kureban_migtest` databases, both dropped afterwards.

---

## 1. Changes made

### B1 — Batch listing returned HTTP 500

`BatchesService.findAll` ordered a joined query builder by raw database column names
(`batch.received_at`, `batch.batch_number`). TypeORM resolves `orderBy` paths through entity
metadata, so those names produced `TypeError: Cannot read properties of undefined` inside
`SelectQueryBuilder.createOrderByCombinedWithSelectExpression` and every request returned 500.

The ordering now uses entity property paths: `batch.receivedAt` (DESC) and `batch.batchNumber`
(ASC). Filtering and search were unchanged — they are raw SQL fragments and were already correct.

### B2 — `null` in PATCH reached the database

`Update*Dto extends PartialType(...)` adds `@IsOptional()` to every property, and `@IsOptional()`
skips validation for **both** `undefined` and `null`. Services then assigned the `null` through
`!== undefined` checks, producing NOT NULL violations and HTTP 500.

A shared helper, `rejectNullFields(dto, fields)`, now rejects an explicitly supplied `null` for
non-nullable fields with HTTP 400 `BAD_REQUEST` and a message naming the field. Omitted fields are
still left unchanged, so partial updates keep working.

| Endpoint | Fields rejected when `null` |
| --- | --- |
| `PATCH /api/material-categories/:id` | `name`, `code`, `isActive` |
| `PATCH /api/materials/:id` | `name`, `code`, `categoryId`, `isActive` |
| `PATCH /api/batches/:id` | `batchNumber`, `receivedAt`, `status` |

Genuinely nullable columns now accept `null` as a clear operation instead of throwing a
`TypeError`: `description` (categories, materials), `supplierName` and `notes` (batches). Previously
`{ "description": null }` failed with 500 because the service called `.trim()` on `null`.

`initialQuantityKg: null` continues to return the existing 400 `IMMUTABLE_QUANTITY`, since the field
is not updatable at all.

### B3 — Batch number / reference code length mismatch

`material_batches.batch_number` is `varchar(80)`, and batch creation copies it into
`inventory_transactions.reference_code`, which was `varchar(64)`. An 80-character batch number made
the whole creation transaction fail with `value too long for type character varying(64)` → 500.

A new migration widens the reference column to `varchar(80)`; the original migration is untouched.
The `InventoryTransaction.referenceCode` entity length was updated to 80 to match the schema. The
public API limit for a directly supplied `referenceCode` remains 64 characters (unchanged contract);
the wider column exists so the batch number can always be copied in full.

### B4 — Positive adjustment policy

`InventoryService.record` blocked every transaction that was not `IN` on non-`APPROVED` batches,
which contradicted documented rule 11 in `PROJECT_PROGRESS.md` §10.

The gate now applies only to consumption:

```ts
const isConsumption =
  dto.type === InventoryTransactionType.OUT ||
  (dto.type === InventoryTransactionType.ADJUSTMENT && roundKg(dto.quantityKg) < 0);
```

Resulting policy, matching the documentation:

| Movement | APPROVED | CONDITIONAL | QUARANTINE | NO_VALID_INFORMATION |
| --- | --- | --- | --- | --- |
| `IN` | allowed | allowed | allowed | allowed |
| positive `ADJUSTMENT` | allowed | allowed | allowed | allowed |
| `OUT` | allowed | 409 `BATCH_NOT_APPROVED` | 409 | 409 |
| negative `ADJUSTMENT` | allowed | 409 | 409 | 409 |

Negative inventory remains impossible in every status (409 `INSUFFICIENT_INVENTORY`).

### B5 — Future transaction dates

`CreateInventoryTransactionDto.occurredAt` had no upper bound. A new
`IsNotFutureDateConstraint` validator rejects timestamps later than the current server time with
HTTP 400 and the message `occurredAt must not be later than the current server time`. Past and
current timestamps (including backdated and same-day entries) remain valid; the optional field still
defaults to now.

---

## 2. Files modified

| File | Change |
| --- | --- |
| `src/modules/batches/batches.service.ts` | B1 ordering fix; B2 null guard; nullable `supplierName`/`notes` handling |
| `src/modules/materials/material-categories.service.ts` | B2 null guard; nullable `description` handling |
| `src/modules/materials/materials.service.ts` | B2 null guard; nullable `description` handling |
| `src/modules/inventory/inventory.service.ts` | B4 consumption-only approval gate |
| `src/modules/inventory/dto/inventory-transaction.dto.ts` | B5 validator on `occurredAt` |
| `src/modules/inventory/entities/inventory-transaction.entity.ts` | `referenceCode` length 64 → 80 |
| `src/common/patch-fields.ts` | **new** — `rejectNullFields()` PATCH helper |
| `src/common/validators/is-not-future-date.constraint.ts` | **new** — future-timestamp validator |
| `src/database/migrations/1764550000001-WidenInventoryTransactionReferenceCode.ts` | **new** — migration for B3 |
| `test/materials-inventory.e2e-spec.ts` | 5 new regression tests |
| `STAGE_2_AUDIT.md` | resolution status for each finding (section J) |
| `PROJECT_PROGRESS.md` | Stage 2.1 section, schema/migration/validation/verification updates |
| `STAGE_2_1_FIXES.md` | **new** — this report |

No dependency, configuration, Docker or API-route changes were made.

---

## 3. Migration details

**Name:** `WidenInventoryTransactionReferenceCode1764550000001`
**File:** `src/database/migrations/1764550000001-WidenInventoryTransactionReferenceCode.ts`

| Direction | SQL |
| --- | --- |
| `up` | `ALTER TABLE "inventory_transactions" ALTER COLUMN "reference_code" TYPE varchar(80)` |
| `down` | `ALTER TABLE "inventory_transactions" ALTER COLUMN "reference_code" TYPE varchar(64)` |

- Existing rows are preserved; widening a `varchar` in PostgreSQL does not rewrite values.
- No data migration, backfill or default change is involved.
- `down` narrows the column and therefore fails if any stored reference is 65–80 characters long —
  expected behaviour for an irreversible widening, and the reason the change is a separate migration.
- The previous migration `1764550000000-InitialMaterialsInventorySchema` was not modified.
- Deployment: run `npm run migration:run` (or `migration:run:prod` in the production image) after
  pulling. Migrations are still not applied automatically at container start (audit risk R1).

---

## 4. Tests added

All new tests are in `test/materials-inventory.e2e-spec.ts`. They run against a real PostgreSQL
database whose name must end in `_test` and which is truncated between tests.

| Test | Covers | Key assertions |
| --- | --- | --- |
| `lists batches with status filters, search and pagination (B1 regression)` | B1 | 200 with no filter; newest-first ordering; status filter; search by supplier and by batch number; pagination combined with a filter; empty page for a material without batches; 404 for an unknown material |
| `rejects explicit null in PATCH bodies but keeps omitted fields optional (B2 regression)` | B2 | 400 `BAD_REQUEST` for `null` on category `name`/`isActive`, material `name`/`code`/`categoryId`/`isActive`, batch `status`/`batchNumber`/`receivedAt`; partial update still 200; `description`/`notes` can be cleared with `null`; rejected requests left data unchanged |
| `accepts a maximum-length batch number in its opening ledger entry (B3 regression)` | B3 | 80-character batch number → 201; opening ledger `referenceCode` is the full 80 characters; 81 characters → 400 |
| `applies the documented adjustment policy for every batch status (B4 regression)` | B4 | For each of the four statuses: `IN` 201, positive `ADJUSTMENT` 201, and `OUT` / negative `ADJUSTMENT` 201 only for `APPROVED` (409 `BATCH_NOT_APPROVED` otherwise); balance and ledger consistency afterwards; overspend still 409 |
| `rejects future transaction timestamps but keeps backdating (B5 regression)` | B5 | Backdated 201 with the timestamp preserved; current server time 201; +1 hour 400 with the validation message; malformed date 400; rejected requests wrote nothing |

Existing tests were not modified. Unit tests were unchanged (the affected logic is HTTP/service level
and is covered by the E2E suite).

---

## 5. Test execution results

All commands below were executed on this machine (Windows, Git Bash; Node 24; PostgreSQL 16 in the
project's Compose container on host port 5433 because 5432 is used by another local PostgreSQL).

| Check | Command | Result |
| --- | --- | --- |
| TypeScript build | `npm run build` | **PASS** — exit 0 |
| Unit tests | `npm test` | **PASS** — 3 suites / 15 tests |
| E2E tests (isolated `kureban_test`) | `npm run test:e2e` | **PASS** — 2 suites / 18 tests (13 before + 5 new) |
| Fresh-database migrations | `npm run migration:run` on an empty `kureban_test` | **PASS** — both migrations applied |
| Migration status | `npm run typeorm -- migration:show -d src/database/data-source.ts` | `[X] 1 InitialMaterialsInventorySchema1764550000000`, `[X] 2 WidenInventoryTransactionReferenceCode1764550000001` |
| Migration up/down | `migration:run` → `migration:revert` ×2 on `kureban_migtest` | **PASS** — `reference_code` 80 after `up`, 64 after first `revert`; 6 tables → 1 table (`migrations`) after the second; scratch DB dropped |
| Live API audit | 78 `fetch` assertions against a second instance on port 3100 | **PASS** — 78/78 (previous audit run: 66/73) |
| Inventory concurrency | Two simultaneous `OUT 60` from a 100 kg batch | **PASS** — one 201, one 409, balance 40, `consistent: true` |
| SQL integrity (test DB) | 6 integrity queries | **PASS** — 0 negative balances, 0 balance/ledger mismatches, 0 orphan analyses, 0 orphan transactions, 0 batches missing an opening entry |
| Swagger | `GET /api/docs-json` | **PASS** — all 11 documented paths present; ledger exposes only GET/POST |
| Main `kureban` database | row counts + migration count | Untouched — 0 rows in all five domain tables, 1 migration recorded |
| Docker image rebuild | not run | **Not verified** — container registry returns 403 in this environment |

The live API audit re-ran the full previous scenario set (materials, categories, batches, analyses,
the 100 → +50 → −30 → −10 → overspend ledger workflow, history/consistency, summary, concurrency,
envelopes and Swagger) plus the five fixed findings. The seven assertions that failed in the original
audit now pass.

---

## 6. Remaining issues

None of these block Stage 2 approval; they are the items the audit classified as out of scope.

1. **B6 — Swagger success responses are still generic `{"type":"object"}`.** Documented as P3; only
   request DTOs are typed. No runtime effect.
2. **R1 — migrations are not applied at container start.** `docker compose up` on an empty volume
   still leaves the API "healthy" while domain routes fail. An entrypoint/`migrate` service and a
   schema-aware readiness check remain recommended before deployment.
3. **Docker image build still unverified.** The registry returns 403 in this environment; the
   existing image and a local Node build were used.
4. **`reference_code` API limit is 64 while the column is 80.** Intentional: the wider column only
   accommodates the batch number copied in by the system. Raising the public limit would be a
   separate contract decision.
5. **Migration `down` for B3 is lossy for 65–80 character references** (the column narrows). This is
   inherent to the widening and documented above.
6. **Unchanged known gaps from Stage 2** — no authentication, append-only enforced by the API only,
   denormalised balance without a database trigger, unrestricted status transitions, no batch
   deletion, offset-only pagination (`PROJECT_PROGRESS.md` §18).

Stage 3 was not started. No new business feature, route, dependency or architectural change was
introduced.
