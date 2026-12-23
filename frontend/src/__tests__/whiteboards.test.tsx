import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deserializeExcalidrawScene,
  serializeExcalidrawScene,
} from '@/components/whiteboards/canvasAdapter';
import { WhiteboardEditorPage } from '@/pages/WhiteboardEditorPage';
import { WhiteboardsPage } from '@/pages/WhiteboardsPage';
import { api } from '@/lib/api';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { envelope, renderRoute } from '@/test/utils';

const excalidrawSpy = vi.hoisted(() => vi.fn());

vi.mock('@excalidraw/excalidraw', () => ({
  Excalidraw: (props: { initialData?: unknown }) => {
    excalidrawSpy(props);
    return <div data-testid="excalidraw-canvas" />;
  },
}));

const boards = [
  {
    id: 'wb-1',
    title: 'Architecture Diagram',
    thumbnailUrl: null,
    isFavorite: false,
    version: 2,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-22T10:00:00.000Z',
  },
  {
    id: 'wb-2',
    title: 'Mind Map',
    thumbnailUrl: null,
    isFavorite: false,
    version: 0,
    createdAt: '2026-12-21T10:00:00.000Z',
    updatedAt: '2026-12-21T10:00:00.000Z',
  },
];

function mockBoards(list = boards) {
  return vi.spyOn(api, 'get').mockImplementation((((url: string) => {
    if (url === '/whiteboards') return Promise.resolve({ data: envelope(list) } as never);
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  }) as never));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('whiteboards dashboard', () => {
  it('renders whiteboards and supports search, sort, and view toggle', async () => {
    const get = mockBoards();
    renderRoute(<WhiteboardsPage />, { route: '/whiteboards', path: '/whiteboards' });
    const user = userEvent.setup();

    expect(await screen.findByText('Architecture Diagram')).toBeInTheDocument();
    expect(screen.getByText('Mind Map')).toBeInTheDocument();

    await user.click(screen.getByLabelText('List view'));
    expect(screen.getByText('Architecture Diagram')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Sort whiteboards'), 'title_asc');
    await user.type(screen.getByLabelText('Search whiteboards'), 'arch');

    await waitFor(() => {
      const lastCall = [...get.mock.calls].reverse().find(([url]) => url === '/whiteboards');
      expect(lastCall?.[1]?.params).toEqual({ q: 'arch', sort: 'title_asc' });
    }, { timeout: 2000 });
  });

  it('creates a new whiteboard and navigates to the editor', async () => {
    mockBoards([]);
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: envelope({
        ...boards[0],
        id: 'wb-new',
        title: 'Untitled Whiteboard',
        documentData: { schemaVersion: 1, elements: [], appState: {}, files: {} },
      }),
    } as never);

    renderRoute(<WhiteboardsPage />, {
      route: '/whiteboards',
      path: '/whiteboards',
      routes: [{ path: '/whiteboards/:whiteboardId', element: <div>Whiteboard Editor wb-new</div> }],
    });
    const user = userEvent.setup();

    expect(await screen.findByText('No whiteboards yet')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /new whiteboard/i })[0]);

    expect(await screen.findByText('Whiteboard Editor wb-new')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/whiteboards', {});
  });

  it('renames, duplicates, and deletes a whiteboard from the context menu', async () => {
    mockBoards([boards[0]]);
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({
      data: envelope({ ...boards[0], title: 'Renamed Board', documentData: { schemaVersion: 1, elements: [] } }),
    } as never);
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: envelope({ ...boards[0], id: 'wb-copy', title: 'Architecture Diagram (Copy)', documentData: { schemaVersion: 1, elements: [] } }),
    } as never);
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: envelope(null) } as never);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    renderRoute(<WhiteboardsPage />, { route: '/whiteboards', path: '/whiteboards' });
    const user = userEvent.setup();

    expect(await screen.findByText('Architecture Diagram')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Actions for Architecture Diagram'));
    await user.click(screen.getByRole('menuitem', { name: /rename/i }));
    const input = await screen.findByLabelText('Title');
    await user.clear(input);
    await user.type(input, 'Renamed Board');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/whiteboards/wb-1', {
      title: 'Renamed Board',
      isFavorite: undefined,
      thumbnailUrl: undefined,
    }));

    await user.click(screen.getByLabelText('Actions for Architecture Diagram'));
    await user.click(screen.getByRole('menuitem', { name: /duplicate/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/whiteboards/wb-1/duplicate'));

    await user.click(screen.getByLabelText('Actions for Architecture Diagram'));
    await user.click(screen.getByRole('menuitem', { name: /delete/i }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/whiteboards/wb-1'));
  });
});

describe('canvas adapter serialization', () => {
  it('serializes active elements and restores persisted scene metadata', () => {
    const elements = [
      { id: 'rect-1', type: 'rectangle', isDeleted: false },
      { id: 'deleted-1', type: 'ellipse', isDeleted: true },
    ] as never;
    const serialized = serializeExcalidrawScene(
      elements,
      { viewBackgroundColor: '#ffffff', gridSize: 20, selectedElementIds: { 'rect-1': true } } as never,
      {} as never,
    );

    expect(serialized.schemaVersion).toBe(1);
    expect(serialized.elements).toHaveLength(1);
    expect(serialized.elements[0].id).toBe('rect-1');
    expect(serialized.appState).toEqual({ viewBackgroundColor: '#ffffff', gridSize: 20 });

    const restored = deserializeExcalidrawScene(serialized);
    expect(restored.elements).toHaveLength(1);
    expect(restored.appState).toEqual({ viewBackgroundColor: '#ffffff', gridSize: 20 });
  });
});

describe('whiteboard editor', () => {
  it('loads the saved scene into the canvas and links back to the dashboard', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: envelope({
        ...boards[0],
        documentData: {
          schemaVersion: 1,
          elements: [{ id: 'rect-1', type: 'rectangle', isDeleted: false }],
          appState: { viewBackgroundColor: '#ffffff', selectedElementIds: { 'rect-1': true } },
          files: {},
        },
      }),
    } as never);

    renderRoute(
      <ThemeProvider>
        <WhiteboardEditorPage />
      </ThemeProvider>,
      { route: '/whiteboards/wb-1', path: '/whiteboards/:whiteboardId' },
    );

    expect(await screen.findByText('Architecture Diagram')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /whiteboards/i })).toHaveAttribute('href', '/whiteboards');
    expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/whiteboards/wb-1');

    const initialData = excalidrawSpy.mock.calls.at(-1)?.[0]?.initialData as {
      elements: Array<{ id: string }>;
      appState: Record<string, unknown>;
    };
    expect(initialData.elements).toHaveLength(1);
    expect(initialData.elements[0].id).toBe('rect-1');
    expect(initialData.appState).toEqual({ viewBackgroundColor: '#ffffff' });
  });
});
