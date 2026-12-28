import { exportToCanvas } from '@excalidraw/excalidraw';
import { jsPDF } from 'jspdf';
import {
  canvasToPngDataUrl,
  sanitizeExportFilename,
  throwIfAborted,
  triggerDownload,
} from './exportDownload';
import {
  EXPORT_PADDING,
  MAX_RENDER_CANVAS_EDGE,
  MAX_RENDER_CANVAS_PIXELS,
  PDF_MARGIN_PT,
  PDF_OVERLAP_PT,
  PDF_PAGE_SIZES_PT,
  type ExportResult,
  type PdfExportOptions,
  type PreparedExportScene,
} from './exportTypes';

export interface PdfPageLayout {
  pageWidth: number;
  pageHeight: number;
  printableWidth: number;
  printableHeight: number;
}

export interface PdfTile {
  /** Source rectangle in content coordinates (points at 1:1). */
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
  /** Destination rectangle on the PDF page. */
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
}

export function getPdfPageLayout(options: PdfExportOptions): PdfPageLayout {
  const [baseWidth, baseHeight] = PDF_PAGE_SIZES_PT[options.paperSize];
  const pageWidth = options.orientation === 'landscape' ? baseHeight : baseWidth;
  const pageHeight = options.orientation === 'landscape' ? baseWidth : baseHeight;
  return {
    pageWidth,
    pageHeight,
    printableWidth: Math.max(1, pageWidth - PDF_MARGIN_PT * 2),
    printableHeight: Math.max(1, pageHeight - PDF_MARGIN_PT * 2),
  };
}

/**
 * Safe render scale for a single Excalidraw canvas (2× ≈ 144 dpi at 1:1 pt),
 * reduced when the drawing would exceed browser canvas limits.
 */
export function getPdfRenderScale(contentWidth: number, contentHeight: number): number {
  const width = Math.max(1, contentWidth);
  const height = Math.max(1, contentHeight);
  const edgeScale = Math.min(MAX_RENDER_CANVAS_EDGE / width, MAX_RENDER_CANVAS_EDGE / height);
  const pixelScale = Math.sqrt(MAX_RENDER_CANVAS_PIXELS / (width * height));
  return Math.max(0.05, Math.min(2, edgeScale, pixelScale));
}

/**
 * Computes non-clipping page tiles with a small overlap so strokes crossing
 * page boundaries remain visible on both pages.
 */
export function planPdfTiles(
  contentWidth: number,
  contentHeight: number,
  options: PdfExportOptions,
): PdfTile[] {
  const { pageWidth, pageHeight, printableWidth, printableHeight } = getPdfPageLayout(options);
  const width = Math.max(1, contentWidth);
  const height = Math.max(1, contentHeight);

  if (options.fitToPage) {
    const fitScale = Math.min(printableWidth / width, printableHeight / height, 1);
    const drawW = width * fitScale;
    const drawH = height * fitScale;
    return [{
      srcX: 0,
      srcY: 0,
      srcW: width,
      srcH: height,
      drawX: (pageWidth - drawW) / 2,
      drawY: (pageHeight - drawH) / 2,
      drawW,
      drawH,
    }];
  }

  const stepX = Math.max(1, printableWidth - PDF_OVERLAP_PT);
  const stepY = Math.max(1, printableHeight - PDF_OVERLAP_PT);
  const columns = width <= printableWidth ? 1 : Math.ceil((width - PDF_OVERLAP_PT) / stepX);
  const rows = height <= printableHeight ? 1 : Math.ceil((height - PDF_OVERLAP_PT) / stepY);
  const tiles: PdfTile[] = [];

  for (let row = 0; row < rows; row += 1) {
    const srcY = Math.min(row * stepY, Math.max(0, height - printableHeight));
    const srcH = Math.min(printableHeight, height - srcY);
    for (let col = 0; col < columns; col += 1) {
      const srcX = Math.min(col * stepX, Math.max(0, width - printableWidth));
      const srcW = Math.min(printableWidth, width - srcX);
      tiles.push({
        srcX,
        srcY,
        srcW,
        srcH,
        drawX: PDF_MARGIN_PT,
        drawY: PDF_MARGIN_PT,
        drawW: srcW,
        drawH: srcH,
      });
    }
  }
  return tiles;
}

function normalizedPdfColor(hex: string): string | null {
  const value = hex.trim();
  if (!/^#[0-9a-f]{6}$/i.test(value)) return null;
  return value;
}

function renderTileDataUrl(
  source: HTMLCanvasElement,
  tile: PdfTile,
  renderScale: number,
): string {
  const sx = Math.round(tile.srcX * renderScale);
  const sy = Math.round(tile.srcY * renderScale);
  const sw = Math.max(1, Math.round(tile.srcW * renderScale));
  const sh = Math.max(1, Math.round(tile.srcH * renderScale));
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = sw;
  tileCanvas.height = sh;
  const context = tileCanvas.getContext('2d');
  if (!context) throw new Error('Unable to create a canvas context for PDF tiling.');
  context.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvasToPngDataUrl(tileCanvas);
}

/**
 * Generates a PDF from Excalidraw's native canvas renderer and jsPDF.
 * PDF content is high-resolution rasterized artwork rather than selectable
 * vector text; see docs/WHITEBOARD_SPEC.md and CURRENT_STATUS.md for details.
 */
export async function generatePdf(
  prepared: PreparedExportScene,
  title: string,
): Promise<ExportResult> {
  const options = prepared.options as PdfExportOptions;
  throwIfAborted(options.signal);
  const { pageWidth, pageHeight } = getPdfPageLayout(options);
  const size = prepared.contentSize;
  const renderScale = getPdfRenderScale(size.width, size.height);

  const canvas = await exportToCanvas({
    elements: prepared.elements as unknown as Parameters<typeof exportToCanvas>[0]['elements'],
    appState: {
      ...prepared.appState,
      exportScale: renderScale,
      exportBackground: options.exportBackground,
      viewBackgroundColor: options.viewBackgroundColor,
      exportWithDarkMode: false,
    },
    files: prepared.files,
    exportPadding: EXPORT_PADDING,
    getDimensions: (width: number, height: number) => ({
      width: Math.max(1, Math.round(width * renderScale)),
      height: Math.max(1, Math.round(height * renderScale)),
      scale: renderScale,
    }),
  });
  throwIfAborted(options.signal);

  // Derive exact content dimensions from the rendered canvas so tiles always
  // cover the complete drawing (including Excalidraw's export padding).
  const contentWidth = Math.max(1, canvas.width / renderScale);
  const contentHeight = Math.max(1, canvas.height / renderScale);
  const tiles = planPdfTiles(contentWidth, contentHeight, options);
  const doc = new jsPDF({
    orientation: options.orientation,
    unit: 'pt',
    format: [pageWidth, pageHeight],
    compress: true,
  });
  const backgroundColor = options.exportBackground
    ? normalizedPdfColor(options.viewBackgroundColor)
    : null;

  for (let index = 0; index < tiles.length; index += 1) {
    throwIfAborted(options.signal);
    if (index > 0) doc.addPage([pageWidth, pageHeight], options.orientation);
    if (backgroundColor) {
      doc.setFillColor(backgroundColor);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');
    }
    const tile = tiles[index];
    const image = canvas.width === Math.round(tile.srcW * renderScale) &&
      canvas.height === Math.round(tile.srcH * renderScale)
      ? canvasToPngDataUrl(canvas)
      : renderTileDataUrl(canvas, tile, renderScale);
    doc.addImage(image, 'PNG', tile.drawX, tile.drawY, tile.drawW, tile.drawH, undefined, 'FAST');
  }

  const blob = doc.output('blob');
  throwIfAborted(options.signal);
  const filename = sanitizeExportFilename(title, 'pdf');
  triggerDownload(blob, filename);
  return {
    filename,
    mimeType: 'application/pdf',
    byteLength: blob.size,
    pageCount: tiles.length,
    width: contentWidth,
    height: contentHeight,
  };
}
