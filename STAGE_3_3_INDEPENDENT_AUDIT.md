# Stage 3.3 — Independent Stage 3.2 Remediation Audit

Date: 2026-12-03
Auditor: independent re-verification of the Stage 3.2 remediation.
Scope: findings F-01, F-02, F-03, I-01 and I-06 from
[`STAGE_3_1_CODE_REVIEW.md`](./STAGE_3_1_CODE_REVIEW.md), as remediated in
[`STAGE_3_2_REMEDIATION_REPORT.md`](./STAGE_3_2_REMEDIATION_REPORT.md).

**Audit only.** No application source, test, migration, configuration or API behaviour was modified.
The Stage 3.2 report was treated as a claim set and every material claim was re-checked against the
source, a freshly migrated isolated database, a live instance of the built API and the Docker images.

**Stage 4 was not started.**

---

## 1. Audit scope and environment

| Item | Value |
| --- | --- |
| Workspace | `D:\Project\New folder\kur` |
| Node | v24.15.0 (host), NestJS 11, built `dist/` |
| Database | PostgreSQL 16 Alpine, container `kureban-db`, host port 5433 |
| Isolated audit database | `kureban_stage3_3_audit_test` (created empty, migrated from 0000, dropped afterwards) |
| Main development database | `kureban` — inspected only (1 migration, six Stage 1/2 tables) before and after; never migrated or written |
| Live API instances | built `dist/main` on loopback 3103 (stopped after the audit); runtime container on loopback 3104 (removed after the audit) |
| Docker images built | `kureban-audit:stage3-3-runtime`, `kureban-audit:stage3-3-dev` |
| Stage under audit | Stage 3.2 remediation only |

Isolation: all migrations, tests, SQL probes and HTTP checks ran against `kureban_stage3_3_audit_test`.
The E2E suite's own `_test` guard was confirmed in the source and exercised. No non-`_test` database
was used.

---

## 2. Files and diffs inspected

Documents:

- `STAGE_3_2_REMEDIATION_REPORT.md`, `STAGE_3_1_CODE_REVIEW.md`, `STAGE_3_REPORT.md`, `PROJECT_PROGRESS.md`
- the complete tracked `git diff` and `git status` of the working tree

Source (all new/changed Stage 3.2 files):

- `src/common/swagger/api-response.dto.ts`
- `src/modules/grades/dto/grade-response.dto.ts`
- `src/modules/chemical-elements/dto/chemical-element-response.dto.ts`
- `src/modules/furnaces/dto/furnace-response.dto.ts`
- `src/modules/calculation-parameters/dto/calculation-parameter-response.dto.ts`
- `src/modules/grades/grades.controller.ts`, `src/modules/grades/grade-element-limits.controller.ts`
- `src/modules/chemical-elements/chemical-elements.controller.ts`
- `src/modules/furnaces/furnaces.controller.ts`
- `src/modules/calculation-parameters/calculation-parameters.controller.ts`
- `src/database/migrations/1764550000003-AddCalculationParameterCodeConstraint.ts` (and 0002, read to confirm it was not edited)
- `test/configuration.e2e-spec.ts`
- supporting runtime code read to compare documentation against reality:
  `src/modules/grades/{grades.service.ts,grade-element-limits.service.ts,grade-element-limit-response.ts}`,
  `src/modules/chemical-elements/chemical-elements.service.ts`,
  `src/modules/furnaces/furnaces.service.ts`,
  `src/modules/calculation-parameters/calculation-parameters.service.ts`,
  `src/common/filters/http-exception.filter.ts`, `src/common/interceptors/response.interceptor.ts`,
  `src/common/pagination.ts`, `src/app.setup.ts`, `package.json`, `Dockerfile`, `docker-compose.yml`

### 2.1 Change-set topology (verified from Git)

`git status` shows a single commit (`1db9dc1 git init`) and an uncommitted tree containing three
logical sets:

- **modified tracked files** — only the Stage 2.1 B1–B5 fix set (`batches.service.ts`,
  `inventory/*`, `materials/*`, `app.module.ts`, `app.setup.ts`, `package.json`,
  `test/materials-inventory.e2e-spec.ts`, `PROJECT_PROGRESS.md`), plus the Stage 3 module
  registration in `app.module.ts` / Swagger tags in `app.setup.ts`.
- **untracked Stage 3 additions** — the four module folders, migrations 0002, `patch-fields.ts`,
  `configuration.e2e-spec.ts`, `STAGE_3_REPORT.md`.
- **untracked Stage 3.2 additions** — `src/common/swagger/`, the four `*-response.dto.ts` files,
  migration 0003, `STAGE_3_2_REMEDIATION_REPORT.md`.

`git diff --numstat` shows `test/materials-inventory.e2e-spec.ts` as **266 insertions, 0 deletions**
(additive) and no Stage 1/2 test weakening.

**Limitation:** the Stage 3 and Stage 3.2 source files have never been committed, so there is no Git
baseline to produce an exact Stage 3.2-only diff. This audit therefore used (a) file modification
times, (b) content comparison against the response interfaces and services, and (c) the tracked
diff. Modification times are consistent with the report: every service, entity and **request** DTO in
the Stage 3 modules is stamped 20:36–20:49 (Stage 3), while only the five controllers (22:11) and the
response-only DTOs (22:10–22:13) are stamped in the Stage 3.2 window. No service, entity or request
DTO carries a Stage 3.2 timestamp.

---

## 3. Verification results

### 3.1 F-01 — Swagger success and error schemas — **PARTIALLY RESOLVED**

Checked from the generated `/api/docs-json` of the live built API, not from decorators.

Verified correct:

| Criterion | Result |
| --- | --- |
| All 10 Stage 3 paths / 25 operations present | **Pass** — 22 documented paths in total, 25 Stage 3 operations |
| Every operation has a concrete success schema | **Pass** — all 25 reference `*EnvelopeDto` classes |
| Paginated lists describe `items` + `meta` | **Pass** for grades, chemical elements, furnaces, calculation parameters (`meta` has `page`, `limit`, `total`, `totalPages`) |
| Single-resource envelope `{ success, data }` | **Pass** |
| Delete payload matches actual response | **Pass** — `DELETE /grades/{gradeId}/element-limits/{id}` returns `{ success: true, data: { id, deleted: true } }`, identical to `DeletedResponseDto` |
| Nullable fields documented | **Pass** — limit percentages, element/grade/furnace `description`, parameter `unit`/`gradeId`/`grade`/`furnaceId`/`furnace` are `nullable: true`; the live payloads do return `null` |
| Error envelope matches the global filter | **Pass** — live 400/404/409 bodies have exactly `{ success, error{statusCode,code,message,details?}, timestamp, path }`, matching `ApiErrorResponseDto` |
| 400/404/409 documented on the correct operations | **Pass** — 400 on all 25 operations; 409 only on writes that can conflict; 404 on id/scope lookups |
| Live payload field sets match response DTOs | **Pass** — grade, limit, element, furnace and parameter payloads have no missing or extra fields versus their documented schemas |
| Request DTOs / routes / verbs unchanged | **Pass** — request DTO timestamps predate Stage 3.2; no new path or verb appears |

**Failed criteria:**

- **NEW-01 (P2) — dangling `$ref`.** `ApiErrorResponseDto` documents `error.details` as
  `{ type: 'array', items: { $ref: '#/components/schemas/ApiErrorDetailDto' } }`, but
  `ApiErrorDetailDto` is never registered in `components.schemas`. The generated OpenAPI document
  therefore contains an unresolvable reference.
- **NEW-02 (P3) — the element-limit list schema does not describe the actual payload.**
  `GET /api/grades/{gradeId}/element-limits` documents `GradeElementLimitListEnvelopeDto`
  (`data: { items: [...] }`) and its own description says "inside `{ success, data: { items } }`",
  but the service returns a plain array and the live body is `{ success: true, data: [ ... ] }`.

Details, evidence, impact and remediation are in §6.

### 3.2 F-02 — `calculation_parameters.code` upper-case CHECK — **RESOLVED**

Migration inspected and executed on the isolated database.

| Check | Result |
| --- | --- |
| `up()` adds only the intended constraint | **Pass** — single `ALTER TABLE ... ADD CONSTRAINT "ck_calculation_parameters_code_upper" CHECK ("code" = upper("code"))` |
| Constraint definition in the catalogue | `CHECK (((code)::text = upper((code)::text)))` |
| Lower-case code rejected | **Pass** — `ERROR: ... violates check constraint "ck_calculation_parameters_code_upper"` |
| Mixed-case code rejected | **Pass** — same error for `Mixed_Code` |
| Upper-case code accepted | **Pass** — `UPPER_CODE` inserted |
| Existing rows valid, no rewrite | **Pass** — migration applied on a database holding GG25 and existing parameters; no error, rows intact |
| `down()` removes only the new constraint | **Pass** — after revert the constraint count is 0, `uq_calculation_parameters_scope` and the two lookup indexes remain, GG25 and existing parameter rows remain; a lower-case insert then succeeds, proving only the CHECK was removed |
| Scoped uniqueness index intact | **Pass** — duplicate `(code, grade, furnace)` insert still fails with `duplicate key value violates unique constraint "uq_calculation_parameters_scope"` |
| Migration 0002 unchanged | **Pass by content** — 0002 contains no `code_upper` constraint for `calculation_parameters`, still creates the `COALESCE` expression index, and its mtime (20:47) predates Stage 3.2. (No Git baseline exists; see §2.1.) |
| Up/down/up on an isolated database | **Pass** — `migration:run` → `migration:revert` → `migration:run`, all exit 0, constraint restored, GG25 still exactly one row |

Column semantics: `code` is `varchar(80) NOT NULL`; the CHECK is therefore always evaluated and no
`NULL` row can bypass it. It composes with (and does not duplicate) the case-sensitive scoped unique
index.

### 3.3 F-03 — documentation and change-set separation — **RESOLVED**

- `STAGE_3_REPORT.md` §1 now carries an explicit working-tree note: the tree also holds the
  uncommitted, independently reviewed Stage 2.1 fix set (B1–B5), that those files belong to Stage 2.1,
  and that Stage 3 itself did not modify Stage 1/2 behaviour. The earlier "only Stage 3" implication
  is gone.
- `PROJECT_PROGRESS.md` §3 lists the three change sets (Stage 2.1, Stage 3, Stage 3.2) and states the
  same separation; the Stage 2.1, Stage 2.2, Stage 3, Stage 3.1 and Stage 3.2 subsections are all
  preserved.
- Historical sections were not rewritten or deleted: §14 keeps the Stage 1, Stage 2, Stage 2.1,
  Stage 3 and Stage 3.2 result tables side by side.
- Claims in the Stage 3.2 report that were *not* verified are identified in §6 (NEW-03), not silently
  accepted.

Residual ambiguity (INFO, NEW-05): known issue 24 in §18 says "see §18" from inside §18, and known
issue 11 still describes success response schemas as generic while issue 22 records the Stage 3
resolution. Neither changes a fact.

### 3.4 I-01 — inactive chemical elements — **RESOLVED (recorded, not changed)**

- `PROJECT_PROGRESS.md` §18 "Pending decisions" explicitly asks: *"May a deactivated (inactive)
  chemical element still receive new grade composition limits?"* and records the verified current
  behaviour (yes, HTTP 201), the audit references, and that no validation rule was added.
- Known issue 24 records the same observation as a documented, unresolved foundry decision.
- No source change implements or reverses a policy: `GradeElementLimitsService.create` still resolves
  the element through `getElementOrFail`, which does not filter `is_active`. Behaviour is unchanged
  from Stage 3.

### 3.5 I-06 — PATCH regression tests — **RESOLVED**

The committed suite was inspected and then executed (26 E2E tests, all passing). Beyond running it,
the six scenarios were reproduced independently against the live API **and the stored database rows
were read with direct SQL** after each step:

| Scenario | API result | Stored row |
| --- | --- | --- |
| Clear only `maximumPercentage` | 200, minimum 2 / target 2.5 kept | `min=2, max=NULL, target=2.5` |
| Clear only `targetPercentage` | 200, minimum 2 / maximum 3 kept | `min=2, max=3, target=NULL` |
| Update through another grade | 404 `GRADE_ELEMENT_LIMIT_NOT_FOUND` | unchanged `2 / 3 / 2.5` |
| Nonexistent limit id under the right grade | 404 `GRADE_ELEMENT_LIMIT_NOT_FOUND` | — |
| Update only `minimumPercentage` | 200, maximum 5 / target 3 kept | `min=1, max=5, target=3` |
| Explicit `null` + new target in one PATCH | 200 | `min=2, max=NULL, target=6` |
| Then a minimum of 7 against merged target 6 | 400 `INVALID_COMPOSITION_LIMIT` | row **byte-identical** before and after (`2 / NULL / 6`) |
| Clearing the only remaining bound (extra case) | 400 `INVALID_COMPOSITION_LIMIT` | row unchanged |

The committed tests assert response fields and stored state (they re-read the limit and compare all
three percentages), not just status codes. The suite truncates only its own five tables and throws if
the database name does not end with `_test`; it was run against `kureban_stage3_3_audit_test` and the
main `kureban` database kept its single migration and six tables.

### 3.6 Additional regression checks

- No unintended service or business-logic change: services and entities are untimestamped by Stage 3.2
  and their behaviour matched live responses field-for-field.
- No request DTO change in Stage 3.2: request DTOs are stamped 20:38–20:47, response DTOs 22:10–22:13;
  the tracked request-DTO diff is only the Stage 2.1 `occurredAt` validator.
- No API response payload change: the new classes are documentation-only (never instantiated, not
  referenced by any service or module provider); live payload field sets equal the Stage 3 response
  interfaces.
- No route/HTTP-method change: 22 paths total, 25 Stage 3 operations, same as Stage 3.1.
- No Stage 1/2 behaviour change attributable to Stage 3.2; no existing migration edited; no test
  weakened.
- No Stage 4 implementation: a source-wide search for melting-order, charge-calculation,
  melt-loss/history, quantometer, ferroalloy, correction-calculation and AI terms returns only DTO
  example strings and a pre-existing material-category comment.

---

## 4. Build, test, migration and Docker results

| Check | Command | Result |
| --- | --- | --- |
| Build | `npm run build` | **exit 0** |
| Unit tests | `npm test` | **4 suites / 23 tests passed** |
| E2E tests | `npm run test:e2e` (isolated `kureban_stage3_3_audit_test`) | **3 suites / 26 tests passed** |
| Fresh migrations 0000→0003 | `npm run migration:run` on an empty database | **exit 0**, all four migrations executed in order |
| Schema after migrations | catalogue query | 11 tables (6 Stage 1/2 + 5 Stage 3 + `migrations`), GG25 present once, 0 invented limits |
| Migration 0003 revert | `npm run migration:revert` | **exit 0**, only 0003 removed; constraint 0, uniqueness index retained, data retained |
| Migration 0003 re-run | `npm run migration:run` | **exit 0**, constraint restored, GG25 still 1 row |
| Docker runtime build | `docker build -t ...runtime .` | **exit 0** |
| Docker development build | `docker build --target development -t ...dev .` | **exit 0** |
| Runtime container startup | `docker run` against the isolated DB, port 3104 | **healthy after 3 s**; `/api/health` `{"database":"up"}`, `/api/grades` 200, `/api/docs-json` 200; log shows successful bootstrap |
| Main `kureban` database | inspected before/after | 1 migration, 6 tables — unchanged |

Live API probe (built `dist/main`, isolated DB): 52 assertions, **50 pass, 2 fail** — the two
documentation defects NEW-01 and NEW-02. Independent PATCH/DB probe: **24 assertions, 0 failures**.

---

## 5. Regression findings

No regression in application behaviour was found. The remediation is documentation- and
migration-only:

- one additive CHECK migration, with a `down()` that removes only that CHECK;
- response-only DTO classes that no runtime code imports for serialization;
- response decorators on five controllers whose methods, routes, DTOs and service calls are unchanged;
- additive E2E assertions (`test/materials-inventory.e2e-spec.ts` remains +266/−0);
- documentation edits.

Stage 1, Stage 2 and Stage 3 runtime behaviour is identical to the Stage 3.1 audit's baseline for all
probed endpoints.

---

## 6. New findings

### NEW-01 — P2 (Medium) — dangling `$ref` makes the OpenAPI document invalid

- **Affected:** `src/common/swagger/api-response.dto.ts` (`ApiErrorResponseDto.error.details`),
  i.e. every documented 400/404/409 response in `/api/docs-json`.
- **Evidence:** the generated document contains
  `"details": {"type":"array","items":{"$ref":"#/components/schemas/ApiErrorDetailDto"}}`, but
  `components.schemas` has no `ApiErrorDetailDto`
  (`ApiErrorDetailDto exists: false`). The class is used only through a raw `$ref` inside
  `@ApiProperty({ type: 'object', properties: {...} })`, so NestJS never registers it.
- **Impact:** criterion 8 of this audit ("all `$ref` references resolve") fails. The document is
  structurally invalid, so Swagger UI renders a broken link and code generators either fail or emit a
  missing type for the shared error payload. Runtime API behaviour is unaffected: live 400/404/409
  bodies match the documented shape.
- **Remediation (not applied):** declare the property as
  `@ApiProperty({ type: () => ApiErrorDetailDto, isArray: true })` (importing the class) or add
  `@ApiExtraModels(ApiErrorDetailDto)` to `ApiErrorResponseDto`, then assert in the E2E Swagger test
  that every `$ref` resolves.

### NEW-02 — P3 (Low) — element-limit list is documented as `{ items }` but returns an array

- **Affected:** `GET /api/grades/{gradeId}/element-limits`;
  `src/modules/grades/dto/grade-response.dto.ts` (`GradeElementLimitListResponseDto`,
  `GradeElementLimitListEnvelopeDto`) and the operation description in
  `src/modules/grades/grade-element-limits.controller.ts`.
- **Evidence:** documented `data` has `items` (an object with an `items` array, no `meta`); the live
  body is `{"success":true,"data":[{...},{...}]}` and the committed E2E test asserts
  `expect(listed.body.data).toHaveLength(2)`. The route is intentionally unpaginated (known issue 20),
  but the schema wraps the array in an object.
- **Impact:** a generated client would treat the list as an object and fail to read the array. Only
  the contract is wrong; the endpoint itself is correct and consistent with the detail route.
- **Remediation (not applied):** document the payload as an array — e.g. an envelope whose `data` is
  `GradeElementLimitResponseDto[]` — and align the operation description. Do **not** change the
  response payload to `{ items }`, which would be an API change outside Stage 3.2's scope.

### NEW-03 — INFO — the remediation report overstates the Swagger verification

- **Affected:** `STAGE_3_2_REMEDIATION_REPORT.md` §4 and `PROJECT_PROGRESS.md` §14 (Stage 3.2 table).
- **Evidence:** both state the concrete schemas, `items`/`meta` and error responses were "verified"
  without qualification, while NEW-01 and NEW-02 show two of those schemas are wrong or unresolvable.
  The verification performed in Stage 3.2 asserted `$ref` names and status presence, not payload
  conformance.
- **Impact:** a reader would over-trust the generated contract. No runtime impact.
- **Remediation:** after fixing NEW-01/NEW-02, qualify the verification statement with what was
  actually checked (schema references present) versus what this audit added (payload conformance).

### NEW-04 — INFO — E2E Swagger assertions do not detect schema/payload drift

- **Affected:** `test/configuration.e2e-spec.ts` ("documents all Stage 3 endpoints in Swagger").
- **Evidence:** the test asserts response `$ref` names, that 400 is documented on every operation, and
  that four schemas are published. It never compares a live payload with its schema, and it does not
  check `$ref` resolution, which is why NEW-01/NEW-02 pass CI.
- **Impact:** future documentation drift will not be caught by the suite.
- **Remediation:** add a small assertion that every `$ref` in `components` resolves and that a
  representative payload's keys equal its schema's properties.

### NEW-05 — INFO — minor documentation inconsistencies

- **Affected:** `PROJECT_PROGRESS.md` §18.
- **Evidence:** known issue 24 says "**Stage 3.2 recorded the element case as an unresolved foundry
  decision** (see §18)" while itself sitting in §18; known issue 11 still says success response schemas
  are generic, although issue 22 records that Stage 3 operations are now annotated.
- **Impact:** cosmetic only; a reader may briefly think issue 11 is still open for Stage 3.
- **Remediation:** point issue 24 at the §18 "Pending decisions" list by name, and scope issue 11 to
  Stage 2.

---

## 7. Checks not performed

1. **Full `docker compose up` orchestration (db + api together)** — the runtime image was started
   against the isolated database and both image targets were built, but the Compose orchestration was
   not run.
2. **Sustained concurrency / serializable-isolation races** — not repeated in this audit; Stage 3.1's
   8-way and 10-pair races remain the evidence for last-write-wins behaviour.
3. **Production deployment and migration against the main `kureban` database** — deliberately not run
   (it has no Stage 3 schema); the database was only inspected.
4. **Authentication/authorization** — not implemented and out of scope; no auth checks were made.
5. **Frontend/UI verification** — there is no frontend; Swagger was checked as JSON, not rendered in a
   browser.
6. **Exact Stage 3.2-only Git diff** — impossible while the Stage 3/3.2 files are untracked; see §2.1
   for the substitute evidence used.
7. **migration 0002 "not modified" by Git diff** — no baseline exists; verified by content and mtime
   instead.
8. **Real foundry values** (GG25 limits, element set, parameter semantics) — no approved data exists;
   nothing was invented.

---

## 8. Final decision

**`APPROVED_WITH_NON_BLOCKING_ISSUES`**

- **F-02 — RESOLVED** (constraint correct, down clean, index intact, up/down/up verified).
- **F-03 — RESOLVED** (change sets separated; history preserved).
- **I-01 — RESOLVED** (recorded as an unresolved foundry decision; behaviour unchanged).
- **I-06 — RESOLVED** (six scenarios present, executed, and independently confirmed against stored
  database rows).
- **F-01 — PARTIALLY RESOLVED**: meaningful envelope, list, delete, nullable and error documentation
  is in place and matches live payloads for every single-resource route, but two defects remain —
  NEW-01 (P2, dangling `$ref`) and NEW-02 (P3, element-limit list shape).

No P0 or P1 defect exists; no runtime behaviour regressed; no Stage 1/2/3 behaviour changed; no Stage 4
work was added. The remaining issues are confined to the generated API contract and its
documentation, so they do not block Stage 3 completion, but they should be fixed before the Swagger
document is used to generate clients.

Stage 4 has **not** been started and must not start without the project owner's explicit approval.
