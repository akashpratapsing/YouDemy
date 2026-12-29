import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ToggleNodeView({ node, updateAttributes }: NodeViewProps) {
  const open = node.attrs.open !== false;
  const title = (node.attrs.title as string) ?? 'Toggle section';

  return (
    <NodeViewWrapper
      data-type="toggle-block"
      data-open={String(open)}
      className="my-3 rounded-lg border border-border/80 bg-muted/20 px-3 py-2"
    >
      <div className="flex items-center gap-1.5" contentEditable={false}>
        <button
          type="button"
          aria-label={open ? 'Collapse toggle' : 'Expand toggle'}
          aria-expanded={open}
          onClick={() => updateAttributes({ open: !open })}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <input
          type="text"
          aria-label="Toggle title"
          value={title}
          placeholder="Toggle title…"
          onChange={(event) => updateAttributes({ title: event.target.value })}
          className="min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </div>
      <div className={cn('mt-1.5 pl-7', !open && 'hidden')} aria-hidden={!open}>
        <NodeViewContent className="toggle-content" />
      </div>
    </NodeViewWrapper>
  );
}
