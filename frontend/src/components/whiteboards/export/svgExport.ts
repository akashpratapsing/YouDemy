import { exportToSvg } from '@excalidraw/excalidraw';
import {
  sanitizeExportFilename,
  throwIfAborted,
  triggerDownload,
} from './exportDownload';
import {
  EXPORT_PADDING,
  type ExportResult,
  type SvgExportOptions,
  type PreparedExportScene,
} from './exportTypes';

/** Exports real vector SVG (shapes, text, arrowheads) via Excalidraw. */
export async function generateSvg(
  prepared: PreparedExportScene,
  title: string,
): Promise<ExportResult> {
  const options = prepared.options as SvgExportOptions;
  throwIfAborted(options.signal);

  const svg = await exportToSvg({
    elements: prepared.elements as unknown as Parameters<typeof exportToSvg>[0]['elements'],
    appState: {
      ...prepared.appState,
      exportBackground: options.exportBackground,
      viewBackgroundColor: options.viewBackgroundColor,
      exportScale: 1,
      exportWithDarkMode: false,
      exportPadding: EXPORT_PADDING,
    },
    files: prepared.files,
    exportPadding: EXPORT_PADDING,
  });
  throwIfAborted(options.signal);

  const markup = `<?xml version="1.0" encoding="UTF-8"?>\n${svg.outerHTML}`;
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  const filename = sanitizeExportFilename(title, 'svg');
  triggerDownload(blob, filename);
  return {
    filename,
    mimeType: 'image/svg+xml',
    byteLength: blob.size,
    width: Number(svg.getAttribute('width')) || Math.round(Number(svg.getAttribute('viewBox')?.split(' ')[2]) || 0),
    height: Number(svg.getAttribute('height')) || Math.round(Number(svg.getAttribute('viewBox')?.split(' ')[3]) || 0),
  };
}
