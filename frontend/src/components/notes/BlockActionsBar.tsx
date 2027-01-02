import { TextSelection, type Transaction } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/react';
import { ArrowDown, ArrowUp, Copy, GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface TopBlockInfo {
  index: number;
  pos: number;
  nodeSize: number;
  typeName: string;
}

function selectNear(tr: Transaction, pos: number): Transaction {
  const clamped = Math.max(0, Math.min(pos, tr.doc.content.size));
  return tr.setSelection(TextSelection.near(tr.doc.resolve(clamped)));
}

function getActiveTopBlock(editor: Editor): TopBlockInfo | null {
  const { $from } = editor.state.selection;
  if ($from.depth < 1) return null;
  const index = $from.index(0);
  const pos = $from.before(1);
  const node = editor.state.doc.child(index);
  return { index, pos, nodeSize: node.nodeSize, typeName: node.type.name };
}

export function BlockActionsBar({ editor }: { editor: Editor }) {
  const active = getActiveTopBlock(editor);
  const totalBlocks = editor.state.doc.childCount;
  if (!active) return null;

  const moveBlock = (direction: -1 | 1) => {
    const targetIndex = active.index + direction;
    if (targetIndex < 0 || targetIndex >= totalBlocks) return;

    const { doc, tr } = editor.state;
    const movingNode = doc.child(active.index);
    const targetNode = doc.child(targetIndex);

    if (direction === -1) {
      const targetPos = active.pos - targetNode.nodeSize;
      tr.delete(active.pos, active.pos + active.nodeSize);
      tr.insert(targetPos, movingNode);
      selectNear(tr, targetPos + 1);
    } else {
      const movedPos = active.pos + targetNode.nodeSize;
      const afterTarget = active.pos + active.nodeSize + targetNode.nodeSize;
      tr.insert(afterTarget, movingNode);
      tr.delete(active.pos, active.pos + active.nodeSize);
      selectNear(tr, movedPos + 1);
    }
    editor.view.dispatch(tr.scrollIntoView());
    editor.commands.focus();
  };

  const duplicateBlock = () => {
    const { doc, tr } = editor.state;
    const node = doc.child(active.index);
    const insertPos = active.pos + active.nodeSize;
    tr.insert(insertPos, node.copy(node.content));
    selectNear(tr, insertPos + 1);
    editor.view.dispatch(tr.scrollIntoView());
    editor.commands.focus();
  };

  const deleteBlock = () => {
    const { tr } = editor.state;
    tr.delete(active.pos, active.pos + active.nodeSize);
    selectNear(tr, active.pos);
    editor.view.dispatch(tr.scrollIntoView());
    editor.commands.focus();
  };

  return (
    <div className="flex items-center gap-0.5">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        disabled={active.index === 0}
        onClick={() => moveBlock(-1)}
        aria-label="Move block up"
        title="Move block up"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        disabled={active.index >= totalBlocks - 1}
        onClick={() => moveBlock(1)}
        aria-label="Move block down"
        title="Move block down"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="Block actions"
            title="Block actions (turn into, duplicate, delete)"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="text-xs">Turn into</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => editor.chain().focus().setParagraph().run()}>
            Paragraph
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
            Heading 1
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
            Heading 2
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
            Heading 3
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleBulletList().run()}>
            Bulleted list
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleOrderedList().run()}>
            Numbered list
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleTaskList().run()}>
            Checklist
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleBlockquote().run()}>
            Blockquote
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().toggleCodeBlock().run()}>
            Code block
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editor.chain().focus().setCallout({ variant: 'info', emoji: '💡' }).run()}>
            Callout
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={duplicateBlock}>
            <Copy className="mr-2 h-3.5 w-3.5" />Duplicate block
          </DropdownMenuItem>
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={deleteBlock}>
            <Trash2 className="mr-2 h-3.5 w-3.5" />Delete block
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
