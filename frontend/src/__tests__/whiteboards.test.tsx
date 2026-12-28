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
    getFiles: vi.fn(() => ({})),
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
  exportToBlob: vi.fn(),
  exportToSvg: vi.fn(),
  exportToCanvas: vi.fn(),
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
  it('opens layers and applies contextual alignment controls to the selected objects', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();
    const first = { id: 'layer-a', type: 'rectangle', x: 0, y: 0, width: 20, height: 20, angle: 0, groupIds: [], isDeleted: false, locked: false, version: 1, index: 'a0' };
    const second = { id: 'layer-b', type: 'ellipse', x: 80, y: 40, width: 30, height: 10, angle: 0, groupIds: [], isDeleted: false, locked: false, version: 1, index: 'a1' };
    emitSceneChange([first, second], { ...defaultAppState, selectedElementIds: { 'layer-a': true, 'layer-b': true } });

    expect(screen.getByRole('toolbar', { name: 'Arrange and align' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Align left' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Align left' }));
    expect(mockExcalidrawApi.updateScene).toHaveBeenLastCalledWith(expect.objectContaining({ captureUpdate: 'IMMEDIATELY' }));

    await user.click(screen.getByRole('button', { name: 'Toggle layers panel' }));
    expect(screen.getByRole('complementary', { name: 'Layers' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Layer stack' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lock Ellipse' })).toBeInTheDocument();
  });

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

describe('whiteboard autosave and persistence (WB-3)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('restores viewport metadata and ignores irrelevant tool switches without autosaving', async () => {
    const restored = deserializeExcalidrawScene({
      schemaVersion: 1,
      elements: [{ id: 'rect-1', type: 'rectangle' }],
      appState: { scrollX: 120, scrollY: -45, zoom: { value: 1.5 }, gridModeEnabled: true },
      files: { f1: { id: 'f1' } },
    });
    expect(restored.appState).toEqual({
      scrollX: 120,
      scrollY: -45,
      zoom: { value: 1.5 },
      gridModeEnabled: true,
    });
    expect(restored.files).toEqual({ f1: { id: 'f1' } });

    const put = vi.spyOn(api, 'put');
    renderEditor();
    await screen.findByText('Architecture Diagram');

    // Initial mount/restoration onChange with matching empty elements must not mark dirty.
    emitSceneChange([], { ...defaultAppState, activeTool: { type: 'rectangle' } });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('All changes saved');
    expect(put).not.toHaveBeenCalled();
  });

  it('debounces meaningful edits (~1.5s), updates version, and handles in-flight edits', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');

    let resolveFirstSave!: (value: unknown) => void;
    const firstSavePromise = new Promise((resolve) => {
      resolveFirstSave = resolve;
    });

    const put = vi.spyOn(api, 'put')
      .mockImplementationOnce(() => firstSavePromise as never)
      .mockResolvedValueOnce({
        data: envelope({
          ...boards[0],
          version: 4,
          documentData: {
            schemaVersion: 1,
            elements: [{ id: 'rect-1', type: 'rectangle' }, { id: 'rect-2', type: 'ellipse' }],
            appState: {},
            files: {},
          },
        }),
      } as never);

    emitSceneChange([{ id: 'rect-1', type: 'rectangle' }], defaultAppState);
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('Unsaved changes');

    // Wait for 1.5s debounce to fire first save.
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(put).toHaveBeenNthCalledWith(1, '/whiteboards/wb-1', expect.objectContaining({
      expectedVersion: 2,
    }));
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('Saving…');

    // Edit while first save is still in flight.
    emitSceneChange(
      [{ id: 'rect-1', type: 'rectangle' }, { id: 'rect-2', type: 'ellipse' }],
      defaultAppState,
    );

    await act(async () => {
      resolveFirstSave({
        data: envelope({
          ...boards[0],
          version: 3,
          documentData: { schemaVersion: 1, elements: [{ id: 'rect-1', type: 'rectangle' }], appState: {}, files: {} },
        }),
      });
    });

    // Follow-up save must use the updated version (3) and include the newer element.
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(put).toHaveBeenNthCalledWith(2, '/whiteboards/wb-1', expect.objectContaining({
      expectedVersion: 3,
      documentData: expect.objectContaining({
        elements: [{ id: 'rect-1', type: 'rectangle' }, { id: 'rect-2', type: 'ellipse' }],
      }),
    }));
    expect(await screen.findByText('v4')).toBeInTheDocument();
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('All changes saved');
  });

  it('surfaces save errors, allows manual retry, and protects beforeunload when unsaved', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();

    const put = vi.spyOn(api, 'put')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({
        data: envelope({
          ...boards[0],
          version: 3,
          documentData: { schemaVersion: 1, elements: [{ id: 'rect-1', type: 'rectangle' }], appState: {}, files: {} },
        }),
      } as never);

    emitSceneChange([{ id: 'rect-1', type: 'rectangle' }], defaultAppState);

    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('Save failed');

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('All changes saved');
  });

  it('handles 409 conflict without losing local changes and supports reload recovery', async () => {
    const get = renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();

    const conflictError = Object.assign(new Error('Conflict'), {
      isAxiosError: true,
      response: { status: 409, data: { message: 'Version conflict' } },
    });
    vi.spyOn(api, 'put').mockRejectedValueOnce(conflictError);
    get.mockImplementation(((url: string) => {
      if (url === '/whiteboards/wb-1') {
        return Promise.resolve({
          data: envelope({
            ...boards[0],
            version: 5,
            documentData: {
              schemaVersion: 1,
              elements: [{ id: 'server-shape', type: 'diamond' }],
              appState: {},
              files: {},
            },
          }),
        } as never);
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    }) as never);

    emitSceneChange([{ id: 'local-shape', type: 'rectangle' }], defaultAppState);
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument(), { timeout: 3000 });
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('Version conflict');
    expect(screen.getByRole('alert')).toHaveTextContent('server is at v5');

    await user.click(screen.getByRole('button', { name: /reload server version/i }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByText('v5')).toBeInTheDocument();
  });

  it('prompts to restore local recovery snapshot when reopening a board with unsaved draft', async () => {
    window.localStorage.setItem(
      'youdemy.wb.recovery.anon.wb-1',
      JSON.stringify({
        documentData: {
          schemaVersion: 1,
          elements: [{ id: 'recovered-1', type: 'rectangle' }],
          appState: {},
          files: {},
        },
        baseVersion: 2,
        savedAt: '2026-12-25T10:00:00.000Z',
      }),
    );

    renderEditor();
    await screen.findByText('Architecture Diagram');
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved local changes from a previous session');

    const user = userEvent.setup();
    const put = vi.spyOn(api, 'put').mockResolvedValueOnce({
      data: envelope({
        ...boards[0],
        version: 3,
        documentData: {
          schemaVersion: 1,
          elements: [{ id: 'recovered-1', type: 'rectangle' }],
          appState: {},
          files: {},
        },
      }),
    } as never);

    await user.click(screen.getByRole('button', { name: /restore local changes/i }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(window.localStorage.getItem('youdemy.wb.recovery.anon.wb-1')).toBeNull();
  });

  it('supports Save my version anyway and preserves local work on a second 409 conflict', async () => {
    const get = renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();

    const makeConflict = () => Object.assign(new Error('Conflict'), {
      isAxiosError: true,
      response: { status: 409, data: { message: 'Version conflict' } },
    });

    const put = vi.spyOn(api, 'put')
      .mockRejectedValueOnce(makeConflict())
      .mockRejectedValueOnce(makeConflict())
      .mockResolvedValueOnce({
        data: envelope({
          ...boards[0],
          version: 7,
          documentData: {
            schemaVersion: 1,
            elements: [{ id: 'local-shape', type: 'rectangle' }],
            appState: {},
            files: {},
          },
        }),
      } as never);

    let serverVersion = 5;
    get.mockImplementation(((url: string) => {
      if (url === '/whiteboards/wb-1') {
        return Promise.resolve({
          data: envelope({
            ...boards[0],
            version: serverVersion,
            documentData: {
              schemaVersion: 1,
              elements: [{ id: 'server-shape', type: 'diamond' }],
              appState: {},
              files: {},
            },
          }),
        } as never);
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    }) as never);

    emitSceneChange([{ id: 'local-shape', type: 'rectangle' }], defaultAppState);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('server is at v5'), { timeout: 3000 });

    // Simulate another server update before user clicks "Save my version anyway".
    serverVersion = 6;
    await user.click(screen.getByRole('button', { name: /save my version anyway/i }));

    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(put).toHaveBeenNthCalledWith(2, '/whiteboards/wb-1', expect.objectContaining({
      expectedVersion: 5,
    }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('server is at v6'));

    // Local draft is still preserved and succeeds on retry against v6.
    await user.click(screen.getByRole('button', { name: /save my version anyway/i }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(3));
    expect(put).toHaveBeenNthCalledWith(3, '/whiteboards/wb-1', expect.objectContaining({
      expectedVersion: 6,
      documentData: expect.objectContaining({
        elements: [{ id: 'local-shape', type: 'rectangle' }],
      }),
    }));
    expect(await screen.findByText('v7')).toBeInTheDocument();
  });

  it('does not warn on beforeunload when clean and isolates state when switching boards', async () => {
    vi.spyOn(api, 'get').mockImplementation(((url: string) => {
      if (url === '/whiteboards/wb-1') {
        return Promise.resolve({
          data: envelope({
            ...boards[0],
            documentData: { schemaVersion: 1, elements: [{ id: 'b1-el', type: 'rectangle' }], appState: {}, files: {} },
          }),
        } as never);
      }
      if (url === '/whiteboards/wb-2') {
        return Promise.resolve({
          data: envelope({
            ...boards[1],
            documentData: { schemaVersion: 1, elements: [], appState: {}, files: {} },
          }),
        } as never);
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    }) as never);

    const { unmount } = renderRoute(
      <ThemeProvider><WhiteboardEditorPage /></ThemeProvider>,
      {
        route: '/whiteboards/wb-1',
        path: '/whiteboards/:whiteboardId',
      },
    );
    await screen.findByText('Architecture Diagram');

    const cleanUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanUnload);
    expect(cleanUnload.defaultPrevented).toBe(false);

    // Dirty wb-1, then switch to wb-2 without leaking wb-1's draft.
    emitSceneChange([{ id: 'b1-el', type: 'rectangle' }, { id: 'b1-new', type: 'ellipse' }], defaultAppState);
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('Unsaved changes');

    unmount();
    renderRoute(
      <ThemeProvider><WhiteboardEditorPage /></ThemeProvider>,
      {
        route: '/whiteboards/wb-2',
        path: '/whiteboards/:whiteboardId',
      },
    );
    await screen.findByText('Mind Map');
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('All changes saved');
    expect(window.localStorage.getItem('youdemy.wb.recovery.anon.wb-2')).toBeNull();
  });
});

describe('whiteboard export integration (WB-6)', () => {
  it('opens the export dialog from the toolbar without mutating the canvas', async () => {
    renderEditor();
    await screen.findByText('Architecture Diagram');
    const user = userEvent.setup();

    mockExcalidrawApi.updateScene.mockClear();
    await user.click(screen.getByRole('button', { name: 'Export whiteboard' }));
    expect(await screen.findByRole('dialog', { name: 'Export Whiteboard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PNG' })).toHaveAttribute('aria-pressed', 'true');
    expect(mockExcalidrawApi.updateScene).not.toHaveBeenCalled();
    expect(mockExcalidrawApi.setActiveTool).not.toHaveBeenCalled();
  });
});
