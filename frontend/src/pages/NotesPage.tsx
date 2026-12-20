import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCreateNote, useNotes } from '@/hooks/useApi';
import { getErrorMessage } from '@/lib/api';
import { formatRelative } from '@/lib/utils';
import { sourceLabel } from '@/lib/noteContent';
import type { NoteFilter, NoteSort } from '@/types/api';

const EMPTY_DOC = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });

const filters: { value: NoteFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'standalone', label: 'Standalone' },
  { value: 'playlist', label: 'Playlist' },
  { value: 'video', label: 'Video' },
  { value: 'recent', label: 'Recently Updated' },
];

const sorts = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'updated_asc', label: 'Oldest updated' },
  { value: 'created_desc', label: 'Newest created' },
  { value: 'title_asc', label: 'Title A–Z' },
];

export function NotesPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<NoteSort>('updated_desc');
  const [page, setPage] = useState(0);
  const { mutateAsync: createNote, isPending: isCreating } = useCreateNote();

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => setPage(0), [filter, query, sort]);

  const { data, isLoading, isError, refetch } = useNotes({
    filter,
    q: query,
    sort: filter === 'recent' ? 'updated_desc' : sort,
    page,
    size: 12,
  });

  const startCreating = async () => {
    try {
      const note = await createNote({
        title: 'Untitled note',
        content: EMPTY_DOC,
        sourceType: 'STANDALONE',
      });
      if (note.id) navigate(`/notes/${note.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const notes = data?.content ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Notes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your ideas, snippets, playlist notes, and video notes — all in one place.
          </p>
        </div>
        <Button onClick={() => void startCreating()} disabled={isCreating}>
          <Plus className="mr-2 h-4 w-4" />New note
        </Button>
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as NoteFilter)}>
          <TabsList className="flex h-auto flex-wrap gap-1">
            {filters.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>{item.label}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              aria-label="Search notes"
              placeholder="Search notes…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <Select
            aria-label="Sort notes"
            value={sort}
            disabled={filter === 'recent'}
            options={sorts}
            onChange={(event) => setSort(event.target.value as NoteSort)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Card key={key}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Couldn't load notes"
          description="Your notes are stored safely. Try loading them again."
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title={query ? 'No matching notes' : 'No notes yet'}
          description={query ? 'Try a different search or filter.' : 'Create a standalone note or add one from a video you are learning.'}
          action={query ? <Button variant="outline" onClick={() => setSearchInput('')}>Clear search</Button> : (
            <Button onClick={() => void startCreating()}><Plus className="mr-2 h-4 w-4" />New note</Button>
          )}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {notes.map((note) => (
              <Link key={note.id} to={`/notes/${note.id}`}>
                <Card className="h-full transition-colors hover:bg-accent/50">
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="line-clamp-1 font-semibold">{note.title || 'Untitled note'}</h3>
                      <Badge variant={note.source.type !== 'STANDALONE' && !note.source.detached ? 'default' : 'secondary'}>
                        {sourceLabel(note.source)}
                      </Badge>
                    </div>
                    <p className="line-clamp-3 min-h-[3rem] text-sm text-muted-foreground">
                      {note.preview || 'No content yet.'}
                    </p>
                    <div className="mt-auto space-y-0.5 text-xs text-muted-foreground">
                      {note.source.videoTitle && <p className="truncate">Video: {note.source.videoTitle}</p>}
                      {note.source.playlistTitle && <p className="truncate">Playlist: {note.source.playlistTitle}</p>}
                      <p>Updated {formatRelative(note.updatedAt).toLowerCase()}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          {(data?.totalPages ?? 0) > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">Page {page + 1} of {data?.totalPages}</span>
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
        </>
      )}
    </div>
  );
}
