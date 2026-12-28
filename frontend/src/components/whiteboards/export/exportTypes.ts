import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';

export type WhiteboardExportFormat = 'png' | 'svg' | 'pdf';
export type WhiteboardExportScope = 'board' | 'selection';
export type PdfPaperSize = 'a4' | 'letter' | 'a3';
export type PdfOrientation = 'portrait' | 'landscape';

export interface ExportOptionsBase {
  scope: WhiteboardExportScope;
  exportBackground: boolean;
  viewBackgroundColor: string;
  /** Optional cancellation token checked between async export stages. */
  signal?: AbortSignal;
}

export interface PngExportOptions extends ExportOptionsBase {
  format: 'png';
  /** When true, the PNG has no background fill regardless of exportBackground. */
  transparentBackground: boolean;
  scale: number;
}

export interface SvgExportOptions extends ExportOptionsBase {
  format: 'svg';
}

export interface PdfExportOptions extends ExportOptionsBase {
  format: 'pdf';
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
  fitToPage: boolean;
}

export type WhiteboardExportOptions =
  | PngExportOptions
  | SvgExportOptions
  | PdfExportOptions;

export interface ExportSceneSnapshot {
  /** Full scene including soft-hidden layers (from getCanvasElements). */
  elements: readonly OrderedExcalidrawElement[];
  appState: Partial<AppState>;
  files: BinaryFiles;
  title: string;
}

export interface ExportBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface PreparedExportScene {
  /** Visible elements only; originals are never mutated. */
  elements: readonly OrderedExcalidrawElement[];
  bounds: ExportBounds;
  /** Content bounds expanded by EXPORT_PADDING on every side. */
  contentSize: { width: number; height: number };
  appState: Partial<AppState>;
  files: BinaryFiles;
  options: WhiteboardExportOptions;
}

export interface ExportResult {
  filename: string;
  mimeType: string;
  byteLength: number;
  pageCount?: number;
  width?: number;
  height?: number;
}

/** Matches Excalidraw's DEFAULT_EXPORT_PADDING so PNG/SVG/PDF bounds agree. */
export const EXPORT_PADDING = 20;
export const PNG_SCALE_OPTIONS = [1, 2, 3] as const;
export const MIN_PNG_SCALE = 1;
export const MAX_PNG_SCALE = 4;
export const PDF_MARGIN_PT = 24;
export const PDF_OVERLAP_PT = 16;

/** ISO 216 and US Letter dimensions in PostScript points (1 pt = 1/72 in). */
export const PDF_PAGE_SIZES_PT: Record<PdfPaperSize, readonly [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  a3: [841.89, 1190.55],
};

/** Browser canvas safety limits for a single rendered drawing. */
export const MAX_RENDER_CANVAS_EDGE = 8192;
export const MAX_RENDER_CANVAS_PIXELS = 24_000_000;
