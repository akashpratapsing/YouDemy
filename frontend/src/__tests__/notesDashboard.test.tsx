import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NoteEditorPage } from '@/pages/NoteEditorPage';
import { NotesPage } from '@/pages/NotesPage';
import { api } from '@/lib/api';
import { envelope, renderRoute } from '@/test/utils';

const sourceVideo = {
  type: 'VIDEO',
  playlistId: 'playlist-1',
  videoId: 'video-1',
  playlistTitle: 'Learn Java',
  videoTitle: 'Intro to Java',
  detached: false,
};

const sourcePlaylist = {
  type: 'PLAYLIST',
  playlistId: 'playlist-1',
  videoId: null,
  playlistTitle: 'Java Complete Course',
  videoTitle: null,
  detached: false,
};

const sourceStandalone = {
  type: 'STANDALONE',
  playlistId: null,
  videoId: null,
  playlistTitle: null,
  videoTitle: null,
  detached: false,
};

const playlistNoteDetail = {
  id: 'note-3',
  title: 'Course outline',
  content: JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Week one' }] }],
  }),
  contentFormat: 'JSON',
  version: 2,
  createdAt: '2026-11-03T10:00:00.000Z',
  updatedAt: '2026-11-19T10:00:00.000Z',
  source: sourcePlaylist,
};

const noteDetail = {
  id: 'note-1',
  title: 'Java basics',
  content: JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Remember constructors' }] }],
  }),
  contentFormat: 'JSON',
  version: 3,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-18T10:00:00.000Z',
  source: sourceVideo,
};

const collections = [
  {
    id: 'java-collection',
    parentId: null,
    name: 'Java',
    noteCount: 2,
    totalNoteCount: 2,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
];

function noteSummary(id: string, title: string, source: typeof sourceVideo | typeof sourcePlaylist | typeof sourceStandalone, collectionId: string | null = null) {
  return {
    id,
    title,
    preview: `Preview of ${title}`,
    contentFormat: 'JSON',
    version: 1,
    position: null,
    collectionId,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-19T10:00:00.000Z',
    source,
  };
}

function paged(content: ReturnType<typeof noteSummary>[]) {
  return { content, page: 0, size: 50, totalElements: content.length, totalPages: 1 };
}

const collectionNoteSummaries = [
  noteSummary('note-3', 'Course outline', sourcePlaylist, 'java-collection'),
  noteSummary('note-1', 'Java basics', sourceVideo, 'java-collection'),
];
const unorganizedNoteSummaries = [noteSummary('note-2', 'Standalone idea', sourceStandalone)];

function mockGet() {
  return vi.spyOn(api, 'get').mockImplementation((((url: string, config?: { params?: Record<string, unknown> }) => {
    if (url === '/note-collections') return Promise.resolve({ data: envelope(collections) } as never);
    if (url === '/note-collections/java-collection/notes') {
      return Promise.resolve({ data: envelope(paged(collectionNoteSummaries)) } as never);
    }
    if (url === '/note-collections/unorganized/notes') {
      return Promise.resolve({ data: envelope(paged(unorganizedNoteSummaries)) } as never);
    }
    if (url === '/notes' && config?.params?.q) {
      return Promise.resolve({ data: envelope(paged([...collectionNoteSummaries, ...unorganizedNoteSummaries])) } as never);
    }
    if (url === '/notes/note-1') return Promise.resolve({ data: envelope(noteDetail) } as never);
    if (url === '/notes/note-3') return Promise.resolve({ data: envelope(playlistNoteDetail) } as never);
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  }) as never));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('notes page (collections only)', () => {
  it('opens directly in Collections view with no view switcher or playlist filters', async () => {
    mockGet();
    renderRoute(<NotesPage />, { route: '/notes', path: '/notes' });

    expect(await screen.findByRole('heading', { name: 'Unorganized Notes' })).toBeInTheDocument();
    expect(await screen.findByText('Standalone idea')).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Java/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Notes view')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sort notes')).not.toBeInTheDocument();
    expect(screen.queryByText('By playlist')).not.toBeInTheDocument();
  });

  it('does not restore the By playlist view from a legacy URL', async () => {
    mockGet();
    renderRoute(<NotesPage />, { route: '/notes?view=playlists', path: '/notes' });

    expect(await screen.findByRole('heading', { name: 'Unorganized Notes' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Notes view')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText('Standalone Notes')).not.toBeInTheDocument();
  });

  it('keeps existing playlist and video notes accessible in their collection', async () => {
    mockGet();
    renderRoute(<NotesPage />, { route: '/notes', path: '/notes' });
    const user = userEvent.setup();

    expect(await screen.findByRole('treeitem', { name: /Java/ })).toBeInTheDocument();
    await user.click(screen.getByRole('treeitem', { name: /Java/ }));

    expect(await screen.findByRole('heading', { name: 'Java' })).toBeInTheDocument();
    expect(screen.getByText('Course outline')).toBeInTheDocument();
    expect(screen.getByText('Java basics')).toBeInTheDocument();
    expect(screen.getByText('Playlist note')).toBeInTheDocument();
    expect(screen.getByText('Video note')).toBeInTheDocument();
    expect(screen.getByText('Playlist: Java Complete Course')).toBeInTheDocument();
  });

  it('debounces search into the notes query', async () => {
    const get = mockGet();
    renderRoute(<NotesPage />, { route: '/notes', path: '/notes' });
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Unorganized Notes' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search notes'), 'constructors');

    await waitFor(() => {
      const call = [...get.mock.calls].reverse().find(([url]) => url === '/notes');
      const params = call?.[1]?.params as Record<string, unknown> | undefined;
      expect(params?.q).toBe('constructors');
    }, { timeout: 3000 });
    expect(await screen.findByRole('heading', { name: 'Search results' })).toBeInTheDocument();
  });

  it('creates a standalone note from Collections view and opens it', async () => {
    mockGet();
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: envelope({ ...noteDetail, id: 'new-note', title: 'Untitled note' }),
    } as never);

    renderRoute(<NotesPage />, {
      route: '/notes',
      path: '/notes',
      routes: [{ path: '/notes/:noteId', element: <div>Editor for new-note</div> }],
    });
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Unorganized Notes' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /new note/i }));

    expect(await screen.findByText('Editor for new-note')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/notes', expect.objectContaining({ sourceType: 'STANDALONE' }));
  });
});

describe('note editor page', () => {
  it('autosaves title edits and detaches video sources without losing the note', async () => {
    const get = mockGet();
    const put = vi.spyOn(api, 'put').mockResolvedValue({
      data: envelope({ ...noteDetail, title: 'Java basics revised', version: 4 }),
    } as never);
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({
      data: envelope({
        ...noteDetail,
        version: 5,
        source: { ...sourceVideo, detached: true },
      }),
    } as never);

    renderRoute(<NoteEditorPage />, { route: '/notes/note-1', path: '/notes/:noteId' });
    const user = userEvent.setup();

    expect(await screen.findByDisplayValue('Java basics')).toBeInTheDocument();
    expect(screen.getByText('Video note')).toBeInTheDocument();

    const titleInput = screen.getByLabelText('Note title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Java basics revised');

    await waitFor(() => {
      expect(put).toHaveBeenCalledWith('/notes/note-1', expect.objectContaining({
        title: 'Java basics revised',
        version: 3,
      }));
    }, { timeout: 3000 });
    expect(await screen.findByText('Saved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /detach/i }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/notes/note-1/source'));
    expect(await screen.findByText('Detached video note')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/notes/note-1');
  });

  it('opens a playlist note from the global editor and detaches its source', async () => {
    const get = mockGet();
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({
      data: envelope({ ...playlistNoteDetail, source: { ...sourcePlaylist, detached: true } }),
    } as never);

    renderRoute(<NoteEditorPage />, { route: '/notes/note-3', path: '/notes/:noteId' });
    const user = userEvent.setup();

    expect(await screen.findByDisplayValue('Course outline')).toBeInTheDocument();
    expect(screen.getByText('Playlist note')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open playlist/i })).toHaveAttribute('href', '/playlists/playlist-1');

    await user.click(screen.getByRole('button', { name: /detach/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledWith('/notes/note-3/source'));
    expect(get).toHaveBeenCalledWith('/notes/note-3');
  });

  it('deletes a note and returns to the notes dashboard', async () => {
    mockGet();
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: envelope(null) } as never);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    renderRoute(<NoteEditorPage />, {
      route: '/notes/note-1',
      path: '/notes/:noteId',
      routes: [{ path: '/notes', element: <div>Notes dashboard</div> }],
    });
    const user = userEvent.setup();

    expect(await screen.findByDisplayValue('Java basics')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /delete/i }));

    expect(await screen.findByText('Notes dashboard')).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith('/notes/note-1');
  });

  it('restores saved editor content when reloading after a 409 conflict', async () => {
    mockGet();
    const conflict = Object.assign(new Error('Conflict'), {
      response: {
        status: 409,
        data: { code: 'CONFLICT', message: 'This note was changed elsewhere. Refresh and try again.' },
      },
    });
    vi.spyOn(api, 'put').mockRejectedValue(conflict);

    renderRoute(<NoteEditorPage />, { route: '/notes/note-1', path: '/notes/:noteId' });
    const user = userEvent.setup();
    const prose = await screen.findByLabelText('Note editor');
    expect(prose).toHaveTextContent('Remember constructors');

    await user.click(prose);
    await user.keyboard(' Stale local edit');
    expect(await screen.findByText('Conflict — reload to continue')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('Notes ready')).toBeInTheDocument();
    expect(screen.getByLabelText('Note editor')).toHaveTextContent('Remember constructors');
    expect(screen.getByLabelText('Note editor')).not.toHaveTextContent('Stale local edit');
  });
});
