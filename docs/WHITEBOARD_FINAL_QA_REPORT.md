# Whiteboard V1.0 — Final QA Report (WB-7)

**Date:** 2026-12-29
**Baseline:** `main` at `8b7a746` (WB-0–WB-6 committed and pushed); WB-7 changes are uncommitted pending owner approval.
**Final verdict:** **`READY WITH LIMITATIONS`**

This report is the 19-item WB-7 stabilization and final QA deliverable. Every pass/fail statement below refers to checks that were actually executed; unverified areas are explicitly listed in item 19 and in `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`.

---

## 1. Verdict and release decision

`READY WITH LIMITATIONS` — all critical user journeys, ownership isolation, autosave/conflict recovery, export formats/safety, and 100–2,000-element performance passed in real Chrome 159 (111/111 browser checks) and in automated suites (54 backend run / 103 frontend passed). Release is withheld from an unqualified `READY` solely because Docker/PostgreSQL Testcontainers migration tests and the Compose stack could not run (no Docker daemon), Firefox/Safari/Edge parity was not executed, and no axe/WCAG audit or production deployment was performed. No verified product defects remain; WB-7 changes are test-only plus documentation.

## 2. Scope, baseline, and audit plan

Mandatory inspection was completed **before any edit**: `AGENTS.md`, `CURRENT_STATUS.md`, `NEXT_TASK.md`, `CHANGELOG.md`, `PROGRESS.md`, `README.md`, `DEPLOYMENT.md`, `docs/WHITEBOARD_SPEC.md`, `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md`, full Whiteboard frontend (`components/whiteboards/**`, `pages/Whiteboard*`, `hooks/useWhiteboardAutosave.ts`, `types/api.ts`, `useApi.ts`) and backend (`whiteboard/**`, `config/SecurityConfig.java`, `common/GlobalExceptionHandler.java`, `db/migration/V8__*.sql`), all 6 Whiteboard frontend test suites + backend integration suite, `package.json`, `pom.xml`, Vite/TS config, and `git log`/`git status`. Concise plan: (1) map WB-0–WB-6 against spec, (2) run full automated baseline, (3) execute real-browser QA in 4 staged suites covering every acceptance criterion, (4) fix only verified defects with regression tests, (5) run sequential final verification, (6) update status/release docs.

## 3. Existing manual QA results and browser automation re-check

No prior manual QA had been executed: `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` stated `Not executed locally` (no Playwright runner configured; bundled Python Playwright Chromium absent). Browser automation was re-checked and resolved by driving **installed Google Chrome 159** with Python Playwright via `executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe'`. Local `local` H2 backend (:8080) and Vite dev server (:5173) both returned HTTP 200 and were used for all real-browser QA. Suites and logs reside in `C:\Users\91769\AppData\Local\Temp\opencode\` (`wb7_qa_stage1.py`–`stage4.py`, `wb7_stage3.log`).

## 4. Dashboard and CRUD

**Status: PASS (Stage 1).** Create, rename, duplicate (identical elements), search, sort (`title_asc`, `created_desc`), list/grid view toggle, and delete-all persisted correctly after reload. `WhiteboardService` scopes every query and mutation by `currentUserId()`, uses `findByIdAndUserId` (cross-user → 404), validates title (1–255 chars), caps document at 5 MB, and uses `@Version` optimistic locking.

## 5. Core canvas editing

**Status: PASS (Stages 1, 3, 4).** Real Excalidraw drawing (rectangle, ellipse, freedraw, text), selection, move, resize, contextual styling, Undo/Redo, and viewport restore after reload all worked. No second canvas engine, history, or React Flow was introduced; `canvasAdapter.ts` remains the sole adapter boundary. Export left Undo/Redo, selection, and viewport unchanged.

## 6. Autosave and persistence (high priority)

**Status: PASS (Stages 1, 2, 3).** Debounced autosave coalesced 3 rapid edits into a single `PUT /api/whiteboards/{id}`; **All changes saved** appeared and survived reload with elements, styles, and viewport intact. Backend `expectedVersion` mismatch returned `409`; the editor showed the conflict banner, wrote a local recovery draft, and both **Reload server version** and **Save my version anyway** worked. Blocked `PUT` produced **Save failed** + **Retry** → persisted. Unsaved navigation triggered `window.confirm`/`beforeunload`; reload with a recovery draft offered **Restore local changes** and cleared the key. Performance round-trip at 2,000 elements autosaved in 2.36 s.

## 7. Diagramming and mind maps

**Status: PASS (Stages 1, 4).** Connector creation bound both endpoints (`startBinding`/`endBinding`); mind map **Start Mind Map**, **Add Child**, **Add Sibling**, **Add Parent**, and **Auto-layout** produced 5 nodes and 4 edges with `customData` hierarchy persisted across reload; bound arrows followed moved nodes.

## 8. Layers and alignment

**Status: PASS (Stages 1, 3, 4).** Layers panel hide/show, rename, reorder, and lock worked; **Show All Hidden** restored bound labels and connectors; all six alignments plus horizontal/vertical distribution behaved predictably with locked elements unmoved. WB-5 hidden-layer preservation on forward/backward reorder (commit `42dcc07`) was preserved with no product-code regression.

## 9. Export formats and visual fidelity

**Status: PASS (Stages 1, 3, 4).** Real downloads verified: 1×/2×/3× PNG (including alpha/transparent background), SVG (real vector `<text>` and arrowhead `<path>` strokes; Excalidraw emits no `<marker>`), and PDF (A4/US Letter/A3, portrait/landscape, fit-to-page and overlapping tiles). Empty-board/all-hidden validation alert fired with no download; filename sanitization produced `Java- Mind Map - v2.png` with no path separators. Selection scope included bound labels and connectors; export dialog defaulted to `selection` when objects were selected (full-board QA explicitly chose `board`).

## 10. Export safety, cancellation, and resource cleanup

**Status: PASS (Stages 1, 3).** Export issued **zero** `PUT`/`PATCH` requests and left saved `documentData` byte-identical. In-flight 3× PNG cancellation produced 0 downloads, closed the dialog, and showed `Export cancelled.` (~2 s toast delay accounted for). Simulated renderer error (`URL.createObjectURL` throwing) showed the dialog error alert and re-enabled controls. Object-URL audit: `created=5 revoked=5 pending=[] anchors=0`, zero detached download anchors.

## 11. Backend security and data integrity

**Status: PASS (Stage 2 + automated tests).** Unauthenticated requests to all whiteboard endpoints → `401`; cross-user access to another user's board by ID on GET/PUT/PATCH/POST/DELETE → `404` (no metadata leak); invalid `schemaVersion`, non-list `elements`, non-map `appState`/`files`, >5 MB document, and blank or >255-char title → `400 VALIDATION_ERROR` with stable `code` and `fieldErrors`; stale `expectedVersion` → `409`. New WB-7 backend regression test confirms search LIKE wildcards (`%`, `_`) are escaped via `escape '\\'` and >255-char titles return `400 VALIDATION_ERROR` (`fieldErrors.title` = `Title must be at most 255 characters.`).

## 12. Performance (100 / 500 / 1,000 / 2,000 elements)

**Status: PASS (Stage 3, Chrome 159).** Synthetic valid-rectangle boards loaded in 1.98–2.32 s; Layers panel rendered in 0.13–2.01 s; 1× PNG exported in 0.32–1.74 s; edit + autosave completed in 1.79–2.36 s. At 2,000 elements, capped fit-to-page PDF completed in 6.42 s (3,458,743 bytes) within the `8192 px` edge / `24M px` total render caps. No unbounded memory growth or crashed tabs observed.

## 13. Error handling and UX

**Status: PASS (Stages 1–3).** Loading, empty, and error states plus Retry are implemented in dashboard and editor. Server error messages surface via `getErrorMessage` + `toast`; 409 conflicts never silently overwrite. Export errors keep the dialog open with actionable messaging. Benign third-party console errors `Permissions policy violation: unload is not allowed in this document.` (6–12 per editor session) were traced to `@excalidraw/excalidraw`'s legacy `window` `unload` listener; **0 application page errors** across all 111 browser checks. Stage 2 logged 30 expected console errors from intentional 401/404 probes and an aborted `PUT`.

## 14. Dependencies and build configuration

**Status: REVIEWED — no upgrades.** `package.json` adds only `jspdf@^4.2.1` (WB-6); no second canvas engine, state-management rewrite, ORM change, migration, or backend schema change in WB-7. `npm audit --omit=dev` reports **15 advisories (2 low, 3 moderate, 10 high)**, almost all transitive through `@excalidraw/excalidraw` (mermaid/chevrotain/langium/nanoid), `react-router` 6, `axios`, `lodash-es`, and `katex`; resolving them requires major upgrades outside stabilization scope and explicit owner approval. Production build succeeds with 4 pre-existing chunks >500 kB (Excalidraw/mermaid vendor chunks).

## 15. Accessibility review

**Status: PARTIAL / documented limitation.** YouDemy-owned toolbar, layer, alignment, mind-map, and export controls carry `aria-label` and/or `title`, and native browser dialogs are used for destructive/confirmation actions. No automated axe/WCAG audit was run, and the pointer-driven Excalidraw canvas does not provide full keyboard-only drawing. Documented as limitation L5 in `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`; no WCAG conformance is claimed.

## 16. Defect register and smallest fixes

**Verified product defects in WB-0–WB-6: 0.** No product code was modified in WB-7; WB-5 review fixes in `42dcc07` remain intact.

| ID | Severity | Finding / reproduction | Affected file(s) | User impact | Fix | Regression test | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D1 | Low (docs) | `README.md:323` stated `37 tests passed across 8 files` while 100 tests across 13 files passed at baseline. | `README.md` | Misleading QA status for release reviewers. | Update to `103 tests passed across 14 files`. | N/A (docs) | Verified against `npm run -s test -- --run`. |
| D2 | Low (docs) | `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` said `Not executed locally`, showed wrong sanitized filename `Java- Mind Map - v2-.png`, and referred to SVG `<marker>` arrowheads. | `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` | Reviewers could think manual QA was missing or expect nonexistent `<marker>` output. | Update status to executed in Chrome 159, correct filename to `Java- Mind Map - v2.png`, clarify vector `<path>` arrowheads. | N/A (docs) | `sanitizeExportFilename` unit test + Stage 1/3/4 browser checks. |
| D3 | Low (docs) | `CURRENT_STATUS.md:7` cited stale HEAD `da5cfad` instead of `8b7a746`. | `CURRENT_STATUS.md` | Stale commit reference in status. | Update HEAD/status to WB-7. | N/A (docs) | `git log -1`. |

Three harness-only issues (not product defects) were resolved in the QA scripts: explicit `board` scope after edits leave a selection, Excalidraw arrowheads being `<path>` strokes rather than `<marker>`, and waiting for the ~2 s `Export cancelled.` toast.

## 17. Regression coverage added in WB-7

- `backend/src/test/java/com/youdemy/whiteboard/WhiteboardIntegrationTest.java`: `searchEscapesLikeWildcardsAndLongTitlesAreTruncated` (+45 lines) — verifies `%`/`_` in `q` are treated literally and >255-char titles return `400 VALIDATION_ERROR` with `fieldErrors.title`.
- `frontend/src/__tests__/whiteboardExportDownload.test.ts`: 3 tests — blob URL revocation and anchor cleanup, filename sanitization (matching `sanitizeExportFilename` behavior), and `throwIfAborted` `AbortError`.

## 18. Sequential final verification (exact results)

Executed in the required order after all edits:

| Step | Command | Exact result |
| --- | --- | --- |
| 1 | `cd backend && ./mvnw.cmd test` | **54 tests run, 0 failures, 0 errors, 4 skipped** (`PostgresMigrationTest` 3 + `V7BackfillMigrationTest` 1 — Docker unavailable). Warnings: `H2Dialect` deprecation, ByteBuddy dynamic agent attachment, DockerClientProviderStrategy. |
| 2 | `cd frontend && npm run -s typecheck` | Clean, no errors (replaced Vitest-2-unsupported `toHaveBeenCalledExactlyOnceWith` with `toHaveBeenCalledTimes(1)` + `toHaveBeenCalledWith`). |
| 3 | `cd frontend && npm run -s test -- --run` | **103 passed / 14 files, 0 failed** (34.67 s). Warnings: React Router v7 future flags; jsdom `AggregateError` stderr from mocked abort/XHR tests. |
| 4 | `cd frontend && npm run -s build` | Succeeded (39.88 s, 4,378 modules transformed); 4 pre-existing >500 kB vendor chunk warnings. |
| 5 | `git diff --check` | No whitespace errors (LF→CRLF autocrlf notice on one Java test file). |
| 6 | `git status --short` | Modified backend integration test + status/release docs; untracked WB-7 frontend test + 3 new `docs/WHITEBOARD_*` files; no `.env`, `target/`, `node_modules/`, or DB artifacts. |
| 7 | `git diff --stat` | Reflects test + documentation changes only; no product-code diff. |

Real-browser totals: **Stage 1 32/32, Stage 2 39/39, Stage 3 28/28, Stage 4 12/12 = 111/111 PASS**, 0 application page errors.

## 19. Limitations, unverified areas, and sign-off

Full details in `docs/WHITEBOARD_KNOWN_LIMITATIONS.md` and `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md`:

- **V1/V2 — Docker unavailable:** `PostgresMigrationTest` (3) and `V7BackfillMigrationTest` (1) auto-skipped; `docker compose up --build` not executed. Do **not** claim PostgreSQL Testcontainers migration verification or Compose startup in this session (Layerbase PG 19.0 V1–V8 were verified directly on 2026-12-24).
- **V3 — Single browser:** Chrome 159 on Windows only; Firefox/Safari/Edge/mobile parity not claimed.
- **V4/V5 — No deploy, no live YouTube key:** production Render settings/deployment not applied by owner; YouTube import/resync tests mock `YouTubeApiClient`.
- **V6/V7 — Mocked unit tests and bounded performance:** Vitest mocks Excalidraw/jsPDF (real rendering verified in Chrome 159); performance measured only up to 2,000 synthetic elements; no axe/WCAG audit.
- **L1/L2 — PDF is rasterized** (no selectable vector text) with `8192 px` edge / `24M px` total render caps; PNG and SVG remain available.
- **L10 — 15 `npm audit --omit=dev` advisories** remain (transitive); no dependency upgrades without approval.

**Sign-off:** Whiteboard V1.0 is **`READY WITH LIMITATIONS`** for owner review and controlled rollout after resolving the Docker/Compose verification gate. WB-7 changes are intentionally left uncommitted and unpushed; no deployment was performed.
