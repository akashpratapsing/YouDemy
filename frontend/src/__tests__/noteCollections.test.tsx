import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotesPage } from '@/pages/NotesPage';
import { api } from '@/lib/api';
import { envelope, renderRoute } from '@/test/utils';

const source = {
  type: 'STANDALONE',
  playlistId: null,
  videoId: null,
  playlistTitle: null,
  videoTitle: null,
  detached: false,
} as const;

const collections = [
  {
    id: 'java-collection',
    parentId: null,
    name: 'Java',
    noteCount: 1,
    totalNoteCount: 2,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'core-collection',
    parentId: 'java-collection',
    name: 'Core Java',
    noteCount: 1,
    totalNoteCount: 1,
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'spring-collection',
    parentId: null,
    name: 'Spring',
    noteCount: 0,
    totalNoteCount: 0,
    createdAt: '2026-12-03T10:00:00.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
  },
];

function note(id: string, title: string, collectionId: string | null = null) {
  return {
    id,
    title,
    preview: `${title} preview`,
    contentFormat: 'JSON',
    version: 1,
    position: null,
    collectionId,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    source,
  };
}

function paged(content: ReturnType<typeof note>[]) {
  return { content, page: 0, size: 50, totalElements: content.length, totalPages: 1 };
}

function mockGet() {
  return vi.spyOn(api, 'get').mockImplementation((((url: string, config?: { params?: Record<string, unknown> }) => {
    if (url === '/note-collections') return Promise.resolve({ data: envelope(collections) } as never);
    if (url === '/note-collections/java-collection/notes') {
      return Promise.resolve({ data: envelope(paged([note('note-java', 'Java note', 'java-collection')])) } as never);
    }
    if (url === '/note-collections/core-collection/notes') {
      return Promise.resolve({ data: envelope(paged([note('note-core', 'Core note', 'core-collection')])) } as never);
    }
    if (url === '/note-collections/unorganized/notes') {
      return Promise.resolve({ data: envelope(paged([note('note-free', 'Loose note')])) } as never);
    }
    if (url === '/notes' && config?.params?.q === 'Spring') {
      return Promise.resolve({ data: envelope(paged([note('note-spring', 'Spring note', 'spring-collection')])) } as never);
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  }) as never));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('collection explorer', () => {
  it('shows nested collections and keeps selection and back navigation working', async () => {
    const get = mockGet();
    renderRoute(<NotesPage />, { route: '/notes?view=collections', path: '/notes' });
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Unorganized Notes' })).toBeInTheDocument();
    expect(await screen.findByText('Loose note')).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Java/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand Java' }));
    await user.click(await screen.findByRole('treeitem', { name: /Core Java/ }));

    expect(await screen.findByRole('heading', { name: 'Core Java' })).toBeInTheDocument();
    expect(await screen.findByText('Core note')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/note-collections/core-collection/notes', expect.anything());

    await user.click(screen.getByRole('button', { name: /back/i }));
    expect(await screen.findByRole('heading', { name: 'Java' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /back/i }));
    expect(await screen.findByRole('heading', { name: 'Unorganized Notes' })).toBeInTheDocument();
  });

  it('creates a root collection from the explorer', async () => {
    mockGet();
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: envelope({ ...collections[0], id: 'sql-collection', name: 'SQL' }),
    } as never);
    renderRoute(<NotesPage />, { route: '/notes?view=collections', path: '/notes' });
    const user = userEvent.setup();

    expect(await screen.findByRole('treeitem', { name: /Java/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New root collection' }));

    await user.type(await screen.findByLabelText('Name'), 'SQL');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/note-collections', {
      name: 'SQL',
      parentId: null,
    }));
  });

  it('searches collection names and notes across the whole tree', async () => {
    const get = mockGet();
    renderRoute(<NotesPage />, { route: '/notes?view=collections', path: '/notes' });
    const user = userEvent.setup();

    expect(await screen.findByRole('treeitem', { name: /Java/ })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search notes'), 'Spring');

    expect(await screen.findByRole('heading', { name: 'Search results' })).toBeInTheDocument();
    expect(await screen.findByText('Spring note')).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Spring/ })).toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: /^Java/ })).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/notes', expect.objectContaining({ params: expect.objectContaining({ q: 'Spring' }) }));
  });
});
