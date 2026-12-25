import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deserializeExcalidrawScene,
  getStyleCapabilities,
  isSameSnapshot,
  readCanvasSnapshot,
  serializeExcalidrawScene,
} from '@/components/whiteboards/canvasAdapter';
import { WhiteboardEditorPage } from '@/pages/WhiteboardEditorPage';
import { WhiteboardsPage } from '@/pages/WhiteboardsPage';
import { api } from '@/lib/api';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { envelope, renderRoute } from '@/test/utils';

const excalidrawSpy = vi.hoisted(() => vi.fn());
const excalidrawOnChange = vi.hoisted(() => ({
  current: undefined as undefined | ((elements: unknown, appState: unknown, files: unknown) => void),
}));
const mockExcalidrawApi = vi.hoisted(() => {
  const state = {
    appState: {} as Record<string, unknown>,
    elements: [] as unknown[],
  };
  return {
    state,
    setActiveTool: vi.fn(),
    updateScene: vi.fn(),
    getAppState: vi.fn(() => state.appState),
    getSceneElements: vi.fn(() => state.elements),
    scrollToContent: vi.fn(),
  };
});

vi.mock('@excalidraw/excalidraw', () => ({
  CaptureUpdateAction: {
    IMMEDIATELY: 'IMMEDIATELY',
    NEVER: 'NEVER',
    EVENTUALLY: 'EVENTUALLY',
  },
  newElementWith: (element: Record<string, unknown>, updates: Record<string, unknown>) => ({
    ...element,
    ...updates,
    version: Number(element.version ?? 1) + 1,
  }),
  Excalidraw: (props: {
    initialData?: unknown;
    excalidrawAPI?: (api: unknown) => void;
    onChange?: (elements: unknown, appState: unknown, files: unknown) => void;
  }) => {
    excalidrawSpy(props);
    excalidrawOnChange.current = props.onChange;
    const onApiReady = props.excalidrawAPI;
    useEffect(() => {
      onApiReady?.(mockExcalidrawApi);
    }, [onApiReady]);
    return <div className="excalidraw" data-testid="excalidraw-canvas" />;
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

const defaultAppState = {
  activeTool: { type: 'selection' },
  selectedElementIds: {},
  zoom: { value: 1 },
  gridModeEnabled: false,
  viewBackgroundColor: '#ffffff',
  currentItemStrokeColor: '#1e293b',
  currentItemBackgroundColor: 'transparent',
  currentItemStrokeWidth: 2,
  currentItemFillStyle: 'hachure',
  currentItemOpacity: 100,
  currentItemFontSize: 20,
};

function emitChange() {
  act(() => {
    excalidrawOnChange.current?.(mockExcalidrawApi.state.elements, mockExcalidrawApi.state.appState, {});
  });
}

beforeEach(() => {
  excalidrawSpy.mockClear();
  for (const value of Object.values(mockExcalidrawApi)) {
    if (typeof value === 'function' && 'mockClear' in value) value.mockClear();
  }
  mockExcalidrawApi.state.appState = { ...defaultAppState, selectedElementIds: {} };
  mockExcalidrawApi.state.elements = [];
  mockExcalidrawApi.setActiveTool.mockImplementation((tool: unknown) => {
    mockExcalidrawApi.state.appState = { ...mockExcalidrawApi.state.appState, activeTool: tool };
    emitChange();
  });
  mockExcalidrawApi.updateScene.mockImplementation((scene: { elements?: unknown[]; appState?: Record<string, unknown> }) => {
    if (scene.elements) mockExcalidrawApi.state.elements = scene.elements;
    if (scene.appState) {
      mockExcalidrawApi.state.appState = { ...mockExcalidrawApi.state.appState, ...scene.appState };
    }
    emitChange();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function emitSceneChange(elements: unknown[], appState: Record<string, unknown> = defaultAppState) {
  mockExcalidrawApi.state.elements = elements;
  mockExcalidrawApi.state.appState = { ...defaultAppState, ...appState };
  emitChange();
}

function renderEditor(documentData: Record<string, unknown> = { schemaVersion: 1, elements: [], appState: {}, files: {} }) {
  const get = vi.spyOn(api, 'get').mockResolvedValue({
    data: envelope({
      ...boards[0],
      documentData,
    }),
  } as never);
  renderRoute(
    <ThemeProvider>
      <WhiteboardEditorPage />
    </ThemeProvider>,
    { route: '/whiteboards/wb-1', path: '/whiteboards/:whiteboardId' },
  );
  return get;
}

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

describe('WB-2 canvas adapter state and styling', () => {
  it('reads selection, zoom, grid, and contextual style capabilities', () => {
    const shape = { id: 'rect-1', type: 'rectangle', strokeColor: '#ef4444', backgroundColor: '#fef08a', strokeWidth: 4, fillStyle: 'solid', opacity: 50 } as never;
    const snapshot = readCanvasSnapshot(
      { ...defaultAppState, selectedElementIds: { 'rect-1': true }, zoom: { value: 1.5 }, gridModeEnabled: true } as never,
      [shape],
    );

    expect(snapshot.selectedElementTypes).toEqual(['rectangle']);
    expect(snapshot.zoomPercent).toBe(150);
    expect(snapshot.gridEnabled).toBe(true);
    expect(snapshot.style).toMatchObject({ strokeColor: '#ef4444', backgroundColor: '#fef08a', strokeWidth: 4, opacity: 50 });
    expect(getStyleCapabilities(['rectangle'], 'selection')).toMatchObject({
      strokeColor: true,
      fillColor: true,
      strokeWidth: true,
      fillStyle: true,
      opacity: true,
      fontSize: false,
    });
    expect(getStyleCapabilities(['text'], 'selection')).toMatchObject({
      strokeColor: true,
      fillColor: false,
      strokeWidth: false,
      fillStyle: false,
      fontSize: true,
      strokeColorLabel: 'Text',
    });
    expect(getStyleCapabilities([], 'selection')).toMatchObject({ strokeColor: false, opacity: false });
    expect(isSameSnapshot(snapshot, { ...snapshot })).toBe(true);
    expect(isSameSnapshot(snapshot, { ...snapshot, zoomPercent: 100 })).toBe(false);
  });

  it('serializes grid mode alongside existing scene metadata', () => {
    const serialized = serializeExcalidrawScene(
      [],
      { viewBackgroundColor: '#ffffff', gridSize: 20, gridModeEnabled: true, selectedElementIds: { a: true } } as never,
      {} as never,
    );
    expect(serialized.appState).toEqual({ viewBackgroundColor: '#ffffff', gridSize: 20, gridModeEnabled: true });
    expect(deserializeExcalidrawScene(serialized).appState).toEqual({
      viewBackgroundColor: '#ffffff',
      gridSize: 20,
      gridModeEnabled: true,
    });
  });
});

describe('WB-2 editor chrome and interactions', () => {
  it('shows tool palette, blank-canvas guidance, and contextual properties for new elements', async () => {
    renderEditor();
    const user = userEvent.setup();

    expect(await screen.findByText('Architecture Diagram')).toBeInTheDocument();
    expect(screen.getByText('Start sketching')).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Whiteboard tools' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Object properties' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rectangle' }));
    expect(mockExcalidrawApi.setActiveTool).toHaveBeenCalledWith({ type: 'rectangle' });
    expect(screen.getByRole('button', { name: 'Rectangle' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('complementary', { name: 'Object properties' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fill Sticky yellow' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Text size 20' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sticky note' }));
    expect(mockExcalidrawApi.setActiveTool).toHaveBeenCalledWith({ type: 'rectangle' });
    expect(mockExcalidrawApi.updateScene).toHaveBeenCalledWith(
      expect.objectContaining({
        appState: expect.objectContaining({
          currentItemBackgroundColor: '#fef08a',
          currentItemFillStyle: 'solid',
        }),
        captureUpdate: 'NEVER',
      }),
    );
    expect(screen.getByRole('button', { name: 'Sticky note' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Text' }));
    expect(mockExcalidrawApi.setActiveTool).toHaveBeenCalledWith({ type: 'text' });
    expect(screen.getByRole('button', { name: 'Text size 20' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fill Sticky yellow' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stroke width Bold' })).not.toBeInTheDocument();
  });

  it('shows only supported properties for selected elements and applies changes to them', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();

    const rect = { id: 'rect-1', type: 'rectangle', strokeColor: '#1e293b', backgroundColor: 'transparent', strokeWidth: 2, fillStyle: 'hachure', opacity: 100 };
    mockExcalidrawApi.getSceneElements.mockReturnValue([rect]);
    emitSceneChange([rect], { ...defaultAppState, selectedElementIds: { 'rect-1': true } });

    expect(screen.getByText('Selected object')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete selected' })).toBeInTheDocument();
    expect(screen.queryByText('Start sketching')).not.toBeInTheDocument();

    mockExcalidrawApi.updateScene.mockClear();
    await user.click(screen.getByRole('button', { name: 'Fill Mint' }));
    expect(mockExcalidrawApi.updateScene).toHaveBeenCalledWith(
      expect.objectContaining({
        elements: [expect.objectContaining({ id: 'rect-1', backgroundColor: '#bbf7d0', fillStyle: 'solid', version: 2 })],
        captureUpdate: 'IMMEDIATELY',
      }),
    );

    const text = { id: 'text-1', type: 'text', strokeColor: '#1e293b', fontSize: 20, opacity: 100 };
    mockExcalidrawApi.getSceneElements.mockReturnValue([text]);
    emitSceneChange([text], { ...defaultAppState, selectedElementIds: { 'text-1': true } });

    expect(screen.getByRole('button', { name: 'Text Red' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fill Mint' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Text size 28' })).toBeInTheDocument();

    mockExcalidrawApi.updateScene.mockClear();
    await user.click(screen.getByRole('button', { name: 'Text size 28' }));
    expect(mockExcalidrawApi.updateScene).toHaveBeenCalledWith(
      expect.objectContaining({
        elements: [expect.objectContaining({ id: 'text-1', fontSize: 28 })],
        captureUpdate: 'IMMEDIATELY',
      }),
    );
  });

  it('deletes only selected elements through Excalidraw history', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();

    const rect = { id: 'rect-1', type: 'rectangle' };
    const stickyLabel = { id: 'text-1', type: 'text', containerId: 'rect-1' };
    const ellipse = { id: 'ellipse-1', type: 'ellipse' };
    mockExcalidrawApi.getSceneElements.mockReturnValue([rect, stickyLabel, ellipse]);
    emitSceneChange([rect, stickyLabel, ellipse], { ...defaultAppState, selectedElementIds: { 'rect-1': true } });

    mockExcalidrawApi.updateScene.mockClear();
    await user.click(screen.getByRole('button', { name: 'Delete selected' }));
    expect(mockExcalidrawApi.updateScene).toHaveBeenCalledWith({
      elements: [ellipse],
      appState: { selectedElementIds: {} },
      captureUpdate: 'IMMEDIATELY',
    });
  });

  it('uses native Excalidraw shortcuts for undo, redo, and zoom and supports grid and fit', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();
    const host = screen.getByTestId('excalidraw-canvas');
    const keydowns: KeyboardEvent[] = [];
    host.addEventListener('keydown', (event) => keydowns.push(event as KeyboardEvent));

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await user.click(screen.getByRole('button', { name: 'Redo' }));
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    await user.click(screen.getByRole('button', { name: 'Reset zoom' }));
    expect(keydowns.map((event) => ({ key: event.key, code: event.code, ctrl: event.ctrlKey, shift: event.shiftKey }))).toEqual([
      { key: 'z', code: 'KeyZ', ctrl: true, shift: false },
      { key: 'z', code: 'KeyZ', ctrl: true, shift: true },
      { key: '+', code: 'Equal', ctrl: true, shift: false },
      { key: '-', code: 'Minus', ctrl: true, shift: false },
      { key: '0', code: 'Digit0', ctrl: true, shift: false },
    ]);
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('100%');

    await user.click(screen.getByRole('button', { name: 'Toggle grid' }));
    expect(mockExcalidrawApi.updateScene).toHaveBeenCalledWith({
      appState: { gridModeEnabled: true },
      captureUpdate: 'NEVER',
    });
    expect(screen.getByRole('button', { name: 'Toggle grid' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Rectangle' }));
    mockExcalidrawApi.state.elements = [{ id: 'rect-1', type: 'rectangle' }];
    await user.click(screen.getByRole('button', { name: 'Zoom to fit' }));
    expect(mockExcalidrawApi.scrollToContent).toHaveBeenCalledWith(undefined, expect.objectContaining({
      fitToContent: true,
      canvasOffsets: { top: 16, right: 228, bottom: 16, left: 68 },
    }));
  });

  it('renames the board title without saving canvas document data', async () => {
    const get = renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({
      data: envelope({ ...boards[0], title: 'System Design' }),
    } as never);

    await user.click(screen.getByRole('button', { name: 'Rename whiteboard' }));
    const input = screen.getByLabelText('Whiteboard title');
    await user.clear(input);
    await user.type(input, 'System Design{Enter}');

    await waitFor(() => expect(patch).toHaveBeenCalledWith('/whiteboards/wb-1', {
      title: 'System Design',
      isFavorite: undefined,
      thumbnailUrl: undefined,
    }));
    expect(await screen.findByText('System Design')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/whiteboards/wb-1');
  });
});
