# Stage 3.4 — Swagger Contract Fixes: Remediation Report

Date: 2026-12-04
Scope: resolve NEW-01 and NEW-02 from `STAGE_3_3_INDEPENDENT_AUDIT.md`; address NEW-03, NEW-04 and
NEW-05 where applicable. Documentation and test-quality remediation only — no runtime behaviour,
payload, service, entity, request DTO, migration or route changes. Stage 4 was not started.

---

## 1. Files changed

| File | Change | Type |
| --- | --- | --- |
| `src/common/swagger/api-response.dto.ts` | New `ApiErrorBodyDto` class; `ApiErrorResponseDto.error` now typed via `type: () => ApiErrorBodyDto`; `details` declared with `@ApiPropertyOptional({ type: () => ApiErrorDetailDto, isArray: true })` | Swagger response DTO |
| `src/modules/grades/dto/grade-response.dto.ts` | `GradeElementLimitListEnvelopeDto.data` is now `GradeElementLimitResponseDto[]` (`isArray: true`); obsolete `GradeElementLimitListResponseDto` (`{ items }`) removed | Swagger response DTO |
| `src/modules/grades/grade-element-limits.controller.ts` | `@ApiOkResponse` description for `GET /api/grades/{gradeId}/element-limits` corrected to `{ success, data: [...] }` | Swagger decorator/description only |
| `test/configuration.e2e-spec.ts` | New test `publishes a resolvable OpenAPI contract that matches the live payloads` (+199 lines, 0 removed); no existing assertion changed | E2E test |
| `STAGE_3_2_REMEDIATION_REPORT.md` | §4 qualification (reference presence vs payload conformance) + addendum recording NEW-01/NEW-02 and their fix | Documentation |
| `PROJECT_PROGRESS.md` | Header date, new Stage 3.4 section in §3, Stage 3.4 verification table in §14, qualified Stage 3.2 Swagger row, §16 Stage 3 row, known issues 11/24/25/26 | Documentation |
| `STAGE_3_4_REMEDIATION_REPORT.md` | This report (new) | Documentation |

Not modified: services, entities, request DTOs, migrations, controllers' runtime handlers, routes,
HTTP methods, `HttpExceptionFilter`, `ResponseInterceptor`, Stage 1/Stage 2 implementation, and the
historical `STAGE_3_REPORT.md`, `STAGE_3_1_CODE_REVIEW.md`, `STAGE_3_2_REMEDIATION_REPORT.md`
content other than the additions above, and `STAGE_3_3_INDEPENDENT_AUDIT.md` (untouched).

---

## 2. NEW-01 — dangling OpenAPI reference (was P2): RESOLVED

### Change

`ApiErrorResponseDto.error` previously used an inline `type: 'object', properties: { … }` block
whose `details` entry was a hand-written `{'$ref': '#/components/schemas/ApiErrorDetailDto'}`. A raw
`$ref` string does not register the target schema, so the reference dangled.

The inline block is replaced by a documented class:

```ts
export class ApiErrorBodyDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({ example: 'GRADE_NOT_FOUND' })
  code: string;

  @ApiProperty({ example: "Grade '…' was not found" })
  message: string;

  @ApiPropertyOptional({
    type: () => ApiErrorDetailDto,
    isArray: true,
    description: 'Per-field validation details, present on request validation failures',
  })
  details?: ApiErrorDetailDto[];
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: false })
  success: false;

  @ApiProperty({ type: () => ApiErrorBodyDto })
  error: ApiErrorBodyDto;
  …
}
```

The class reference is a real NestJS Swagger mechanism (`type: () => ApiErrorDetailDto`), so
`ApiErrorDetailDto` is emitted into `components.schemas` by the document generator. No
`@ApiExtraModels` workaround was needed.

### Evidence (generated document, runtime container on the isolated database)

```
paths 22
ApiErrorDetailDto true
ApiErrorBodyDto true
errorRef #/components/schemas/ApiErrorBodyDto
```

Every `$ref` in `/api/docs-json` was collected recursively and resolved against
`components.schemas`: **0 unresolved references** (including the error contract referenced by all 5
Stage 3 controllers and all inherited `allOf` compositions). The live 400 payload still matches the
documented envelope:

- `GET /api/grades/not-a-uuid` → 400, keys `error, path, success, timestamp`, `error` keys
  `code, message, statusCode` (all documented; `details` documented as optional and absent here).
- `POST /api/grades` with `{"name":""}` → 400 with `error.details` as an array of
  `{ message }`, matching `ApiErrorDetailDto` (`field` optional, `message` required).

`src/common/filters/http-exception.filter.ts` and the error payload structure were not changed; the
runtime diff in this stage contains no filter, interceptor or serialization change.

---

## 3. NEW-02 — element-limit list response schema (was P3): RESOLVED

### Change

`GET /api/grades/{gradeId}/element-limits` returns `{ success: true, data: [ … ] }` (verified live
before and after this change). The documentation wrapped it in `data: { items: [ … ] }`.

`GradeElementLimitListEnvelopeDto` now documents the array directly:

```ts
export class GradeElementLimitListEnvelopeDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({
    type: () => GradeElementLimitResponseDto,
    isArray: true,
    description: 'Configured limits ordered by element symbol',
  })
  data: GradeElementLimitResponseDto[];
}
```

The obsolete `GradeElementLimitListResponseDto` class (the sole `{ items }` wrapper) was deleted, and
the controller's `@ApiOkResponse` description now reads
"Configured limits ordered by element symbol, as an array inside `{ success, data: [...] }`".

`GradeElementLimitsController.findAll` and `GradeElementLimitsService.findAll` were not touched: the
service still returns a plain array and the interceptor still wraps it in `{ success, data }`. No
pagination was introduced.

### Evidence (generated schema)

```json
"GradeElementLimitListEnvelopeDto": {
  "properties": {
    "success": { "type": "boolean", "example": true },
    "data": {
      "description": "Configured limits ordered by element symbol",
      "type": "array",
      "items": { "$ref": "#/components/schemas/GradeElementLimitResponseDto" }
    }
  }
}
```

### Evidence (live response from the built API)

```
GET /api/grades/{gradeId}/element-limits
{"success":true,"data":[{"id":"…","gradeId":"…","element":{"id":"…","name":"…","symbol":"…","isActive":true},
 "minimumPercentage":3.1,"maximumPercentage":3.5,"targetPercentage":null,"notes":null,
 "createdAt":"…","updatedAt":"…"}]}
```

Assertions against that payload: `Array.isArray(data) === true`, `data.length === 1`, envelope keys
`["data","success"]`, item keys equal to `GradeElementLimitResponseDto` properties, and
`data.element` keys equal to `GradeElementRefDto` properties.

---

## 4. NEW-04 — strengthened Swagger E2E tests

One new test was added to `test/configuration.e2e-spec.ts`:
`publishes a resolvable OpenAPI contract that matches the live payloads`. It is additive; all
existing assertions (paths, methods, status codes, schema names, 400/409/404 documentation,
`components.schemas` presence) are unchanged.

Coverage added:

1. **Reference resolution.** Every `$ref` anywhere in the document is collected recursively and each
   target must exist in `components.schemas`; the assertion reports the offending reference.
   Cycles are detected while dereferencing.
2. **`ApiErrorDetailDto` registered**, plus `error → ApiErrorBodyDto`, `details` documented as an
   array whose `items` resolve to `ApiErrorDetailDto`, and `ApiErrorDetailDto` properties
   `["field","message"]`.
3. **Element-limit list schema** — envelope keys `["data","success"]` and `data` documented as
   `type: "array"` with `items.$ref` to `GradeElementLimitResponseDto` (the `{ items }` shape would
   fail here).
4. **Element-limit list live payload** — `Array.isArray(body.data)`, `length === 1`, envelope and
   item keys compared with the documented schema.
5. **Representative payload conformance** — live `GET /api/grades/{id}`, `GET /api/grades` and
   `GET /api/grades/{id}/element-limits` payloads are compared with `GradeEnvelopeDto`,
   `GradeResponseDto`, `GradeListEnvelopeDto.data`, `GradeSummaryResponseDto`, `PageMetaDto`,
   `GradeElementLimitResponseDto` and `GradeElementRefDto`: exact property-name equality (flattened
   through `$ref` and `allOf` inheritance) **and** property-type agreement (arrays must be documented
   as arrays, objects as objects, scalars as scalars). The 400 error envelope is compared the same
   way, with `details` treated as optional.
6. Existing Swagger assertions remain intact and still run.

### Negative verification (the tests fail on contract drift)

Two temporary mutations of `grade-response.dto.ts` were applied, the new test executed, and the file
restored byte-identically (`git diff --stat` unchanged afterwards, no `isArray: false` left):

| Mutation | Result |
| --- | --- |
| Element-limit list `data` documented as an object (`isArray: false`) | **Test fails** (`Tests: 1 failed`) |
| `GradeResponseDto.compositionLimits` documented as an object | **Test fails** (`"arrayPayload": true` vs documented `"object"`) |

The second mutation initially passed before the type-conformance assertions were added; that gap was
found and closed during this stage, which is why the final test compares types as well as names.

---

## 5. NEW-03 and NEW-05 — documentation corrections

`STAGE_3_2_REMEDIATION_REPORT.md`:

- §4 now states that its assertions verified schema **reference presence** and published schema
  names, not that the references resolve or that the documented shapes match a running API.
- A qualification block records that the Stage 3.3 audit found NEW-01 (P2) and NEW-02 (P3) in that
  change set, that Stage 3.4 fixed both, and that the remaining references were confirmed correct.
- An addendum table records both findings, severities and resolutions. All earlier sections are
  preserved as written.

`PROJECT_PROGRESS.md`:

- New §3 subsection "Stage 3.4 Swagger contract fixes (2026-12-04)" and a §14 Stage 3.4 results
  table.
- §14's Stage 3.2 Swagger row is now **"Partially verified"** with an explicit note that live
  conformance and reference resolution were not checked then (NEW-03).
- Known issue 11 now states that it concerns the **Stage 2** Swagger response schemas and explicitly
  does not describe the Stage 3 responses.
- Known issue 24 no longer used a section-level cross-reference; it points at the last bullet of the
  **Pending decisions** subsection by name and quotes the question (NEW-05).
- Known issues 25 and 26 are struck through and marked **Resolved in Stage 3.4** with the fix
  described, following the existing style of issues 22 and 23.
- §16 Stage 3 row notes the Stage 3.4 fix.
- All historical sections and reports were kept.

---

## 6. Verification results

| Command / check | Result |
| --- | --- |
| `npm run build` | **exit 0** |
| `npm test` | **4 suites / 23 tests passed** |
| `npm run test:e2e` (isolated `kureban_stage3_4_audit_test`) | **3 suites / 27 tests passed** (26 previous + 1 new; 0 skipped in the full run) |
| Fresh migrations 0000→0003 on an empty isolated database | **exit 0** (newly created database, all four migrations applied) |
| `/api/docs-json` validation (built API, port 3103) | **38 of 38 assertions pass** — 22 paths, 25 Stage 3 operations, 0 unresolved `$ref`, `ApiErrorDetailDto`/`ApiErrorBodyDto` registered, list `data` documented as an array |
| Live API vs schema comparison (built API, port 3103) | **38 of 38 assertions pass** including single-resource, list and error payloads |
| Docker runtime build (`kureban-audit:stage3-4-runtime`) | **exit 0** |
| Docker development build (`kureban-audit:stage3-4-dev`) | **exit 0** |
| Runtime container startup on the isolated database (port 3104) | **Verified** — container `Up`, `/api/health` 200 `{"database":"up","status":"ok"}` on first poll (~5 s), `/api/grades` 200, `/api/docs-json` 200; the same 38/38 probe passed against the container |
| Main `kureban` database | Unchanged — 1 migration, 6 tables; never migrated, truncated or written to |

Only image builds were not treated as startup proof: the runtime container was actually started,
polled over HTTP, and its own `/api/docs-json` and live responses were probed.

---

## 7. Main database isolation

All migrations, E2E runs, probes and container work used the isolated database
`kureban_stage3_4_audit_test` on the Compose `db` service published on host port 5433
(`DATABASE_HOST=127.0.0.1`, `DATABASE_NAME=kureban_stage3_4_audit_test`, `DATABASE_SSL=false`). The
runtime container used `host.docker.internal:5433` with the same database name. The E2E suite's
guard refused any database name not ending in `_test`. The main `kureban` database was inspected
(1 migration, 6 tables) and was not migrated, truncated or modified. The isolated database, the
temporary container, the locally built audit images, the background API process and the temporary
probe scripts were removed after verification.

---

## 8. Remaining findings

No P0, P1, P2 or P3 defect remains from the Stage 3.3 report: NEW-01 and NEW-02 are resolved and
verified, NEW-03 and NEW-05 are corrected, and NEW-04 is implemented with negative verification.
Remaining observations are informational:

1. **INFO — Stage 2 response schemas remain generic.** Known issue 11 still applies to the Stage 2
   modules (materials, batches, analyses, inventory): their success responses have no response DTO
   classes. This stage deliberately did not extend into Stage 2 documentation.
2. **INFO — contract conformance is asserted on representative Stage 3 routes.** The new test
   resolves every `$ref` in the document but compares names/types against live payloads for the
   grades family, the element-limit list and the error envelope. The other Stage 3 lists
   (chemical elements, furnaces, calculation parameters) are covered by schema-name assertions, not
   payload comparison.
3. **INFO — the Swagger document is generated at runtime.** There is no committed OpenAPI artifact,
   so drift can only be caught by running the suite (it now does) rather than by reviewing a file.
4. **INFO — the unscoped `ApiErrorBodyDto` name is new** in `components.schemas`. It is additive and
   does not rename any existing schema.

---

## 9. Stage 4 not started

No melting order, initial charge calculation, melt-loss model, quantometer entry, correction
calculation, ferroalloy recommendation, melting history, reporting, AI feature or frontend code was
added. No API route, HTTP method, service method, entity, request DTO or migration was changed.
Stage 4 was not started and must not start without explicit approval.

---

## 10. Final decision

**APPROVED_WITH_NON_BLOCKING_ISSUES**

Both blocking findings from the Stage 3.3 audit are fixed and independently verified against the
generated document and live payloads, and the E2E suite now fails on reference or shape drift. The
status is not plain `APPROVED` only because the informational items in §8 are still open (Stage 2
response schemas remain generic; payload conformance is asserted on representative routes).
No P0/P1/P2/P3 defect remains.
