import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, List, PenTool, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';
import { WhiteboardCard, WhiteboardCardSkeleton } from '@/components/whiteboards/WhiteboardCard';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  useCreateWhiteboard,
  useDeleteWhiteboard,
  useDuplicateWhiteboard,
  usePatchWhiteboard,
  useWhiteboards,
} from '@/hooks/useApi';
import { getErrorMessage } from '@/lib/api';
import type { WhiteboardSort, WhiteboardSummary } from '@/types/api';

const sortOptions: { value: WhiteboardSort; label: string }[] = [
  { value: 'updated_desc', label: 'Recently modified' },
  { value: 'created_desc', label: 'Recently created' },
  { value: 'title_asc', label: 'Title A–Z' },
  { value: 'updated_asc', label: 'Oldest modified' },
];

export function WhiteboardsPage() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<WhiteboardSort>('updated_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [renameTarget, setRenameTarget] = useState<WhiteboardSummary | null>(null);
  const [renameTitle, setRenameTitle] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: whiteboards = [], isLoading, isError, refetch } = useWhiteboards({ q: query, sort });
  const { mutateAsync: createWhiteboard, isPending: isCreating } = useCreateWhiteboard();
  const { mutateAsync: patchWhiteboard, isPending: isRenaming } = usePatchWhiteboard();
  const { mutateAsync: duplicateWhiteboard } = useDuplicateWhiteboard();
  const { mutateAsync: deleteWhiteboard } = useDeleteWhiteboard();

  const handleCreate = async () => {
    try {
      const created = await createWhiteboard(undefined);
      navigate(`/whiteboards/${created.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const openRename = (board: WhiteboardSummary) => {
    setRenameTarget(board);
    setRenameTitle(board.title);
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    const trimmed = renameTitle.trim();
    if (!trimmed) {
      toast.error('Whiteboard title cannot be blank.');
      return;
    }
    try {
      await patchWhiteboard({ id: renameTarget.id, title: trimmed });
      toast.success('Whiteboard renamed.');
      setRenameTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDuplicate = async (board: WhiteboardSummary) => {
    try {
      await duplicateWhiteboard(board.id);
      toast.success('Whiteboard duplicated.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDelete = async (board: WhiteboardSummary) => {
    if (!window.confirm(`Delete “${board.title}”? This cannot be undone.`)) return;
    try {
      await deleteWhiteboard(board.id);
      toast.success('Whiteboard deleted.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Whiteboards</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create visual diagrams, mind maps, and freeform sketches.
          </p>
        </div>
        <Button onClick={() => void handleCreate()} disabled={isCreating}>
          <Plus className="h-4 w-4" /> New whiteboard
        </Button>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search whiteboards..."
            aria-label="Search whiteboards"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="hidden h-4 w-4 text-muted-foreground sm:block" />
          <Select
            aria-label="Sort whiteboards"
            value={sort}
            onChange={(event) => setSort(event.target.value as WhiteboardSort)}
            options={sortOptions}
          />
          <div className="flex items-center rounded-md border p-0.5">
            <Button
              type="button"
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              aria-label="List view"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => <WhiteboardCardSkeleton key={key} />)}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<PenTool className="h-5 w-5" />}
          title="Couldn't load your whiteboards"
          description="Check your connection and try again."
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      ) : whiteboards.length === 0 ? (
        <EmptyState
          icon={<PenTool className="h-5 w-5" />}
          title={query ? 'No matching whiteboards' : 'No whiteboards yet'}
          description={query
            ? 'Try a different search term.'
            : 'Create your first whiteboard to sketch ideas, flowcharts, or mind maps.'}
          action={query
            ? <Button variant="outline" onClick={() => setSearchInput('')}><X className="h-4 w-4" /> Clear search</Button>
            : <Button onClick={() => void handleCreate()} disabled={isCreating}><Plus className="h-4 w-4" /> New whiteboard</Button>}
        />
      ) : (
        <div
          className={viewMode === 'grid'
            ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
            : 'space-y-2'}
        >
          {whiteboards.map((whiteboard) => (
            <WhiteboardCard
              key={whiteboard.id}
              whiteboard={whiteboard}
              viewMode={viewMode}
              onRename={openRename}
              onDuplicate={(board) => void handleDuplicate(board)}
              onDelete={(board) => void handleDelete(board)}
            />
          ))}
        </div>
      )}

      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => { if (!open) setRenameTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename whiteboard</DialogTitle>
            <DialogDescription>Give this whiteboard a clear title.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submitRename();
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="whiteboard-rename-input">Title</Label>
              <Input
                id="whiteboard-rename-input"
                value={renameTitle}
                onChange={(event) => setRenameTitle(event.target.value)}
                maxLength={255}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={isRenaming}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
