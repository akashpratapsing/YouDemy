import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WhiteboardExportDialog } from '@/components/whiteboards/WhiteboardExportDialog';
import type { ExportSceneSnapshot } from '@/components/whiteboards/export/exportTypes';
import { renderApp } from '@/test/utils';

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
  return { constructor: vi.fn(() => instance), instance };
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

function sceneSnapshot(): ExportSceneSnapshot {
  return {
    elements: [{
      id: 'shape-1',
      type: 'rectangle',
      x: 0,
      y: 0,
      width: 100,
      height: 60,
      angle: 0,
      isDeleted: false,
      locked: false,
      boundElements: null,
      customData: {},
    }] as unknown as ExportSceneSnapshot['elements'][number][],
    appState: { viewBackgroundColor: '#ffffff', selectedElementIds: {} },
    files: {},
    title: 'java-mindmap',
  };
}

function renderDialog(
  options: { snapshot?: ExportSceneSnapshot | null; hasSelection?: boolean } = {},
) {
  const onOpenChange = vi.fn();
  renderApp(
    <WhiteboardExportDialog
      open
      onOpenChange={onOpenChange}
      snapshot={options.snapshot === undefined ? sceneSnapshot() : options.snapshot}
      hasSelection={options.hasSelection ?? false}
    />,
  );
  return onOpenChange;
}

beforeEach(() => {
  exportMocks.exportToBlob.mockReset().mockImplementation(async () => new Blob(['png'], { type: 'image/png' }));
  exportMocks.exportToSvg.mockReset().mockImplementation(async () => ({
    outerHTML: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>',
    getAttribute: () => '100',
  }));
  exportMocks.exportToCanvas.mockReset().mockImplementation(async (opts: {
    getDimensions: (width: number, height: number) => { width: number; height: number };
  }) => {
    const dims = opts.getDimensions(140, 100);
    return {
      width: dims.width,
      height: dims.height,
      toDataURL: () => 'data:image/png;base64,MOCK',
    };
  });
  jsPdfMocks.constructor.mockClear();
  for (const spy of Object.values(jsPdfMocks.instance)) spy.mockClear();
  jsPdfMocks.instance.output.mockReturnValue(new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }));
  vi.mocked(triggerDownload).mockClear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('whiteboard export dialog (WB-6)', () => {
  it('shows format-specific options and disables selection scope without a selection', async () => {
    renderDialog();
    const user = userEvent.setup();

    expect(screen.getByRole('dialog', { name: 'Export Whiteboard' })).toBeInTheDocument();
    expect(screen.getByLabelText('Export content')).toBeDisabled();
    expect(screen.getByLabelText('PNG resolution')).toBeInTheDocument();
    expect(screen.getByLabelText('Transparent background')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'SVG' }));
    expect(screen.queryByLabelText('PNG resolution')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Export background')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'PDF' }));
    expect(screen.getByLabelText('PDF page size')).toBeInTheDocument();
    expect(screen.getByLabelText('PDF orientation')).toBeInTheDocument();
    expect(screen.getByLabelText('Fit to page')).toBeChecked();
  });

  it('validates empty scenes before calling an exporter', async () => {
    renderDialog({ snapshot: { ...sceneSnapshot(), elements: [] } });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Export PNG/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no visible content/i);
    expect(exportMocks.exportToBlob).not.toHaveBeenCalled();
    expect(triggerDownload).not.toHaveBeenCalled();
  });

  it('exports PNG with transparent background and 3× resolution, then closes', async () => {
    const onOpenChange = renderDialog();
    const user = userEvent.setup();

    await user.selectOptions(screen.getByLabelText('PNG resolution'), '3');
    await user.click(screen.getByLabelText('Transparent background'));
    await user.click(screen.getByRole('button', { name: /Export PNG/i }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const call = exportMocks.exportToBlob.mock.calls[0][0];
    expect(call.appState.exportBackground).toBe(false);
    expect(call.getDimensions(140, 100)).toEqual({ width: 420, height: 300, scale: 3 });
    expect(triggerDownload).toHaveBeenCalledWith(expect.any(Blob), 'java-mindmap.png');
  });

  it('cancels an in-flight export without downloading', async () => {
    const pending: { reject?: (error: DOMException) => void } = {};
    exportMocks.exportToBlob.mockImplementationOnce(
      () => new Promise((_resolve, reject) => {
        pending.reject = reject;
      }),
    );
    const onOpenChange = renderDialog();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Export PNG/i }));
    expect(screen.getByRole('button', { name: 'Cancel export' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel export' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    pending.reject?.(new DOMException('Export cancelled', 'AbortError'));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel export' })).not.toBeInTheDocument());
    expect(triggerDownload).not.toHaveBeenCalled();
  });

  it('displays export failures and keeps the dialog open', async () => {
    exportMocks.exportToBlob.mockRejectedValueOnce(new Error('Canvas export failed'));
    const onOpenChange = renderDialog();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Export PNG/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Canvas export failed');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('passes PDF paper size, orientation, and fit-to-page settings', async () => {
    renderDialog();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'PDF' }));
    await user.selectOptions(screen.getByLabelText('PDF page size'), 'letter');
    await user.selectOptions(screen.getByLabelText('PDF orientation'), 'portrait');
    await user.click(screen.getByRole('button', { name: /Export PDF/i }));

    await waitFor(() => expect(triggerDownload).toHaveBeenCalledWith(expect.any(Blob), 'java-mindmap.pdf'));
    expect(jsPdfMocks.constructor).toHaveBeenCalledWith(expect.objectContaining({
      orientation: 'portrait',
      format: [612, 792],
    }));
    expect(jsPdfMocks.instance.addPage).not.toHaveBeenCalled();
  });
});
