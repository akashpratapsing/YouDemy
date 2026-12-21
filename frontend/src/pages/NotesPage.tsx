import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, FolderOpen, Plus, Search, StickyNote } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCreateNote, useNoteGroups } from '@/hooks/useApi';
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
  const { mutateAsync: createNote, isPending: isCreating } = useCreateNote();

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: groups = [], isLoading, isError, refetch } = useNoteGroups({
    filter,
    q: query,
    sort: filter === 'recent' ? 'updated_desc' : sort,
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

  const totalNotes = groups.reduce((sum, group) => sum + group.noteCount, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Notes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your ideas, snippets, playlist notes, and video notes — organized by playlist.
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
        <div className="space-y-6">
          {[0, 1].map((key) => (
            <Card key={key}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-6 w-56" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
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
      ) : totalNotes === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title={query ? 'No matching notes' : 'No notes yet'}
          description={query ? 'Try a different search or filter.' : 'Create a standalone note or add one from a playlist/video you are learning.'}
          action={query ? <Button variant="outline" onClick={() => setSearchInput('')}>Clear search</Button> : (
            <Button onClick={() => void startCreating()}><Plus className="mr-2 h-4 w-4" />New note</Button>
          )}
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.playlistId ?? 'standalone'} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {group.standalone ? <StickyNote className="h-4 w-4 text-muted-foreground" /> : <FolderOpen className="h-4 w-4 text-muted-foreground" />}
                <h3 className="text-lg font-semibold">{group.playlistTitle}</h3>
                <Badge variant="secondary">{group.noteCount} {group.noteCount === 1 ? 'note' : 'notes'}</Badge>
              </div>

              <div className="space-y-2">
                {group.notes.map((note) => (
                  <Link key={note.id} to={`/notes/${note.id}`} className="block">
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
                            {!group.standalone && note.source.playlistTitle && <span className="truncate">Playlist: {note.source.playlistTitle}</span>}
                            <span>Updated {formatRelative(note.updatedAt).toLowerCase()}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
