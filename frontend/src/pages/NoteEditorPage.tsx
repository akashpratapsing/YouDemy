import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, FileText, Trash2, Unlink } from 'lucide-react';
import { toast } from 'sonner';
import { RichTextEditor } from '@/components/notes/RichTextEditor';
import { SaveStatusIndicator, type SaveStatus } from '@/components/notes/SaveStatusIndicator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useDeleteNote, useDetachNote, useNoteDetail, useUpdateNote } from '@/hooks/useApi';
import { getErrorMessage, isConflictError } from '@/lib/api';
import { sourceLabel } from '@/lib/noteContent';
import type { NoteSource } from '@/types/api';

const DEBOUNCE_MS = 800;
const fallbackSource: NoteSource = {
  type: 'STANDALONE',
  playlistId: null,
  videoId: null,
  playlistTitle: null,
  videoTitle: null,
  detached: false,
};

export function NoteEditorPage() {
  const { noteId } = useParams<{ noteId: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const collectionId = params.get('collection');
  const backTarget = `/notes?view=collections${collectionId ? `&collection=${encodeURIComponent(collectionId)}` : ''}`;
  const { data: note, isLoading, isError, refetch } = useNoteDetail(noteId);
  const { mutateAsync: updateNote } = useUpdateNote();
  const { mutateAsync: detachNote, isPending: isDetaching } = useDetachNote();
  const { mutateAsync: deleteNote, isPending: isDeleting } = useDeleteNote();

  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const titleRef = useRef('');
  const contentRef = useRef('');
  const versionRef = useRef(0);
  const appliedVersionRef = useRef(-1);
  const dirtyRef = useRef(false);
  const sequenceRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const scheduleRef = useRef<() => void>(() => {});

  const flushSave = useCallback(async () => {
    if (!noteId || !dirtyRef.current) return;
    const payload = {
      noteId,
      title: titleRef.current,
      content: contentRef.current,
      version: versionRef.current,
    };
    const sequence = ++sequenceRef.current;
    dirtyRef.current = false;
    setStatus('saving');
    try {
      const saved = await updateNote(payload);
      if (sequence !== sequenceRef.current) return;
      versionRef.current = saved.version;
      appliedVersionRef.current = saved.version;
      setLastSaved(saved.updatedAt ? new Date(saved.updatedAt) : new Date());
      setStatus('saved');
    } catch (error) {
      if (sequence !== sequenceRef.current) return;
      dirtyRef.current = true;
      setStatus(isConflictError(error) ? 'conflict' : 'error');
      toast.error(getErrorMessage(error));
    }
  }, [noteId, updateNote]);

  useEffect(() => {
    flushRef.current = flushSave;
  }, [flushSave]);

  useEffect(() => {
    scheduleRef.current = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void flushRef.current();
      }, DEBOUNCE_MS);
    };
  }, []);

  useEffect(() => {
    if (!note || note.version === appliedVersionRef.current) return;
    if (dirtyRef.current) return;
    titleRef.current = note.title ?? '';
    contentRef.current = note.content ?? '';
    versionRef.current = note.version;
    appliedVersionRef.current = note.version;
    setTitle(note.title ?? '');
    setLastSaved(note.updatedAt ? new Date(note.updatedAt) : null);
    setStatus('idle');
  }, [note]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (dirtyRef.current) void flushRef.current();
    };
  }, [noteId]);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setStatus('unsaved');
    scheduleRef.current();
  }, []);

  const handleTitleChange = (value: string) => {
    titleRef.current = value;
    setTitle(value);
    markDirty();
  };

  const handleContentChange = (value: string) => {
    contentRef.current = value;
    markDirty();
  };

  const reload = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    dirtyRef.current = false;
    sequenceRef.current += 1;
    const result = await refetch();
    const fresh = result.data ?? note;
    titleRef.current = fresh?.title ?? '';
    contentRef.current = fresh?.content ?? '';
    versionRef.current = fresh?.version ?? 0;
    appliedVersionRef.current = fresh?.version ?? -1;
    setTitle(fresh?.title ?? '');
    setReloadCount((count) => count + 1);
    setStatus('idle');
  };

  const handleDetach = async () => {
    if (!noteId || !note?.source || note.source.type === 'STANDALONE') return;
    try {
      if (timerRef.current) clearTimeout(timerRef.current);
      dirtyRef.current = false;
      const detached = await detachNote(noteId);
      versionRef.current = detached.version;
      appliedVersionRef.current = detached.version;
      contentRef.current = detached.content;
      titleRef.current = detached.title;
      setTitle(detached.title);
      setStatus('saved');
      setLastSaved(detached.updatedAt ? new Date(detached.updatedAt) : new Date());
      toast.success('Note detached from its source.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!noteId || !window.confirm('Delete this note? This cannot be undone.')) return;
    try {
      if (timerRef.current) clearTimeout(timerRef.current);
      dirtyRef.current = false;
      await deleteNote(noteId);
      toast.success('Note deleted.');
      navigate(backTarget);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  if (isLoading || !note) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="Couldn't load this note"
        description="It may have been deleted, or the server is unavailable."
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  const source = note.source ?? fallbackSource;
  const contentFormat = note.contentFormat ?? (note.content?.trim().startsWith('<') ? 'HTML' : 'JSON');

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to={backTarget}><ArrowLeft className="mr-2 h-4 w-4" />All notes</Link>
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={() => void handleDelete()} disabled={isDeleting}>
          <Trash2 className="mr-1.5 h-4 w-4" />Delete
        </Button>
      </div>

      <section className="space-y-3">
        <Input
          className="h-auto border-0 bg-transparent px-0 py-1 text-3xl font-bold tracking-tight shadow-none focus-visible:ring-0"
          aria-label="Note title"
          placeholder="Untitled note"
          value={title}
          onChange={(event) => handleTitleChange(event.target.value)}
        />
        <SaveStatusIndicator
          status={status}
          lastSaved={lastSaved}
          onRetry={() => void flushSave()}
          onReload={() => void reload()}
        />
      </section>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant={source.type !== 'STANDALONE' && !source.detached ? 'default' : 'secondary'}>
                {sourceLabel(source)}
              </Badge>
              {source.detached && <span className="text-xs text-muted-foreground">Source removed — note preserved</span>}
            </div>
            {source.videoTitle && <p className="truncate text-sm font-medium">Video: {source.videoTitle}</p>}
            {source.playlistTitle && <p className="truncate text-xs text-muted-foreground">Playlist: {source.playlistTitle}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {source.type === 'VIDEO' && source.playlistId && source.videoId && (
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/playlists/${source.playlistId}?video=${source.videoId}`}>
                  <ExternalLink className="mr-2 h-4 w-4" />Open video
                </Link>
              </Button>
            )}
            {source.playlistId && source.type !== 'STANDALONE' && (
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/playlists/${source.playlistId}`}>
                  <ExternalLink className="mr-2 h-4 w-4" />Open playlist
                </Link>
              </Button>
            )}
            {source.type !== 'STANDALONE' && (source.videoId || source.playlistId) && (
              <Button variant="ghost" size="sm" onClick={() => void handleDetach()} disabled={isDetaching}>
                <Unlink className="mr-2 h-4 w-4" />Detach
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <RichTextEditor
        key={`${note.id ?? noteId}-${reloadCount}`}
        initialContent={note.content ?? ''}
        contentFormat={contentFormat}
        placeholder="Start writing…"
        ariaLabel="Note editor"
        onChange={handleContentChange}
      />
    </div>
  );
}
