import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import {
  exportWhiteboard,
  prepareExportScene,
  sanitizeExportFilename,
} from '@/components/whiteboards/export/whiteboardExportService';
import {
  getPdfPageLayout,
  getPdfRenderScale,
  planPdfTiles,
} from '@/components/whiteboards/export/pdfExport';
import {
  EXPORT_PADDING,
  type ExportSceneSnapshot,
  type PdfExportOptions,
  type PngExportOptions,
  type SvgExportOptions,
} from '@/components/whiteboards/export/exportTypes';

const exportMocks = vi.hoisted(() => ({
  exportToBlob: vi.fn(),
  exportToSvg: vi.fn(),
  exportToCanvas: vi.fn(),
}));

const jsPdfMocks = vi.hoisted(() => {
  const instance = {
    setFillColor: vi.fn(),
    rect: vi.fn(),
    addPage: vi.fn(),
    addImage: vi.fn(),
    output: vi.fn(() => new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' })),
  };
  const constructor = vi.fn(() => instance);
  return { constructor, instance };
});

vi.mock('@excalidraw/excalidraw', () => ({
  CaptureUpdateAction: { IMMEDIATELY: 'IMMEDIATELY', NEVER: 'NEVER', EVENTUALLY: 'EVENTUALLY' },
  newElementWith: (element: Record<string, unknown>, updates: Record<string, unknown>) => ({ ...element, ...updates }),
  exportToBlob: exportMocks.exportToBlob,
  exportToSvg: exportMocks.exportToSvg,
  exportToCanvas: exportMocks.exportToCanvas,
}));

vi.mock('jspdf', () => ({ jsPDF: jsPdfMocks.constructor }));

vi.mock('@/components/whiteboards/export/exportDownload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/whiteboards/export/exportDownload')>();
  return {
    ...actual,
    triggerDownload: vi.fn(),
    canvasToPngDataUrl: vi.fn(() => 'data:image/png;base64,MOCK'),
  };
});

import { triggerDownload } from '@/components/whiteboards/export/exportDownload';

function element(
  id: string,
  overrides: Record<string, unknown> = {},
): OrderedExcalidrawElement {
  return {
    id,
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    angle: 0,
    isDeleted: false,
    locked: false,
    boundElements: null,
    customData: {},
    ...overrides,
  } as unknown as OrderedExcalidrawElement;
}

function hidden(id: string, overrides: Record<string, unknown> = {}) {
  return element(id, {
    isDeleted: true,
    customData: { youdemyLayer: { hidden: true } },
    ...overrides,
  });
}

const pngOptions: PngExportOptions = {
  format: 'png',
  scope: 'board',
  exportBackground: true,
  transparentBackground: false,
  viewBackgroundColor: '#ffffff',
  scale: 2,
};

const svgOptions: SvgExportOptions = {
  format: 'svg',
  scope: 'board',
  exportBackground: true,
  viewBackgroundColor: '#fef3c7',
};

const pdfOptions: PdfExportOptions = {
  format: 'pdf',
  scope: 'board',
  exportBackground: true,
  viewBackgroundColor: '#ffffff',
  paperSize: 'a4',
  orientation: 'landscape',
  fitToPage: true,
};

function snapshot(
  elements: OrderedExcalidrawElement[],
  selectedElementIds: Record<string, true> = {},
): ExportSceneSnapshot {
  return {
    elements,
    appState: {
      viewBackgroundColor: '#ffffff',
      selectedElementIds,
    },
    files: { 'file-1': { id: 'file-1' } } as unknown as ExportSceneSnapshot['files'],
    title: 'Java Mind Map',
  };
}

function fakeCanvas(width: number, height: number) {
  return {
    width,
    height,
    toDataURL: vi.fn(() => 'data:image/png;base64,MOCK'),
    getContext: vi.fn(() => ({ drawImage: vi.fn() })),
  } as unknown as HTMLCanvasElement;
}

let mockContentSize = { width: 240, height: 140 };

function readBlobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  mockContentSize = { width: 240, height: 140 };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,MOCK');
  exportMocks.exportToBlob.mockReset();
  exportMocks.exportToSvg.mockReset();
  exportMocks.exportToCanvas.mockReset();
  jsPdfMocks.constructor.mockClear();
  for (const spy of Object.values(jsPdfMocks.instance)) spy.mockClear();
  jsPdfMocks.instance.output.mockReturnValue(new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }));
  vi.mocked(triggerDownload).mockClear();

  exportMocks.exportToBlob.mockImplementation(async () => new Blob(['png-bytes'], { type: 'image/png' }));
  exportMocks.exportToSvg.mockImplementation(async () => ({
    outerHTML:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140" width="240" height="140">' +
      '<rect x="0" y="0" width="240" height="140" fill="#fef3c7"/>' +
      '<path d="M10 10 L80 20" marker-end="url(#arrow)"/>' +
      '<text x="12" y="30">Java</text></svg>',
    getAttribute: (name: string) =>
      ({ width: '240', height: '140', viewBox: '0 0 240 140' }[name] ?? null),
  }));
  exportMocks.exportToCanvas.mockImplementation(async (opts: {
    getDimensions: (width: number, height: number) => { width: number; height: number; scale?: number };
  }) => {
    const dims = opts.getDimensions(mockContentSize.width, mockContentSize.height);
    return fakeCanvas(dims.width, dims.height);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('whiteboard export service (WB-6)', () => {
  it('excludes hidden and deleted elements, keeps locked elements, and computes rotation-aware bounds', () => {
    const locked = element('locked', { x: 10, y: 20, width: 80, height: 40, locked: true });
    const rotated = element('rotated', { x: 0, y: 0, width: 100, height: 20, angle: Math.PI / 2 });
    const scene = snapshot([
      locked,
      rotated,
      hidden('secret'),
      element('truly-deleted', { isDeleted: true }),
    ]);

    const { prepared } = prepareExportScene(scene, pngOptions);
    expect(prepared?.elements.map((el) => el.id)).toEqual(['locked', 'rotated']);
    expect(prepared?.bounds.minX).toBeCloseTo(10);
    expect(prepared?.bounds.maxX).toBeCloseTo(90);
    expect(prepared?.bounds.minY).toBeCloseTo(-40);
    expect(prepared?.bounds.maxY).toBeCloseTo(60);
    expect(prepared?.bounds.width).toBeCloseTo(80);
    expect(prepared?.bounds.height).toBeCloseTo(100);
    expect(prepared?.contentSize.width).toBeCloseTo(80 + EXPORT_PADDING * 2);
    expect(prepared?.files).toEqual(scene.files);
    // Original scene is untouched.
    expect(scene.elements).toHaveLength(4);
    expect(locked.locked).toBe(true);
  });

  it('expands a selection with bound text and bound connectors without unrelated elements', () => {
    const root = element('root', { boundElements: [{ id: 'label', type: 'text' }] });
    const label = element('label', { type: 'text', containerId: 'root' });
    const child = element('child', { x: 200 });
    const edge = element('edge', {
      type: 'arrow',
      startBinding: { elementId: 'root' },
      endBinding: { elementId: 'child' },
    });
    const dangling = element('dangling', {
      type: 'arrow',
      startBinding: { elementId: 'root' },
      endBinding: { elementId: 'unrelated' },
    });
    const hdr = hidden('hidden-child', { x: 300 });
    const hiddenEdge = element('hidden-edge', {
      type: 'arrow',
      startBinding: { elementId: 'root' },
      endBinding: { elementId: 'hidden-child' },
    });
    const unrelated = element('unrelated', { x: 400 });

    const { prepared } = prepareExportScene(
      snapshot([root, label, child, edge, dangling, hdr, hiddenEdge, unrelated], { root: true, child: true }),
      { ...pngOptions, scope: 'selection' },
    );
    expect(prepared?.elements.map((el) => el.id)).toEqual(['root', 'label', 'child', 'edge']);
  });

  it('validates empty boards, selection scope, scale, colors, and PDF options', () => {
    expect(prepareExportScene(snapshot([]), pngOptions).error).toMatch(/no visible content/i);
    expect(prepareExportScene(snapshot([hidden('a')]), pngOptions).error).toMatch(/no visible content/i);
    expect(prepareExportScene(snapshot([element('a')]), { ...pngOptions, scope: 'selection' }).error)
      .toMatch(/select at least one visible/i);
    expect(prepareExportScene(snapshot([element('a')]), { ...pngOptions, scale: 8 }).error)
      .toMatch(/scale/i);
    expect(prepareExportScene(snapshot([element('a')]), { ...pngOptions, viewBackgroundColor: 'red' }).error)
      .toMatch(/background color/i);
    expect(prepareExportScene(snapshot([element('a')]), { ...pdfOptions, paperSize: 'b5' as never }).error)
      .toMatch(/page size/i);
    expect(prepareExportScene(snapshot([element('a')]), pngOptions).prepared?.bounds.width).toBe(100);
  });

  it('sanitizes titles into safe export filenames', () => {
    expect(sanitizeExportFilename('Java Mind Map', 'png')).toBe('Java Mind Map.png');
    expect(sanitizeExportFilename('  java/mindmap:v2?.svg  ', 'svg')).toBe('java-mindmap-v2-.svg');
    expect(sanitizeExportFilename('', 'pdf')).toBe('whiteboard-export.pdf');
    expect(sanitizeExportFilename('...', 'PNG')).toBe('whiteboard-export.png');
  });
});

describe('PNG export (WB-6)', () => {
  it('uses native exportToBlob with scale and background, then downloads with the board title', async () => {
    const result = await exportWhiteboard(snapshot([element('shape')]), {
      ...pngOptions,
      scale: 3,
    });

    expect(exportMocks.exportToBlob).toHaveBeenCalledTimes(1);
    const call = exportMocks.exportToBlob.mock.calls[0][0];
    expect(call.appState.exportBackground).toBe(true);
    expect(call.appState.viewBackgroundColor).toBe('#ffffff');
    expect(call.mimeType).toBe('image/png');
    expect(call.exportPadding).toBe(EXPORT_PADDING);
    expect(call.getDimensions(120, 70)).toEqual({ width: 360, height: 210, scale: 3 });
    expect(result.filename).toBe('Java Mind Map.png');
    expect(result.width).toBe(420);
    expect(result.height).toBe(270);
    expect(triggerDownload).toHaveBeenCalledWith(expect.any(Blob), 'Java Mind Map.png');
  });

  it('honors transparent background and disabled background options', async () => {
    await exportWhiteboard(snapshot([element('shape')]), {
      ...pngOptions,
      transparentBackground: true,
    });
    expect(exportMocks.exportToBlob.mock.calls[0][0].appState.exportBackground).toBe(false);

    exportMocks.exportToBlob.mockClear();
    await exportWhiteboard(snapshot([element('shape')]), {
      ...pngOptions,
      exportBackground: false,
    });
    expect(exportMocks.exportToBlob.mock.calls[0][0].appState.exportBackground).toBe(false);
  });
});

describe('SVG export (WB-6)', () => {
  it('exports vector SVG via Excalidraw with background and downloads valid XML', async () => {
    const result = await exportWhiteboard(snapshot([element('shape'), element('arrow', { type: 'arrow' })]), svgOptions);

    const call = exportMocks.exportToSvg.mock.calls[0][0];
    expect(call.appState.exportBackground).toBe(true);
    expect(call.appState.viewBackgroundColor).toBe('#fef3c7');
    expect(call.exportPadding).toBe(EXPORT_PADDING);
    expect(call.files['file-1']).toBeDefined();

    const [blob, filename] = vi.mocked(triggerDownload).mock.calls[0];
    expect(filename).toBe('Java Mind Map.svg');
    const markup = await readBlobText(blob as Blob);
    expect(markup).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(markup).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(markup).toContain('<text');
    expect(markup).toContain('marker-end');
    expect(result.mimeType).toBe('image/svg+xml');
  });

  it('omits the SVG background rect when background is disabled', async () => {
    await exportWhiteboard(snapshot([element('shape')]), { ...svgOptions, exportBackground: false });
    expect(exportMocks.exportToSvg.mock.calls[0][0].appState.exportBackground).toBe(false);
  });
});

describe('PDF export (WB-6)', () => {
  it('computes page sizes and fit-to-page centering for landscape and portrait', () => {
    const landscape = getPdfPageLayout({ ...pdfOptions, orientation: 'landscape' });
    expect(landscape.pageWidth).toBeCloseTo(841.89);
    expect(landscape.pageHeight).toBeCloseTo(595.28);
    const portrait = getPdfPageLayout({ ...pdfOptions, orientation: 'portrait' });
    expect(portrait.pageWidth).toBeCloseTo(595.28);
    expect(portrait.pageHeight).toBeCloseTo(841.89);

    const fit = planPdfTiles(1000, 500, { ...pdfOptions, orientation: 'landscape' });
    expect(fit).toHaveLength(1);
    expect(fit[0].drawW).toBeLessThanOrEqual(landscape.printableWidth);
    expect(fit[0].drawH).toBeLessThanOrEqual(landscape.printableHeight);
    expect(fit[0].drawX).toBeGreaterThan(0);
    expect(fit[0].drawY).toBeGreaterThan(0);
  });

  it('tiles large boards across multiple pages without clipping or gaps', () => {
    const tiles = planPdfTiles(1400, 1000, { ...pdfOptions, fitToPage: false });
    expect(tiles.length).toBeGreaterThan(2);
    const lastTile = tiles[tiles.length - 1];
    expect(tiles[0].srcX).toBe(0);
    expect(lastTile.srcX + lastTile.srcW).toBeCloseTo(1400);
    expect(lastTile.srcY + lastTile.srcH).toBeCloseTo(1000);
    const firstRow = tiles.filter((tile) => tile.srcY === 0);
    expect(firstRow[1].srcX).toBeLessThan(firstRow[0].srcX + firstRow[0].srcW);
  });

  it('caps render scale for oversized drawings', () => {
    expect(getPdfRenderScale(200, 100)).toBe(2);
    expect(getPdfRenderScale(20000, 10000)).toBeLessThan(1);
    expect(getPdfRenderScale(20000, 10000) * 20000).toBeLessThanOrEqual(8192);
  });

  it('produces a single-page PDF with background and correct filename', async () => {
    mockContentSize = { width: 240, height: 140 };
    const result = await exportWhiteboard(snapshot([element('shape')]), pdfOptions);

    expect(jsPdfMocks.constructor).toHaveBeenCalledWith({
      orientation: 'landscape',
      unit: 'pt',
      format: [841.89, 595.28],
      compress: true,
    });
    expect(jsPdfMocks.instance.setFillColor).toHaveBeenCalledWith('#ffffff');
    expect(jsPdfMocks.instance.rect).toHaveBeenCalledWith(0, 0, 841.89, 595.28, 'F');
    expect(jsPdfMocks.instance.addImage).toHaveBeenCalledTimes(1);
    expect(jsPdfMocks.instance.addImage.mock.calls[0][1]).toBe('PNG');
    expect(jsPdfMocks.instance.addPage).not.toHaveBeenCalled();
    expect(result.pageCount).toBe(1);
    expect(result.filename).toBe('Java Mind Map.pdf');
    expect(triggerDownload).toHaveBeenCalledWith(expect.any(Blob), 'Java Mind Map.pdf');
  });

  it('adds pages and tiles for large boards when fitToPage is disabled', async () => {
    mockContentSize = { width: 1400, height: 1000 };
    const tiles = planPdfTiles(1400, 1000, { ...pdfOptions, fitToPage: false });
    const result = await exportWhiteboard(snapshot([element('shape')]), {
      ...pdfOptions,
      fitToPage: false,
    });

    expect(jsPdfMocks.instance.addImage).toHaveBeenCalledTimes(tiles.length);
    expect(jsPdfMocks.instance.addPage).toHaveBeenCalledTimes(tiles.length - 1);
    expect(result.pageCount).toBe(tiles.length);
  });

  it('passes orientation, paper size, and fit-to-page options to jsPDF', async () => {
    await exportWhiteboard(snapshot([element('shape')]), {
      ...pdfOptions,
      paperSize: 'letter',
      orientation: 'portrait',
      exportBackground: false,
    });
    expect(jsPdfMocks.constructor).toHaveBeenCalledWith(expect.objectContaining({
      orientation: 'portrait',
      format: [612, 792],
    }));
    expect(jsPdfMocks.instance.setFillColor).not.toHaveBeenCalled();
  });
});

describe('export cancellation (WB-6)', () => {
  it('aborts before downloading when the signal is already cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(exportWhiteboard(snapshot([element('shape')]), {
      ...pngOptions,
      signal: controller.signal,
    })).rejects.toMatchObject({ name: 'AbortError' });
    expect(exportMocks.exportToBlob).not.toHaveBeenCalled();
    expect(triggerDownload).not.toHaveBeenCalled();
  });
});
