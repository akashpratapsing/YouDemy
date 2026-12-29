import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  sanitizeExportFilename,
  throwIfAborted,
  triggerDownload,
} from '@/components/whiteboards/export/exportDownload';

describe('whiteboard export download helpers (WB-7)', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('revokes the object URL and removes the temporary anchor after triggering a download', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:youdemy-export');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    triggerDownload(new Blob(['export'], { type: 'image/png' }), 'board.png');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('a[download="board.png"]')).toHaveLength(0);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:youdemy-export');
  });

  it('sanitizes unsafe characters and empty titles into safe filenames', () => {
    expect(sanitizeExportFilename('  Java: Mind Map / v2?  ', 'png')).toBe('Java- Mind Map - v2.png');
    expect(sanitizeExportFilename('  java/mindmap:v2?.svg  ', 'svg')).toBe('java-mindmap-v2-.svg');
    expect(sanitizeExportFilename('   ', 'svg')).toBe('whiteboard-export.svg');
    expect(sanitizeExportFilename('Diagram.PNG', 'png')).toBe('Diagram.png');
  });

  it('throws an AbortError when the export signal is already aborted', () => {
    const controller = new AbortController();
    controller.abort();
    expect(() => throwIfAborted(controller.signal)).toThrowError(DOMException);
    expect(() => throwIfAborted(controller.signal)).toThrow(/Export cancelled/);
    expect(() => throwIfAborted(undefined)).not.toThrow();
  });
});
