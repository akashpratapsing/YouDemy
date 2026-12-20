import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlaylistNotesSection } from '@/components/notes/PlaylistNotesSection';
import { api } from '@/lib/api';
import { envelope, renderRoute } from '@/test/utils';

const playlistSource = {
  type: 'PLAYLIST',
  playlistId: 'playlist-1',
  videoId: null,
  playlistTitle: 'Java Complete Course',
  videoTitle: null,
  detached: false,
};

const videoSource = {
  type: 'VIDEO',
  playlistId: 'playlist-1',
  videoId: 'video-1',
  playlistTitle: 'Java Complete Course',
  videoTitle: 'Introduction to Java',
  detached: false,
};

const page = {
  content: [
    {
      id: 'note-playlist',
      title: 'Course outline',
      preview: 'Topics for the whole course',
      contentFormat: 'JSON',
      version: 1,
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-18T10:00:00.000Z',
      source: playlistSource,
    },
    {
      id: 'note-video',
      title: 'Intro notes',
      preview: 'Notes from the first video',
      contentFormat: 'JSON',
      version: 2,
      createdAt: '2026-11-02T10:00:00.000Z',
      updatedAt: '2026-11-17T10:00:00.000Z',
      source: videoSource,
    },
  ],
  page: 0,
  size: 6,
  totalElements: 2,
  totalPages: 1,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('playlist notes section', () => {
  it('lists playlist and video notes together', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(page) } as never);

    renderRoute(<PlaylistNotesSection playlistId="playlist-1" />);

    expect(await screen.findByText('Course outline')).toBeInTheDocument();
    expect(screen.getByText('Intro notes')).toBeInTheDocument();
    expect(screen.getByText('Playlist note')).toBeInTheDocument();
    expect(screen.getByText('Video note')).toBeInTheDocument();
    expect(screen.getByText(/Video: Introduction to Java/)).toBeInTheDocument();
    expect(screen.getAllByText(/Playlist: Java Complete Course/).length).toBeGreaterThan(0);
    expect(get).toHaveBeenCalledWith('/playlists/playlist-1/notes', expect.objectContaining({
      params: expect.objectContaining({ page: 0, size: 100, sort: 'position_asc' }),
    }));
  });

  it('creates a playlist note and opens the shared editor', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(page) } as never);
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: envelope({ id: 'new-playlist-note', title: 'Untitled note', version: 0, source: playlistSource }),
    } as never);

    renderRoute(<PlaylistNotesSection playlistId="playlist-1" />, {
      routes: [{ path: '/notes/:noteId', element: <div>Editor for new-playlist-note</div> }],
    });
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Course outline')).toBeInTheDocument();
    await userEventSetup.click(screen.getByRole('button', { name: /new playlist note/i }));

    expect(await screen.findByText('Editor for new-playlist-note')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/notes', expect.objectContaining({
      sourceType: 'PLAYLIST',
      playlistId: 'playlist-1',
    }));
  });

  it('deletes an individual playlist note', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(page) } as never);
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: envelope(null) } as never);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    renderRoute(<PlaylistNotesSection playlistId="playlist-1" />);
    const userEventSetup = userEvent.setup();

    expect(await screen.findByText('Course outline')).toBeInTheDocument();
    await userEventSetup.click(screen.getByRole('button', { name: /delete course outline/i }));

    await waitFor(() => expect(del).toHaveBeenCalledWith('/notes/note-playlist'));
  });
});
