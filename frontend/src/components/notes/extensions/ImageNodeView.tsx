import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { AlignCenter, AlignLeft, AlignRight, ImageOff } from 'lucide-react';
import type { ImageAlign, ImageWidth } from '@/components/notes/extensions/CustomImageExtension';
import { cn } from '@/lib/utils';

const WIDTH_CLASSES: Record<ImageWidth, string> = {
  sm: 'max-w-xs',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  full: 'max-w-full',
};

const ALIGN_CLASSES: Record<ImageAlign, string> = {
  left: 'mr-auto',
  center: 'mx-auto',
  right: 'ml-auto',
};

export function ImageNodeView({ node, selected, updateAttributes }: NodeViewProps) {
  const [failed, setFailed] = useState(false);
  const src = (node.attrs.src as string) || '';
  const alt = (node.attrs.alt as string) || '';
  const width = ((node.attrs.width as ImageWidth) in WIDTH_CLASSES ? node.attrs.width : 'lg') as ImageWidth;
  const align = ((node.attrs.align as ImageAlign) in ALIGN_CLASSES ? node.attrs.align : 'center') as ImageAlign;

  return (
    <NodeViewWrapper className="my-3">
      <figure
        className={cn(
          'group relative w-full overflow-hidden rounded-lg border border-transparent transition-colors',
          WIDTH_CLASSES[width],
          ALIGN_CLASSES[align],
          selected && 'border-ring ring-2 ring-ring/25',
        )}
      >
        {failed || !src ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed bg-muted/40 px-4 py-8 text-center text-xs text-muted-foreground">
            <ImageOff className="h-5 w-5" />
            <p className="font-medium text-foreground">Image could not be loaded</p>
            {alt ? <p>{alt}</p> : null}
          </div>
        ) : (
          <img
            src={src}
            alt={alt}
            onError={() => setFailed(true)}
            className="block h-auto max-h-[520px] w-full rounded-lg object-contain"
          />
        )}

        <div
          contentEditable={false}
          className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-popover/95 px-2 py-1 text-[11px] text-popover-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <div className="flex items-center gap-1">
            {(['sm', 'md', 'lg', 'full'] as ImageWidth[]).map((preset) => (
              <button
                key={preset}
                type="button"
                aria-label={`Image width ${preset}`}
                onClick={() => updateAttributes({ width: preset })}
                className={cn(
                  'rounded px-1.5 py-0.5 uppercase hover:bg-accent',
                  width === preset && 'bg-accent font-semibold text-accent-foreground',
                )}
              >
                {preset}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Align image left"
              onClick={() => updateAttributes({ align: 'left' })}
              className={cn('rounded p-1 hover:bg-accent', align === 'left' && 'bg-accent')}
            >
              <AlignLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label="Align image center"
              onClick={() => updateAttributes({ align: 'center' })}
              className={cn('rounded p-1 hover:bg-accent', align === 'center' && 'bg-accent')}
            >
              <AlignCenter className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label="Align image right"
              onClick={() => updateAttributes({ align: 'right' })}
              className={cn('rounded p-1 hover:bg-accent', align === 'right' && 'bg-accent')}
            >
              <AlignRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </figure>
    </NodeViewWrapper>
  );
}
