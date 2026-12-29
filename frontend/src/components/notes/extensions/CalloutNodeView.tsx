import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { AlertTriangle, CheckCircle2, Flame, Info } from 'lucide-react';
import type { CalloutVariant } from '@/components/notes/extensions/CalloutExtension';
import { cn } from '@/lib/utils';

const VARIANT_CONFIG: Record<
  CalloutVariant,
  { label: string; defaultEmoji: string; classes: string; Icon: typeof Info }
> = {
  info: {
    label: 'Info',
    defaultEmoji: '💡',
    classes: 'border-sky-500/30 bg-sky-500/10 text-foreground',
    Icon: Info,
  },
  warning: {
    label: 'Warning',
    defaultEmoji: '⚠️',
    classes: 'border-amber-500/35 bg-amber-500/10 text-foreground',
    Icon: AlertTriangle,
  },
  success: {
    label: 'Success',
    defaultEmoji: '✅',
    classes: 'border-emerald-500/35 bg-emerald-500/10 text-foreground',
    Icon: CheckCircle2,
  },
  important: {
    label: 'Important',
    defaultEmoji: '🔥',
    classes: 'border-violet-500/35 bg-violet-500/10 text-foreground',
    Icon: Flame,
  },
};

const VARIANTS: CalloutVariant[] = ['info', 'warning', 'success', 'important'];

export function CalloutNodeView({ node, updateAttributes }: NodeViewProps) {
  const variant = ((node.attrs.variant as CalloutVariant) in VARIANT_CONFIG
    ? node.attrs.variant
    : 'info') as CalloutVariant;
  const config = VARIANT_CONFIG[variant];
  const emoji = (node.attrs.emoji as string) || config.defaultEmoji;

  return (
    <NodeViewWrapper
      data-type="callout"
      data-variant={variant}
      className={cn(
        'my-3 flex gap-3 rounded-lg border px-3.5 py-3 transition-colors',
        config.classes,
      )}
    >
      <div className="flex flex-col items-center gap-1 pt-0.5 select-none" contentEditable={false}>
        <button
          type="button"
          title={`Switch callout type (current: ${config.label})`}
          aria-label={`Callout type: ${config.label}`}
          className="flex h-6 w-6 items-center justify-center rounded text-sm hover:bg-background/60"
          onClick={() => {
            const next = VARIANTS[(VARIANTS.indexOf(variant) + 1) % VARIANTS.length];
            updateAttributes({ variant: next, emoji: VARIANT_CONFIG[next].defaultEmoji });
          }}
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-1.5 select-none" contentEditable={false}>
          <select
            aria-label="Callout variant"
            value={variant}
            onChange={(event) => {
              const next = event.target.value as CalloutVariant;
              updateAttributes({ variant: next, emoji: VARIANT_CONFIG[next].defaultEmoji });
            }}
            className="h-5 rounded border border-transparent bg-transparent px-1 text-[11px] font-medium text-muted-foreground hover:border-border focus:border-ring focus:outline-none"
          >
            {VARIANTS.map((item) => (
              <option key={item} value={item} className="bg-popover text-popover-foreground">
                {VARIANT_CONFIG[item].label}
              </option>
            ))}
          </select>
        </div>
        <NodeViewContent className="callout-content min-w-0" />
      </div>
    </NodeViewWrapper>
  );
}
