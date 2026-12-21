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

const noteGroups = [
  {
    playlistId: 'playlist-1',
    playlistTitle: 'Java Complete Course',
    standalone: false,
    noteCount: 2,
    notes: [
      {
        id: 'note-3',
        title: 'Course outline',
        preview: 'Week one topics',
        contentFormat: 'JSON',
        version: 2,
        position: 0,
        createdAt: '2026-11-03T10:00:00.000Z',
        updatedAt: '2026-11-19T10:00:00.000Z',
        source: sourcePlaylist,
      },
      {
        id: 'note-1',
        title: 'Java basics',
        preview: 'Remember constructors',
        contentFormat: 'JSON',
        version: 3,
        position: 1,
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-18T10:00:00.000Z',
        source: sourceVideo,
      },
    ],
  },
  {
    playlistId: null,
    playlistTitle: 'Standalone Notes',
    standalone: true,
    noteCount: 1,
    notes: [
      {
        id: 'note-2',
        title: 'Standalone idea',
        preview: 'A thought worth keeping',
        contentFormat: 'JSON',
        version: 1,
        position: null,
        createdAt: '2026-11-02T10:00:00.000Z',
        updatedAt: '2026-11-17T10:00:00.000Z',
        source: {
          type: 'STANDALONE',
          playlistId: null,
          videoId: null,
          playlistTitle: null,
          videoTitle: null,
          detached: false,
        },
      },
    ],
  },
];

function mockGet() {
  return vi.spyOn(api, 'get').mockImplementation(((url: string) => {
    if (url === '/notes/groups') return Promise.resolve({ data: envelope(noteGroups) } as never);
    if (url === '/notes/note-1') return Promise.resolve({ data: envelope(noteDetail) } as never);
    if (url === '/notes/note-3') return Promise.resolve({ data: envelope(playlistNoteDetail) } as never);
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  }) as never);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('notes dashboard', () => {
  it('lists notes with source labels and filters by type', async () => {
    const get = mockGet();
    renderRoute(<NotesPage />, { route: '/notes', path: '/notes' });
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Java basics')).toBeInTheDocument();
    expect(screen.getByText('Standalone idea')).toBeInTheDocument();
    expect(screen.getByText('Video note')).toBeInTheDocument();
    expect(screen.getByText('Playlist note')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Java Complete Course' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Standalone Notes' })).toBeInTheDocument();
    expect(screen.getByText('2 notes')).toBeInTheDocument();
    expect(screen.getByText('1 note')).toBeInTheDocument();
    expect(screen.getAllByText('Standalone').length).toBeGreaterThan(0);

    await userEventSetup.click(screen.getByRole('tab', { name: 'Standalone' }));
    await waitFor(() => {
      const call = [...get.mock.calls].reverse().find(([url]) => url === '/notes/groups');
      const params = call?.[1]?.params as Record<string, unknown> | undefined;
      expect(params?.filter).toBe('standalone');
    });

    await userEventSetup.click(screen.getByRole('tab', { name: 'Playlist' }));
    await waitFor(() => {
      const call = [...get.mock.calls].reverse().find(([url]) => url === '/notes/groups');
      const params = call?.[1]?.params as Record<string, unknown> | undefined;
      expect(params?.filter).toBe('playlist');
    });
  });

  it('debounces search into the notes query', async () => {
    const get = mockGet();
    renderRoute(<NotesPage />, { route: '/notes', path: '/notes' });
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Java basics')).toBeInTheDocument();
    await userEventSetup.type(screen.getByLabelText('Search notes'), 'constructors');

    await waitFor(() => {
      const call = [...get.mock.calls].reverse().find(([url]) => url === '/notes/groups');
      const params = call?.[1]?.params as Record<string, unknown> | undefined;
      expect(params?.q).toBe('constructors');
    }, { timeout: 3000 });
  });

  it('creates a standalone note and opens it', async () => {
    mockGet();
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: envelope({ ...noteDetail, id: 'new-note', title: 'Untitled note' }),
    } as never);

    renderRoute(<NotesPage />, {
      route: '/notes',
      path: '/notes',
      routes: [{ path: '/notes/:noteId', element: <div>Editor for new-note</div> }],
    });
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Java basics')).toBeInTheDocument();
    await userEventSetup.click(screen.getAllByRole('button', { name: /new note/i })[0]);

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
    const userEventSetup = userEvent.setup();

    expect(await screen.findByDisplayValue('Java basics')).toBeInTheDocument();
    expect(screen.getByText('Video note')).toBeInTheDocument();

    const titleInput = screen.getByLabelText('Note title');
    await userEventSetup.clear(titleInput);
    await userEventSetup.type(titleInput, 'Java basics revised');

    await waitFor(() => {
      expect(put).toHaveBeenCalledWith('/notes/note-1', expect.objectContaining({
        title: 'Java basics revised',
        version: 3,
      }));
    }, { timeout: 3000 });
    expect(await screen.findByText('Saved')).toBeInTheDocument();

    await userEventSetup.click(screen.getByRole('button', { name: /detach/i }));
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
    const userEventSetup = userEvent.setup();

    expect(await screen.findByDisplayValue('Course outline')).toBeInTheDocument();
    expect(screen.getByText('Playlist note')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open playlist/i })).toHaveAttribute('href', '/playlists/playlist-1');

    await userEventSetup.click(screen.getByRole('button', { name: /detach/i }));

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
    const userEventSetup = userEvent.setup();

    expect(await screen.findByDisplayValue('Java basics')).toBeInTheDocument();
    await userEventSetup.click(screen.getByRole('button', { name: /delete/i }));

    expect(await screen.findByText('Notes dashboard')).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith('/notes/note-1');
  });
});
