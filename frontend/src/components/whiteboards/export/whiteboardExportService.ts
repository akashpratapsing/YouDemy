import {
  getCanvasElementBounds,
  isLayerVisible,
} from '@/components/whiteboards/canvasAdapter';
import { generatePng } from './pngExport';
import { generatePdf } from './pdfExport';
import { generateSvg } from './svgExport';
import {
  EXPORT_PADDING,
  MAX_PNG_SCALE,
  MIN_PNG_SCALE,
  PDF_PAGE_SIZES_PT,
  type ExportBounds,
  type ExportSceneSnapshot,
  type ExportResult,
  type PdfExportOptions,
  type PreparedExportScene,
  type WhiteboardExportOptions,
} from './exportTypes';

export { sanitizeExportFilename, throwIfAborted, triggerDownload } from './exportDownload';

const HEX_COLOR = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?(?:[0-9a-f]{2})?$/i;

function isBoundText(element: { type: string; containerId?: string | null }): boolean {
  return element.type === 'text' && Boolean(element.containerId);
}

function bindingEndpoint(element: Record<string, unknown>, key: 'startBinding' | 'endBinding'): string | null {
  const binding = element[key] as { elementId?: string } | null | undefined;
  return binding?.elementId ?? null;
}

/**
 * Expands a user selection with the dependents required to render it faithfully:
 * bound labels for selected containers, their container when a bound label is
 * selected, and connectors whose two bound endpoints are both in the export.
 * Unrelated elements are never pulled in.
 */
export function expandSelectionForExport(
  visible: readonly PreparedExportScene['elements'][number][],
  selectedIds: ReadonlySet<string>,
): PreparedExportScene['elements'][number][] {
  const byId = new Map(visible.map((element) => [element.id, element]));
  const included = new Set<string>();
  for (const element of visible) {
    if (selectedIds.has(element.id)) included.add(element.id);
  }

  // Fixed point so connectors added in one pass can bring in their bound text
  // or another connector in the next pass.
  for (let pass = 0; pass < 4; pass += 1) {
    const before = included.size;
    for (const element of visible) {
      if (included.has(element.id)) {
        if (isBoundText(element)) {
          const containerId = (element as { containerId?: string | null }).containerId;
          if (containerId && byId.has(containerId)) included.add(containerId);
        }
        const boundElements = element.boundElements as readonly { id: string; type: string }[] | null;
        for (const bound of boundElements ?? []) {
          if (bound.type === 'text' && byId.has(bound.id)) included.add(bound.id);
        }
      } else if (isBoundText(element)) {
        const containerId = (element as { containerId?: string | null }).containerId;
        if (containerId && included.has(containerId)) included.add(element.id);
      }
    }
    for (const element of visible) {
      if (included.has(element.id) || element.type !== 'arrow') continue;
      const record = element as unknown as Record<string, unknown>;
      const start = bindingEndpoint(record, 'startBinding');
      const end = bindingEndpoint(record, 'endBinding');
      if (start && end && included.has(start) && included.has(end)) {
        included.add(element.id);
      }
    }
    if (included.size === before) break;
  }

  // Preserve Excalidraw's stacking order in the exported scene.
  return visible.filter((element) => included.has(element.id));
}

export function computeExportBounds(
  elements: readonly PreparedExportScene['elements'][number][],
): ExportBounds {
  if (elements.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const element of elements) {
    const box = getCanvasElementBounds(element);
    minX = Math.min(minX, box.minX);
    minY = Math.min(minY, box.minY);
    maxX = Math.max(maxX, box.maxX);
    maxY = Math.max(maxY, box.maxY);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function validateExportOptions(
  options: WhiteboardExportOptions,
  elements: readonly PreparedExportScene['elements'][number][],
): string | null {
  if (!['png', 'svg', 'pdf'].includes(options.format)) {
    return 'Unsupported export format.';
  }
  if (!['board', 'selection'].includes(options.scope)) {
    return 'Unsupported export scope.';
  }
  if (options.exportBackground && !HEX_COLOR.test(options.viewBackgroundColor)) {
    return 'The canvas background color is invalid.';
  }
  if (options.format === 'png' && (!Number.isFinite(options.scale) || options.scale < MIN_PNG_SCALE || options.scale > MAX_PNG_SCALE)) {
    return `PNG scale must be between ${MIN_PNG_SCALE}× and ${MAX_PNG_SCALE}×.`;
  }
  if (options.format === 'pdf') {
    const pdf = options as PdfExportOptions;
    if (!Object.prototype.hasOwnProperty.call(PDF_PAGE_SIZES_PT, pdf.paperSize)) {
      return 'Unsupported PDF page size.';
    }
    if (pdf.orientation !== 'portrait' && pdf.orientation !== 'landscape') {
      return 'Unsupported PDF orientation.';
    }
  }
  if (elements.length === 0) {
    return options.scope === 'selection'
      ? 'Select at least one visible object to export.'
      : 'This whiteboard has no visible content to export.';
  }
  return null;
}

/** Prepares a read-only, visibility-filtered snapshot for a single export. */
export function prepareExportScene(
  snapshot: ExportSceneSnapshot,
  options: WhiteboardExportOptions,
): { prepared?: PreparedExportScene; error?: string } {
  const visible = snapshot.elements.filter(isLayerVisible);
  const error = validateExportOptions(options, visible);
  if (error) return { error };

  let elements = visible;
  if (options.scope === 'selection') {
    const raw = snapshot.appState.selectedElementIds ?? {};
    const selected = new Set<string>(Object.keys(raw).filter((id) => Boolean(raw[id])));
    elements = expandSelectionForExport(visible, selected);
    if (elements.length === 0) {
      return { error: 'Select at least one visible object to export.' };
    }
  }

  const transparent = options.format === 'png' && options.transparentBackground;
  const exportBackground = options.exportBackground && !transparent;
  const bounds = computeExportBounds(elements);
  const prepared: PreparedExportScene = {
    elements,
    bounds,
    contentSize: {
      width: Math.max(1, bounds.width + EXPORT_PADDING * 2),
      height: Math.max(1, bounds.height + EXPORT_PADDING * 2),
    },
    appState: {
      ...snapshot.appState,
      exportBackground,
      viewBackgroundColor: options.viewBackgroundColor,
      exportWithDarkMode: false,
      exportScale: options.format === 'png' ? options.scale : 1,
    },
    files: { ...snapshot.files },
    options,
  };
  return { prepared };
}

/** Coordinates validation, scene preparation, and format-specific generation. */
export async function exportWhiteboard(
  snapshot: ExportSceneSnapshot,
  options: WhiteboardExportOptions,
): Promise<ExportResult> {
  const { prepared, error } = prepareExportScene(snapshot, options);
  if (!prepared) throw new Error(error ?? 'Unable to prepare whiteboard export.');

  switch (options.format) {
    case 'png':
      return generatePng(prepared, snapshot.title);
    case 'svg':
      return generateSvg(prepared, snapshot.title);
    case 'pdf':
      return generatePdf(prepared, snapshot.title);
    default:
      throw new Error('Unsupported export format.');
  }
}
