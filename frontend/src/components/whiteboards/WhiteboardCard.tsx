import { Link } from 'react-router-dom';
import { Copy, MoreHorizontal, Pencil, PenTool, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRelative } from '@/lib/utils';
import type { WhiteboardSummary } from '@/types/api';

interface WhiteboardCardProps {
  whiteboard: WhiteboardSummary;
  viewMode: 'grid' | 'list';
  onRename: (whiteboard: WhiteboardSummary) => void;
  onDuplicate: (whiteboard: WhiteboardSummary) => void;
  onDelete: (whiteboard: WhiteboardSummary) => void;
}

export function WhiteboardCard({
  whiteboard,
  viewMode,
  onRename,
  onDuplicate,
  onDelete,
}: WhiteboardCardProps) {
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${whiteboard.title}`}
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link to={`/whiteboards/${whiteboard.id}`}>Open</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onRename(whiteboard)}>
          <Pencil className="mr-2 h-4 w-4" />Rename
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onDuplicate(whiteboard)}>
          <Copy className="mr-2 h-4 w-4" />Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onDelete(whiteboard)}>
          <Trash2 className="mr-2 h-4 w-4" />Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (viewMode === 'list') {
    return (
      <Card className="transition-colors hover:bg-accent/40">
        <CardContent className="flex items-center justify-between gap-4 p-4">
          <Link to={`/whiteboards/${whiteboard.id}`} className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-11 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-secondary/40">
              {whiteboard.thumbnailUrl ? (
                <img src={whiteboard.thumbnailUrl} alt={whiteboard.title} className="h-full w-full object-cover" />
              ) : (
                <PenTool className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{whiteboard.title}</p>
              <p className="text-xs text-muted-foreground">
                Updated {formatRelative(whiteboard.updatedAt).toLowerCase()}
              </p>
            </div>
          </Link>
          {menu}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="group flex flex-col overflow-hidden transition-colors hover:bg-accent/30">
      <Link
        to={`/whiteboards/${whiteboard.id}`}
        className="flex aspect-video w-full items-center justify-center overflow-hidden border-b bg-secondary/30"
      >
        {whiteboard.thumbnailUrl ? (
          <img src={whiteboard.thumbnailUrl} alt={whiteboard.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
            <PenTool className="h-6 w-6 opacity-60" />
            <span className="text-xs">Canvas</span>
          </div>
        )}
      </Link>
      <CardContent className="flex items-center justify-between gap-2 p-4">
        <Link to={`/whiteboards/${whiteboard.id}`} className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{whiteboard.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Updated {formatRelative(whiteboard.updatedAt).toLowerCase()}
          </p>
        </Link>
        {menu}
      </CardContent>
    </Card>
  );
}

export function WhiteboardCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="aspect-video w-full rounded-none" />
      <CardContent className="space-y-2 p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </CardContent>
    </Card>
  );
}
