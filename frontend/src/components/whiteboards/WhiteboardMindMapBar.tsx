import {
  GitBranch,
  LayoutGrid,
  Link2,
  Network,
  Plus,
  SquarePlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MindMapCapabilities } from '@/components/whiteboards/canvasAdapter';

interface WhiteboardMindMapBarProps {
  capabilities: MindMapCapabilities;
  onStartMindMap: () => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onAddParent: () => void;
  onAutoLayout: () => void;
  onConnect: () => void;
}

export function WhiteboardMindMapBar({
  capabilities,
  onStartMindMap,
  onAddChild,
  onAddSibling,
  onAddParent,
  onAutoLayout,
  onConnect,
}: WhiteboardMindMapBarProps) {
  const actions = [
    {
      key: 'start',
      label: 'Start Mind Map',
      shortcut: '',
      enabled: true,
      icon: Network,
      onClick: onStartMindMap,
    },
    {
      key: 'child',
      label: 'Add Child',
      shortcut: 'Tab',
      enabled: capabilities.addChild,
      icon: Plus,
      onClick: onAddChild,
    },
    {
      key: 'sibling',
      label: 'Add Sibling',
      shortcut: 'Enter',
      enabled: capabilities.addSibling,
      icon: GitBranch,
      onClick: onAddSibling,
    },
    {
      key: 'parent',
      label: 'Add Parent',
      shortcut: '',
      enabled: capabilities.addParent,
      icon: SquarePlus,
      onClick: onAddParent,
    },
    {
      key: 'layout',
      label: 'Auto-layout',
      shortcut: '',
      enabled: capabilities.autoLayout,
      icon: LayoutGrid,
      onClick: onAutoLayout,
    },
    {
      key: 'connect',
      label: 'Connect Selected Shapes',
      shortcut: '',
      enabled: capabilities.connect,
      icon: Link2,
      onClick: onConnect,
    },
  ] as const;

  return (
    <div
      role="toolbar"
      aria-label="Diagramming and mind map"
      className="absolute bottom-3 left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-xl border bg-background/95 p-1.5 shadow-lg backdrop-blur"
    >
      {actions.map((action, index) => {
        const Icon = action.icon;
        return (
          <div key={action.key} className="flex items-center gap-1">
            {index === 1 || index === 5 ? <div className="mx-0.5 h-5 w-px bg-border" /> : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={action.label}
              title={action.shortcut ? `${action.label} (${action.shortcut})` : action.label}
              disabled={!action.enabled}
              onClick={action.onClick}
              className={cn(
                'h-8 gap-1.5 px-2 text-xs',
                action.key === 'start' && 'font-medium text-primary',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{action.label}</span>
              {action.shortcut ? (
                <span className="hidden rounded border px-1 text-[10px] text-muted-foreground lg:inline">
                  {action.shortcut}
                </span>
              ) : null}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
