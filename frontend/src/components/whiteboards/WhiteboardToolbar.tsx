import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Grid3X3,
  Layers3,
  Loader2,
  Pencil,
  Redo2,
  RefreshCw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { WhiteboardSaveStatus } from '@/hooks/useWhiteboardAutosave';
import { cn, formatDateTime } from '@/lib/utils';

const STATUS_META: Record<
  WhiteboardSaveStatus,
  { label: string; icon: typeof Cloud; className: string }
> = {
  loading: { label: 'Loading board…', icon: Loader2, className: 'text-muted-foreground' },
  idle: { label: 'All changes saved', icon: CheckCircle2, className: 'text-muted-foreground' },
  unsaved: { label: 'Unsaved changes', icon: Cloud, className: 'text-amber-600 dark:text-amber-400' },
  saving: { label: 'Saving…', icon: Loader2, className: 'text-primary' },
  saved: { label: 'All changes saved', icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400' },
  error: { label: 'Save failed', icon: CloudOff, className: 'text-destructive' },
  conflict: { label: 'Version conflict', icon: AlertTriangle, className: 'text-destructive' },
};

interface WhiteboardToolbarProps {
  title: string;
  version: number;
  zoomPercent: number;
  gridEnabled: boolean;
  saveStatus?: WhiteboardSaveStatus;
  lastSavedAt?: string | null;
  hasUnsavedChanges?: boolean;
  onBack?: () => void;
  onRetrySave?: () => void;
  onReloadFromServer?: () => void;
  onRename: (title: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onZoomToFit: () => void;
  onToggleGrid: () => void;
  layersOpen: boolean;
  onToggleLayers: () => void;
  onOpenExport: () => void;
}

export function WhiteboardToolbar({
  title,
  version,
  zoomPercent,
  gridEnabled,
  saveStatus = 'idle',
  lastSavedAt,
  hasUnsavedChanges = false,
  onBack,
  onRetrySave,
  onReloadFromServer,
  onRename,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onZoomToFit,
  onToggleGrid,
  layersOpen,
  onToggleLayers,
  onOpenExport,
}: WhiteboardToolbarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const statusMeta = STATUS_META[saveStatus];
  const StatusIcon = statusMeta.icon;

  const startEditing = () => {
    setDraft(title);
    setEditing(true);
  };

  const commit = () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== title) onRename(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      setEditing(false);
    }
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 shadow-sm">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link
            to="/whiteboards"
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              if (hasUnsavedChanges && onBack) {
                event.preventDefault();
                onBack();
              }
            }}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />Whiteboards
          </Link>
        </Button>
        <div className="hidden h-5 w-px bg-border sm:block" />
        {editing ? (
          <Input
            aria-label="Whiteboard title"
            value={draft}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={handleKeyDown}
            className="h-8 w-56 max-w-full text-sm font-semibold"
          />
        ) : (
          <Button
            variant="ghost"
            size="sm"
            aria-label="Rename whiteboard"
            title="Rename whiteboard"
            onClick={startEditing}
            className="min-w-0 gap-1.5 px-2 font-semibold"
          >
            <span className="truncate">{title}</span>
            <Pencil className="h-3 w-3 shrink-0 text-muted-foreground" />
          </Button>
        )}
        <span className="hidden text-xs text-muted-foreground sm:inline">v{version}</span>
        <div className="hidden h-5 w-px bg-border md:block" />
        <span
          data-testid="whiteboard-save-status"
          title={lastSavedAt ? `Last saved ${formatDateTime(lastSavedAt)}` : undefined}
          className={cn('inline-flex items-center gap-1.5 text-xs font-medium', statusMeta.className)}
        >
          <StatusIcon
            className={cn(
              'h-3.5 w-3.5',
              (saveStatus === 'saving' || saveStatus === 'loading') && 'animate-spin',
            )}
          />
          <span>{statusMeta.label}</span>
        </span>
        {saveStatus === 'error' && onRetrySave ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRetrySave}
            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
          >
            <RefreshCw className="mr-1 h-3 w-3" />Retry
          </Button>
        ) : null}
        {saveStatus === 'conflict' && onReloadFromServer ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReloadFromServer}
            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
          >
            <RefreshCw className="mr-1 h-3 w-3" />Reload
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          onClick={onUndo}
          className="h-8 w-8"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          onClick={onRedo}
          className="h-8 w-8"
        >
          <Redo2 className="h-4 w-4" />
        </Button>
        <div className="mx-1 h-5 w-px bg-border" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Zoom out"
          title="Zoom out (Ctrl+-)"
          onClick={onZoomOut}
          className="h-8 w-8"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Reset zoom"
          title="Reset zoom to 100% (Ctrl+0)"
          onClick={onResetZoom}
          className="h-8 min-w-[3.25rem] px-2 text-xs font-medium tabular-nums"
        >
          {zoomPercent}%
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Zoom in"
          title="Zoom in (Ctrl++)"
          onClick={onZoomIn}
          className="h-8 w-8"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Zoom to fit"
          title="Zoom to fit all content (Shift+1)"
          onClick={onZoomToFit}
          className="h-8 w-8"
        >
          <span className="text-xs font-semibold">Fit</span>
        </Button>
        <div className="mx-1 h-5 w-px bg-border" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Toggle grid"
          aria-pressed={gridEnabled}
          title="Toggle grid (Ctrl+')"
          onClick={onToggleGrid}
          className={cn('h-8 w-8', gridEnabled && 'bg-accent text-accent-foreground')}
        >
          <Grid3X3 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Toggle layers panel"
          aria-pressed={layersOpen}
          title="Layers"
          onClick={onToggleLayers}
          className={cn('h-8 w-8', layersOpen && 'bg-accent text-accent-foreground')}
        >
          <Layers3 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Export whiteboard"
          title="Export whiteboard (PNG, SVG, PDF)"
          onClick={onOpenExport}
          className="h-8 gap-1.5 px-2.5 text-xs font-medium"
        >
          <Download className="h-4 w-4" />Export
        </Button>
      </div>
    </header>
  );
}
