import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Highlighter,
  Italic,
  Link2,
  Palette,
  Strikethrough,
  Underline,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const TEXT_COLORS = [
  { label: 'Default', value: '' },
  { label: 'Slate', value: '#64748b' },
  { label: 'Blue', value: '#2563eb' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Amber', value: '#d97706' },
  { label: 'Rose', value: '#e11d48' },
] as const;

export function EditorBubbleMenu({
  editor,
  onEditLink,
}: {
  editor: Editor;
  onEditLink: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState({ top: 48, left: 48 });

  useEffect(() => {
    const sync = () => {
      const { selection } = editor.state;
      const shouldShow =
        !selection.empty &&
        !editor.isActive('codeBlock') &&
        !editor.isActive('image');
      setVisible(shouldShow);
      if (!shouldShow) return;
      try {
        const coords = editor.view.coordsAtPos(selection.from);
        const mainToolbar = document.querySelector('[aria-label="Editor toolbar"]');
        const minTop = mainToolbar ? mainToolbar.getBoundingClientRect().bottom + 8 : 12;
        const aboveTop = coords.top - 48;
        const top = aboveTop >= minTop
          ? aboveTop
          : Math.min(window.innerHeight - 80, coords.bottom + 8);
        setPosition({
          top: Math.max(12, top),
          left: Math.min(window.innerWidth - 480, Math.max(16, coords.left)),
        });
      } catch {
        // jsdom does not compute real layout rects.
      }
    };

    const handleBlur = () => setVisible(false);
    editor.on('selectionUpdate', sync);
    editor.on('transaction', sync);
    editor.on('blur', handleBlur);
    return () => {
      editor.off('selectionUpdate', sync);
      editor.off('transaction', sync);
      editor.off('blur', handleBlur);
    };
  }, [editor]);

  if (!visible) return null;

  const btn = (active: boolean) =>
    cn('h-7 w-7 rounded', active && 'bg-accent text-accent-foreground');

  return (
    <div
      role="toolbar"
      aria-label="Text selection formatting"
      style={{ top: position.top, left: position.left }}
      onMouseDown={(event) => event.preventDefault()}
      className="fixed z-40 flex flex-wrap items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('bold'))}
        onClick={() => editor.chain().focus().toggleBold().run()}
        aria-label="Selection bold"
        title="Bold (Ctrl+B)"
      >
        <Bold className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('italic'))}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        aria-label="Selection italic"
        title="Italic (Ctrl+I)"
      >
        <Italic className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('underline'))}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        aria-label="Selection underline"
        title="Underline (Ctrl+U)"
      >
        <Underline className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('strike'))}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        aria-label="Selection strikethrough"
        title="Strikethrough (Ctrl+Shift+X)"
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('code'))}
        onClick={() => editor.chain().focus().toggleCode().run()}
        aria-label="Selection inline code"
        title="Inline code"
      >
        <Code className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('highlight'))}
        onClick={() => editor.chain().focus().toggleHighlight().run()}
        aria-label="Selection highlight"
        title="Highlight"
      >
        <Highlighter className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive('link'))}
        onClick={onEditLink}
        aria-label="Selection link"
        title="Link (Ctrl+K)"
      >
        <Link2 className="h-3.5 w-3.5" />
      </Button>

      <span className="mx-0.5 h-4 w-px bg-border" />

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive({ textAlign: 'left' }))}
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
        aria-label="Align left"
        title="Align left"
      >
        <AlignLeft className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive({ textAlign: 'center' }))}
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
        aria-label="Align center"
        title="Align center"
      >
        <AlignCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={btn(editor.isActive({ textAlign: 'right' }))}
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
        aria-label="Align right"
        title="Align right"
      >
        <AlignRight className="h-3.5 w-3.5" />
      </Button>

      <span className="mx-0.5 h-4 w-px bg-border" />

      <div className="flex items-center gap-1 px-1" aria-label="Text color">
        <Palette className="h-3.5 w-3.5 text-muted-foreground" />
        {TEXT_COLORS.map((color) => (
          <button
            key={color.label}
            type="button"
            aria-label={`Text color ${color.label}`}
            title={`Text color: ${color.label}`}
            onClick={() => {
              if (!color.value) {
                editor.chain().focus().unsetColor().run();
              } else {
                editor.chain().focus().setColor(color.value).run();
              }
            }}
            className="h-3.5 w-3.5 rounded-full border border-border"
            style={{ backgroundColor: color.value || 'hsl(var(--foreground))' }}
          />
        ))}
      </div>
    </div>
  );
}
