import { useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Grid3X3,
  Pencil,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface WhiteboardToolbarProps {
  title: string;
  version: number;
  zoomPercent: number;
  gridEnabled: boolean;
  onRename: (title: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onZoomToFit: () => void;
  onToggleGrid: () => void;
}

export function WhiteboardToolbar({
  title,
  version,
  zoomPercent,
  gridEnabled,
  onRename,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onZoomToFit,
  onToggleGrid,
}: WhiteboardToolbarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);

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
          <Link to="/whiteboards">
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
      </div>
    </header>
  );
}
