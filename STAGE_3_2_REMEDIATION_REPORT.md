# Stage 3.2 — Audit Remediation Report

Date: 2026-12-03
Scope: the non-blocking findings from [`STAGE_3_1_CODE_REVIEW.md`](./STAGE_3_1_CODE_REVIEW.md)
(F-01, F-02, F-03, I-01, I-06).

**Stage 4 was not started.** No melting calculation, metallurgical formula, melting order or
correction logic was added. No unresolved business decision was changed.

Change-set separation: this remediation is its own change set. The working tree also still
contains the uncommitted Stage 2.1 fix set (B1–B5) and the Stage 3 additions, both reviewed
earlier. Stage 3.2 touches only Stage 3 controllers, new response-schema files, one new
migration, the Stage 3 E2E suite and documentation.

---

## 1. Findings resolved

| Finding | Severity | Resolution |
| --- | --- | --- |
| F-01 — generic/absent Swagger success schemas, undocumented 4xx responses | P3 | Resolved. Every Stage 3 operation now documents a concrete success schema (envelope, `items` + `meta` for lists, and the delete payload) and its 400/404/409 responses. API payloads are unchanged. |
| F-02 — no upper-case CHECK on `calculation_parameters.code` | P3 | Resolved. New migration `AddCalculationParameterCodeConstraint1764550000003` adds `ck_calculation_parameters_code_upper`; the original Stage 3 migration is untouched. |
| F-03 — `STAGE_3_REPORT.md` implied the tree contains only Stage 3 changes | P3 | Resolved. `STAGE_3_REPORT.md` now states that the working tree also contains the uncommitted, independently reviewed Stage 2.1 fix set, and that Stage 3 itself did not change Stage 1/2 behaviour. |
| I-01 — inactive chemical element policy unrecorded | INFO | Recorded in `PROJECT_PROGRESS.md` §18 as an unresolved foundry decision. Application behaviour was **not** changed. |
| I-06 — PATCH permutations only verified live | INFO | Resolved for coverage. Six regression tests added to `test/configuration.e2e-spec.ts` (see §5). |

Remaining INFO findings (I-02, I-03, I-04, I-05, I-07) are unchanged and still documented.

---

## 2. Files changed

New files:

- `src/common/swagger/api-response.dto.ts` — response-side Swagger schemas for the envelope,
  page `meta`, error payload and delete payload.
- `src/modules/grades/dto/grade-response.dto.ts` — grade, grade summary, composition limit,
  element reference and their envelope/list schemas.
- `src/modules/chemical-elements/dto/chemical-element-response.dto.ts` — element response schemas.
- `src/modules/furnaces/dto/furnace-response.dto.ts` — furnace response schemas.
- `src/modules/calculation-parameters/dto/calculation-parameter-response.dto.ts` — parameter
  response schemas.
- `src/database/migrations/1764550000003-AddCalculationParameterCodeConstraint.ts` — the new
  migration.
- `STAGE_3_2_REMEDIATION_REPORT.md` — this report.

Modified files:

- `src/modules/grades/grades.controller.ts`
- `src/modules/grades/grade-element-limits.controller.ts`
- `src/modules/chemical-elements/chemical-elements.controller.ts`
- `src/modules/furnaces/furnaces.controller.ts`
- `src/modules/calculation-parameters/calculation-parameters.controller.ts`
  (response documentation only; method names, routes, DTOs and service calls are unchanged)
- `test/configuration.e2e-spec.ts` (additive: new PATCH test, F-02 constraint test, stronger
  Swagger assertions)
- `STAGE_3_REPORT.md`, `PROJECT_PROGRESS.md`

Not modified: services, entities, request DTOs, `app.module.ts`, `app.setup.ts`, `package.json`,
the Stage 3 migration `1764550000002`, all Stage 1/2 migrations and all Stage 1/2 source and
tests.

---

## 3. New migration details

`src/database/migrations/1764550000003-AddCalculationParameterCodeConstraint.ts`
(`AddCalculationParameterCodeConstraint1764550000003`)

```sql
-- up()
ALTER TABLE "calculation_parameters"
ADD CONSTRAINT "ck_calculation_parameters_code_upper" CHECK ("code" = upper("code"))

-- down()
ALTER TABLE "calculation_parameters"
DROP CONSTRAINT "ck_calculation_parameters_code_upper"
```

- Constraint name follows the existing convention (`ck_grades_code_upper`,
  `ck_furnaces_code_upper`).
- `down()` removes only the newly added constraint; it does not touch the scoped uniqueness
  expression index `uq_calculation_parameters_scope` or any other constraint.
- The API already normalises codes to upper case, so no API behaviour changes. The constraint
  only stops direct SQL from creating a case-only duplicate.

Direct-SQL verification on the isolated database `kureban_stage3_2_test`:

| Check | Result |
| --- | --- |
| Constraint present after `up` | `ck_calculation_parameters_code_upper` listed |
| Existing rows (GG25 seed, existing parameters) | Valid; migration applied without rewriting data |
| `code = 'lower_code'` | **Rejected** (`violates check constraint "ck_calculation_parameters_code_upper"`) |
| Mixed case (the same CHECK) | **Rejected** — `code = upper(code)` fails for any non-upper-case value |
| `code = 'UPPER_CODE'` | **Accepted** (`INSERT 0 1`) |
| `migration:revert` | exit 0 — constraint count 0 afterwards |
| `migration:run` again | exit 0 — constraint restored, GG25 still exactly one row |

The uniqueness scope (`code`, grade, furnace) is unchanged.

---

## 4. Swagger verification

`GET /api/docs-json` was fetched by the E2E suite after the changes. The assertions verified that a
concrete schema **reference** is present on every Stage 3 operation and that the named schemas are
published. They did not compare the generated schemas with the payloads returned by a running API;
the reference-resolution and payload-conformance checks were added later, in Stage 3.4.

> **Qualification added 2026-12-04 (Stage 3.4).** A schema reference being present is not proof that
> it resolves or that the documented shape matches the live response. The Stage 3.3 independent
> audit re-checked the generated document at runtime and found two defects in this change set:
> **NEW-01** — `ApiErrorResponseDto.error.details` was a raw `$ref` to an unregistered
> `ApiErrorDetailDto`, so the reference did not resolve (P2); **NEW-02** — the element-limit list was
> documented as `data: { items }` while the endpoint returns `data: [ ... ]` (P3). Both were fixed
> and verified in Stage 3.4 (see `STAGE_3_4_REMEDIATION_REPORT.md`); the remaining schema references
> listed below were confirmed correct by that audit.

- All 10 Stage 3 paths and 25 operations remain present, with the same methods, tags and
  summaries; request DTO schemas are unchanged.
- Success responses now reference concrete schemas:
  - `GET /api/grades` → `GradeListEnvelopeDto` (`data.items[]` + `data.meta`), previously no
    schema at all.
  - `POST /api/grades`, `GET/PATCH/DELETE /api/grades/{id}` → `GradeEnvelopeDto`.
  - `GET /api/grades/{gradeId}/element-limits` → `GradeElementLimitListEnvelopeDto`.
  - `POST/GET/PATCH /api/grades/{gradeId}/element-limits/{id}` →
    `GradeElementLimitEnvelopeDto`; `DELETE` → `GradeElementLimitDeletedEnvelopeDto`.
  - `GET /api/chemical-elements` → `ChemicalElementListEnvelopeDto`; single routes →
    `ChemicalElementEnvelopeDto`.
  - `GET /api/furnaces` → `FurnaceListEnvelopeDto`; single routes → `FurnaceEnvelopeDto`.
  - `GET /api/calculation-parameters` → `CalculationParameterListEnvelopeDto`; single routes →
    `CalculationParameterEnvelopeDto`.
- The envelope is documented on every operation (`success`, `data`), list pages document
  `items` and `meta` (`page`, `limit`, `total`, `totalPages`), and nullable fields are marked
  `nullable: true` (`compositionLimits` percentages, `unit`, scope references, nested
  grade/furnace).
- Error responses documented with the real error shape (`success: false`, `error.statusCode`,
  `error.code`, `error.message`, `error.details[]`, `timestamp`, `path`):
  - 400 (`BAD_REQUEST`, plus `INVALID_COMPOSITION_LIMIT` on limit writes) on every Stage 3
    operation;
  - 404 (`GRADE_NOT_FOUND`, `GRADE_ELEMENT_LIMIT_NOT_FOUND`,
    `CHEMICAL_ELEMENT_NOT_FOUND`, `FURNACE_NOT_FOUND`,
    `CALCULATION_PARAMETER_NOT_FOUND`) on the affected routes;
  - 409 (`GRADE_CODE_TAKEN`, `GRADE_ELEMENT_LIMIT_EXISTS`,
    `CHEMICAL_ELEMENT_SYMBOL_TAKEN`, `FURNACE_CODE_TAKEN`,
    `CALCULATION_PARAMETER_CODE_TAKEN`) on the writes that can conflict.
- No API response payload was changed; response DTOs are documentation-only classes and are
  never instantiated by the services.

---

## 5. New E2E tests

Added to `test/configuration.e2e-spec.ts` (isolated `_test` database; the suite still truncates
only its own tables and refuses non-`_test` database names):

New `it('merges PATCH updates against the stored composition limit')`:

1. Clearing only `maximumPercentage` keeps minimum and target when the merged result is valid.
2. Clearing only `targetPercentage` keeps minimum and maximum.
3. Updating a limit through another grade returns 404 `GRADE_ELEMENT_LIMIT_NOT_FOUND`, and the
   row is unchanged through its owning grade.
4. Updating a nonexistent limit returns 404 `GRADE_ELEMENT_LIMIT_NOT_FOUND`.
5. Updating only `minimumPercentage` keeps the stored maximum and target.
6. Explicit `null` is applied first and the final merged configuration is validated: clearing
   `maximumPercentage` while changing the target to 6 is accepted, a later minimum of 7 against
   the merged target 6 is rejected with 400 `INVALID_COMPOSITION_LIMIT`, and the stored row is
   unchanged after the rejected PATCH.

Extended existing tests:

- Database-constraint test now asserts F-02 directly: a lower-case `calculation_parameters.code`
  is rejected and an upper-case one is accepted.
- Swagger test now asserts concrete response schema references for every Stage 3 list/detail
  route, that every Stage 3 operation documents a 400, that 409/404 are documented where they
  apply, and that `GradeListResponseDto`, `PageMetaDto`, `ApiErrorResponseDto` and
  `GradeElementLimitResponseDto` are published in `components.schemas`.

No existing test was removed or weakened.

---

## 6. Build and test results

All commands were executed in this environment:

| Command | Result |
| --- | --- |
| `npm run build` | **exit 0** |
| `npm test` | **4 suites / 23 tests passed** |
| `npm run test:e2e` (isolated `kureban_stage3_2_test`) | **3 suites / 26 tests passed** (25 previous + 1 new PATCH suite) |
| Fresh-schema migrations (0000→0003) | **exit 0** on a newly created database |
| `migration:revert` | **exit 0** — only migration 0003 removed |
| `migration:run` again | **exit 0** — re-applied; GG25 still exactly one row |
| Direct SQL checks of the new constraint | lowercase rejected, uppercase accepted |
| Main `kureban` database | Inspected only (not migrated, not modified by this work) |

---

## 7. Docker results

| Check | Result |
| --- | --- |
| `docker build` runtime target (`kureban-audit:stage3-2-runtime`) | **exit 0** |
| `docker build --target development` (`kureban-audit:stage3-2-dev`) | **exit 0** |
| Container startup on an isolated database | Not re-run in this remediation; the images are unchanged except the new compiled source and migration |

Docker containers were not left running.

---

## 8. Remaining INFO findings

Unchanged and still recorded:

- **I-02** — scoped uniqueness is a `COALESCE` sentinel expression index (verified correct).
- **I-03** — `GET /api/grades` intentionally omits composition limits.
- **I-04** — concurrent PATCHes to the same limit are last-write-wins; the full entity is
  saved so the final row is one of the individually valid states.
- **I-05** — API caps (±1e9) are stricter than the column ranges.
- **I-07** — inactive grades still accept new limits and parameters (documented decision).

**I-01 is now recorded as an unresolved foundry decision** in `PROJECT_PROGRESS.md` §18:
inactive chemical elements can currently receive composition limits; whether they should is a
business decision and behaviour was not changed.

---

## 9. Stage 4 not started

Confirmed: no melting order, initial charge calculation, melting-loss/charge model, quantometer
entry, chemical-correction calculation, ferroalloy recommendation, melting history, report,
archive, AI feature or frontend code was added. Stage 4 was not started and must not start
without explicit approval.

---

## Addendum (2026-12-04) — Stage 3.4 follow-up

This report is preserved as written. Two contract-only defects in the Swagger work described in §4
were identified afterwards by the Stage 3.3 independent audit and fixed in Stage 3.4:

| Finding | Stage 3.3 severity | Stage 3.4 outcome |
| --- | --- | --- |
| NEW-01 — `ApiErrorResponseDto.error.details` referenced an unregistered `ApiErrorDetailDto` | P2 | **Resolved** — `error` is a real `ApiErrorBodyDto` schema with `details` typed via `type: () => ApiErrorDetailDto, isArray: true`; every `$ref` in `/api/docs-json` resolves |
| NEW-02 — element-limit list documented as `data: { items }`, returned as `data: [ ... ]` | P3 | **Resolved** — `GradeElementLimitListEnvelopeDto.data` is an array of `GradeElementLimitResponseDto`; the wrapper class and description were corrected |

Runtime payloads, the exception filter and all services were unchanged. The same follow-up added
reference-resolution and live-payload conformance assertions to `test/configuration.e2e-spec.ts`.
See `STAGE_3_4_REMEDIATION_REPORT.md` for evidence and results.
