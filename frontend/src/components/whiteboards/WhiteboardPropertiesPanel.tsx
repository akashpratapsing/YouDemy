import { Check } from 'lucide-react';
import {
  FILL_COLORS,
  FILL_STYLES,
  FONT_SIZES,
  OPACITY_LEVELS,
  STROKE_COLORS,
  STROKE_WIDTHS,
  type CanvasStyleState,
  type ConnectorAppearance,
  type ConnectorDirection,
  type ConnectorShape,
  type ConnectorStylePatch,
  type StyleCapabilities,
} from '@/components/whiteboards/canvasAdapter';
import { cn } from '@/lib/utils';

const CONNECTOR_SHAPES: ReadonlyArray<{ label: string; value: ConnectorShape }> = [
  { label: 'Straight', value: 'straight' },
  { label: 'Curved', value: 'curved' },
  { label: 'Elbow', value: 'elbowed' },
];

const CONNECTOR_DIRECTIONS: ReadonlyArray<{ label: string; value: ConnectorDirection }> = [
  { label: '→', value: 'end' },
  { label: '←', value: 'start' },
  { label: '↔', value: 'both' },
  { label: '—', value: 'none' },
];

interface WhiteboardPropertiesPanelProps {
  capabilities: StyleCapabilities;
  style: CanvasStyleState;
  hasSelection: boolean;
  connector: ConnectorAppearance;
  onChange: (style: Partial<CanvasStyleState>) => void;
  onConnectorChange: (patch: ConnectorStylePatch) => void;
}

export function WhiteboardPropertiesPanel({
  capabilities,
  style,
  hasSelection,
  connector,
  onChange,
  onConnectorChange,
}: WhiteboardPropertiesPanelProps) {
  return (
    <aside
      aria-label="Object properties"
      className="absolute right-3 top-3 z-10 max-h-[calc(100%-1.5rem)] w-52 overflow-y-auto rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur"
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {hasSelection ? 'Selected object' : 'New elements'}
      </p>

      {capabilities.strokeColor ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium">{capabilities.strokeColorLabel}</p>
          <div className="flex flex-wrap gap-1.5">
            {STROKE_COLORS.map((color) => (
              <button
                key={color.value}
                type="button"
                aria-label={`${capabilities.strokeColorLabel} ${color.label}`}
                aria-pressed={style.strokeColor === color.value}
                title={color.label}
                onClick={() => onChange({ strokeColor: color.value })}
                style={{ backgroundColor: color.value }}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full border border-black/10 transition-transform hover:scale-105',
                  style.strokeColor === color.value && 'ring-2 ring-ring ring-offset-1 ring-offset-background',
                )}
              >
                {style.strokeColor === color.value ? (
                  <Check className="h-3 w-3 text-white drop-shadow" />
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {capabilities.fillColor ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium">Fill / sticky color</p>
          <div className="flex flex-wrap gap-1.5">
            {FILL_COLORS.map((color) => {
              const active = style.backgroundColor === color.value;
              return (
                <button
                  key={color.value}
                  type="button"
                  aria-label={`Fill ${color.label}`}
                  aria-pressed={active}
                  title={color.label}
                  onClick={() => onChange({ backgroundColor: color.value, fillStyle: 'solid' })}
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-md border border-black/10 transition-transform hover:scale-105',
                    color.value === 'transparent' && 'border-dashed bg-background',
                    active && 'ring-2 ring-ring ring-offset-1 ring-offset-background',
                  )}
                  style={color.value === 'transparent' ? undefined : { backgroundColor: color.value }}
                >
                  {color.value === 'transparent' ? (
                    <span className="text-[10px] font-bold text-muted-foreground">/</span>
                  ) : active ? (
                    <Check className="h-3 w-3 text-slate-900" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {capabilities.strokeWidth ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium">Stroke width</p>
          <div className="grid grid-cols-3 gap-1">
            {STROKE_WIDTHS.map((width) => {
              const active = style.strokeWidth === width.value;
              return (
                <button
                  key={width.value}
                  type="button"
                  aria-label={`Stroke width ${width.label}`}
                  aria-pressed={active}
                  onClick={() => onChange({ strokeWidth: width.value })}
                  className={cn(
                    'flex h-8 items-center justify-center rounded-md border text-xs transition-colors',
                    active
                      ? 'border-primary bg-primary/10 font-medium text-primary'
                      : 'border-border hover:bg-accent',
                  )}
                >
                  <span
                    className="w-4 rounded-full bg-current"
                    style={{ height: `${Math.max(1, width.value)}px` }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {capabilities.fillStyle ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium">Fill style</p>
          <div className="grid grid-cols-3 gap-1">
            {FILL_STYLES.map((fill) => {
              const active = style.fillStyle === fill.value;
              return (
                <button
                  key={fill.value}
                  type="button"
                  aria-label={`Fill style ${fill.label}`}
                  aria-pressed={active}
                  onClick={() => onChange({ fillStyle: fill.value })}
                  className={cn(
                    'h-8 rounded-md border px-1 text-[11px] transition-colors',
                    active
                      ? 'border-primary bg-primary/10 font-medium text-primary'
                      : 'border-border hover:bg-accent',
                  )}
                >
                  {fill.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {capabilities.opacity ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium">Opacity</p>
          <div className="grid grid-cols-4 gap-1">
            {OPACITY_LEVELS.map((opacity) => {
              const active = style.opacity === opacity;
              return (
                <button
                  key={opacity}
                  type="button"
                  aria-label={`Opacity ${opacity}%`}
                  aria-pressed={active}
                  onClick={() => onChange({ opacity })}
                  className={cn(
                    'h-7 rounded-md border text-[11px] tabular-nums transition-colors',
                    active
                      ? 'border-primary bg-primary/10 font-medium text-primary'
                      : 'border-border hover:bg-accent',
                  )}
                >
                  {opacity}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {capabilities.fontSize ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium">Text size</p>
          <div className="grid grid-cols-4 gap-1">
            {FONT_SIZES.map((size) => {
              const active = style.fontSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  aria-label={`Text size ${size}`}
                  aria-pressed={active}
                  onClick={() => onChange({ fontSize: size })}
                  className={cn(
                    'h-7 rounded-md border text-[11px] tabular-nums transition-colors',
                    active
                      ? 'border-primary bg-primary/10 font-medium text-primary'
                      : 'border-border hover:bg-accent',
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {capabilities.connector ? (
        <>
          <div className="mb-3">
            <p className="mb-1.5 text-xs font-medium">Connector shape</p>
            <div className="grid grid-cols-3 gap-1">
              {CONNECTOR_SHAPES.map((shape) => {
                const active = connector.shape === shape.value;
                return (
                  <button
                    key={shape.value}
                    type="button"
                    aria-label={`Connector ${shape.label}`}
                    aria-pressed={active}
                    onClick={() => onConnectorChange({ shape: shape.value })}
                    className={cn(
                      'h-8 rounded-md border text-[11px] transition-colors',
                      active
                        ? 'border-primary bg-primary/10 font-medium text-primary'
                        : 'border-border hover:bg-accent',
                    )}
                  >
                    {shape.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium">Arrowheads</p>
            <div className="grid grid-cols-4 gap-1">
              {CONNECTOR_DIRECTIONS.map((direction) => {
                const active = connector.direction === direction.value;
                return (
                  <button
                    key={direction.value}
                    type="button"
                    aria-label={`Arrowheads ${direction.value}`}
                    aria-pressed={active}
                    title={direction.value}
                    onClick={() => onConnectorChange({ direction: direction.value })}
                    className={cn(
                      'h-8 rounded-md border text-xs transition-colors',
                      active
                        ? 'border-primary bg-primary/10 font-medium text-primary'
                        : 'border-border hover:bg-accent',
                    )}
                  >
                    {direction.label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : null}
    </aside>
  );
}
