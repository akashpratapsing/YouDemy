import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import {
  Bold,
  CheckSquare,
  ChevronRightSquare,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { BlockActionsBar } from '@/components/notes/BlockActionsBar';
import { EditorBubbleMenu } from '@/components/notes/EditorBubbleMenu';
import { CalloutExtension } from '@/components/notes/extensions/CalloutExtension';
import { CustomCodeBlockExtension } from '@/components/notes/extensions/codeBlockConfig';
import { CustomImageExtension } from '@/components/notes/extensions/CustomImageExtension';
import { ToggleExtension } from '@/components/notes/extensions/ToggleExtension';
import {
  SlashCommandMenu,
  detectSlashMatch,
  filterSlashCommands,
  type SlashCommandItem,
  type SlashMatch,
} from '@/components/notes/SlashCommandMenu';
import { TableControlsBar } from '@/components/notes/TableControlsBar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { noteContentToEditorInput, serializeNoteContent } from '@/lib/noteContent';
import type { Note } from '@/types/api';

export function RichTextEditor({
  initialContent,
  contentFormat,
  placeholder = "Type '/' for commands, or start writing…",
  ariaLabel = 'Notes editor',
  onChange,
}: {
  initialContent: string;
  contentFormat: Note['contentFormat'] | string;
  placeholder?: string;
  ariaLabel?: string;
  /** Receives structured TipTap JSON as a string. */
  onChange: (content: string) => void;
}) {
  const initialInput = useMemo(
    () => noteContentToEditorInput(initialContent, contentFormat),
    [initialContent, contentFormat],
  );
  const onChangeRef = useRef(onChange);
  const lastAppliedRef = useRef<string | null>(
    typeof initialInput === 'string' ? initialInput : JSON.stringify(initialInput),
  );
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  const [slashMatch, setSlashMatch] = useState<SlashMatch | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashPos, setSlashPos] = useState({ top: 120, left: 40 });

  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');

  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');

  const slashStateRef = useRef<{
    match: SlashMatch | null;
    items: SlashCommandItem[];
    index: number;
  }>({ match: null, items: [], index: 0 });

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const filteredSlashItems = useMemo(
    () => (slashMatch ? filterSlashCommands(slashMatch.query) : []),
    [slashMatch],
  );

  slashStateRef.current = {
    match: slashMatch,
    items: filteredSlashItems,
    index: slashIndex,
  };

  const openImageDialog = useCallback(() => {
    setImageUrl('');
    setImageAlt('');
    setImageDialogOpen(true);
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      LinkExtension.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder }),
      Highlight,
      TextStyle,
      Color,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      CustomCodeBlockExtension,
      CalloutExtension,
      ToggleExtension,
      CustomImageExtension,
    ],
    content: initialInput,
    editorProps: {
      attributes: { 'aria-label': ariaLabel },
      handleKeyDown: (view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          const currentHref = editorRef.current?.getAttributes('link').href as string | undefined;
          setLinkUrl(currentHref ?? 'https://');
          setLinkDialogOpen(true);
          return true;
        }

        const currentSlash = slashStateRef.current;
        if (!currentSlash.match) return false;

        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setSlashIndex((prev) =>
            currentSlash.items.length === 0 ? 0 : (prev + 1) % currentSlash.items.length,
          );
          return true;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setSlashIndex((prev) =>
            currentSlash.items.length === 0
              ? 0
              : (prev - 1 + currentSlash.items.length) % currentSlash.items.length,
          );
          return true;
        }
        if (event.key === 'Enter') {
          const item = currentSlash.items[currentSlash.index];
          if (!item) return false;
          event.preventDefault();
          view.dispatch(view.state.tr.delete(currentSlash.match.from, currentSlash.match.to));
          setSlashMatch(null);
          if (editorRef.current) item.run(editorRef.current, { openImageDialog });
          return true;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          setSlashMatch(null);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: instance }) => {
      const serialized = serializeNoteContent(instance.getJSON());
      lastAppliedRef.current = serialized;
      onChangeRef.current(serialized);
      const nextMatch = detectSlashMatch(instance);
      setSlashMatch(nextMatch);
      setSlashIndex(0);
      if (nextMatch) {
        try {
          const coords = instance.view.coordsAtPos(nextMatch.to);
          setSlashPos({
            top: Math.min(window.innerHeight - 280, Math.max(16, coords.bottom + 6)),
            left: Math.min(window.innerWidth - 300, Math.max(16, coords.left)),
          });
        } catch {
          // jsdom may not compute layout coordinates; keep default position.
        }
      }
    },
    onSelectionUpdate: ({ editor: instance }) => {
      const nextMatch = detectSlashMatch(instance);
      if (!nextMatch) setSlashMatch(null);
    },
  });

  editorRef.current = editor;

  useEffect(() => {
    if (!editor) return;
    const serialized = typeof initialInput === 'string' ? initialInput : JSON.stringify(initialInput);
    if (serialized === lastAppliedRef.current) return;
    editor.commands.setContent(initialInput, false);
    lastAppliedRef.current = serialized;
  }, [editor, initialInput]);

  const executeSlashCommand = (item: SlashCommandItem) => {
    if (!editor || !slashMatch) return;
    editor.chain().focus().deleteRange({ from: slashMatch.from, to: slashMatch.to }).run();
    setSlashMatch(null);
    item.run(editor, { openImageDialog });
  };

  const openLinkDialog = () => {
    if (!editor) return;
    const previous = editor.getAttributes('link').href as string | undefined;
    setLinkUrl(previous ?? 'https://');
    setLinkDialogOpen(true);
  };

  const applyLink = () => {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    }
    setLinkDialogOpen(false);
  };

  const insertImage = () => {
    if (!editor) return;
    const src = imageUrl.trim();
    if (!src) return;
    editor.chain().focus().setImage({ src, alt: imageAlt.trim() || undefined }).run();
    setImageDialogOpen(false);
  };

  const tool = (active: boolean) => cn('h-7 w-7', active && 'bg-accent text-accent-foreground');

  return (
    <div className="space-y-2.5">
      <div
        role="toolbar"
        aria-label="Editor toolbar"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/25 px-2 py-1.5"
      >
        <div className="flex flex-wrap items-center gap-0.5">
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => editor?.chain().focus().undo().run()} aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!editor?.can().undo()}>
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => editor?.chain().focus().redo().run()} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!editor?.can().redo()}>
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <span className="mx-1 h-4 w-px bg-border" />
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('bold')))} onClick={() => editor?.chain().focus().toggleBold().run()} aria-label="Bold" title="Bold (Ctrl+B)">
            <Bold className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('italic')))} onClick={() => editor?.chain().focus().toggleItalic().run()} aria-label="Italic" title="Italic (Ctrl+I)">
            <Italic className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('underline')))} onClick={() => editor?.chain().focus().toggleUnderline().run()} aria-label="Underline" title="Underline (Ctrl+U)">
            <UnderlineIcon className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('strike')))} onClick={() => editor?.chain().focus().toggleStrike().run()} aria-label="Strikethrough" title="Strikethrough (Ctrl+Shift+X)">
            <Strikethrough className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('highlight')))} onClick={() => editor?.chain().focus().toggleHighlight().run()} aria-label="Highlight" title="Highlight">
            <Highlighter className="h-3.5 w-3.5" />
          </Button>
          <span className="mx-1 h-4 w-px bg-border" />
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('heading', { level: 1 })))} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} aria-label="Heading 1" title="Heading 1">
            <Heading1 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('heading', { level: 2 })))} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} aria-label="Heading 2" title="Heading 2">
            <Heading2 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('heading', { level: 3 })))} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} aria-label="Heading 3" title="Heading 3">
            <Heading3 className="h-3.5 w-3.5" />
          </Button>
          <span className="mx-1 h-4 w-px bg-border" />
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('bulletList')))} onClick={() => editor?.chain().focus().toggleBulletList().run()} aria-label="Bullet list" title="Bullet list">
            <List className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('orderedList')))} onClick={() => editor?.chain().focus().toggleOrderedList().run()} aria-label="Numbered list" title="Numbered list">
            <ListOrdered className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('taskList')))} onClick={() => editor?.chain().focus().toggleTaskList().run()} aria-label="Checklist" title="Checklist">
            <CheckSquare className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('blockquote')))} onClick={() => editor?.chain().focus().toggleBlockquote().run()} aria-label="Blockquote" title="Blockquote">
            <Quote className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('codeBlock')))} onClick={() => editor?.chain().focus().toggleCodeBlock().run()} aria-label="Code block" title="Code block">
            <Code2 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('callout')))} onClick={() => editor?.chain().focus().setCallout({ variant: 'info', emoji: '💡' }).run()} aria-label="Insert callout" title="Callout">
            <Lightbulb className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('toggleBlock')))} onClick={() => editor?.chain().focus().insertToggle({ title: 'Toggle section', open: true }).run()} aria-label="Insert toggle" title="Toggle block">
            <ChevronRightSquare className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('table')))} onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} aria-label="Insert table" title="Insert table">
            <TableIcon className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => editor?.chain().focus().setHorizontalRule().run()} aria-label="Insert divider" title="Divider">
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={openImageDialog} aria-label="Insert image" title="Insert image">
            <ImagePlus className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('link')))} onClick={openLinkDialog} aria-label="Insert link" title="Insert link (Ctrl+K)">
            <Link2 className="h-3.5 w-3.5" />
          </Button>
        </div>

        {editor ? <BlockActionsBar editor={editor} /> : null}
      </div>

      {editor ? <TableControlsBar editor={editor} /> : null}

      <div className="rounded-xl border border-border/70 bg-background shadow-sm transition-shadow focus-within:border-ring/50 focus-within:ring-2 focus-within:ring-ring/20">
        {editor ? <EditorBubbleMenu editor={editor} onEditLink={openLinkDialog} /> : null}
        <EditorContent editor={editor} className="tiptap-wrapper" />
      </div>

      {slashMatch ? (
        <SlashCommandMenu
          items={filteredSlashItems}
          selectedIndex={slashIndex}
          position={slashPos}
          onSelect={executeSlashCommand}
        />
      ) : null}

      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert link</DialogTitle>
            <DialogDescription>Add or update the hyperlink URL for the selected text.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyLink();
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="note-link-url">URL</Label>
              <Input
                id="note-link-url"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https://example.com"
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLinkDialogOpen(false)}>Cancel</Button>
              <Button type="submit">Apply</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert image</DialogTitle>
            <DialogDescription>Provide an image URL and optional alternative text.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              insertImage();
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="note-image-url">Image URL</Label>
              <Input
                id="note-image-url"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder="https://example.com/diagram.png"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note-image-alt">Alt text</Label>
              <Input
                id="note-image-alt"
                value={imageAlt}
                onChange={(event) => setImageAlt(event.target.value)}
                placeholder="Diagram description"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setImageDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!imageUrl.trim()}>Insert</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
