import { exportToBlob } from '@excalidraw/excalidraw';
import {
  sanitizeExportFilename,
  throwIfAborted,
  triggerDownload,
} from './exportDownload';
import {
  EXPORT_PADDING,
  type ExportResult,
  type PngExportOptions,
  type PreparedExportScene,
} from './exportTypes';

/** Renders the prepared scene with Excalidraw's native PNG exporter. */
export async function generatePng(
  prepared: PreparedExportScene,
  title: string,
): Promise<ExportResult> {
  const options = prepared.options as PngExportOptions;
  throwIfAborted(options.signal);
  const scale = options.scale;
  const transparent = options.transparentBackground || !options.exportBackground;
  const size = prepared.contentSize;

  const blob = await exportToBlob({
    elements: prepared.elements as unknown as Parameters<typeof exportToBlob>[0]['elements'],
    appState: {
      ...prepared.appState,
      exportBackground: !transparent,
      viewBackgroundColor: options.viewBackgroundColor,
      exportScale: scale,
      exportWithDarkMode: false,
    },
    files: prepared.files,
    mimeType: 'image/png',
    exportPadding: EXPORT_PADDING,
    getDimensions: (width: number, height: number) => ({
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      scale,
    }),
  });
  throwIfAborted(options.signal);

  const filename = sanitizeExportFilename(title, 'png');
  triggerDownload(blob, filename);
  return {
    filename,
    mimeType: 'image/png',
    byteLength: blob.size,
    width: Math.round(size.width * scale),
    height: Math.round(size.height * scale),
  };
}
