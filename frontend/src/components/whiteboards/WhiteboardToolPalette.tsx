import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Minus,
  MousePointer2,
  Pencil,
  Square,
  StickyNote,
  Trash2,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { WhiteboardTool } from '@/components/whiteboards/canvasAdapter';

interface ToolDefinition {
  id: WhiteboardTool;
  label: string;
  shortcut: string;
  icon: LucideIcon;
}

const tools: ToolDefinition[] = [
  { id: 'selection', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Pan', shortcut: 'H', icon: Hand },
  { id: 'freedraw', label: 'Freehand draw', shortcut: 'P', icon: Pencil },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: Square },
  { id: 'diamond', label: 'Diamond', shortcut: 'D', icon: Diamond },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: ArrowUpRight },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
  { id: 'sticky-note', label: 'Sticky note', shortcut: '', icon: StickyNote },
];

interface WhiteboardToolPaletteProps {
  activeTool: WhiteboardTool;
  hasSelection: boolean;
  onSelectTool: (tool: WhiteboardTool) => void;
  onDeleteSelection: () => void;
}

export function WhiteboardToolPalette({
  activeTool,
  hasSelection,
  onSelectTool,
  onDeleteSelection,
}: WhiteboardToolPaletteProps) {
  return (
    <div
      role="toolbar"
      aria-label="Whiteboard tools"
      aria-orientation="vertical"
      className="absolute left-3 top-3 z-10 flex flex-col gap-1 rounded-xl border bg-background/95 p-1.5 shadow-lg backdrop-blur"
    >
      {tools.map((tool, index) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <div key={tool.id} className="flex flex-col gap-1">
            {index === 2 || index === 10 ? <div className="mx-1 my-0.5 h-px bg-border" /> : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={tool.label}
              aria-pressed={isActive}
              title={tool.shortcut ? `${tool.label} (${tool.shortcut})` : tool.label}
              onClick={() => onSelectTool(tool.id)}
              className={cn(
                'h-9 w-9 rounded-lg',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
            </Button>
          </div>
        );
      })}
      {hasSelection ? (
        <>
          <div className="mx-1 my-0.5 h-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Delete selected"
            title="Delete selected (Delete)"
            onClick={onDeleteSelection}
            className="h-9 w-9 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </>
      ) : null}
    </div>
  );
}
