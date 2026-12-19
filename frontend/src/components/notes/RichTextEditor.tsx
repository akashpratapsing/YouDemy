import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Code2,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { noteContentToEditorInput, serializeNoteContent } from '@/lib/noteContent';
import type { Note } from '@/types/api';

export function RichTextEditor({
  initialContent,
  contentFormat,
  placeholder = 'Write your notes…',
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
  const onChangeRef = useRef(onChange);
  const lastAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      LinkExtension.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder }),
    ],
    content: noteContentToEditorInput(initialContent, contentFormat),
    editorProps: { attributes: { 'aria-label': ariaLabel } },
    onUpdate: ({ editor: instance }) => {
      onChangeRef.current(serializeNoteContent(instance.getJSON()));
    },
  });

  useEffect(() => {
    if (!editor) return;
    const next = noteContentToEditorInput(initialContent, contentFormat);
    const serialized = typeof next === 'string' ? next : JSON.stringify(next);
    if (serialized === lastAppliedRef.current) return;
    editor.commands.setContent(next, false);
    lastAppliedRef.current = serialized;
  }, [editor, initialContent, contentFormat]);

  const addLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes('link').href as string | undefined;
    const href = window.prompt('Link URL', previous ?? 'https://');
    if (href === null) return;
    if (href.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run();
  };

  const tool = (active: boolean) => cn('h-8 w-8', active && 'bg-accent text-accent-foreground');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1.5">
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('bold')))} onClick={() => editor?.chain().focus().toggleBold().run()} aria-label="Bold" title="Bold">
          <Bold className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('italic')))} onClick={() => editor?.chain().focus().toggleItalic().run()} aria-label="Italic" title="Italic">
          <Italic className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('underline')))} onClick={() => editor?.chain().focus().toggleUnderline().run()} aria-label="Underline" title="Underline">
          <UnderlineIcon className="h-4 w-4" />
        </Button>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('heading', { level: 2 })))} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} aria-label="Heading" title="Heading">
          <Heading2 className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('bulletList')))} onClick={() => editor?.chain().focus().toggleBulletList().run()} aria-label="Bullet list" title="Bullet list">
          <List className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('orderedList')))} onClick={() => editor?.chain().focus().toggleOrderedList().run()} aria-label="Numbered list" title="Numbered list">
          <ListOrdered className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('codeBlock')))} onClick={() => editor?.chain().focus().toggleCodeBlock().run()} aria-label="Code block" title="Code block">
          <Code2 className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={tool(Boolean(editor?.isActive('link')))} onClick={addLink} aria-label="Insert link" title="Insert link">
          <Link2 className="h-4 w-4" />
        </Button>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => editor?.chain().focus().undo().run()} aria-label="Undo" title="Undo" disabled={!editor?.can().undo()}>
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => editor?.chain().focus().redo().run()} aria-label="Redo" title="Redo" disabled={!editor?.can().redo()}>
          <Redo2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="rounded-lg border bg-background focus-within:ring-2 focus-within:ring-ring/30">
        <EditorContent editor={editor} className="tiptap-wrapper" />
      </div>
    </div>
  );
}
