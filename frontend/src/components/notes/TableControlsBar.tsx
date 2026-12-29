import type { Editor } from '@tiptap/react';
import { Columns2, Rows2, TableProperties, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function TableControlsBar({ editor }: { editor: Editor }) {
  if (!editor.isActive('table')) return null;

  return (
    <div
      role="toolbar"
      aria-label="Table controls"
      className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 px-2 py-1 text-xs"
    >
      <span className="mr-1 inline-flex items-center gap-1 font-medium text-muted-foreground">
        <TableProperties className="h-3.5 w-3.5" />Table
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => editor.chain().focus().addRowAfter().run()}
      >
        <Rows2 className="mr-1 h-3.5 w-3.5" />+ Row
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => editor.chain().focus().deleteRow().run()}
      >
        − Row
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => editor.chain().focus().addColumnAfter().run()}
      >
        <Columns2 className="mr-1 h-3.5 w-3.5" />+ Col
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => editor.chain().focus().deleteColumn().run()}
      >
        − Col
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => editor.chain().focus().toggleHeaderRow().run()}
      >
        Header row
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-destructive hover:text-destructive"
        onClick={() => editor.chain().focus().deleteTable().run()}
      >
        <Trash2 className="mr-1 h-3.5 w-3.5" />Delete table
      </Button>
    </div>
  );
}
