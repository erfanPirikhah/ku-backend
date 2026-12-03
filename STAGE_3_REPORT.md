# Stage 3 — Grade, Chemical Elements, Furnace & Calculation Parameters

Date: 2026-12-03
Scope: configuration and data management only. **No melting calculation, no metallurgical
formula, and no Stage 4 work was implemented.**

---

## 1. Implementation summary

Four modules were added to the existing NestJS / TypeORM / PostgreSQL modular monolith, following
the Stage 1 and Stage 2 conventions (response envelope, error codes, `class-validator` DTOs,
offset pagination, `synchronize: false`, explicit migrations, NestJS Swagger tags):

| Module | Purpose |
| --- | --- |
| `src/modules/chemical-elements` | Element catalogue (name, unique symbol, description, active) |
| `src/modules/grades` | Grade CRUD plus per-grade composition limits for individual elements |
| `src/modules/furnaces` | Furnace CRUD (unique code, nominal capacity in kg, active) |
| `src/modules/calculation-parameters` | Configuration values for future calculation services |

Existing Stage 1 and Stage 2 **behaviour** was not modified by Stage 3. Two new shared pieces were
added without touching Stage 2 code paths: `grade-element-limit-response.ts` (pure response mapper),
and the existing `roundTo`/`roundPercent`/`rejectNullFields` helpers were reused.

**Working-tree note (see also Stage 3.2):** the working tree contains more than Stage 3. It also
holds the uncommitted, independently reviewed Stage 2.1 fix set (B1–B5: batch listing, explicit
`null` rejection, `reference_code` widening, adjustment policy, future-date validation), which
modifies Stage 2 files. Those changes belong to Stage 2.1, not to Stage 3; a reader of `git diff`
sees both change sets together. Stage 3 itself did not modify Stage 1 or Stage 2 behaviour.

**No computing code exists:** `charge calculation`, `chemical correction`, `quantometer`, `ferroally`,
and melting-order endpoints are absent from the codebase. Stage 3 stores configuration and validates
it; it never interprets it.

---

## 2. New entities and database relationships

```
grades 1 ── N grade_element_limits N ── 1 chemical_elements
grades 1 ── N calculation_parameters
furnaces 1 ── N calculation_parameters
```

| Table | Columns | Constraints |
| --- | --- | --- |
| `grades` | `id` uuid PK, `name` varchar(160), `code` varchar(40) unique, `description` text NULL, `is_active` bool default true, timestamps | `ck_grades_code_upper` (`code = upper(code)`) |
| `chemical_elements` | `id` uuid PK, `name` varchar(120), `symbol` varchar(8) unique, `description` text NULL, `is_active` bool, timestamps | `ck_chemical_elements_symbol` (`symbol ~ '^[A-Z]{1,3}$'`) — format only, no fixed element list |
| `furnaces` | `id` uuid PK, `name` varchar(160), `code` varchar(40) unique, `nominal_capacity_kg` numeric(14,3), `description` text NULL, `is_active` bool, timestamps | `ck_furnaces_code_upper`, `ck_furnaces_capacity_positive` (`> 0`) |
| `grade_element_limits` | `id` uuid PK, `grade_id` uuid NOT NULL, `chemical_element_id` uuid NOT NULL, `minimum_percentage` numeric(8,4) NULL, `maximum_percentage` numeric(8,4) NULL, `target_percentage` numeric(8,4) NULL, `notes` text NULL, timestamps | `uq_grade_element_limits_grade_element`, range checks per percentage, `min <= max`, `target >= min`, `target <= max`, `at least one limit configured`; FKs `ON DELETE RESTRICT` |
| `calculation_parameters` | `id` uuid PK, `code` varchar(80), `name` varchar(160), `numeric_value` **numeric(18,6) NOT NULL**, `unit` varchar(32) NULL, `description` text NULL, `is_active` bool, `grade_id` uuid NULL, `furnace_id` uuid NULL, timestamps | unique expression index `uq_calculation_parameters_scope` on `(code, COALESCE(grade_id, …0), COALESCE(furnace_id, …0))`; FKs `ON DELETE RESTRICT` |

All foreign keys use `ON DELETE RESTRICT`, so Stage 2 and Stage 3 history stays referentially intact.
No floating-point columns are used.

---

## 3. API endpoints (global prefix `/api`)

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/grades` | Create a grade (identity only; no limits assumed) |
| GET | `/api/grades` | List grades (`isActive`, `search`, pagination) |
| GET | `/api/grades/:id` | Retrieve a grade **with** its configured composition limits |
| PATCH | `/api/grades/:id` | Update grade identity data |
| DELETE | `/api/grades/:id` | Deactivate a grade (no hard delete) |
| POST | `/api/grades/:gradeId/element-limits` | Configure a composition limit for an element |
| GET | `/api/grades/:gradeId/element-limits` | List configured limits (ordered by element symbol) |
| GET | `/api/grades/:gradeId/element-limits/:id` | Retrieve one limit |
| PATCH | `/api/grades/:gradeId/element-limits/:id` | Update a limit (`null` clears a bound) |
| DELETE | `/api/grades/:gradeId/element-limits/:id` | Remove a limit (element becomes unconfigured) |
| POST | `/api/chemical-elements` | Create an element |
| GET | `/api/chemical-elements` | List elements (`isActive`, `search`, pagination) |
| GET | `/api/chemical-elements/:id` | Retrieve an element |
| PATCH | `/api/chemical-elements/:id` | Update an element |
| DELETE | `/api/chemical-elements/:id` | Deactivate an element |
| POST | `/api/furnaces` | Create a furnace |
| GET | `/api/furnaces` | List furnaces (`isActive`, `search`, pagination) |
| GET | `/api/furnaces/:id` | Retrieve a furnace |
| PATCH | `/api/furnaces/:id` | Update a furnace |
| DELETE | `/api/furnaces/:id` | Deactivate a furnace |
| POST | `/api/calculation-parameters` | Store a parameter value |
| GET | `/api/calculation-parameters` | List parameters (`code`, `isActive`, `gradeId`, `furnaceId`, `search`, pagination) |
| GET | `/api/calculation-parameters/:id` | Retrieve a parameter |
| PATCH | `/api/calculation-parameters/:id` | Update a parameter |
| DELETE | `/api/calculation-parameters/:id` | Deactivate a parameter |

Responses use the existing envelope (`{ success, data }` / `{ success: false, error }`); list endpoints
return `{ items, meta }` with the same page size rules as Stage 2 (default 20, max 100).

### Error codes added in Stage 3

| Code | Status | Meaning |
| --- | --- | --- |
| `GRADE_CODE_TAKEN` | 409 | Duplicate grade code |
| `GRADE_NOT_FOUND` | 404 | Unknown grade |
| `GRADE_ELEMENT_LIMIT_EXISTS` | 409 | The grade already has a limit for that element |
| `GRADE_ELEMENT_LIMIT_NOT_FOUND` | 404 | Unknown limit (or not part of that grade) |
| `INVALID_COMPOSITION_LIMIT` | 400 | Composition bounds are inconsistent or empty |
| `CHEMICAL_ELEMENT_SYMBOL_TAKEN` | 409 | Duplicate element symbol |
| `CHEMICAL_ELEMENT_NOT_FOUND` | 404 | Unknown element |
| `FURNACE_CODE_TAKEN` | 409 | Duplicate furnace code |
| `FURNACE_NOT_FOUND` | 404 | Unknown furnace |
| `CALCULATION_PARAMETER_CODE_TAKEN` | 409 | Duplicate code within the grade/furnace scope |
| `CALCULATION_PARAMETER_NOT_FOUND` | 404 | Unknown parameter |

Swagger: tags `grades`, `chemical-elements`, `furnaces`, `calculation-parameters`; document version 0.3.0.

---

## 4. Migration details

`src/database/migrations/1764550000002-GradeChemicalFurnaceConfiguration.ts`
(`GradeChemicalFurnaceConfiguration1764550000002`)

- `up()` creates the five tables in dependency order, then the unique scoped index and lookup indexes.
- Seeds **only** the GG25 grade identity (`code = 'GG25'`, name, description stating that limits are
  not configured) with `ON CONFLICT (code) DO NOTHING`. **No limit rows, no element rows, no
  composition values and no parameter values are seeded.**
- `down()` drops the tables in reverse order; the seeded row disappears with `grades`.
- Existing Stage 1/2 migrations are untouched; no historical migration was edited or rewritten.

Verification (fresh database `kureban_stage3_test`):

| Step | Result |
| --- | --- |
| `npm run migration:run` (3 migrations) | exit 0; `migrations` holds 0000, 0001, 0002 |
| `grades` after migration | `GG25`, `grade_element_limits` count **0** |
| `npm run migration:revert` (0002) | exit 0; remaining tables are exactly the Stage 2 set |
| `npm run migration:run` again (existing schema) | exit 0; migration recorded again |

---

## 5. Validation rules

### Grades
| Field | Rule |
| --- | --- |
| `name` | trimmed, 1–160 |
| `code` | trimmed, upper-cased, 1–40, `^[A-Z0-9][A-Z0-9_-]*$`, unique |
| `description` | optional, ≤ 2000, empty → `null` |
| PATCH | `null` for non-nullable fields → 400; `description: null` clears |
| DELETE | deactivates, never hard-deletes |

### Chemical elements
| Field | Rule |
| --- | --- |
| `name` | trimmed, 1–120 |
| `symbol` | trimmed, upper-cased, 1–3 letters `^[A-Z]{1,3}$`, unique |
| `description` | optional/nullable like grades |
| DELETE | deactivates |

### Composition limits
| Rule | Behaviour |
| --- | --- |
| Percentage range | each of min/max/target ∈ [0, 100], ≤ 4 decimals |
| `minimumPercentage` > `maximumPercentage` | 400 `INVALID_COMPOSITION_LIMIT` |
| `targetPercentage` outside min/max | 400 `INVALID_COMPOSITION_LIMIT` |
| No field supplied at all | 400 `INVALID_COMPOSITION_LIMIT` (never defaulted) |
| One-sided limits (min only / max only) | valid, the missing side stays `null` |
| Duplicate element for the same grade | 409 `GRADE_ELEMENT_LIMIT_EXISTS` |
| Unknown grade / element | 404 |
| PATCH `null` | clears that bound; the merged row is re-validated |
| DELETE | removes the row — the element is then **unconfigured**, never zero |

### Furnaces
| Field | Rule |
| --- | --- |
| `name` | trimmed, 1–160 |
| `code` | trimmed, upper-cased, 1–40, `^[A-Z0-9][A-Z0-9_-]*$`, unique |
| `nominalCapacityKg` | number, > 0, ≤ 1 000 000 000, ≤ 3 decimals (numeric(14,3)) |
| `description` | optional/nullable |
| DELETE | deactivates; no technical parameters were invented |

### Calculation parameters
| Field | Rule |
| --- | --- |
| `code` | trimmed, upper-cased, 1–80, `^[A-Z0-9][A-Z0-9_.-]*$` |
| `name` | trimmed, 1–160 |
| `numericValue` | **required**, ≤ 6 decimals, ±1e9; a missing value is a 400, never stored as 0 |
| `unit` | optional, ≤ 32, `null` clears |
| `description` | optional, ≤ 2000, `null` clears |
| `gradeId` / `furnaceId` | optional UUIDs, validated to exist; `null` clears the scope |
| Duplicate `code` in the same scope | 409 `CALCULATION_PARAMETER_CODE_TAKEN` |

---

## 6. Unit and E2E test results

Unit tests (`npm test`, no database):

```
PASS src/modules/grades/composition-limits.spec.ts
PASS src/modules/analyses/analysis-value.spec.ts
PASS src/config/environment.spec.ts
PASS src/modules/inventory/inventory-quantity.spec.ts
Test Suites: 4 passed, 4 total
Tests:       23 passed, 23 total
```

The 8 new unit tests cover: two-sided and one-sided ranges, inclusive targets, single-sided with
target, min > max, target below/above, empty configuration, and percentages outside 0–100.

E2E tests (`npm run test:e2e`, real PostgreSQL 16, isolated `_test` database, 3 suites):

```
PASS test/app.e2e-spec.ts                  (Stage 1, unchanged)
PASS test/materials-inventory.e2e-spec.ts    (Stage 2, unchanged, 18 tests)
PASS test/configuration.e2e-spec.ts          (Stage 3)
Test Suites: 3 passed, 3 total
Tests:       25 passed, 25 total
```

New Stage 3 E2E coverage:

- Grades: create GG25 with `compositionLimits: []`, duplicate code 409, update, explicit `null` 400,
  list filter/search/pagination, deactivate, unknown 404.
- Elements: create with normalised symbol, duplicate 409, invalid symbol formats 400, listing order,
  update, deactivate, unknown 404.
- Limits: configure C and a max-only Si limit, detail exposes both with the missing bound `null`,
  duplicate 409, unknown element/grade 404, out-of-range and relationship rejections, merged-value
  re-validation on PATCH, clearing a bound, rejecting a fully cleared row, deleting the row (element
  unconfigured), unknown limit 404.
- Furnaces: create, duplicate 409, zero and negative capacity 400, update, zero capacity on PATCH 400,
  list filter, deactivate, unknown 404.
- Parameters: required value (missing → 400), global/grade/furnace scopes, duplicates per scope 409,
  same code in different scopes allowed, unknown grade/furnace 404, filtering by code/isActive/grade/
  furnace, update, explicit `null` value 400, moving scope, clearing scope with `null`, deactivate.
- Database constraints directly: duplicate grade code, `min > max`, limit with no configured value,
  foreign key on an unknown grade, zero furnace capacity, missing parameter value, duplicate global
  parameter code rejected while the same code per grade is accepted.
- Swagger: every Stage 3 path documented; `/api/grades` is GET+POST, `/api/grades/{id}` is
  GET+PATCH+DELETE.

---

## 7. Build and Docker results

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npm test` | 4 suites / 23 tests passed |
| `npm run test:e2e` | 3 suites / 25 tests passed |
| `docker build -t kureban-api:stage3-runtime .` | exit 0 |
| `docker build --target development .` | exit 0 |
| Migration up on a fresh database | exit 0 |
| Migration down and re-up on an existing schema | exit 0 |

---

## 8. Known limitations

1. **No authentication or authorization** — every endpoint is public, as in Stages 1 and 2.
2. **Deletion semantics are API-level only** for grades, elements, furnaces and parameters; direct SQL
   could still delete rows. Composition-limit rows *are* deletable through the API by design.
3. **Inactive furnaces are not blocked from reference.** An inactive furnace can still be referenced by a
   parameter; the "not available for future melting orders" rule belongs to the future melting-order
   stage, which does not exist yet.
4. **Scoped uniqueness uses a `COALESCE` sentinel UUID** because PostgreSQL treats `NULL`s as distinct
   in unique indexes. A parameter whose real id equals the all-zero UUID sentinel is effectively
   impossible (`gen_random_uuid()` never returns it), but the sentinel is a convention, not a semantic
   constraint.
5. **`GET /api/grades` does not include composition limits** (only the detail route does). This avoids
   a one-to-many join under `take`, which can truncate relation rows; clients must use
   `/api/grades/:id` or `/api/grades/:gradeId/element-limits` for limits.
6. **Composition-limit lists are unpaginated** (no `page`/`limit`), since the set is bounded by the
   element catalogue.
7. **Quantities are JavaScript numbers** at the documented scale (`numeric(14,3)`, `numeric(18,6)`).
   Extreme values beyond ±1e9 are rejected by validation.
8. **No status/workflow on configuration entities**; `is_active` is a single flag without history.
9. **No bulk operations** and **no rate limiting / request ids**.
10. **Stage 2 E2E suite still truncates its tables** and refuses non-`_test` database names; the
    Stage 3 suite does the same for its own tables.

---

## 9. Unresolved decisions (documented, not invented)

| Topic | Current behaviour | Needs foundry decision |
| --- | --- | --- |
| GG25 composition limits | Not configured; seeded grade has none | The approved GG25 element set and min/max/target values |
| Seed data | Only GG25 identity | Whether other grades or the element catalogue should be seeded |
| Element catalogue contents | Not seeded (C, Si, Mn, P, S are examples only) | Which elements the foundry tracks |
| Parameter scope/uniqueness | Per `(code, grade, furnace)` with `NULL` as its own scope | Whether a code must be globally unique instead |
| Parameter value semantics | Free-form numeric value with an optional unit | Units, ranges and which parameters exist |
| Grade/furnace references on parameters | Both optional, independent | Whether a parameter may reference both at once |
| Inactive grade references | Allowed for configuration writes | Whether inactive grades can receive new limits/parameters |
| Limit deletion | Allowed (removes configuration) | Whether limit history should be audited |
| Operation on an empty limit row | Rejected with 400 | Whether a row with no limits should be storable at all |
| Furnace technical parameters | Not modelled | Which parameters (if any) are required |

No metallurgical formula, coefficient, recovery factor, target range or composition value was invented
anywhere in Stage 3. `PROJECT_PROGRESS.md` §17 remains the authoritative "pending configuration" list.

---

## 10. Stage 4 not started

Confirmed: no melting order, initial charge, raw-material quantity, chemical correction, quantometer,
ferroalloy recommendation, melting history, report, archive, AI feature or frontend code was added.
Stage 4 work was not started.
