import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { sourceLabel } from '@/lib/noteContent';
import { formatRelative } from '@/lib/utils';
import type { NoteSummary } from '@/types/api';

interface NoteCardProps {
  note: NoteSummary;
  /** Keep the collection explorer context when returning from the editor. */
  collectionId?: string | null;
  collectionsView?: boolean;
}

export function NoteCard({ note, collectionId, collectionsView = false }: NoteCardProps) {
  const target = collectionsView
    ? `/notes/${note.id}?view=collections${collectionId ? `&collection=${encodeURIComponent(collectionId)}` : ''}`
    : `/notes/${note.id}`;

  return (
    <Link to={target} className="block">
      <Card className="transition-colors hover:bg-accent/50">
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-medium">{note.title || 'Untitled note'}</p>
              <Badge variant={note.source.type !== 'STANDALONE' && !note.source.detached ? 'default' : 'secondary'}>
                {sourceLabel(note.source)}
              </Badge>
            </div>
            <p className="line-clamp-2 text-sm text-muted-foreground">{note.preview || 'No content yet.'}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {note.source.videoTitle && <span className="truncate">Video: {note.source.videoTitle}</span>}
              {note.source.playlistTitle && <span className="truncate">Playlist: {note.source.playlistTitle}</span>}
              <span>Updated {formatRelative(note.updatedAt).toLowerCase()}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
