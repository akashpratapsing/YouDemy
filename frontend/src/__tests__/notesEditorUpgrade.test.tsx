import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RichTextEditor } from '@/components/notes/RichTextEditor';
import { isBlankNoteContent, noteContentToEditorInput } from '@/lib/noteContent';
import { renderApp } from '@/test/utils';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Notion-inspired Notes editor upgrade', () => {
  it('loads legacy HTML notes and preserves backward compatibility on edit', async () => {
    const onChange = vi.fn();
    const { container } = renderApp(
      <RichTextEditor
        initialContent="<p>Legacy <strong>HTML</strong> note</p>"
        contentFormat="HTML"
        onChange={onChange}
      />,
    );

    const prose = container.querySelector('.ProseMirror') as HTMLElement;
    expect(prose).toHaveTextContent('Legacy HTML note');
    const user = userEvent.setup();
    await user.click(prose);
    await user.keyboard(' updated');

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const lastJson = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string);
    expect(lastJson.type).toBe('doc');
    expect(JSON.stringify(lastJson)).toContain('updated');
  });

  it('supports slash-command filtering, keyboard navigation, and suppresses inside code blocks', async () => {
    const onChange = vi.fn();
    const { container } = renderApp(
      <RichTextEditor
        initialContent=""
        contentFormat="JSON"
        onChange={onChange}
      />,
    );

    const prose = container.querySelector('.ProseMirror') as HTMLElement;
    const user = userEvent.setup();
    await user.click(prose);
    await user.keyboard('/call');

    const listbox = await screen.findByRole('listbox', { name: 'Slash commands' });
    expect(listbox).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /callout/i })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('listbox', { name: 'Slash commands' })).not.toBeInTheDocument());
    expect(container.querySelector('[data-type="callout"]')).toBeInTheDocument();

    // Slash commands must not trigger inside a code block.
    await user.click(screen.getByRole('button', { name: 'Code block' }));
    await user.keyboard('/heading');
    expect(screen.queryByRole('listbox', { name: 'Slash commands' })).not.toBeInTheDocument();
  });

  it('inserts and toggles checklists, callouts, and collapsible toggle blocks', async () => {
    const onChange = vi.fn();
    const { container } = renderApp(
      <RichTextEditor
        initialContent=""
        contentFormat="JSON"
        onChange={onChange}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Checklist' }));
    await user.keyboard('Review lectures');

    const checkbox = container.querySelector('ul[data-type="taskList"] input[type="checkbox"]') as HTMLInputElement;
    expect(checkbox).toBeInTheDocument();
    await user.click(checkbox);
    expect(checkbox.checked).toBe(true);

    // Insert callout and switch variant.
    await user.click(screen.getByRole('button', { name: 'Insert callout' }));
    const variantSelect = await screen.findByLabelText('Callout variant');
    await user.selectOptions(variantSelect, 'warning');
    expect(container.querySelector('[data-type="callout"]')).toHaveAttribute('data-variant', 'warning');

    // Insert toggle block, edit title, and collapse/expand.
    await user.click(screen.getByRole('button', { name: 'Insert toggle' }));
    const titleInput = await screen.findByLabelText('Toggle title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Deep Dive Notes');
    expect(titleInput).toHaveValue('Deep Dive Notes');

    await user.click(screen.getByRole('button', { name: 'Collapse toggle' }));
    expect(screen.getByRole('button', { name: 'Expand toggle' })).toHaveAttribute('aria-expanded', 'false');

    const latestJson = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string);
    expect(JSON.stringify(latestJson)).toContain('Deep Dive Notes');
    expect(JSON.stringify(latestJson)).toContain('warning');
  });

  it('supports code block language selection, copy to clipboard, and table operations', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    const onChange = vi.fn();
    const { container } = renderApp(
      <RichTextEditor
        initialContent=""
        contentFormat="JSON"
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Code block' }));
    await user.keyboard('SELECT 1;');

    const langSelect = await screen.findByLabelText('Code language');
    await user.selectOptions(langSelect, 'sql');
    expect(langSelect).toHaveValue('sql');

    await user.click(screen.getByRole('button', { name: 'Copy code' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('SELECT 1;'));
    expect(await screen.findByText('Copied')).toBeInTheDocument();

    // Insert table and add a row.
    await user.click(screen.getByRole('button', { name: 'Insert table' }));
    expect(await screen.findByRole('toolbar', { name: 'Table controls' })).toBeInTheDocument();
    const initialRows = container.querySelectorAll('table tr').length;
    expect(initialRows).toBe(3);

    await user.click(screen.getByRole('button', { name: '+ Row' }));
    expect(container.querySelectorAll('table tr').length).toBe(4);
  });

  it('inserts images via dialog, updates width/alignment, and handles broken image URLs', async () => {
    const onChange = vi.fn();
    renderApp(
      <RichTextEditor
        initialContent=""
        contentFormat="JSON"
        onChange={onChange}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Insert image' }));
    await user.type(screen.getByLabelText('Image URL'), 'https://example.com/chart.png');
    await user.type(screen.getByLabelText('Alt text'), 'Architecture chart');
    await user.click(screen.getByRole('button', { name: 'Insert' }));

    const img = await screen.findByAltText('Architecture chart');
    expect(img).toHaveAttribute('src', 'https://example.com/chart.png');

    await user.click(screen.getByRole('button', { name: 'Image width md' }));
    await user.click(screen.getByRole('button', { name: 'Align image left' }));

    const serialized = onChange.mock.calls.at(-1)?.[0] as string;
    expect(serialized).toContain('"width":"md"');
    expect(serialized).toContain('"align":"left"');

    // Simulate failed image load -> graceful fallback.
    fireEvent.error(img);
    expect(await screen.findByText('Image could not be loaded')).toBeInTheDocument();
  });

  it('supports rich-text formatting, block duplication, and blank-check helpers', async () => {
    const onChange = vi.fn();
    const { container } = renderApp(
      <RichTextEditor
        initialContent=""
        contentFormat="JSON"
        onChange={onChange}
      />,
    );

    const prose = container.querySelector('.ProseMirror') as HTMLElement;
    const user = userEvent.setup();
    await user.click(prose);
    await user.click(screen.getByRole('button', { name: 'Bold' }));
    await user.keyboard('Important');

    expect(container.querySelector('strong')).toHaveTextContent('Important');

    // Duplicate the current paragraph block.
    await user.click(screen.getByRole('button', { name: 'Block actions' }));
    await user.click(screen.getByRole('menuitem', { name: /duplicate block/i }));
    expect(container.querySelectorAll('.ProseMirror > p').length).toBe(2);

    const toggleOnlyDoc = JSON.stringify({
      type: 'doc',
      content: [{ type: 'toggleBlock', attrs: { title: 'Section A', open: false }, content: [{ type: 'paragraph' }] }],
    });
    expect(isBlankNoteContent(toggleOnlyDoc, 'JSON')).toBe(false);
    expect(noteContentToEditorInput(toggleOnlyDoc, 'JSON')).toEqual(JSON.parse(toggleOnlyDoc));
  });

  it('keeps selection on the moved block so move-down remains available', async () => {
    const onChange = vi.fn();
    const { container } = renderApp(
      <RichTextEditor initialContent="" contentFormat="JSON" onChange={onChange} />,
    );
    const user = userEvent.setup();
    const prose = container.querySelector('.ProseMirror') as HTMLElement;
    await user.click(prose);
    await user.keyboard('Block A{Enter}Block B');

    expect(Array.from(container.querySelectorAll('.ProseMirror > p')).map((p) => p.textContent)).toEqual([
      'Block A', 'Block B',
    ]);
    await user.click(screen.getByRole('button', { name: 'Move block up' }));
    expect(Array.from(container.querySelectorAll('.ProseMirror > p')).map((p) => p.textContent)).toEqual([
      'Block B', 'Block A',
    ]);
    expect(screen.getByRole('button', { name: 'Move block down' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Move block down' }));
    expect(Array.from(container.querySelectorAll('.ProseMirror > p')).map((p) => p.textContent)).toEqual([
      'Block A', 'Block B',
    ]);
  });
});
