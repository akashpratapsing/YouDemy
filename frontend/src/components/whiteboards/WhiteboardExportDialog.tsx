import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  exportWhiteboard,
  prepareExportScene,
} from '@/components/whiteboards/export/whiteboardExportService';
import {
  PNG_SCALE_OPTIONS,
  type ExportSceneSnapshot,
  type PdfOrientation,
  type PdfPaperSize,
  type WhiteboardExportFormat,
  type WhiteboardExportOptions,
  type WhiteboardExportScope,
} from '@/components/whiteboards/export/exportTypes';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

interface WhiteboardExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Frozen scene snapshot captured when the dialog was opened. */
  snapshot: ExportSceneSnapshot | null;
  hasSelection: boolean;
}

const FORMATS: Array<{ value: WhiteboardExportFormat; label: string }> = [
  { value: 'png', label: 'PNG' },
  { value: 'svg', label: 'SVG' },
  { value: 'pdf', label: 'PDF' },
];

const SCOPE_OPTIONS = [
  { value: 'board', label: 'Entire board' },
  { value: 'selection', label: 'Selected elements' },
];

const SCALE_OPTIONS = PNG_SCALE_OPTIONS.map((scale) => ({
  value: String(scale),
  label: `${scale}× resolution`,
}));

const PAPER_OPTIONS: Array<{ value: PdfPaperSize; label: string }> = [
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'US Letter' },
  { value: 'a3', label: 'A3' },
];

const ORIENTATION_OPTIONS: Array<{ value: PdfOrientation; label: string }> = [
  { value: 'landscape', label: 'Landscape' },
  { value: 'portrait', label: 'Portrait' },
];

function validHexColor(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff';
}

export function WhiteboardExportDialog({
  open,
  onOpenChange,
  snapshot,
  hasSelection,
}: WhiteboardExportDialogProps) {
  const [format, setFormat] = useState<WhiteboardExportFormat>('png');
  const [scope, setScope] = useState<WhiteboardExportScope>('board');
  const [exportBackground, setExportBackground] = useState(true);
  const [transparentBackground, setTransparentBackground] = useState(false);
  const [scale, setScale] = useState<string>('2');
  const [paperSize, setPaperSize] = useState<PdfPaperSize>('a4');
  const [orientation, setOrientation] = useState<PdfOrientation>('landscape');
  const [fitToPage, setFitToPage] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormat('png');
    setScope(hasSelection ? 'selection' : 'board');
    setExportBackground(true);
    setTransparentBackground(false);
    setScale('2');
    setPaperSize('a4');
    setOrientation('landscape');
    setFitToPage(true);
    setError(null);
    setBusy(false);
  }, [open, hasSelection]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const buildOptions = (signal?: AbortSignal): WhiteboardExportOptions => {
    const base = {
      scope,
      exportBackground,
      viewBackgroundColor: validHexColor(snapshot?.appState.viewBackgroundColor),
      signal,
    };
    if (format === 'png') {
      return { ...base, format: 'png', transparentBackground, scale: Number(scale) };
    }
    if (format === 'svg') {
      return { ...base, format: 'svg' };
    }
    return { ...base, format: 'pdf', paperSize, orientation, fitToPage };
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && busy) abortRef.current?.abort();
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!snapshot || busy) return;
    setError(null);
    const options = buildOptions();
    const validation = prepareExportScene(snapshot, options);
    if (validation.error) {
      setError(validation.error);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    try {
      const result = await exportWhiteboard(snapshot, buildOptions(controller.signal));
      toast.success(`Downloaded ${result.filename}`);
      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        toast.info('Export cancelled.');
      } else {
        const message = getErrorMessage(caught);
        setError(message);
        toast.error(message);
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Export Whiteboard</DialogTitle>
          <DialogDescription>
            Download a copy of your board without changing the original. Hidden objects are excluded.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="space-y-2">
            <Label>Format</Label>
            <div role="group" aria-label="Export format" className="grid grid-cols-3 gap-2">
              {FORMATS.map((item) => (
                <Button
                  key={item.value}
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={format === item.value}
                  disabled={busy}
                  onClick={() => {
                    setFormat(item.value);
                    setError(null);
                  }}
                  className={cn(format === item.value && 'border-primary bg-primary/10 text-primary')}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="export-scope">Content</Label>
              <Select
                id="export-scope"
                aria-label="Export content"
                value={scope}
                disabled={busy || !hasSelection}
                options={SCOPE_OPTIONS}
                onChange={(event) => setScope(event.target.value as WhiteboardExportScope)}
                className="w-full"
              />
            </div>

            {format === 'png' ? (
              <div className="space-y-1.5">
                <Label htmlFor="export-scale">Resolution</Label>
                <Select
                  id="export-scale"
                  aria-label="PNG resolution"
                  value={scale}
                  disabled={busy}
                  options={SCALE_OPTIONS}
                  onChange={(event) => setScale(event.target.value)}
                  className="w-full"
                />
              </div>
            ) : null}

            {format === 'pdf' ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="export-paper-size">Page size</Label>
                  <Select
                    id="export-paper-size"
                    aria-label="PDF page size"
                    value={paperSize}
                    disabled={busy}
                    options={PAPER_OPTIONS}
                    onChange={(event) => setPaperSize(event.target.value as PdfPaperSize)}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="export-orientation">Orientation</Label>
                  <Select
                    id="export-orientation"
                    aria-label="PDF orientation"
                    value={orientation}
                    disabled={busy}
                    options={ORIENTATION_OPTIONS}
                    onChange={(event) => setOrientation(event.target.value as PdfOrientation)}
                    className="w-full"
                  />
                </div>
              </>
            ) : null}
          </div>

          <div className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                aria-label="Export background"
                checked={exportBackground}
                disabled={busy}
                onChange={(event) => {
                  setExportBackground(event.target.checked);
                  if (!event.target.checked) setTransparentBackground(false);
                }}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Include canvas background
            </label>

            {format === 'png' ? (
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  aria-label="Transparent background"
                  checked={transparentBackground}
                  disabled={busy || !exportBackground}
                  onChange={(event) => setTransparentBackground(event.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                Transparent PNG background
              </label>
            ) : null}

            {format === 'pdf' ? (
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  aria-label="Fit to page"
                  checked={fitToPage}
                  disabled={busy}
                  onChange={(event) => setFitToPage(event.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                Fit drawing to a single page (uncheck to tile across pages)
              </label>
            ) : null}
          </div>

          {format === 'pdf' ? (
            <p className="text-xs text-muted-foreground">
              PDF pages use high-resolution rendered artwork; text is not selectable in the PDF.
            </p>
          ) : null}

          {error ? (
            <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
            >
              {busy ? 'Cancel export' : 'Close'}
            </Button>
            <Button type="submit" disabled={busy || !snapshot}>
              {busy ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />Exporting…
                </>
              ) : (
                <>
                  <Download className="mr-1.5 h-4 w-4" />Export {format.toUpperCase()}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
