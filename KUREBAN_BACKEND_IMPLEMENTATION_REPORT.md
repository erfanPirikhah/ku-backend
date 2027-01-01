# Kureban backend implementation report

## Stage 5 · Plant controls and recalculation

This section supersedes the Stage 4 baseline below. See [the current ten-area assessment](docs/EDE-FOUNDRY-AI-01.md) and [the integration guide](docs/frontend-integration/index.html#/operations). Direct quantometer integration was explicitly excluded. The physical scale protocol, factory configuration, ERP and external signatures remain provider or plant decisions. This release has not been accepted for live production.

Migration 1764550000005-PlantControls adds batch_samples, additional_roles, optional credential expiration and lookup indexes. Apply all six migrations before startup. Existing clients should review the new report.technical permission and the restriction on manual OUT for batches with effective material policies or QC records. Stock adjustments remain available to authorized warehouse users.

### Added routes under /api/operations

| POST | Permission | Effect |
|---|---|---|
| batches/sample | batch.approve | Store a laboratory sample and its batch analyses in one transaction |
| products/amend | product.manage | Rename or deactivate product |
| trips/inspection | furnace.configure | Update effective capacity within nominal limit and record wear |
| melts/:id/resolve | production.approve | Record alert resolution without bypassing validation |
| melts/:id/acknowledge | report.read and recipient role | Record notification receipt |
| melts/:id/rebase | product.approve | Adopt a newer target, requiring fresh sampling after execution |

GET projections now include samples, inspections, predictions and calibration. Compliance aggregates by product and furnace after filtering. Prediction error is measured minus predicted, in percentage points. New configuration supports ordered independent approvals, recipient roles, optional production reference enforcement, linear and ratio checks, optional per-coefficient metadata and material pools.

A five-second polling interval in normal application mode rechecks pending calculations. The timer interval is not a latency guarantee. Invalidated orders release their reservations and require new approval. Failed calculations retry without appending identical failures. Only an explicit initial calculation starts this process. No physical furnace is actuated by this backend. Operators should reconcile any physical work already under way before applying a replacement. Search is bounded at 1,000 templates, weight variants and batch trials respectively. Each line uses a single batch. Only configured target elements participate. The worker shares a transaction lock with operational writes, so throughput requires site testing.

Verification on a disposable PostgreSQL 16 database passed the sixth migration up/down/up, Nest build, 44 unit and 30 HTTP tests. The worker was exercised through its scan method. Both Docker targets built with the offline cache method described below. Six container HTTP probes returned 200. The documentation check loaded 20 pages and matched all 31 operations routes. No real plant parameters, device connections or customer database were used.

---

## Historical Stage 4 report

## 1. Executive summary

**PARTIALLY_COMPLETED** · 2027-01-01. The attached master task was the available specification. A separate EDE-FOUNDRY-AI-01 edition was not present in the workspace. This is a tested backend workflow for review. Production release requires the decisions and engineering work in sections 7–11. No operational metallurgical data was seeded.

## 2. Baseline and gaps

Stages 1–3.4 supplied NestJS, TypeORM, PostgreSQL, Swagger, validation, batch analyses, a stock ledger, grades, element limits, furnaces and parameters. No users, product targets, trips, melt records, operational calculations, readings, instructions, approvals or archives existed. Baseline checks passed 23 unit and 27 HTTP tests.

## 3. Architecture

One Nest application. The OperationsModule registers a controller, the Operations transaction service and a global Access guard. Strict Zod contracts validate request bodies. Session runs parameterized SQL through the transaction's TypeORM EntityManager. Workflow validates event transitions. Planner resolves approved inputs and calls pure Decimal calculations in balance.ts. Workbook parsing and integration interfaces are isolated. Existing catalog entities remain intact. New tables use SQL projections and JSON snapshots, without separate TypeORM entity classes. Functional boundaries are services inside one module. Further decomposition and stronger row types are pending.

Operations writes take a transaction advisory lock then lock affected rows. This serializes operational writes across furnaces and limits throughput. The legacy ledger locks the batch separately. A database trigger enforces the reservation floor. Batch metadata updates exclude stock. Event sequence and trip counters are assigned under locks. Archived, cancelled and completed melts disallow operational edits, except archiving after completion.

## 4. Coverage by area

| Area | Implemented and verified scope | Remaining |
|---|---|---|
| Materials / stock | Policy and QC revisions, certificate and sample references, consumption limits, conditional allowance, batch alternatives, reservation on issue, release on cancellation, actual OUT entries and differences | Dedicated batch device ingestion, full document lifecycle and general warehouse reconciliation. Pending QC is derived in pendingQc. Legacy manual ledger movements follow Stage 2 status checks and do not enforce all melt rules |
| Products | Product with base grade, standards, dated versioned limits, approved sources | Editing and disabling products through API, target migration on active melts |
| Furnaces | Device identities, equipment versions, open trip uniqueness, capacity, ramming date and closure | Wear and capacity trend records |
| Melts | Shift, operator, optional production reference, sequential identifiers, controlled progression and archive | Configurable production-order requirement, historical amendments |
| Charge | Candidate search, mass and element checks, snapshots, issued order and stock reservation | Plant sign-off, larger optimization problems |
| Quantometer | Device payload or confirmed XLSX, unique sample, ordered analyses, per-element rows and comparisons | Physical connection, raw protocol parser and error recovery in production |
| Weighing | Manual when no scale, device identity otherwise, estimated / actual / final readings | Hardware driver, calibration and invalid-reading retention |
| Correction | Latest definitive sample and fresh actual mass, dilution, alternatives, approvals and repeat execution | General solver, specialized approved rules |
| Configuration | Append-only policies, equipment, targets, model, rules, standard and QC versions | General scope precedence and calibration workflow |
| Alerts | Calculation blockers, configurable deviation severity, QC queue and override notifications | General alert catalog, acknowledgements and resolution |
| Users / approvals | Role permissions, access tokens, approval, rejection, cancellation, issue, execution and alternate recipe override | Multiple roles per user, separation-of-duties policy, multi-level signatures |
| Reports | Dossier and timeline, stock differences, final compliance and analysis history | Full KPI breakdowns, scoped access by factory, calibration exports |

## 5. Database

Migration `1764550000004-Operations.ts` follows the four unchanged migrations. New tables are op_roles, op_users, products, devices, revisions, trips, melts, melt_events, measurements, reservations and op_audit. Foreign keys link to legacy grades, materials, batches, elements, furnaces and ledger entries. Unique constraints cover usernames, product codes, serials, revisions, trip codes, open trips, melt numbers, event sequence, samples and weight readings. Quantities use numeric(14,3), measurements numeric(14,10). Snapshots store decimal strings. Triggers protect immutable records and log changes to operational and legacy tables. References embedded within JSON rely on application checks. No new seeds. The existing grade identity seed is unchanged. Down drops the new history and must only be tested on disposable databases.

## 6. HTTP inventory

Paths below are under `/api/operations/`. POST returns 201, GET returns 200. Request names correspond to input keys in contracts.ts. Responses use the existing success/data or error envelope. The tables below list implemented routes. A calculation can create a BLOCKED event with HTTP 201. Inspect data.kind and data.body.status before proceeding.

| Method | Path | Request | Data | Permission |
|---|---|---|---|---|
| POST | `roles` | role | role | access.manage |
| POST | `users` | user | user + token | access.manage |
| POST | `products` | product | product | product.manage |
| POST | `devices` | device | device | furnace.configure |
| POST | `revisions/standard` | standard | revision | grade.configure |
| POST | `revisions/target` | target | revision | product.approve |
| POST | `revisions/policy` | policy | revision | material.configure |
| POST | `revisions/equipment` | equipment | revision | furnace.configure |
| POST | `revisions/model` | model | revision | model.approve |
| POST | `revisions/rule` | rule | revision | model.approve |
| POST | `revisions/qc` | qc | revision | batch.approve |
| POST | `trips` | trip | trip | trip.manage |
| POST | `trips/close` | close | trip | trip.manage |
| POST | `melts` | melt | melt | melt.create |
| POST | `melts/:id/transition` | transition | event | melt.manage |
| POST | `melts/:id/calculation` | calculation | event | melt.calculate |
| POST | `melts/:id/override` | override | event | production.override |
| POST | `melts/:id/decision` | decision | event | instruction.manage |
| POST | `melts/:id/execute` | execute | event | inventory.consume |
| POST | `melts/:id/weight` | weight | event | weight.record |
| POST | `melts/:id/analysis` | analysis | event | device.ingest |
| POST | `melts/:id/confirm` | confirm | event | analysis.import |
| POST | `melts/:id/preview` | multipart file, sheet, symbolHeader, valueHeader | PREVIEW event | analysis.import |
| GET | `melts/:id` | UUID | melt and timeline | report.read |
| GET | `:resource` | paging | items and meta | report.read |

List resources are products, trips, devices, revisions, melts, availability, pendingQc, alerts, notifications, audit, users, roles, consumption, quality and compliance. Users, roles and audit additionally require access.manage. Use page, limit (1–100), sort (asc/desc), and applicable status, productId, tripId, furnaceId, meltId, kind, from, to filters. Dates filter created_at. Filters on fields absent from a projection return no matching rows. Reports are plant-wide.

Transition requires production.approve for completion. Decisions additionally require charge.approve or correction.approve. Execution additionally requires charge.execute or correction.execute. Device weights also require device.ingest. Legacy reads require catalog.read, writes catalog.manage, ledger posting inventory.manage and batch status assignment also batch.approve. Health and documentation are public. Swagger covers the new endpoints and error envelopes. Several response objects remain generic, some additional permissions and examples appear only here. Full per-field contract verification remains open.

## 7. Calculations and workflow

1. Configure catalogs and actual batch analyses. Publish standard, equipment, target, QC and policy revisions as applicable. Effective versions are selected by highest published version whose effective timestamp has arrived. Each new QC approval requires a valid analysis. New analysis after approval requires another QC review.
2. Publish an explicitly APPROVED model for the product and furnace. NET_MASS_AND_ABSOLUTE_ELEMENT_RECOVERY defines mass loss as a fraction of input line mass and recovery as a fraction of the original mass of each tracked element. They are independent. The model has no default values. Review these semantics before any plant approval. Non-empty model rule lists block calculation. Rule definitions alone do not execute.
3. Supply charge and correction candidates in approval priority order. Each line names a distinct material, positive kg, loss and per-symbol recovery fractions. Optional increments specify step and ceiling in kg. The engine enumerates allowed weights and eligible batch combinations, one batch per line. A technical search bound of 1,000 variants and 1,000 batch trials prevents unbounded enumeration. Search exhaustion can leave feasible plans undiscovered. A UUID ordering breaks ties between eligible batches. There is no cost optimizer.
4. Gross mass must fit capacity. Net charge must equal expected weight. Element mass equals input weight times measured percentage divided by 100, multiplied by approved recovery. Correction begins with measured molten mass and measured composition. Final percentages divide summed retained element masses by total net mass. Range checks use cross multiplication. Target alone requires exact equality in planning and gives NO_LIMIT_DEFINED in range reports. Only target-listed elements constrain planning. Decimal precision is 60 significant digits. Legacy input scales remain unchanged.
5. Open a trip and create the melt. Calculate CHARGE. APPROVE and ISSUE the returned instruction. Move to READY and IN_PROGRESS, then execute with a batch-to-kg actual map. Above-reservation actuals are rejected. Lower actuals are reconciled with differences. The ledger and reservation update commit together. A fresh calculation requires cancelling any open instruction. Revalidation detects stale stock and revisions. Changed targets require a new melt.
6. Submit analysis and weight. CORRECTION references the latest definitive analysisId and uses an ACTUAL weight recorded after the last execution. Approval and issue precede execution. Repeat sampling after execution. Complete with a definitive nonblocking result and recorded final or actual weight. Archive through transition. The dossier retains each instruction, decision and snapshot.

## 8. Devices and Excel

Direct input accepts normalized HTTP data from authenticated integrations. No physical device has been connected. Test devices are confined to specs. XLSX accepts up to 1 MiB compressed and 4 MiB declared selected XML, first or named worksheet, symbol/value columns or explicitly mapped headers, simple shared strings, inline strings or numeric cells. Formulas, duplicate or unknown elements and invalid percentages fail. Preview stores values in the timeline. Confirm once by previewId and sample metadata. Original files are not persisted. XLS, rich-text formats and vendor workbook variations lack coverage.

## 9. Access and traceability

Set a secret random KUREBAN_ADMIN_TOKEN outside source control. Bootstrap can create roles and users. User upsert rotates a random bearer token and returns it once. Only the digest is stored. Use TLS, grant minimal permissions, and remove bootstrap access once administration is provisioned. This implementation has no token expiry, rate limiter, site partitioning or independent second approver enforcement. Audit triggers store before and after rows excluding token digests. Actors are supplied by request transactions. Direct SQL outside the service can have no actor. Override is restricted to an alternative approved model index before issue, and records original and replacement lines, actor role, reason and document. Notification events identify production management and QC. Delivery and recipient-specific inboxes are pending.

## 10. Verification

| Check | Passed | Failed | Skipped | Scope |
|---|---:|---:|---:|---|
| TypeScript / Nest build | 1 | 0 | 0 | npm run build |
| Unit | 40 | 0 | 0 | 6 suites, including 23 baseline tests |
| HTTP / PostgreSQL integration | 29 | 0 | 0 | 4 suites, including 27 legacy cases. The two legacy business suites now attach credentials, assertions retained |
| Swagger | 3 | 0 | 0 | Included in HTTP total, infrastructure and configuration coverage |
| Device mock lifecycle | 2 | 0 | 0 | Included in unit total, disconnect, abort and recovery |
| Migration cycles | 2 | 0 | 0 | Fresh five-migration schema, down/up before and after integration, five migrations confirmed |
| Compose config | 1 | 0 | 0 | Validation only |
| Online Docker targets | 0 | 2 | 0 | npm install failures and registry gateway errors |
| Offline Docker targets | 2 | 0 | 0 | Development and runtime, temporary build input described below |
| Container HTTP | 6 | 0 | 0 | Health, docs, docs-json, products, melts, quality returned 200 |

Run against a dedicated postgres:16-alpine container and stage4_test only. Synthetic values exist in test fixtures only. The HTTP scenario covers concurrent melt creation, missing model and weight, override, stock protection, concurrent execution, charge, correction, duplicate sample, workbook preview and confirmation, finalization, archive, reports and numbering reset. A failed intermediate run exposed an execution-state bug which was corrected. The final full run passed. Counts do not imply complete coverage of the acceptance matrix. Physical devices, live plant data and provider connections remain untested.

Docker used the cached Node 22 Alpine digest and a temporary Dockerfile supplied on stdin. It mounted cached npm tarballs by SHA-512 and changed only build-time resolved locations to file URLs, retaining integrity checks and running npm ci offline. Optional Linux bindings absent from the Windows cache produced warnings. Source Dockerfile and production registry settings are unchanged. Normal online builds remain unverified. Runtime used the isolated database network and an ephemeral token. No production deployment was performed.

## 11. Limitations

| Classification | Dependency and effect |
|---|---|
| BLOCKED_BY_HARDWARE_INFORMATION | Device model, protocol, payloads, transport, credentials and calibration procedure for physical adapters |
| BLOCKED_BY_METALLURGICAL_CONFIGURATION | Approved targets, measured lots, loss and recovery semantics, validated line ranges, element rules and plant reference cases for decision validation |
| BLOCKED_BY_BUSINESS_CONFIGURATION / BLOCKED_BY_BUSINESS_DECISION | Full reference document, QC validity policy, role matrix, escalation and signature process, actual overrun policy, data retention and production order rules |
| NOT_IMPLEMENTED | Outstanding engineering items in sections 3–9, exhaustive failure-path tests, full schema examples, performance tests and device error log |
| OPTIONAL / DEFERRED | ERP, order, signature and QC interfaces have no vendor provider. PDF, SMS, email, advanced dashboard and XLS are deferred |

## 12. Changed files

New migration and src/modules/operations files cover access, contracts, session, planning, balance, workflow, ports, workbook, module and specs. Added test/operations.e2e-spec.ts. Modified app.module.ts, app.setup.ts, batch and inventory services, two legacy HTTP suites for credentials, package manifests, .env.example and docker-compose.yml. Documentation includes this report and the appended project progress entry.

## 13. Startup and isolated tests

Use Node and PostgreSQL with the existing environment template. Keep any existing .env. Generate a secret with `node -p "require('crypto').randomBytes(32).toString('hex')"` and place it in KUREBAN_ADMIN_TOKEN. Set database credentials and confirm the selected database before migration. No separate seed command is required.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run migration:run
npm.cmd run start:prod
```

For Docker with registry access use `docker compose config --quiet`, `docker compose up -d db`, `docker compose run --rm api npm run migration:run`, then `docker compose up -d --build api`. Runtime image command is `docker build --target runtime -t kureban-runtime .`. Swagger UI and JSON are at /api/docs and /api/docs-json by default. Send Authorization Bearer credentials on business requests.

Disposable testing in a separate PowerShell session with a free local port follows. The HTTP tests truncate tables. Never point this session at a shared database.

```powershell
$env:DATABASE_HOST='127.0.0.1'
$env:DATABASE_PORT='55941'
$env:DATABASE_USER='postgres'
$env:DATABASE_NAME='stage4_test'
$env:DATABASE_SSL='false'
$env:DATABASE_PASSWORD=node -p "require('crypto').randomBytes(32).toString('hex')"
docker run --rm -d --name kur-qa -p 127.0.0.1:55941:5432 -e POSTGRES_DB=stage4_test -e POSTGRES_PASSWORD=$env:DATABASE_PASSWORD postgres:16-alpine
docker exec kur-qa pg_isready -U postgres
# Once ready
npm.cmd run migration:run
npm.cmd test -- --runInBand
npm.cmd run test:e2e
npm.cmd run migration:revert
npm.cmd run migration:run
docker stop kur-qa
```

## 14. Review roadmap

| موضوع | وضعیت | توضیح | اقدام بعدی |
|---|---|---|---|
| گردش ذوب | آزمایش‌شده | داده تست و PostgreSQL واقعی | بررسی با مسئول تولید |
| مدل متالورژی | مسدود | ضرایب و سیاست کارخانه در دسترس نیست | اعتبارسنجی با پرونده واقعی |
| تجهیزات | ناقص | ورودی استاندارد HTTP و Excel | دریافت پروتکل و تست سخت‌افزار |
| امنیت و گزارش | ناقص | کنترل دسترسی پایه و گزارش پرونده | تکمیل تفکیک وظایف و قراردادهای API |
| استقرار | ناقص | اجرای آفلاین موفق | تکرار ساخت آنلاین و تست محیط مقصد |

## 15. Final status

**PARTIALLY_COMPLETED**. Review is required before additional development or operational use.
