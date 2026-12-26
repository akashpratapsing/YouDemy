import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMindMapMeta } from '@/components/whiteboards/canvasAdapter';
import { api } from '@/lib/api';
import { WhiteboardEditorPage } from '@/pages/WhiteboardEditorPage';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { envelope, renderRoute } from '@/test/utils';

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
    excalidrawOnChange.current = props.onChange;
    const onApiReady = props.excalidrawAPI;
    useEffect(() => {
      onApiReady?.(mockExcalidrawApi);
    }, [onApiReady]);
    return <div className="excalidraw" data-testid="excalidraw-canvas" />;
  },
}));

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

type SceneElement = {
  id: string;
  type: string;
  isDeleted?: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  strokeColor?: string;
  strokeWidth?: number;
  startBinding?: { elementId: string } | null;
  endBinding?: { elementId: string } | null;
  boundElements?: Array<{ id: string; type: string }> | null;
  customData?: { mindMap?: { role: string; rootId: string; parentId?: string | null; childId?: string; level?: number } };
  [key: string]: unknown;
};

function sceneElements(): SceneElement[] {
  return mockExcalidrawApi.state.elements as SceneElement[];
}

function emitChange() {
  act(() => {
    excalidrawOnChange.current?.(mockExcalidrawApi.state.elements, mockExcalidrawApi.state.appState, {});
  });
}

function select(...ids: string[]) {
  mockExcalidrawApi.state.appState = {
    ...mockExcalidrawApi.state.appState,
    selectedElementIds: Object.fromEntries(ids.map((id) => [id, true])),
  };
  emitChange();
}

const board = {
  id: 'wb-mm',
  title: 'Mind Map Board',
  thumbnailUrl: null,
  isFavorite: false,
  version: 2,
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
};

function renderEditor(documentData: Record<string, unknown> = { schemaVersion: 1, elements: [], appState: {}, files: {} }) {
  const get = vi.spyOn(api, 'get').mockResolvedValue({
    data: envelope({ ...board, documentData }),
  } as never);
  renderRoute(
    <ThemeProvider>
      <WhiteboardEditorPage />
    </ThemeProvider>,
    { route: '/whiteboards/wb-mm', path: '/whiteboards/:whiteboardId' },
  );
  return get;
}

beforeEach(() => {
  window.localStorage.clear();
  mockExcalidrawApi.state.appState = { ...defaultAppState, selectedElementIds: {} };
  mockExcalidrawApi.state.elements = [];
  mockExcalidrawApi.updateScene.mockImplementation((scene: {
    elements?: unknown[];
    appState?: Record<string, unknown>;
  }) => {
    if (scene.elements) mockExcalidrawApi.state.elements = scene.elements;
    if (scene.appState) {
      mockExcalidrawApi.state.appState = { ...mockExcalidrawApi.state.appState, ...scene.appState };
    }
    emitChange();
  });
  mockExcalidrawApi.setActiveTool.mockImplementation((tool: unknown) => {
    mockExcalidrawApi.state.appState = { ...mockExcalidrawApi.state.appState, activeTool: tool };
    emitChange();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function canvasHost(): HTMLElement {
  const canvas = screen.getByTestId('excalidraw-canvas');
  const host = canvas.parentElement;
  if (!host) throw new Error('canvas host missing');
  return host;
}

describe('WB-4 mind map and connector editor integration', () => {
  it('creates a mind map hierarchy through toolbar actions and keyboard shortcuts', async () => {
    renderEditor();
    await screen.findByText('Mind Map Board');
    const user = userEvent.setup();

    const toolbar = screen.getByRole('toolbar', { name: 'Diagramming and mind map' });
    expect(toolbar).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Child' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add Sibling' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Start Mind Map' }));
    const nodes = () => sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'node');
    const edges = () => sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'edge');
    expect(nodes()).toHaveLength(1);
    const root = nodes()[0];
    expect(getMindMapMeta(root as never)).toEqual({ role: 'node', rootId: root.id, parentId: null, level: 0 });
    expect(screen.getByRole('button', { name: 'Add Child' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Add Sibling' })).toBeDisabled();

    // Tab adds a child to the selected root.
    fireEvent.keyDown(canvasHost(), { key: 'Tab', bubbles: true });
    expect(nodes()).toHaveLength(2);
    const child = nodes()[1];
    expect(getMindMapMeta(child as never)).toMatchObject({ parentId: root.id, level: 1 });
    expect(edges()).toHaveLength(1);
    expect(edges()[0].startBinding?.elementId).toBe(root.id);
    expect(edges()[0].endBinding?.elementId).toBe(child.id);

    // Enter adds a sibling to the selected child.
    fireEvent.keyDown(canvasHost(), { key: 'Enter', bubbles: true });
    expect(nodes()).toHaveLength(3);
    const sibling = nodes()[2];
    expect(getMindMapMeta(sibling as never)).toMatchObject({ parentId: root.id, level: 1 });
    expect(edges()).toHaveLength(2);

    // Multi-level hierarchy + Add Parent + Auto-layout via toolbar.
    await user.click(screen.getByRole('button', { name: 'Add Child' }));
    expect(nodes()).toHaveLength(4);
    const grandChild = nodes().find((el) => {
      const nodeMeta = getMindMapMeta(el as never);
      return nodeMeta?.role === 'node' && nodeMeta.level === 2;
    })!;
    expect(grandChild).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Add Parent' }));
    expect(nodes()).toHaveLength(5);
    expect(edges()).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Auto-layout' }));
    expect(mockExcalidrawApi.updateScene).toHaveBeenLastCalledWith(
      expect.objectContaining({ captureUpdate: 'IMMEDIATELY' }),
    );
    for (const edge of edges()) {
      const meta = getMindMapMeta(edge as never);
      expect(meta?.role).toBe('edge');
      const parent = sceneElements().find((el) => el.id === (meta as { parentId: string }).parentId);
      const node = sceneElements().find((el) => el.id === (meta as { childId: string }).childId);
      expect(parent?.boundElements).toEqual(expect.arrayContaining([expect.objectContaining({ id: edge.id })]));
      expect(node?.boundElements).toEqual(expect.arrayContaining([expect.objectContaining({ id: edge.id })]));
    }
  });

  it('suppresses Tab/Enter shortcuts while editing text or interacting with inputs', async () => {
    renderEditor();
    await screen.findByText('Mind Map Board');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Start Mind Map' }));
    expect(sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'node')).toHaveLength(1);

    const host = canvasHost();
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    host.append(input, textarea, editable);

    fireEvent.keyDown(input, { key: 'Tab', bubbles: true });
    fireEvent.keyDown(textarea, { key: 'Enter', bubbles: true });
    fireEvent.keyDown(editable, { key: 'Tab', bubbles: true });
    mockExcalidrawApi.state.appState = {
      ...mockExcalidrawApi.state.appState,
      editingTextElement: sceneElements()[0],
    };
    fireEvent.keyDown(host, { key: 'Enter', bubbles: true });
    expect(sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'node')).toHaveLength(1);

    // Once text editing ends, shortcuts work again.
    mockExcalidrawApi.state.appState = { ...mockExcalidrawApi.state.appState, editingTextElement: null };
    fireEvent.keyDown(host, { key: 'Tab', bubbles: true });
    expect(sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'node')).toHaveLength(2);
    input.remove();
    textarea.remove();
    editable.remove();
  });

  it('connects selected shapes, styles connectors, and deletes them safely with Excalidraw history', async () => {
    renderEditor();
    await screen.findByText('Mind Map Board');
    const user = userEvent.setup();

    const shapeA = { id: 'a', type: 'rectangle', x: 0, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null };
    const shapeB = { id: 'b', type: 'ellipse', x: 300, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null };
    mockExcalidrawApi.state.elements = [shapeA, shapeB];
    select('a', 'b');

    expect(screen.getByRole('button', { name: 'Connect Selected Shapes' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Connect Selected Shapes' }));

    const arrow = sceneElements().find((el) => el.type === 'arrow');
    expect(arrow).toBeDefined();
    expect(arrow?.startBinding?.elementId).toBe('a');
    expect(arrow?.endBinding?.elementId).toBe('b');
    expect(arrow?.endArrowhead).toBe('arrow');
    expect(sceneElements().find((el) => el.id === 'a')?.boundElements)
      .toContainEqual({ id: arrow!.id, type: 'arrow' });
    expect(screen.getByRole('button', { name: 'Connector Straight' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connector Curved' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Arrowheads end' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Connector Elbow' }));
    await user.click(screen.getByRole('button', { name: 'Arrowheads both' }));
    await user.click(screen.getByRole('button', { name: 'Stroke Red' }));
    const styled = sceneElements().find((el) => el.id === arrow!.id)!;
    expect(styled.elbowed).toBe(true);
    expect(styled.startArrowhead).toBe('arrow');
    expect(styled.endArrowhead).toBe('arrow');
    expect(styled.strokeColor).toBe('#ef4444');
    expect(mockExcalidrawApi.updateScene).toHaveBeenLastCalledWith(
      expect.objectContaining({ captureUpdate: 'IMMEDIATELY' }),
    );

    // Delete shape A: bound arrow is removed and shape B has no dangling boundElements.
    select('a');
    await user.click(screen.getByRole('button', { name: 'Delete selected' }));
    expect(sceneElements().map((el) => el.id)).toEqual(['b']);
    expect(sceneElements()[0].boundElements ?? []).toEqual([]);
    expect(mockExcalidrawApi.updateScene).toHaveBeenLastCalledWith(
      expect.objectContaining({ captureUpdate: 'IMMEDIATELY' }),
    );
  });

  it('autosaves mind map customData and bindings through WB-3 persistence and restores them on reload', async () => {
    window.localStorage.clear();
    const put = vi.spyOn(api, 'put').mockResolvedValue({
      data: envelope({ ...board, version: 3, documentData: { schemaVersion: 1, elements: [], appState: {}, files: {} } }),
    } as never);

    renderEditor();
    await screen.findByText('Mind Map Board');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Start Mind Map' }));
    await user.click(screen.getByRole('button', { name: 'Add Child' }));

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), { timeout: 3000 });
    const saved = put.mock.calls[0][1] as { expectedVersion: number; documentData: { elements: SceneElement[] } };
    expect(saved.expectedVersion).toBe(2);
    expect(saved.documentData.elements.filter((el) => getMindMapMeta(el as never)?.role === 'node')).toHaveLength(2);
    const savedEdge = saved.documentData.elements.find((el) => getMindMapMeta(el as never)?.role === 'edge');
    expect(savedEdge).toBeDefined();
    expect(savedEdge?.startBinding).toBeDefined();
    expect(savedEdge?.endBinding).toBeDefined();

    // Reload the editor with what was persisted and verify the hierarchy & bindings remain.
    vi.restoreAllMocks();
    vi.spyOn(api, 'get').mockResolvedValue({
      data: envelope({
        ...board,
        version: 3,
        documentData: saved.documentData,
      }),
    } as never);
    renderRoute(
      <ThemeProvider>
        <WhiteboardEditorPage />
      </ThemeProvider>,
      { route: '/whiteboards/wb-mm', path: '/whiteboards/:whiteboardId' },
    );
    await screen.findByText('Mind Map Board');
    expect(sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'node')).toHaveLength(2);
    expect(sceneElements().filter((el) => getMindMapMeta(el as never)?.role === 'edge')).toHaveLength(1);
    const restoredEdge = sceneElements().find((el) => getMindMapMeta(el as never)?.role === 'edge')!;
    expect(restoredEdge.startBinding?.elementId).toBe(savedEdge?.startBinding?.elementId);
    expect(restoredEdge.endBinding?.elementId).toBe(savedEdge?.endBinding?.elementId);
    expect(screen.getByTestId('whiteboard-save-status')).toHaveTextContent('All changes saved');
  });

  it('records mind map edits in Excalidraw-native history via IMMEDIATELY capture updates', async () => {
    renderEditor();
    await screen.findByText('Mind Map Board');
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Start Mind Map' }));
    await user.click(screen.getByRole('button', { name: 'Add Child' }));
    await user.click(screen.getByRole('button', { name: 'Add Sibling' }));
    await user.click(screen.getByRole('button', { name: 'Add Parent' }));
    await user.click(screen.getByRole('button', { name: 'Auto-layout' }));
    await user.click(screen.getByRole('button', { name: 'Delete selected' }));

    const historyCalls = mockExcalidrawApi.updateScene.mock.calls.filter(
      ([scene]) => scene.captureUpdate === 'IMMEDIATELY',
    );
    expect(historyCalls.length).toBeGreaterThanOrEqual(6);

    const host = canvasHost();
    const keydowns: KeyboardEvent[] = [];
    host.addEventListener('keydown', (event) => keydowns.push(event as KeyboardEvent));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await user.click(screen.getByRole('button', { name: 'Redo' }));
    expect(keydowns.map((event) => ({ key: event.key, ctrl: event.ctrlKey, shift: event.shiftKey }))).toEqual([
      { key: 'z', ctrl: true, shift: false },
      { key: 'z', ctrl: true, shift: true },
    ]);
  });
});
