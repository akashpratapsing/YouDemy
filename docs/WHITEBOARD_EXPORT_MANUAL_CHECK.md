# WB-6 Whiteboard Export — Manual Browser Check

Automated Vitest suites (`whiteboardExport.test.ts`, `whiteboardExportDownload.test.ts`, `whiteboardExportDialog.test.tsx`, and the export case in `whiteboards.test.tsx`) mock Excalidraw's export functions and `jsPDF`. They verify option passing, scene preparation, filenames, tiling math, URL cleanup, cancellation, and UI states, but **not real Excalidraw pixel output in a browser**. Run the checklist below in Chromium/Firefox before release.

**Status:** Executed locally on 2026-12-29 in Google Chrome 159 (Windows) via Python Playwright using `executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe'` (bundled Playwright Chromium is absent). **32/32 Stage 1 export/CRUD checks, 28/28 Stage 3 performance/safety checks, and 12/12 Stage 4 connector/mind-map checks passed**; see `docs/WHITEBOARD_FINAL_QA_REPORT.md`. Firefox/Safari/Edge parity remains unexecuted.

## Setup

1. Start the backend (`cd backend && ./mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"`) and frontend (`cd frontend && npm run dev`), or use the deployed stack.
2. Sign in and open `/whiteboards`, then create or open a board.
3. Build a representative scene containing: rectangles/ellipses/diamonds, bound text (including a mind map via the Mind Map bar), bound arrows/connectors, freehand strokes, an embedded image, a locked element, and an element hidden via the Layers panel.

## Visual parity checks

| Format | Steps | Expected |
| --- | --- | --- |
| PNG | Click **Export whiteboard** → **PNG**, keep **Entire board**, 2×, include background → **Export PNG** | Downloads `<board title>.png`; shapes, bound labels, connectors, arrowheads, image, and board background match the canvas; hidden objects are absent; locked objects are present; 20 px padding around content. |
| PNG | Repeat with **3× resolution**, then **Transparent PNG background** (with **Include canvas background** checked) | Higher pixel dimensions; downloaded PNG has alpha/transparent background when transparency is enabled; no background fill when **Include canvas background** is unchecked. |
| SVG | Switch to **SVG** → **Export SVG** | Downloads `<board title>.svg`; opens in a browser/image viewer as crisp vector shapes, real `<text>` labels, arrowheads as vector `<path>` strokes (Excalidraw does not emit SVG `<marker>` elements), and embedded image data; hidden objects excluded; optional background rect matches **Include canvas background** and the board color. |
| PDF | Switch to **PDF** (A4, Landscape, **Fit drawing to a single page** checked) → **Export PDF** | Downloads `<board title>.pdf` with one centered, uncropped page, board background fill, and full visual content (high-resolution rasterized artwork; text is not selectable). |
| PDF | Try **US Letter / A3**, **Portrait**, and uncheck **Fit drawing to a single page** on a large board | Page size/orientation match; large board spans multiple overlapping pages with no clipped or missing strokes; no blank trailing page. |

## Scope, options, and state checks

1. **Selection scope:** select a container with bound text and a connector to another shape (plus an unrelated visible shape). Open Export and choose **Selected elements**. Confirm the downloaded PNG/SVG/PDF includes the selected shape, its bound label, and the connector with both endpoints, but not the unrelated shape.
2. **No selection:** confirm **Content** is disabled and defaults to **Entire board**.
3. **Empty board / all hidden:** open a blank board (or hide every element) and click Export. Confirm a clear validation alert (`This whiteboard has no visible content to export.` / `Select at least one visible object to export.`) with no download and no console error.
4. **Filenames:** rename a board to `  Java: Mind Map / v2?  ` and export each format. Confirm sanitized downloads `Java- Mind Map - v2.png` / `.svg` / `.pdf` (no path separators or illegal characters); an empty title yields `whiteboard-export.<ext>`.
5. **Loading and cancellation:** on a large board start a PDF export and confirm the spinner, disabled format controls, and **Cancel export** button. Click **Cancel export** (or press Escape) and confirm the dialog closes, an `Export cancelled.` toast appears, and no file downloads.
6. **Error state:** block downloads or simulate a renderer failure in DevTools; confirm the error message appears in the dialog (and a toast), the dialog stays open, and controls re-enable.
7. **Object URL cleanup:** run several exports and check DevTools/Performance memory or `URL.revokeObjectURL` usage; confirm no permanently retained blob URLs and no detached `<a>` download elements left in `document.body`.

## Non-mutation checks

Before and after exporting in all three formats:

- Confirm element IDs, z-order/fractional indices, `groupIds`, `boundElements`, `startBinding`/`endBinding`, `customData` (mind-map hierarchy), `locked`, and soft-hidden `isDeleted`/`customData.youdemyLayer.hidden` are unchanged on the live canvas (reload and compare saved `document_data`).
- Confirm no `PUT /api/whiteboards/{id}` or `PATCH /api/whiteboards/{id}` request is sent by export alone and that the save status stays **All changes saved** (no unsaved-changes prompt on navigation).
- Confirm Undo/Redo history is unchanged: immediately after export, Undo reverts the last real edit (not an export side effect) and Redo restores it.
- Confirm selection and viewport pan/zoom are unchanged after exporting.

## Known limitation to confirm

PDF uses high-resolution rasterized Excalidraw canvas artwork via `jsPDF` (not selectable vector text). SVG is native Excalidraw vector output. Very large boards cap PDF render scale to stay within browser canvas limits (`8192 px` edge / `24M px` total) and tile across pages when **Fit drawing to a single page** is disabled.
