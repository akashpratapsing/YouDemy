import { CheckCircle2, Cloud, CloudUpload, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn, formatDateTime } from '@/lib/utils';

export type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error' | 'conflict';

const meta: Record<SaveStatus, { label: string; icon: typeof Cloud; className: string }> = {
  idle: { label: 'Notes ready', icon: Cloud, className: 'text-muted-foreground' },
  unsaved: { label: 'Unsaved changes', icon: Cloud, className: 'text-amber-600' },
  saving: { label: 'Saving…', icon: Loader2, className: 'text-primary' },
  saved: { label: 'Saved', icon: CheckCircle2, className: 'text-emerald-600' },
  error: { label: 'Save failed', icon: CloudUpload, className: 'text-destructive' },
  conflict: { label: 'Conflict — reload to continue', icon: CloudUpload, className: 'text-destructive' },
};

export function SaveStatusIndicator({
  status,
  lastSaved,
  onRetry,
  onReload,
}: {
  status: SaveStatus;
  lastSaved: Date | string | null | undefined;
  onRetry?: () => void;
  onReload?: () => void;
}) {
  const current = meta[status];
  const StatusIcon = current.icon;
  const savedAt = typeof lastSaved === 'string' ? lastSaved : lastSaved?.toISOString();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      <span className={cn('inline-flex items-center gap-1.5', current.className)} data-testid="notes-status">
        <StatusIcon className={cn('h-3.5 w-3.5', status === 'saving' && 'animate-spin')} />
        {current.label}
      </span>
      <div className="flex items-center gap-3">
        {status === 'error' && onRetry && (
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={onRetry}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" />Retry
          </Button>
        )}
        {status === 'conflict' && onReload && (
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={onReload}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" />Reload
          </Button>
        )}
        <span>Last saved {formatDateTime(savedAt ?? null)}</span>
      </div>
    </div>
  );
}
