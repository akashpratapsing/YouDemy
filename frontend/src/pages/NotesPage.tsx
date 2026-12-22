import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { CollectionExplorer } from '@/components/notes/CollectionExplorer';
import { Input } from '@/components/ui/input';

export function NotesPage() {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Notes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize your notes into collections.
          </p>
        </div>
      </section>

      <div className="flex justify-end">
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
      </div>

      <CollectionExplorer q={query} />
    </div>
  );
}
