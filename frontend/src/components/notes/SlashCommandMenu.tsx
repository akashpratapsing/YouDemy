import type { Editor } from '@tiptap/react';
import {
  CheckSquare,
  ChevronRightSquare,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Lightbulb,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Table,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  run: (editor: Editor, helpers: { openImageDialog: () => void }) => void;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'paragraph',
    label: 'Paragraph',
    description: 'Plain body text',
    keywords: ['text', 'p', 'paragraph', 'normal'],
    icon: Pilcrow,
    run: (editor) => editor.chain().focus().setParagraph().run(),
  },
  {
    id: 'heading1',
    label: 'Heading 1',
    description: 'Large section heading',
    keywords: ['h1', 'heading1', 'title'],
    icon: Heading1,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'heading2',
    label: 'Heading 2',
    description: 'Medium section heading',
    keywords: ['h2', 'heading2', 'subtitle'],
    icon: Heading2,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'heading3',
    label: 'Heading 3',
    description: 'Small section heading',
    keywords: ['h3', 'heading3'],
    icon: Heading3,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'bulletList',
    label: 'Bulleted list',
    description: 'Unordered list items',
    keywords: ['ul', 'bullet', 'list'],
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'orderedList',
    label: 'Numbered list',
    description: 'Ordered list items',
    keywords: ['ol', 'numbered', 'ordered', 'list'],
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'taskList',
    label: 'Checklist',
    description: 'Interactive to-do checkboxes',
    keywords: ['todo', 'task', 'checklist', 'checkbox'],
    icon: CheckSquare,
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'blockquote',
    label: 'Blockquote',
    description: 'Highlight a quote or excerpt',
    keywords: ['quote', 'blockquote'],
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'codeBlock',
    label: 'Code block',
    description: 'Syntax-highlighted code snippet',
    keywords: ['code', 'snippet', 'pre'],
    icon: Code2,
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'callout',
    label: 'Callout',
    description: 'Highlighted info, warning, or tip box',
    keywords: ['callout', 'info', 'note', 'warning'],
    icon: Lightbulb,
    run: (editor) => editor.chain().focus().setCallout({ variant: 'info', emoji: '💡' }).run(),
  },
  {
    id: 'divider',
    label: 'Divider',
    description: 'Horizontal rule separator',
    keywords: ['hr', 'divider', 'line', 'separator'],
    icon: Minus,
    run: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'table',
    label: 'Table',
    description: 'Editable 3×3 table with header',
    keywords: ['table', 'grid'],
    icon: Table,
    run: (editor) =>
      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: 'toggle',
    label: 'Toggle block',
    description: 'Collapsible section with nested content',
    keywords: ['toggle', 'collapse', 'accordion', 'details'],
    icon: ChevronRightSquare,
    run: (editor) => editor.chain().focus().insertToggle({ title: 'Toggle section', open: true }).run(),
  },
  {
    id: 'image',
    label: 'Image',
    description: 'Insert an image from URL',
    keywords: ['image', 'img', 'photo', 'picture'],
    icon: ImagePlus,
    run: (_editor, helpers) => helpers.openImageDialog(),
  },
];

export interface SlashMatch {
  query: string;
  from: number;
  to: number;
}

/**
 * Detects an active `/query` at the cursor when not inside a code block.
 */
export function detectSlashMatch(editor: Editor): SlashMatch | null {
  if (editor.isActive('codeBlock')) return null;
  const { selection } = editor.state;
  if (!selection.empty) return null;

  const { $from } = selection;
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
  const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
  if (!match) return null;

  const query = match[1] ?? '';
  const slashOffset = textBefore.lastIndexOf('/');
  const blockStart = $from.pos - $from.parentOffset;
  return {
    query,
    from: blockStart + slashOffset,
    to: $from.pos,
  };
}

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (item) =>
      item.label.toLowerCase().includes(normalized) ||
      item.keywords.some((kw) => kw.includes(normalized)),
  );
}

export function SlashCommandMenu({
  items,
  selectedIndex,
  position,
  onSelect,
}: {
  items: SlashCommandItem[];
  selectedIndex: number;
  position: { top: number; left: number };
  onSelect: (item: SlashCommandItem) => void;
}) {
  return (
    <div
      role="listbox"
      aria-label="Slash commands"
      style={{ top: position.top, left: position.left }}
      className="fixed z-50 max-h-72 w-72 overflow-y-auto rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-xl"
    >
      {items.length === 0 ? (
        <p className="px-2.5 py-2 text-xs text-muted-foreground">No matching blocks</p>
      ) : (
        items.map((item, index) => {
          const Icon = item.icon;
          const active = index === selectedIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={active}
              onMouseDown={(event) => {
                event.preventDefault();
                onSelect(item);
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
              )}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border bg-background">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.label}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {item.description}
                </span>
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
