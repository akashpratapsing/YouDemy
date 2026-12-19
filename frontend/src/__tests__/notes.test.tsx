import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotesEditor } from '@/components/notes/NotesEditor';
import { SaveStatusIndicator } from '@/components/notes/SaveStatusIndicator';
import { api } from '@/lib/api';
import { envelope, renderApp } from '@/test/utils';

const note = {
  id: null,
  title: '',
  content: '',
  contentFormat: 'JSON',
  version: 0,
  createdAt: null,
  updatedAt: null,
  source: { type: 'VIDEO', playlistId: null, videoId: 'video-1', playlistTitle: null, videoTitle: null, detached: false },
};

const savedDoc = JSON.stringify({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello from my notes' }] }],
});

function mockNoteApi(options: { failSave?: 'network' } = {}) {
  vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(note) } as never);
  const put = vi.spyOn(api, 'put');
  if (options.failSave === 'network') {
    put.mockRejectedValue(new Error('Server unavailable'));
  } else {
    put.mockResolvedValue({
      data: envelope({
        ...note,
        id: 'note-1',
        content: savedDoc,
        version: 1,
        updatedAt: '2026-11-18T10:00:00.000Z',
      }),
    } as never);
  }
  return put;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('notes editor', () => {
  it('autosaves structured content with the current version and reports success', async () => {
    const put = mockNoteApi();
    const { container } = renderApp(<NotesEditor videoId="video-1" />);
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Notes ready')).toBeInTheDocument();
    const editor = container.querySelector('.ProseMirror') as HTMLElement;
    expect(editor).toBeInTheDocument();
    await userEventSetup.click(editor);
    await userEventSetup.keyboard('Hello from my notes');

    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await waitFor(() => {
      expect(put).toHaveBeenCalledWith('/videos/video-1/notes', {
        content: expect.stringContaining('Hello from my notes'),
        version: 0,
      });
    }, { timeout: 3000 });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('surfaces a save failure and retries on demand', async () => {
    const put = mockNoteApi({ failSave: 'network' });
    const { container } = renderApp(<NotesEditor videoId="video-2" />);
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Notes ready')).toBeInTheDocument();
    await userEventSetup.click(container.querySelector('.ProseMirror') as HTMLElement);
    await userEventSetup.keyboard('Retry me');

    expect(await screen.findByText('Save failed', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(put).toHaveBeenCalledTimes(1);
    await userEventSetup.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  });

  it('offers a safe reload action for version conflicts', async () => {
    const onReload = vi.fn();
    renderApp(
      <SaveStatusIndicator status="conflict" lastSaved={null} onReload={onReload} />,
    );
    const userEventSetup = userEvent.setup();

    expect(screen.getByText(/conflict/i)).toBeInTheDocument();
    await userEventSetup.click(screen.getByRole('button', { name: /reload/i }));
    expect(onReload).toHaveBeenCalledOnce();
  });
});
