import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ChevronDown, ChevronRight, FileText, Folder, FolderOpen, FolderPlus,
  MoreHorizontal, Pencil, Plus, StickyNote, Trash2, Unlink,
} from 'lucide-react';
import { toast } from 'sonner';
import { NoteCard } from '@/components/notes/NoteCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useCollectionNotes, useCreateNote, useCreateNoteCollection, useDeleteNote,
  useDeleteNoteCollection, useMoveNoteCollection, useMoveNoteToCollection,
  useNoteCollections, useNotes, useRenameNoteCollection, useUnorganizedNotes,
} from '@/hooks/useApi';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { NoteCollection, NoteSummary } from '@/types/api';

const EMPTY_DOC = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });

type DialogState =
  | { type: 'create'; parentId: string | null }
  | { type: 'rename'; collectionId: string }
  | { type: 'move-collection'; collectionId: string }
  | { type: 'delete'; collectionId: string }
  | { type: 'move-note'; noteId: string; collectionId: string | null };

interface CollectionExplorerProps {
  q: string;
}

export function CollectionExplorer({ q }: CollectionExplorerProps) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('collection');

  const normalizedQuery = q.trim().toLowerCase();
  const { data: collections = [], isLoading: collectionsLoading, isError: collectionsError } = useNoteCollections();
  const collectionNotes = useCollectionNotes(selectedId ?? undefined, {
    q, enabled: Boolean(selectedId) && !normalizedQuery,
  });
  const unorganizedNotes = useUnorganizedNotes({ q, enabled: !selectedId && !normalizedQuery });
  const globalSearch = useNotes({ q, size: 50, enabled: Boolean(normalizedQuery) });
  const scopedNotes = selectedId ? collectionNotes : unorganizedNotes;
  const activeNotes = normalizedQuery ? globalSearch : scopedNotes;

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [targetCollectionId, setTargetCollectionId] = useState('');

  const { mutateAsync: createNote, isPending: isCreatingNote } = useCreateNote();
  const { mutateAsync: createCollection, isPending: isCreating } = useCreateNoteCollection();
  const { mutateAsync: renameCollection, isPending: isRenaming } = useRenameNoteCollection();
  const { mutateAsync: moveCollection, isPending: isMovingCollection } = useMoveNoteCollection();
  const { mutateAsync: deleteCollection, isPending: isDeletingCollection } = useDeleteNoteCollection();
  const { mutateAsync: moveNote, isPending: isMovingNote } = useMoveNoteToCollection();
  const { mutateAsync: deleteNote } = useDeleteNote();

  const byId = useMemo(() => new Map(collections.map((collection) => [collection.id, collection])), [collections]);
  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, NoteCollection[]>();
    for (const collection of collections) {
      const key = collection.parentId ?? null;
      map.set(key, [...(map.get(key) ?? []), collection]);
    }
    return map;
  }, [collections]);

  const matchingCollectionIds = useMemo(() => {
    const matches = new Set<string>();
    if (!normalizedQuery) return matches;
    for (const collection of collections) {
      if (collection.name.toLowerCase().includes(normalizedQuery)) matches.add(collection.id);
    }
    let changed = true;
    while (changed) {
      changed = false;
      for (const collection of collections) {
        if (matches.has(collection.id)) continue;
        if ((childrenByParent.get(collection.id) ?? []).some((child) => matches.has(child.id))) {
          matches.add(collection.id);
          changed = true;
        }
      }
    }
    return matches;
  }, [childrenByParent, collections, normalizedQuery]);

  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const breadcrumbs = useMemo(() => {
    const chain: NoteCollection[] = [];
    let current = selectedId ? byId.get(selectedId) : undefined;
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      chain.unshift(current);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return chain;
  }, [byId, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    setExpanded((previous) => {
      const next = new Set(previous);
      let current = byId.get(selectedId);
      const seen = new Set<string>();
      while (current && !seen.has(current.id)) {
        seen.add(current.id);
        if (current.parentId) next.add(current.parentId);
        current = current.parentId ? byId.get(current.parentId) : undefined;
      }
      return next;
    });
  }, [byId, selectedId]);

  const descendantsOf = (id: string | null) => {
    const result = new Set<string>();
    if (!id) return result;
    const queue = [id];
    while (queue.length) {
      const current = queue.shift()!;
      for (const child of childrenByParent.get(current) ?? []) {
        if (!result.has(child.id)) {
          result.add(child.id);
          queue.push(child.id);
        }
      }
    }
    return result;
  };

  const selectCollection = (id: string | null) => {
    const next = new URLSearchParams(params);
    next.set('view', 'collections');
    if (id) next.set('collection', id);
    else next.delete('collection');
    setParams(next, { replace: true });
  };

  const openDialog = (next: DialogState) => {
    const initialName = next.type === 'rename' ? byId.get(next.collectionId)?.name ?? '' : '';
    const initialParentId = next.type === 'create'
      ? next.parentId ?? ''
      : next.type === 'move-collection'
        ? byId.get(next.collectionId)?.parentId ?? ''
        : '';
    setDialog(next);
    setName(initialName);
    setParentId(initialParentId);
    setTargetCollectionId(next.type === 'move-note' ? next.collectionId ?? '' : '');
  };

  const startCreatingNote = async (collectionId: string | null) => {
    try {
      const note = await createNote({
        title: 'Untitled note',
        content: EMPTY_DOC,
        sourceType: 'STANDALONE',
        collectionId: collectionId ?? undefined,
      });
      if (note.id) {
        navigate(`/notes/${note.id}?view=collections${collectionId ? `&collection=${encodeURIComponent(collectionId)}` : ''}`);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const submitDialog = async () => {
    if (!dialog) return;
    try {
      if (dialog.type === 'create') {
        await createCollection({ name, parentId: parentId || null });
        toast.success('Collection created.');
      } else if (dialog.type === 'rename') {
        await renameCollection({ id: dialog.collectionId, name });
        toast.success('Collection renamed.');
      } else if (dialog.type === 'move-collection') {
        await moveCollection({ id: dialog.collectionId, parentId: parentId || null });
        toast.success(parentId ? 'Collection moved.' : 'Collection moved to root.');
      } else if (dialog.type === 'delete') {
        await deleteCollection(dialog.collectionId);
        toast.success('Collection deleted. Your notes were kept.');
        if (selectedId === dialog.collectionId) selectCollection(null);
      } else {
        await moveNote({ noteId: dialog.noteId, collectionId: targetCollectionId || null });
        toast.success(targetCollectionId ? 'Note moved.' : 'Note removed from its collection.');
      }
      setDialog(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDeleteNote = async (note: NoteSummary) => {
    if (!window.confirm(`Delete “${note.title || 'Untitled note'}”? This cannot be undone.`)) return;
    try {
      await deleteNote(note.id);
      toast.success('Note deleted.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const renderNodes = (parent: string | null, depth: number): React.ReactNode => {
    const nodes = (childrenByParent.get(parent) ?? [])
      .filter((collection) => !normalizedQuery || matchingCollectionIds.has(collection.id));
    return nodes.map((collection) => {
      const children = (childrenByParent.get(collection.id) ?? [])
        .filter((child) => !normalizedQuery || matchingCollectionIds.has(child.id));
      const isExpanded = expanded.has(collection.id);
      const isSelected = selectedId === collection.id;
      return (
        <div key={collection.id}>
          <div
            className={cn(
              'group flex items-center gap-1 rounded-md pr-1 text-sm transition-colors hover:bg-accent/50',
              isSelected && 'bg-accent text-accent-foreground',
            )}
            style={{ paddingLeft: `${depth * 14 + 4}px` }}
          >
            {children.length > 0 ? (
              <button
                type="button"
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${collection.name}`}
                className="rounded p-1 text-muted-foreground hover:bg-background/60"
                onClick={() => setExpanded((previous) => {
                  const next = new Set(previous);
                  if (next.has(collection.id)) next.delete(collection.id);
                  else next.add(collection.id);
                  return next;
                })}
              >
                {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            ) : <span className="w-6" />}

            <button
              type="button"
              role="treeitem"
              aria-selected={isSelected}
              aria-expanded={children.length > 0 ? isExpanded : undefined}
              className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left"
              onClick={() => selectCollection(collection.id)}
            >
              {isSelected ? <FolderOpen className="h-4 w-4 shrink-0" /> : <Folder className="h-4 w-4 shrink-0 text-muted-foreground" />}
              <span className="truncate font-medium">{collection.name}</span>
              <Badge variant="secondary" className="ml-auto shrink-0 px-1.5 py-0 text-[10px]">
                {collection.totalNoteCount}
              </Badge>
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Actions for ${collection.name}`}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openDialog({ type: 'create', parentId: collection.id })}>
                  <FolderPlus className="mr-2 h-4 w-4" />New subcollection
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openDialog({ type: 'rename', collectionId: collection.id })}>
                  <Pencil className="mr-2 h-4 w-4" />Rename
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openDialog({ type: 'move-collection', collectionId: collection.id })}>
                  <ArrowLeft className="mr-2 h-4 w-4" />Move collection
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onSelect={() => openDialog({ type: 'delete', collectionId: collection.id })}>
                  <Trash2 className="mr-2 h-4 w-4" />Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {isExpanded && renderNodes(collection.id, depth + 1)}
        </div>
      );
    });
  };

  const notes = activeNotes.data?.content ?? [];
  const invalidParents = dialog?.type === 'move-collection' ? descendantsOf(dialog.collectionId) : new Set<string>();
  const parentOptions = [
    { value: '', label: 'Root level' },
    ...collections
      .filter((collection) => !invalidParents.has(collection.id) && collection.id !== (dialog?.type === 'move-collection' ? dialog.collectionId : ''))
      .map((collection) => ({ value: collection.id, label: breadcrumbLabel(collection.id, byId) })),
  ];
  const noteTargetOptions = [
    { value: '', label: 'Unorganized notes' },
    ...collections.map((collection) => ({ value: collection.id, label: breadcrumbLabel(collection.id, byId) })),
  ];
  const pending = isCreating || isRenaming || isMovingCollection || isDeletingCollection || isMovingNote || isCreatingNote;

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <Card className="h-fit lg:sticky lg:top-4">
        <CardHeaderCompact>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Collections</h3>
            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="New root collection"
                    onClick={() => openDialog({ type: 'create', parentId: null })}>
              <FolderPlus className="h-4 w-4" />
            </Button>
          </div>
        </CardHeaderCompact>
        <div className="max-h-[60vh] overflow-y-auto px-2 pb-3 scrollbar-thin" role="tree" aria-label="Note collections">
          {collectionsLoading ? (
            <div className="space-y-2 p-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-5/6" /></div>
          ) : collectionsError ? (
            <div className="p-2 text-sm text-muted-foreground">Couldn’t load collections.</div>
          ) : (
            <>
              <button
                type="button"
                role="treeitem"
                aria-selected={!selectedId}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent/50',
                  !selectedId && 'bg-accent text-accent-foreground',
                )}
                onClick={() => selectCollection(null)}
              >
                <StickyNote className="h-4 w-4 shrink-0" />
                <span className="truncate font-medium">Unorganized Notes</span>
                <Badge variant="secondary" className="ml-auto px-1.5 py-0 text-[10px]">
                  {unorganizedNotes.data?.totalElements ?? 0}
                </Badge>
              </button>
              {collections.length === 0 && (
                <p className="px-2 py-4 text-sm text-muted-foreground">No collections yet. Create one to get started.</p>
              )}
              {collections.length > 0 && normalizedQuery && matchingCollectionIds.size === 0 && (
                <p className="px-2 py-4 text-sm text-muted-foreground">No collections match “{q.trim()}”.</p>
              )}
              {renderNodes(null, 0)}
            </>
          )}
        </div>
      </Card>

      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              <button type="button" className="hover:text-foreground" onClick={() => selectCollection(null)}>Collections</button>
              {breadcrumbs.map((crumb) => (
                <span key={crumb.id} className="flex items-center gap-1">
                  <ChevronRight className="h-3 w-3" />
                  <button type="button" className="hover:text-foreground" onClick={() => selectCollection(crumb.id)}>{crumb.name}</button>
                </span>
              ))}
              {normalizedQuery
                ? <><ChevronRight className="h-3 w-3" /><span>Search results</span></>
                : !selected && <><ChevronRight className="h-3 w-3" /><span>Unorganized Notes</span></>}
            </div>
            <h3 className="truncate text-xl font-semibold">
              {normalizedQuery ? 'Search results' : selected?.name ?? 'Unorganized Notes'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {normalizedQuery
                ? `Matching notes across all collections for “${q.trim()}”.`
                : selected
                  ? `${selected.noteCount} direct ${selected.noteCount === 1 ? 'note' : 'notes'} · ${selected.totalNoteCount} including subcollections`
                  : 'Notes that do not belong to a collection.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected && (
              <Button variant="outline" size="sm" onClick={() => selectCollection(selected.parentId ?? null)}>
                <ArrowLeft className="mr-2 h-4 w-4" />Back
              </Button>
            )}
            {selected && (
              <Button variant="outline" size="sm" onClick={() => openDialog({ type: 'create', parentId: selected.id })}>
                <FolderPlus className="mr-2 h-4 w-4" />Subcollection
              </Button>
            )}
            <Button size="sm" onClick={() => void startCreatingNote(selectedId)} disabled={isCreatingNote}>
              <Plus className="mr-2 h-4 w-4" />New note
            </Button>
          </div>
        </div>

        {activeNotes.isLoading ? (
          <div className="space-y-2">{[0, 1].map((key) => <Skeleton key={key} className="h-20 w-full" />)}</div>
        ) : activeNotes.isError ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="Couldn’t load these notes"
            description="Your notes are safe. Try again."
            action={<Button onClick={() => void activeNotes.refetch()}>Retry</Button>}
          />
        ) : notes.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title={q ? 'No matching notes' : 'No notes here yet'}
            description={q ? 'Try another search.' : 'Create a note, or move an existing note into this collection.'}
          />
        ) : (
          <div className="space-y-2">
            {notes.map((note) => (
              <div key={note.id} className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <NoteCard note={note} collectionId={note.collectionId ?? selectedId} collectionsView />
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label={`Actions for ${note.title}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => openDialog({ type: 'move-note', noteId: note.id, collectionId: note.collectionId ?? null })}>
                      <Folder className="mr-2 h-4 w-4" />Move to collection
                    </DropdownMenuItem>
                    {note.collectionId && (
                      <DropdownMenuItem onSelect={() => void moveNote({ noteId: note.id, collectionId: null }).then(() => toast.success('Note removed from its collection.')).catch((error) => toast.error(getErrorMessage(error)))}>
                        <Unlink className="mr-2 h-4 w-4" />Remove from collection
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onSelect={() => void handleDeleteNote(note)}>
                      <Trash2 className="mr-2 h-4 w-4" />Delete note
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) setDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog?.type === 'create' && 'New collection'}
              {dialog?.type === 'rename' && 'Rename collection'}
              {dialog?.type === 'move-collection' && 'Move collection'}
              {dialog?.type === 'delete' && 'Delete collection'}
              {dialog?.type === 'move-note' && 'Move note'}
            </DialogTitle>
            <DialogDescription>
              {dialog?.type === 'delete'
                ? 'Notes in this collection will become unorganized. Subcollections move up one level. No notes are deleted.'
                : dialog?.type === 'move-note'
                  ? 'The note keeps its content and playlist/video source.'
                  : 'Organize your notes your way.'}
            </DialogDescription>
          </DialogHeader>

          {dialog && (dialog.type === 'create' || dialog.type === 'rename') && (
            <div className="space-y-2">
              <Label htmlFor="collection-name">Name</Label>
              <Input id="collection-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Core Java" />
              {dialog.type === 'create' && (
                <>
                  <Label htmlFor="collection-parent">Parent</Label>
                  <Select id="collection-parent" value={parentId} options={parentOptions} onChange={(event) => setParentId(event.target.value)} />
                </>
              )}
            </div>
          )}

          {dialog?.type === 'move-collection' && (
            <div className="space-y-2">
              <Label htmlFor="move-parent">Destination</Label>
              <Select id="move-parent" value={parentId} options={parentOptions} onChange={(event) => setParentId(event.target.value)} />
            </div>
          )}

          {dialog?.type === 'move-note' && (
            <div className="space-y-2">
              <Label htmlFor="note-target">Collection</Label>
              <Select id="note-target" value={targetCollectionId} options={noteTargetOptions} onChange={(event) => setTargetCollectionId(event.target.value)} />
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              variant={dialog?.type === 'delete' ? 'destructive' : 'default'}
              onClick={() => void submitDialog()}
              disabled={pending || ((dialog?.type === 'create' || dialog?.type === 'rename') && !name.trim())}
            >
              {dialog?.type === 'delete' ? 'Delete collection' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CardHeaderCompact({ children }: { children: React.ReactNode }) {
  return <div className="border-b px-3 py-3">{children}</div>;
}

function breadcrumbLabel(id: string, byId: Map<string, NoteCollection>): string {
  const labels: string[] = [];
  let current = byId.get(id);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    labels.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return labels.join(' / ');
}
