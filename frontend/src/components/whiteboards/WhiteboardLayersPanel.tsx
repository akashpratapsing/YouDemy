import { useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Folder,
  GripVertical,
  Layers3,
  Lock,
  Pencil,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { LayerEntry } from '@/components/whiteboards/canvasAdapter';

interface WhiteboardLayersPanelProps {
  entries: readonly LayerEntry[];
  hiddenCount: number;
  onClose: () => void;
  onSelect: (entry: LayerEntry, multiSelect: boolean) => void;
  onToggleVisibility: (entry: LayerEntry) => void;
  onToggleLock: (entry: LayerEntry) => void;
  onRename: (entry: LayerEntry, name: string) => void;
  onReorder: (direction: 'forward' | 'backward' | 'front' | 'back', entry: LayerEntry) => void;
  onMoveRelative: (sourceId: string, targetId: string, position: 'above' | 'below') => void;
  onDelete: (entry: LayerEntry) => void;
  onShowAllHidden: () => void;
}

export function WhiteboardLayersPanel({
  entries,
  hiddenCount,
  onClose,
  onSelect,
  onToggleVisibility,
  onToggleLock,
  onRename,
  onReorder,
  onMoveRelative,
  onDelete,
  onShowAllHidden,
}: WhiteboardLayersPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const startRename = (entry: LayerEntry) => {
    setEditingId(entry.id);
    setDraftName(entry.name);
  };

  const commitRename = (entry: LayerEntry) => {
    const next = draftName.trim();
    setEditingId(null);
    if (next && next !== entry.name) onRename(entry, next);
  };

  const handleRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>, entry: LayerEntry) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitRename(entry);
    } else if (event.key === 'Escape') {
      setEditingId(null);
    }
  };

  const toggleCollapse = (id: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>, entry: LayerEntry) => {
    setDraggingId(entry.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', entry.id);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, target: LayerEntry) => {
    event.preventDefault();
    const sourceId = draggingId || event.dataTransfer.getData('text/plain');
    setDraggingId(null);
    if (!sourceId || sourceId === target.id) return;
    // Rows are ordered topmost first; dropping above a row means higher z-order.
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = event.clientY < bounds.top + bounds.height / 2 ? 'above' : 'below';
    onMoveRelative(sourceId, target.elementId, position);
  };

  const visibleEntries = entries.filter((entry) => {
    let parentKey = entry.parentKey;
    while (parentKey) {
      if (collapsed.has(parentKey)) return false;
      parentKey = entries.find((candidate) => candidate.id === parentKey)?.parentKey;
    }
    return true;
  });
  const activeEntry = entries.find((entry) => entry.selected) ?? entries[0];

  return (
    <aside
      aria-label="Layers"
      className="absolute right-3 top-3 z-20 flex max-h-[calc(100%-6rem)] w-64 flex-col rounded-xl border bg-background/95 shadow-lg backdrop-blur"
    >
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Layers3 className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-xs font-semibold uppercase tracking-wide">Layers</h2>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
            {entries.length}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close layers panel"
          onClick={onClose}
          className="h-6 w-6"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {hiddenCount > 0 ? (
        <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-1.5">
          <span className="text-[11px] text-muted-foreground">{hiddenCount} hidden</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onShowAllHidden}
            className="h-6 px-1.5 text-[11px]"
          >
            <Eye className="mr-1 h-3 w-3" />Show all
          </Button>
        </div>
      ) : null}

      <div role="list" aria-label="Layer stack" className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {entries.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            No objects yet. Draw or add a mind map to see layers here.
          </p>
        ) : (
          visibleEntries.map((entry) => {
            const isEditing = editingId === entry.id;
            const hasChildren = entries.some((item) => item.parentKey === entry.id);
            const isCollapsed = collapsed.has(entry.id);
            return (
              <div
                key={entry.id}
                role="listitem"
                draggable={!isEditing}
                onDragStart={(event) => handleDragStart(event, entry)}
                onDragEnd={() => setDraggingId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => handleDrop(event, entry)}
                data-testid={`layer-row-${entry.id}`}
                className={cn(
                  'group mb-0.5 flex items-center gap-1 rounded-lg border border-transparent px-1 py-1 text-xs transition-colors',
                  entry.selected && 'border-primary/40 bg-primary/10',
                  draggingId === entry.id && 'opacity-50',
                )}
                style={{ paddingLeft: `${4 + entry.level * 12}px` }}
              >
                {entry.kind === 'group' && hasChildren ? (
                  <button
                    type="button"
                    aria-label={isCollapsed ? 'Expand group' : 'Collapse group'}
                    onClick={() => toggleCollapse(entry.id)}
                    className="flex h-5 w-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                ) : (
                  <span className="flex h-5 w-4 shrink-0 items-center justify-center text-muted-foreground/60">
                    <GripVertical className="h-3 w-3" />
                  </span>
                )}

                {entry.kind === 'group' ? (
                  <Folder className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-muted-foreground/50 bg-background" />
                )}

                {isEditing ? (
                  <Input
                    aria-label="Layer name"
                    value={draftName}
                    autoFocus
                    onChange={(event) => setDraftName(event.target.value)}
                    onBlur={() => commitRename(entry)}
                    onKeyDown={(event) => handleRenameKeyDown(event, entry)}
                    className="h-6 min-w-0 flex-1 px-1.5 text-xs"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={(event) => onSelect(entry, event.shiftKey || event.metaKey || event.ctrlKey)}
                    title={entry.name}
                    className="min-w-0 flex-1 truncate text-left hover:underline"
                  >
                    {entry.name}
                  </button>
                )}

                <div className="flex shrink-0 items-center gap-0.5">
                  {entry.locked ? (
                    <Lock aria-label="Locked" className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={entry.locked ? `Unlock ${entry.name}` : `Lock ${entry.name}`}
                    title={entry.locked ? 'Unlock' : 'Lock'}
                    onClick={() => onToggleLock(entry)}
                    className="h-6 w-6 opacity-70 hover:opacity-100"
                  >
                    {entry.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={entry.hidden ? `Show ${entry.name}` : `Hide ${entry.name}`}
                    title={entry.hidden ? 'Show' : 'Hide'}
                    onClick={() => onToggleVisibility(entry)}
                    className="h-6 w-6 opacity-70 hover:opacity-100"
                  >
                    {entry.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </Button>
                  {entry.canRename ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Rename ${entry.name}`}
                      title="Rename"
                      onClick={() => startRename(entry)}
                      className="h-6 w-6 opacity-0 focus:opacity-100 group-hover:opacity-100"
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 border-t px-2 py-1.5">
        {activeEntry ? (
          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Bring selected to front"
              title="Bring to front"
              onClick={() => onReorder('front', activeEntry)}
              className="h-7 w-7"
            ><ArrowUpToLine className="h-3.5 w-3.5" /></Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Bring selected forward"
              title="Bring forward"
              onClick={() => onReorder('forward', activeEntry)}
              className="h-7 w-7"
            ><ArrowUp className="h-3.5 w-3.5" /></Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Send selected backward"
              title="Send backward"
              onClick={() => onReorder('backward', activeEntry)}
              className="h-7 w-7"
            ><ArrowDown className="h-3.5 w-3.5" /></Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Send selected to back"
              title="Send to back"
              onClick={() => onReorder('back', activeEntry)}
              className="h-7 w-7"
            ><ArrowDownToLine className="h-3.5 w-3.5" /></Button>
          </div>
        ) : <span />}
        {activeEntry ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${activeEntry.name}`}
            title="Delete selected layer"
            onClick={() => onDelete(activeEntry)}
            className="h-7 w-7 text-destructive hover:text-destructive"
          ><Trash2 className="h-3.5 w-3.5" /></Button>
        ) : null}
      </div>
      <p className="border-t px-3 py-1.5 text-[10px] leading-relaxed text-muted-foreground">
        Top of the list is frontmost. Drag rows to reorder; Shift-click to multi-select.
      </p>
    </aside>
  );
}
