import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useCreateNote, useDeleteNote, usePlaylistNotes, useReorderPlaylistNotes } from '@/hooks/useApi';
import { getErrorMessage } from '@/lib/api';
import { sourceLabel } from '@/lib/noteContent';
import { formatRelative } from '@/lib/utils';

const EMPTY_DOC = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });
const PAGE_SIZE = 100;

export function PlaylistNotesSection({ playlistId }: { playlistId: string }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const { data, isLoading, isError, refetch } = usePlaylistNotes(playlistId, { page, size: PAGE_SIZE, sort: 'position_asc' });
  const { mutateAsync: createNote, isPending: isCreating } = useCreateNote();
  const { mutateAsync: deleteNote } = useDeleteNote();
  const { mutateAsync: reorderNotes, isPending: isReordering } = useReorderPlaylistNotes(playlistId);

  const notes = data?.content ?? [];

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= notes.length) return;
    const reordered = [...notes];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    try {
      await reorderNotes(reordered.map((note, position) => ({ noteId: note.id, position })));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const startCreating = async () => {
    try {
      const note = await createNote({ sourceType: 'PLAYLIST', playlistId, content: EMPTY_DOC });
      navigate(`/notes/${note.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const remove = async (noteId: string, title: string | null) => {
    const confirmed = window.confirm(`Delete "${title || 'Untitled note'}"? This cannot be undone.`);
    if (!confirmed) return;
    try {
      await deleteNote(noteId);
      toast.success('Note deleted');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold">Playlist notes</h4>
            <p className="text-xs text-muted-foreground">
              Playlist notes and video notes from this playlist — all in one place.
            </p>
          </div>
          <Button size="sm" onClick={() => void startCreating()} disabled={isCreating}>
            <Plus className="mr-2 h-4 w-4" />New playlist note
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[0, 1].map((key) => <Skeleton key={key} className="h-16 w-full rounded-lg" />)}
          </div>
        ) : isError ? (
          <div role="status" className="rounded-lg border border-dashed px-4 py-6 text-center">
            <p className="text-sm font-medium">Couldn't load playlist notes</p>
            <p className="mt-1 text-xs text-muted-foreground">Your notes are stored safely. Try loading them again.</p>
            <Button size="sm" className="mt-3" onClick={() => void refetch()}>Retry</Button>
          </div>
        ) : notes.length === 0 ? (
          <div role="status" className="rounded-lg border border-dashed px-4 py-6 text-center">
            <p className="text-sm font-medium">No notes in this playlist yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Create a playlist note, or add a note while watching one of its videos.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {notes.map((note, index) => (
              <div key={note.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${note.title || 'Untitled note'} up`}
                    disabled={isReordering || index === 0}
                    onClick={() => void move(index, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${note.title || 'Untitled note'} down`}
                    disabled={isReordering || index === notes.length - 1}
                    onClick={() => void move(index, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/notes/${note.id}`} className="truncate text-sm font-medium hover:underline">
                      {note.title || 'Untitled note'}
                    </Link>
                    <Badge variant={note.source.type === 'STANDALONE' ? 'secondary' : 'default'}>
                      {sourceLabel(note.source)}
                    </Badge>
                  </div>
                  <p className="line-clamp-1 text-xs text-muted-foreground">
                    {note.preview || 'No content yet.'}
                  </p>
                  <div className="flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                    {note.source.videoTitle && <span>Video: {note.source.videoTitle}</span>}
                    {note.source.playlistTitle && <span>Playlist: {note.source.playlistTitle}</span>}
                    <span>Updated {formatRelative(note.updatedAt).toLowerCase()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/notes/${note.id}`}>Edit</Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${note.title || 'Untitled note'}`}
                    onClick={() => void remove(note.id, note.title)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            {(data?.totalPages ?? 0) > 1 && (
              <div className="flex items-center justify-center gap-3 pt-1">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground">Page {page + 1} of {data?.totalPages}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= (data?.totalPages ?? 1)}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
