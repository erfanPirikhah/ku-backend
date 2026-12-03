# Stage 3.1 — Independent Code Review & Stage 3 Approval Audit

Date: 2026-12-03
Auditor: independent review of the actual source, schema, migrations, API and tests.
Scope: Stage 3 only — grades, chemical elements, per-grade composition limits, furnaces and
calculation parameters.

**Method:** every claim was re-checked against the code, against an isolated PostgreSQL 16 database
(`kureban_stage3_audit_test`, created for this audit and dropped afterwards), against a live HTTP
instance of the built API, and against the Docker images. The implementation report
([`STAGE_3_REPORT.md`](./STAGE_3_REPORT.md)) was treated as a claim set, not as evidence.

**No application source code, migration, DTO or test was modified during this audit.**

---

## 1. Executive summary

Stage 3 is functionally correct and internally consistent. The four new modules and the
composition-limit sub-resource behave as specified: validation is enforced in the DTOs, in the service
on the merged post-PATCH state, and again by PostgreSQL CHECK/UNIQUE/FK constraints. The two most
error-prone areas — PATCH merging and NULL semantics — were verified end-to-end and behave correctly
(PATCH merges against the stored row, explicit `null` clears only nullable bounds, omitted fields are
unchanged, and a limit with no bound left is rejected instead of looking configured). Scoped
uniqueness for calculation parameters works, including clearing one of the two scopes.

Build, 23 unit tests, 25 E2E tests, fresh-database migrations, migration revert/re-apply, 110+ live
HTTP assertions, concurrency races and both Docker builds passed, and no non-`_test` database was
touched. No P0, P1 or P2 defects were found. The remaining items are non-blocking documentation and
defence-in-depth observations (P3/INFO).

**Final decision: `APPROVED_WITH_NON_BLOCKING_ISSUES`.**

---

## 2. Final audit decision

`APPROVED_WITH_NON_BLOCKING_ISSUES`

No confirmed P0, P1 or P2 defect remains. Three non-blocking P3 findings and five INFO observations
are recorded in §12. Stage 3 can be marked complete by the project owner; Stage 4 has not started and
must not start without explicit approval.

---

## 3. Scope and environment

| Item | Value |
| --- | --- |
| Workspace | `D:\Project\New folder\kur` |
| Runtime used for live checks | Node 24 (host), NestJS 11, built `dist/` |
| Database | PostgreSQL 16 Alpine, container `kureban-db`, host port 5433 |
| Isolated audit database | `kureban_stage3_audit_test` (dropped after the audit) |
| Main development database | `kureban` — deliberately untouched and verified unchanged |
| Docker | Multi-stage image, `runtime` and `development` targets |
| Stage under review | Stage 3 only (Stage 1/2 were reviewed earlier) |

Isolation: every test, migration and HTTP probe ran against `_test` databases. The host API instance
listened on an isolated port and was stopped after the audit; the database container was stopped again
afterwards.

---

## 4. Source files inspected

All Stage 3 source, the migration, the test additions and the modules they integrate with:

- `src/modules/grades/entities/grade.entity.ts`
- `src/modules/grades/entities/grade-element-limit.entity.ts`
- `src/modules/grades/dto/grade.dto.ts`
- `src/modules/grades/dto/grade-element-limit.dto.ts`
- `src/modules/grades/composition-limits.ts` (pure relationship/range validation)
- `src/modules/grades/composition-limits.spec.ts`
- `src/modules/grades/grade-element-limit-response.ts` (response mapper, rounding)
- `src/modules/grades/grades.service.ts`
- `src/modules/grades/grades.controller.ts`
- `src/modules/grades/grade-element-limits.service.ts`
- `src/modules/grades/grade-element-limits.controller.ts`
- `src/modules/grades/grades.module.ts`
- `src/modules/chemical-elements/entities/chemical-element.entity.ts`
- `src/modules/chemical-elements/dto/chemical-element.dto.ts`
- `src/modules/chemical-elements/chemical-elements.service.ts`
- `src/modules/chemical-elements/chemical-elements.controller.ts`
- `src/modules/chemical-elements/chemical-elements.module.ts`
- `src/modules/furnaces/entities/furnace.entity.ts`
- `src/modules/furnaces/dto/furnace.dto.ts`
- `src/modules/furnaces/furnaces.service.ts`
- `src/modules/furnaces/furnaces.controller.ts`
- `src/modules/calculation-parameters/entities/calculation-parameter.entity.ts`
- `src/modules/calculation-parameters/dto/calculation-parameter.dto.ts`
- `src/modules/calculation-parameters/calculation-parameters.service.ts`
- `src/modules/calculation-parameters/calculation-parameters.controller.ts`
- `src/modules/calculation-parameters/calculation-parameters.module.ts`
- `src/database/migrations/1764550000002-GradeChemicalFurnaceConfiguration.ts`
- `src/common/{rounding,numeric.transformer,database-errors,pagination,patch-fields}.ts`
- `src/common/dto/pagination-query.dto.ts`
- `src/app.module.ts`, `src/app.setup.ts`, `package.json`
- `test/configuration.e2e-spec.ts`
- `Dockerfile`, `docker-compose.yml`
- `STAGE_3_REPORT.md`, `PROJECT_PROGRESS.md`

### 4.1 Architecture and scope verification

- The four modules follow the existing Stage 1/2 layout (entity, DTO, service, controller, module).
- Dependency injection is correct: `GradesModule` imports `ChemicalElementsModule`;
  `CalculationParametersModule` imports `GradesModule` and `FurnacesModule`; only `GradesService` is
  exported, which is all the other modules need.
- Controllers contain no business logic: they only bind `ParseUUIDPipe`/DTOs and delegate.
- Validation lives in the DTOs, cross-field/merged validation in `composition-limits.ts`, persistence and
  conflict translation in the services, and truth in the database.
- One shared helper, `rejectNullFields`, was added so explicit `null` is a 400 for non-nullable columns
  across grades, elements, furnaces and parameters, instead of surfacing as a 500.
- No new dependency was introduced (`package.json` only changes its version and scripts are unchanged).
- A source-wide search for melting orders, charge calculation, chemical-correction algorithms,
  quantometer processing, ferroalloy recommendation, metallurgical formulas, AI features or Stage 4 routes
  found only comments/labels. **Stage 3 is configuration-only.**

---

## 5. Database schema verification

Inspected from the live catalogue (`pg_constraint`, `pg_indexes`, `information_schema.columns`):

- Tables: `grades`, `chemical_elements`, `furnaces`, `grade_element_limits`,
  `calculation_parameters`.
- PKs on all five tables; unique `uq_grades_code`, `uq_chemical_elements_symbol`,
  `uq_furnaces_code`, `uq_grade_element_limits_grade_element`.
- CHECK constraints: `ck_grades_code_upper`, `ck_chemical_elements_symbol`
  (`^[A-Z]{1,3}$`), `ck_furnaces_code_upper`, `ck_furnaces_capacity_positive` (`> 0`),
  `ck_grade_element_limits_{minimum,maximum,target}` (range 0–100),
  `ck_grade_element_limits_min_max`, `ck_grade_element_limits_target_min`,
  `ck_grade_element_limits_target_max`, `ck_grade_element_limits_at_least_one`.
- FKs: `fk_grade_element_limits_{grade,element}` and
  `fk_calculation_parameters_{grade,furnace}` all `ON DELETE RESTRICT`.
- Unique expression index `uq_calculation_parameters_scope` on
  `(code, COALESCE(grade_id, 0-uuid), COALESCE(furnace_id, 0-uuid))`; lookup indexes
  `ix_grade_element_limits_element_id`, `ix_calculation_parameters_{grade_id,furnace_id}`.
- Types: percentages `numeric(8,4)` nullable, capacity `numeric(14,3)`, parameter value
  `numeric(18,6) NOT NULL`, uuid keys, `timestamptz` timestamps. No floating-point columns.

Direct-SQL probes (all executed against the isolated database):

| Probe | Result |
| --- | --- |
| `minimum_percentage = -0.0001` | rejected (`ck_grade_element_limits_minimum`) |
| `maximum_percentage = 100.0001` | rejected (`ck_grade_element_limits_maximum`) |
| `target < minimum`, `target > maximum` | rejected (`ck_…_target_min`, `ck_…_target_max`) |
| all three percentages `NULL` | rejected (`ck_…_at_least_one`) |
| `minimum > maximum` | rejected (`ck_…_min_max`) |
| duplicate `(grade_id, chemical_element_id)` | rejected (`uq_…_grade_element`) |
| same element on a different grade | accepted (verified) |
| furnace capacity `0` and `-1` | rejected (`ck_furnaces_capacity_positive`) |
| `numeric_value NULL` | rejected (`null value in column`) |
| duplicate global parameter code | rejected (`uq_calculation_parameters_scope`) |
| same code in a different grade scope | accepted (verified) |
| two SQL rows sharing a duplicate scope after clearing one scope | rejected by the unique index |
| hard `DELETE` of a referenced grade/element | rejected by the RESTRICT FK |
| non-integer / extra-decimal storage | PostgreSQL rounds to the column scale (`1.1234567 → 1.123457`, `3.123456789 → 3.1235`); the API rejects values with more decimals before they reach the database |

The `grades`/`furnaces` code columns have an upper-case CHECK; `calculation_parameters.code` does not
(see F-03).

---

## 6. Migration results

Migration `GradeChemicalFurnaceConfiguration1764550000002`, on a freshly created empty database:

| Step | Result |
| --- | --- |
| `npm run migration:run` on fresh database | exit 0 — 0000, 0001, 0002 applied in order |
| Tables after run | the five Stage 3 tables plus the six Stage 1/2 tables |
| GG25 seed | exactly one row (`GG25`, name, description), `is_active = true` |
| Composition limits / elements / furnaces / parameters seeded | `0 / 0 / 0 / 0` — **nothing invented** |
| `npm run migration:revert` | exit 0 — only `1764550000002` removed |
| Tables after revert | exactly the six Stage 1/2 tables; `migrations` lists 0000–0001 only |
| `npm run migration:run` again on the existing schema | exit 0 — recorded again (sequence id 4, timestamp/name unchanged), GG25 present once |
| Existing migrations modified | none (0000/0001 untouched) |

---

## 7. API and live HTTP results

The built API was started against the isolated database and probed directly. No response was a 5xx.

Covered: success paths, invalid bodies, missing required fields, explicit `null`, invalid UUIDs, unknown
resource IDs, duplicate records, pagination, search, filters, deactivation, database-conflict translation,
and the response envelope/error shape.

Key results:

- Grades: create/deactivate/list/search/pagination, duplicate 409 `GRADE_CODE_TAKEN`, missing code 400,
  unknown 404 `GRADE_NOT_FOUND`, `null` in non-nullable field 400 (never 500), nullable description
  cleared with `null`, detail returns `compositionLimits` and the list does not.
- Elements: symbol normalisation (`' c ' → 'C'`), duplicate 409 `CHEMICAL_ELEMENT_SYMBOL_TAKEN`,
  invalid formats (`C1`, `SILICON`, empty) 400, unknown 404, deactivation, search+filter.
- Composition limits: create 201 with one-sided limits and the missing side `NULL`, duplicate 409, all
  range/relationship/none-configured rules 400 `INVALID_COMPOSITION_LIMIT`, unknown grade/element 404,
  PATCH preserving untouched fields, clearing `minimum`/`maximum`/`target`, rejecting a fully-cleared row,
  cross-grade update 404, nonexistent limit 404, delete row → element unconfigured on the detail route.
- Furnaces: normalisation, duplicate 409, zero/negative/over-max/non-integer capacity 400,
  `nominalCapacityKg: null` 400, unknown 404, search/filter, deactivation.
- Parameters: required value (missing → 400, never stored as 0), global/grade/furnace/both scopes,
  duplicates within a scope 409, same code in different scopes accepted, unknown grade/furnace 404,
  filters by `code`/`isActive`/`gradeId`/`furnaceId`/`search`, negative and ±1e9 values, 18,6 round-trip
  (`123456789.123456` preserved), scope move colliding with an existing row 409, clearing each scope,
  deactivation, inactive filter.
- A failed scope-change PATCH leaves the stored row unchanged (no partial write).

Two assertions were initially written with wrong expectations and **confirmed correct 409 behaviour**:
clearing `gradeId` while a global row with the same code exists is correctly rejected by the scoped unique
index (`MELT_LOSS_FACTOR` collision). Clearing a scope without a collision returns 200 and both
`gradeId`/`grade` (or `furnaceId`/`furnace`) become `null`.

Totals: 54 + 56 scripted assertions with 0 server errors, plus the targeted follow-up probes (scope
clearing, inactive references, FK-RESTRICT). No unexpected 500 was observed for any validation or conflict
case.

Inactive references (verified actual behaviour):

- Deactivated grade and furnace can still be used as a parameter scope (201) and a deactivated grade can
  still receive a new composition limit (201).
- A deactivated element can still be added as a composition limit (201).
- Only the grade/furnace cases are documented in the report; the element case is not (§12, I-01).

### Swagger

`/api/docs-json` is served. All 25 Stage 3 operations exist for the 10 expected paths, with the expected
methods, tags and summaries; request bodies reference the DTO schemas (`CreateGradeDto`, etc.). The detail
route response documents `compositionLimits`.

Non-blocking gaps: success responses are generic (`{ "type": "object" }` or arrays of objects), the list
route has no response schema at all, the envelope is not documented, and no 4xx/error response is
documented (see F-01).

---

## 8. Unit and E2E test results

Actually executed:

| Command | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npm test` | **4 suites / 23 tests passed** (8 composition-limit tests) |
| `npm run test:e2e` (isolated `_test` DB) | **3 suites / 25 tests passed** |

The E2E suite covers the grade lifecycle, element lifecycle, limit lifecycle (incl. merged PATCH validation,
clearing and delete-means-unconfigured), furnace lifecycle, parameter scoping/filtering/scope moves, direct SQL
constraints, and Swagger path presence. Stage 1 and Stage 2 suites pass unchanged.

Coverage gaps in the committed suite (verified live instead, see I-06): clearing `maximum` alone, clearing
`target` alone, updating a limit of another grade, a nonexistent limit id, and "minimum-only PATCH preserves
maximum and target" are not separate assertions in `test/configuration.e2e-spec.ts`.

---

## 9. Concurrency test results

Executed live with parallel requests:

| Race | Result |
| --- | --- |
| 8 concurrent creations of the same grade code | 1×201, 7×409 `GRADE_CODE_TAKEN`, 0×500 |
| 8 concurrent creations of the same element symbol | 1×201, 7×409 `CHEMICAL_ELEMENT_SYMBOL_TAKEN`, 0×500 |
| 8 concurrent creations of the same furnace code | 1×201, 7×409, 0×500 |
| 8 concurrent creations of the same global parameter code | 1×201, 7×409, 0×500 |
| Same parameter code in two different grade scopes | 2×201 (correct) |
| 2 concurrent PATCHes of the same composition limit | both 200; final row valid (min 1 / max 2); 10 further racing pairs kept the row valid |
| Direct SQL validity after all races | 0 invalid composition-limit rows |

No race produced an invalid stored row or a 5xx. Concurrent updates to the same limit are last-write-wins:
the full entity is saved, so the final row is always one of the individually valid states (lost update,
but never a merged invalid state). This is recorded as INFO-04, not a defect.

---

## 10. Docker results

| Check | Result |
| --- | --- |
| `docker build` runtime target | exit 0 (`kureban-audit:runtime`, 412 MB) |
| `docker build --target development` | exit 0 (`kureban-audit:dev`, 591 MB) |
| Runtime container started on the isolated DB | health 200 (`"database":"up"` after 2 s), `GET /api/grades` 200 with the envelope, `/api/docs-json` 200 |
| Production migration CLI inside the image | `migration:show -d dist/database/data-source.js` lists all three migrations as executed |
| Development container started | health 200 after 10 s, `GET /api/grades` 200 |
| Full `docker compose up` (db + api orchestration) | not run in this audit (db + api were exercised separately) |
| Migrations applied automatically by the image | no — still an explicit step, as documented |

The previously unverified Docker item from Stage 2/Stage 3 reports is now verified for both targets.

---

## 11. Regression results

- `git diff` shows the working tree contains **two independent change sets**: the uncommitted Stage 2.1
  fix set (B1–B5) and the Stage 3 additions. The Stage 3 additions are confined to new module folders,
  the new migration, `app.module.ts`, `app.setup.ts`, `package.json` (version only), two new shared helpers
  (`patch-fields.ts`, `is-not-future-date.constraint.ts`) and `test/configuration.e2e-spec.ts`.
- The Stage 2 files touched in the tree are exactly the previously reviewed B1–B5 fixes
  (batch listing order path, `reference_code` widening, adjustment policy, `rejectNullFields` in
  categories/materials/batches, future-date validator). No Stage 3 edit changed their behaviour.
- `test/materials-inventory.e2e-spec.ts` changes are additive (266 insertions, no deletions); no Stage 1 or
  Stage 2 test was removed or weakened. `test/app.e2e-spec.ts` is unchanged.
- Stage 1/2 E2E suites pass, and the Stage 1 infrastructure E2E suite passes unchanged.
- The main development database remains untouched: 1 migration (Stage 1), only the six Stage 2 tables, no
  Stage 3 tables.

---

## 12. Findings by severity

### P0 — Critical
None.

### P1 — High
None.

### P2 — Medium
None.

### P3 — Low / non-blocking

**F-01 — Swagger success responses are generic and error responses are undocumented.**
Severity P3. Affected: all Stage 3 controllers / `/api/docs-json`.
Evidence: `GET /api/grades` has no response content schema; `GET /api/grades/{id}` returns
`{"schema":{"type":"object"}}`; the element-limit list returns `{"type":"array","items":{"type":"object"}}`;
no operation documents a 4xx response, although 400/404/409 are part of the contract.
Expected: meaningful success response schemas and documented error responses.
Actual: untyped success schemas, no error responses.
Recommended fix: annotate responses with `@ApiOkResponse`/`@ApiCreatedResponse`/`@ApiResponse` using the
response interfaces (already exported) or response DTOs. This was already a known non-blocking issue for
Stage 2 (known issue 11) and is carried forward.

**F-02 — `calculation_parameters.code` has no database upper-case/format CHECK.**
Severity P3. Affected: `calculation_parameters` table / `1754550000002` migration.
Evidence: `grades.code` and `furnaces.code` have `CHECK (code = upper(code))`; `calculation_parameters`
has no equivalent. Direct SQL accepted `code = 'lower'` next to an existing `'P'`; the API always normalises
to upper case (`'melt_loss_factor' → 'MELT_LOSS_FACTOR'`), so the API contract is unaffected.
Expected: direct SQL should not be able to create a semantically duplicate code that differs only by case.
Actual: a lower-case direct insert is accepted and is not considered a duplicate by the unique index.
Recommended fix: add `CK_calculation_parameters_code_upper` in a new migration (do not edit the existing
one); this is defence-in-depth only.

**F-03 — `STAGE_3_REPORT.md` claims Stage 1/Stage 2 behaviour was not modified without noting the
uncommitted Stage 2.1 change set in the same working tree.**
Severity P3 (documentation accuracy). Affected: `STAGE_3_REPORT.md` §1/§7, `PROJECT_PROGRESS.md` §3.
Evidence: the report says "Existing Stage 1 and Stage 2 behaviour was not modified ... without touching
Stage 2 code paths", while `git diff` shows Stage 2 modules modified by the B1–B5 fixes. Those changes
belong to Stage 2.1, not Stage 3, and are independently reviewed, but the report does not say so.
Expected: the report should distinguish the Stage 2.1 fix set from the Stage 3 change set.
Actual: a reader of the report alone would conclude the tree contains only Stage 3 changes.
Recommended fix: add one sentence to the report noting the uncommitted Stage 2.1 fix set (already reviewed)
and that Stage 3 itself did not modify Stage 1/2 behaviour.

### INFO — design observations / documented decisions

- **I-01 — Deactivated elements can still be configured for a grade.** Verified: a limit was created (201)
  for a deactivated element. Deactivated grades and furnaces being usable is documented (known issues 18 and
  §9); the element case is not explicitly documented. Requires a foundry decision, not a fix.
- **I-02 — Scoped uniqueness is a `COALESCE` sentinel convention**, documented in known issue 19.
  Verified correct, including clearing one of the two scopes.
- **I-03 — `GET /api/grades` intentionally omits composition limits** (documented in known issue 20);
  the detail route includes them and this was verified.
- **I-04 — Concurrent PATCHes to the same limit are last-write-wins.** The full entity is saved, so the
  final row is always one of the individually valid states; no invalid merged state is possible and direct
  SQL found 0 invalid rows after 10 racing pairs. There is no optimistic locking/version column.
- **I-05 — API caps are stricter than the column ranges.** `numericValue` is capped at ±1e9
  (`numeric(18,6)` could hold more) and capacities at 1e9 (`numeric(14,3)` could hold more). This is a
  documented policy limit, not a defect.
- **I-06 — Several PATCH permutations are only verified live, not in the committed E2E suite** (see §8).
- **I-07 — Inactive grade still accepts new limits and parameters** (verified), consistent with the
  documented "configuration writes are allowed" decision.

---

## 13. Unresolved business decisions (carried forward)

All items in `PROJECT_PROGRESS.md` §17 and §18 remain open and were not resolved or invented:
GG25 element set and limits, element catalogue contents, parameter semantics/units/code global uniqueness,
combined grade+furnace scope rules, inactive-reference policy (including the newly observed inactive
element), limit history auditing, and furnace technical parameters. I-01 should be added to that list.

---

## 14. Items not verified

1. Full `docker compose up` orchestration (db + api together) was not run; both containers and both image
   targets were started individually against the isolated database.
2. Concurrency was tested with 8 parallel requests and 10 racing pairs, not under sustained high load or
   across serializable transaction isolation.
3. Real foundry values (GG25 limits, element set, parameter semantics) cannot be verified: no approved
   business data exists yet.
4. Production deployment / migration execution against the main `kureban` database was deliberately not run
   (it has no Stage 3 schema).
5. Authentication/authorization are out of scope and are not implemented; no auth checks were made.
6. There is no frontend, so no browser/UI verification applies.
7. PostgreSQL trigger-level guarantees (e.g. balance/updated_at) are absent by design and were not verified.

---

## 15. Recommended remediation order

1. F-01 (Swagger response/error documentation) — improves the public contract; low risk.
2. F-02 (`calculation_parameters.code` upper-case CHECK in a new migration) — defence-in-depth.
3. F-03 (clarify the Stage 2.1 vs Stage 3 change sets in `STAGE_3_REPORT.md`).
4. I-01 (decide whether inactive elements may be configured, then document it).
5. Add the missing PATCH permutations from §8 to the committed E2E suite.
6. When Stage 4 begins: its own review, and consider optimistic locking for concurrent configuration edits.

Stage 4 has not been started and must not start without the project owner's explicit approval.
