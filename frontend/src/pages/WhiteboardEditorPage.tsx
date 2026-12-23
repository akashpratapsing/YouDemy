import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PenTool } from 'lucide-react';
import { WhiteboardCanvas } from '@/components/whiteboards/WhiteboardCanvas';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useWhiteboard } from '@/hooks/useApi';

/**
 * WB-0/WB-1 minimal editor shell hosting the Excalidraw canvas prototype.
 * Full editor toolbars, properties panel, and autosave arrive in WB-2/WB-3.
 */
export function WhiteboardEditorPage() {
  const { whiteboardId } = useParams<{ whiteboardId: string }>();
  const { data: whiteboard, isLoading, isError, refetch } = useWhiteboard(whiteboardId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-[520px] w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !whiteboard) {
    return (
      <EmptyState
        icon={<PenTool className="h-5 w-5" />}
        title="Couldn't load this whiteboard"
        description="It may have been deleted, or the server is unavailable."
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-3 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/whiteboards">
              <ArrowLeft className="mr-2 h-4 w-4" />Whiteboards
            </Link>
          </Button>
          <h2 className="truncate text-lg font-semibold">{whiteboard.title}</h2>
        </div>
        <span className="text-xs text-muted-foreground">v{whiteboard.version}</span>
      </div>

      <div className="min-h-0 flex-1">
        <WhiteboardCanvas initialDocument={whiteboard.documentData} />
      </div>
    </div>
  );
}
