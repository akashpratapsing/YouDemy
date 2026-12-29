# Whiteboard V1.0 — Known Limitations

Maintained for WB-7 (2026-12-29). This document records product limitations and verification limits that must be understood before releasing YouDemy Hybrid Whiteboard V1.0. It does **not** claim any verification that was not actually executed.

## Product limitations

| # | Limitation | Impact | Mitigation / status |
| --- | --- | --- | --- |
| L1 | **PDF export is rasterized artwork, not selectable vector text.** PDFs are built from Excalidraw's native `exportToCanvas` output embedded via `jsPDF@^4.2.1`. | Text inside PDFs cannot be selected, searched, or copied. Very large boards may render at reduced DPI. | Stated in the export dialog, `README.md`, and `docs/WHITEBOARD_SPEC.md`. PNG and SVG remain available; SVG has real vector `<text>`. |
| L2 | **PDF render canvas caps:** `8192 px` per edge and `24M px` total (`frontend/src/components/whiteboards/export/exportTypes.ts`, `pdfExport.ts`). | Extremely large boards are downscaled to stay within browser canvas limits; fit-to-page PDFs can show lower resolution. | Tiled output with overlap is used when **Fit drawing to a single page** is unchecked. Verified at 2,000 elements (fit-to-page PDF produced in 6.42 s, 3.46 MB). |
| L3 | **5 MB JSONB document cap** (`WhiteboardService.MAX_DOCUMENT_BYTES`). | Boards with very large embedded images or tens of thousands of elements are rejected with `400 BAD_REQUEST` on save. | Backend validation and error message; 2,000 synthetic rectangles (~981 KB JSON) saved and reloaded successfully. |
| L4 | **Single-instance import lock** (existing YouDemy playlist import behavior, not whiteboard-specific) and no refresh tokens / server-side JWT revocation (existing auth design). | Horizontal scaling and token revocation are outside V1.0 scope. | Documented in `CURRENT_STATUS.md`. |
| L5 | **Whiteboard canvas is primarily pointer-driven.** Excalidraw provides keyboard shortcuts, but drawing/editing shapes with a keyboard alone is not provided by YouDemy. | Full WCAG keyboard operability of the drawing canvas is not claimed. | All YouDemy-owned toolbar, layer, alignment, mind-map, and export controls have `aria-label` and/or `title`; an automated axe/WCAG audit has not been run. |
| L6 | **No real-time collaboration, comments, public sharing, AI generation, or presentation mode.** | Deliberately out of scope per `docs/WHITEBOARD_SPEC.md` §2.2. | Not implemented by design. |
| L7 | **Browser `unload` permission console warning in Chromium 159:** `Permissions policy violation: unload is not allowed in this document.` | Benign console errors (6–12 per editor session depending on navigations) with no functional impact. | Origin confirmed in `@excalidraw/excalidraw/dist/.../index.js` (`addEventListener(window, "unload", ...)`), not YouDemy code. No application page errors occurred. |
| L8 | **Export dialog defaults to `Selected elements` when a selection exists** (`WhiteboardExportDialog.tsx` `useEffect([open, hasSelection])`). | Users exporting the whole board while objects are selected must switch **Content** to **Entire board**. | Documented design behavior; full-board checks in QA explicitly selected `board`. |
| L9 | **Unsaved-changes navigation guard uses `window.confirm` + `beforeunload`.** | Browser-native dialogs vary in wording/behavior across browsers; unsaved edits are also written to a local recovery draft on failed saves. | Verified in real Chrome; local recovery banner restores drafts after reload. |
| L10 | **Production dependency advisories:** `npm audit --omit=dev` reports 15 advisories (2 low, 3 moderate, 10 high), almost all transitive via `@excalidraw/excalidraw` (mermaid/chevrotain/langium/nanoid), `react-router` 6, `axios`, `lodash-es`, and `katex`. | Security review debt; no exploit path in whiteboard V1 flows was observed in QA. | Fixing requires major upgrades (e.g. React Router 7, downgrading/altering Excalidraw) which are outside WB-7 stabilization scope and require approval. |

## Verification limitations

| # | Limitation | Reason | Effect on verdict |
| --- | --- | --- | --- |
| V1 | **Docker / PostgreSQL Testcontainers tests skipped:** `PostgresMigrationTest` (3) and `V7BackfillMigrationTest` (1). | Docker daemon unavailable (`Could not find a valid Docker environment` at `npipe:////./pipe/dockerDesktopLinuxEngine`). | PostgreSQL Flyway/migration assertions were **not** executed via Testcontainers. Layerbase PostgreSQL 19.0 V1–V8 were previously verified directly on 2026-12-24. |
| V2 | **`docker compose up --build` not executed.** | Same Docker daemon unavailability. | Production container stack startup unverified locally; `docker compose --env-file .env.example config --quiet` validates. |
| V3 | **Single-browser real-browser QA:** Google Chrome 159 on Windows (Python Playwright, `executable_path` to installed Chrome; bundled Playwright Chromium absent). | No Firefox, Safari, Edge, or mobile browser automation available here. | 111 real-browser checks passed in Chrome 159; cross-browser parity is not claimed. |
| V4 | **Render deployment settings and redeployment not applied.** | Repository owner action; see `DEPLOYMENT.md`. | No production deployment was performed. |
| V5 | **Live YouTube import/resync not exercised.** | No real `YOUTUBE_API_KEY`; tests mock `YouTubeApiClient`. | Unchanged from prior phases; unrelated to whiteboards. |
| V6 | **Automated unit/component tests mock Excalidraw and `jsPDF`.** | Vitest/jsdom cannot render real Excalidraw pixels. | Real rendering, downloads, cancellation, and blob-URL cleanup were instead verified in Chrome 159 (`docs/WHITEBOARD_FINAL_QA_REPORT.md`); automated suites cover logic and regression guards. |
| V7 | **No automated accessibility audit or load test beyond 2,000 synthetic elements.** | Time/tooling scope. | Manual controls were inspected for labels; performance measured at 100/500/1,000/2,000 elements only. |

## Verdict context

See `docs/WHITEBOARD_FINAL_QA_REPORT.md` for the 19-item release report and `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md` for the release sign-off checklist and complete manual QA procedure. WB-7 verdict: **READY WITH LIMITATIONS**.
