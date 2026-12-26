import { describe, expect, it, vi } from 'vitest';
import { CaptureUpdateAction } from '@excalidraw/excalidraw';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';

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
}));
import {
  applyConnectorAppearance,
  connectSelectedCanvasElements,
  createBoundConnector,
  deleteSelectedCanvasElements,
  deserializeExcalidrawScene,
  getMindMapMeta,
  refreshBoundArrowGeometry,
  serializeExcalidrawScene,
  type WhiteboardSceneApi,
} from '@/components/whiteboards/canvasAdapter';
import {
  addMindMapChild,
  addMindMapParent,
  addMindMapSibling,
  createMindMapRoot,
  deleteMindMapSelection,
  getSelectedMindMapNodeId,
  layoutMindMap,
} from '@/components/whiteboards/mindMapService';

interface FakeApi {
  api: WhiteboardSceneApi;
  elements: OrderedExcalidrawElement[];
  selected: Record<string, boolean>;
  updateCalls: Array<{ captureUpdate?: unknown; elements?: readonly OrderedExcalidrawElement[] }>;
  select: (...ids: string[]) => void;
}

function createFakeApi(): FakeApi {
  const fake: FakeApi = {
    elements: [],
    selected: {},
    updateCalls: [],
    select(...ids: string[]) {
      fake.selected = Object.fromEntries(ids.map((id) => [id, true]));
    },
    api: {} as WhiteboardSceneApi,
  };
  fake.api = {
    getSceneElements: () => fake.elements,
    getAppState: () => ({
      selectedElementIds: fake.selected,
      activeTool: { type: 'selection' },
      zoom: { value: 1 },
      width: 1200,
      height: 800,
      scrollX: 0,
      scrollY: 0,
    }),
    updateScene: (scene: {
      elements?: readonly OrderedExcalidrawElement[];
      appState?: { selectedElementIds?: Record<string, boolean> };
      captureUpdate?: unknown;
    }) => {
      fake.updateCalls.push({ captureUpdate: scene.captureUpdate, elements: scene.elements });
      if (scene.elements) fake.elements = [...scene.elements];
      if (scene.appState?.selectedElementIds) fake.selected = scene.appState.selectedElementIds;
    },
  } as unknown as WhiteboardSceneApi;
  return fake;
}

function element(fake: FakeApi, id: string) {
  const found = fake.elements.find((el) => el.id === id);
  expect(found, `element ${id} should exist`).toBeDefined();
  return found!;
}

function nodes(fake: FakeApi) {
  return fake.elements.filter((el) => getMindMapMeta(el)?.role === 'node');
}

function edges(fake: FakeApi) {
  return fake.elements.filter((el) => getMindMapMeta(el)?.role === 'edge');
}

function meta(fake: FakeApi, id: string) {
  return getMindMapMeta(element(fake, id));
}

function boundArrow(fake: FakeApi, id: string) {
  return element(fake, id) as OrderedExcalidrawElement & {
    startBinding: { elementId: string; focus: number; gap: number };
    endBinding: { elementId: string; focus: number; gap: number };
    points: [number, number][];
    endArrowhead: string | null;
    startArrowhead: string | null;
    elbowed: boolean;
    roundness: { type: number } | null;
  };
}

describe('WB-4 bound connectors', () => {
  it('creates a genuine bound arrow with bidirectional boundElements, arrowhead, and geometry', () => {
    const fake = createFakeApi();
    const source = { id: 's1', type: 'rectangle', x: 0, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null, version: 1 } as unknown as OrderedExcalidrawElement;
    const target = { id: 't1', type: 'ellipse', x: 300, y: 20, width: 100, height: 60, isDeleted: false, boundElements: null, version: 1 } as unknown as OrderedExcalidrawElement;
    fake.elements = [source, target];
    fake.select('s1', 't1');

    const arrowId = connectSelectedCanvasElements(fake.api);
    expect(arrowId).toBeTruthy();
    const arrow = boundArrow(fake, arrowId!);
    expect(arrow.type).toBe('arrow');
    expect(arrow.startBinding.elementId).toBe('s1');
    expect(arrow.endBinding.elementId).toBe('t1');
    expect(arrow.endArrowhead).toBe('arrow');
    expect(arrow.startArrowhead).toBeNull();
    expect(arrow.roundness).toEqual({ type: 2 });
    expect(arrow.x).toBe(100);
    expect(arrow.y).toBe(30);
    expect(arrow.points).toEqual([[0, 0], [200, 20]]);
    expect(element(fake, 's1').boundElements).toContainEqual({ id: arrowId, type: 'arrow' });
    expect(element(fake, 't1').boundElements).toContainEqual({ id: arrowId, type: 'arrow' });
    expect(fake.updateCalls.at(-1)?.captureUpdate).toBe(CaptureUpdateAction.IMMEDIATELY);
  });

  it('updates connector shape, direction, and stroke on selected arrows', () => {
    const fake = createFakeApi();
    fake.elements = [
      { id: 's1', type: 'rectangle', x: 0, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
      { id: 't1', type: 'rectangle', x: 0, y: 200, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
    ];
    const arrowId = createBoundConnector(fake.api, 's1', 't1');
    expect(arrowId).toBeTruthy();

    applyConnectorAppearance(fake.api, {
      shape: 'elbowed',
      direction: 'both',
      strokeColor: '#ef4444',
      strokeWidth: 4,
    });
    const elbow = boundArrow(fake, arrowId!);
    expect(elbow.elbowed).toBe(true);
    expect(elbow.roundness).toBeNull();
    expect(elbow.startArrowhead).toBe('arrow');
    expect(elbow.endArrowhead).toBe('arrow');
    expect(elbow.strokeColor).toBe('#ef4444');
    expect(elbow.strokeWidth).toBe(4);
    expect(elbow.points).toHaveLength(4);
    expect(elbow.startBinding).toMatchObject({ fixedPoint: [0.5, 1] });
    expect(elbow.endBinding).toMatchObject({ fixedPoint: [0.5, 0] });

    applyConnectorAppearance(fake.api, { shape: 'straight', direction: 'none' });
    const straight = boundArrow(fake, arrowId!);
    expect(straight.elbowed).toBe(false);
    expect(straight.roundness).toBeNull();
    expect(straight.points).toHaveLength(2);
    expect(straight.startArrowhead).toBeNull();
    expect(straight.endArrowhead).toBeNull();
    expect('fixedPoint' in straight.startBinding).toBe(false);
  });

  it('keeps bound connectors attached when a connected node moves', () => {
    const fake = createFakeApi();
    fake.elements = [
      { id: 's1', type: 'rectangle', x: 0, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
      { id: 't1', type: 'rectangle', x: 300, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
    ];
    const arrowId = createBoundConnector(fake.api, 's1', 't1')!;
    expect(boundArrow(fake, arrowId).x).toBe(100);
    expect(boundArrow(fake, arrowId).points).toEqual([[0, 0], [200, 0]]);

    // Move the source shape programmatically, then recompute bound arrow paths.
    fake.elements = fake.elements.map((el) =>
      el.id === 's1' ? ({ ...el, x: 50, y: 120, version: el.version + 1 } as OrderedExcalidrawElement) : el,
    );
    fake.elements = refreshBoundArrowGeometry(fake.elements);

    const arrow = boundArrow(fake, arrowId);
    expect(arrow.startBinding.elementId).toBe('s1');
    expect(arrow.endBinding.elementId).toBe('t1');
    expect(arrow.x).toBe(150);
    expect(arrow.y).toBe(150);
    expect(arrow.points).toEqual([[0, 0], [150, -120]]);
  });

  it('cleans up bound arrows and boundElements when deleting a connected shape', () => {
    const fake = createFakeApi();
    fake.elements = [
      { id: 's1', type: 'rectangle', x: 0, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
      { id: 't1', type: 'rectangle', x: 300, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
      { id: 'other', type: 'diamond', x: 600, y: 0, width: 100, height: 60, isDeleted: false, boundElements: null } as unknown as OrderedExcalidrawElement,
    ];
    const arrowId = createBoundConnector(fake.api, 's1', 't1')!;
    fake.select('s1');
    deleteSelectedCanvasElements(fake.api);

    expect(fake.elements.map((el) => el.id)).toEqual(['t1', 'other']);
    expect(element(fake, 't1').boundElements ?? []).toEqual([]);
    expect(fake.updateCalls.at(-1)?.captureUpdate).toBe(CaptureUpdateAction.IMMEDIATELY);
    expect(fake.elements.some((el) => el.id === arrowId)).toBe(false);
  });
});

describe('WB-4 mind map hierarchy', () => {
  it('creates a root, nested children, siblings, and parent nodes with hierarchy metadata', () => {
    const fake = createFakeApi();
    const rootId = createMindMapRoot(fake.api, { text: 'Project' });
    expect(meta(fake, rootId)).toEqual({ role: 'node', rootId, parentId: null, level: 0 });
    expect(fake.elements.find((el) => el.type === 'text' && (el as { containerId?: string }).containerId === rootId))
      .toMatchObject({ text: 'Project', containerId: rootId });

    const childId = addMindMapChild(fake.api, rootId)!;
    const siblingId = addMindMapSibling(fake.api, childId)!;
    const grandChildId = addMindMapChild(fake.api, childId)!;

    expect(meta(fake, childId)).toEqual({ role: 'node', rootId, parentId: rootId, level: 1 });
    expect(meta(fake, siblingId)).toEqual({ role: 'node', rootId, parentId: rootId, level: 1 });
    expect(meta(fake, grandChildId)).toEqual({ role: 'node', rootId, parentId: childId, level: 2 });
    expect(edges(fake)).toHaveLength(3);
    for (const rawEdge of edges(fake)) {
      const edgeMeta = getMindMapMeta(rawEdge);
      expect(edgeMeta?.role).toBe('edge');
      if (edgeMeta?.role !== 'edge') continue;
      const edge = boundArrow(fake, rawEdge.id);
      expect(edge.startBinding.elementId).toBe(edgeMeta.parentId);
      expect(edge.endBinding.elementId).toBe(edgeMeta.childId);
      expect(edge.endArrowhead).toBe('arrow');
      expect(element(fake, edgeMeta.parentId).boundElements)
        .toContainEqual({ id: edge.id, type: 'arrow' });
    }

    const insertedParentId = addMindMapParent(fake.api, grandChildId)!;
    expect(meta(fake, insertedParentId)).toEqual({
      role: 'node',
      rootId,
      parentId: childId,
      level: 2,
    });
    expect(meta(fake, grandChildId)).toEqual({
      role: 'node',
      rootId,
      parentId: insertedParentId,
      level: 3,
    });
    expect(nodes(fake)).toHaveLength(5);
    expect(edges(fake)).toHaveLength(4);
    expect(fake.updateCalls.every((call) => call.captureUpdate === CaptureUpdateAction.IMMEDIATELY)).toBe(true);
  });

  it('inserts a new root above the existing root and updates every descendant level and rootId', () => {
    const fake = createFakeApi();
    const rootId = createMindMapRoot(fake.api);
    const childId = addMindMapChild(fake.api, rootId)!;
    const grandChildId = addMindMapChild(fake.api, childId)!;

    const newRootId = addMindMapParent(fake.api, rootId)!;
    expect(meta(fake, newRootId)).toEqual({ role: 'node', rootId: newRootId, parentId: null, level: 0 });
    expect(meta(fake, rootId)).toEqual({ role: 'node', rootId: newRootId, parentId: newRootId, level: 1 });
    expect(meta(fake, childId)).toEqual({ role: 'node', rootId: newRootId, parentId: rootId, level: 2 });
    expect(meta(fake, grandChildId)).toEqual({ role: 'node', rootId: newRootId, parentId: childId, level: 3 });
    expect(edges(fake)).toHaveLength(3);
    for (const edge of edges(fake)) {
      expect(getMindMapMeta(edge)).toMatchObject({ role: 'edge', rootId: newRootId });
    }
  });

  it('safely deletes a connected node by reparenting its children and removing dangling edges', () => {
    const fake = createFakeApi();
    const rootId = createMindMapRoot(fake.api);
    const branchId = addMindMapChild(fake.api, rootId)!;
    const leafId = addMindMapChild(fake.api, branchId)!;
    const otherId = addMindMapChild(fake.api, rootId)!;
    const unrelated = { id: 'unrelated', type: 'rectangle', x: 900, y: 900, width: 80, height: 40, isDeleted: false } as unknown as OrderedExcalidrawElement;
    fake.elements.push(unrelated);

    fake.select();
    expect(getSelectedMindMapNodeId(fake.api)).toBeNull();
    fake.select(branchId);
    expect(getSelectedMindMapNodeId(fake.api)).toBe(branchId);
    expect(deleteMindMapSelection(fake.api)).toBe(true);

    expect(fake.elements.map((el) => el.id)).not.toContain(branchId);
    expect(fake.elements.map((el) => el.id)).toContain('unrelated');
    expect(meta(fake, leafId)).toEqual({ role: 'node', rootId, parentId: rootId, level: 1 });
    expect(meta(fake, otherId)).toEqual({ role: 'node', rootId, parentId: rootId, level: 1 });
    expect(edges(fake)).toHaveLength(2);
    for (const rawEdge of edges(fake)) {
      const edgeMeta = getMindMapMeta(rawEdge);
      if (edgeMeta?.role !== 'edge') throw new Error('Expected edge metadata');
      const edge = boundArrow(fake, rawEdge.id);
      const parent = element(fake, edgeMeta.parentId);
      const child = element(fake, edgeMeta.childId);
      expect(edge.startBinding.elementId).toBe(parent.id);
      expect(edge.endBinding.elementId).toBe(child.id);
      expect(parent.boundElements).toContainEqual({ id: edge.id, type: 'arrow' });
      expect(child.boundElements).toContainEqual({ id: edge.id, type: 'arrow' });
    }
    expect(fake.updateCalls.at(-1)?.captureUpdate).toBe(CaptureUpdateAction.IMMEDIATELY);
  });

  it('promotes a child to root when the central topic is deleted', () => {
    const fake = createFakeApi();
    const rootId = createMindMapRoot(fake.api);
    const childId = addMindMapChild(fake.api, rootId)!;
    const grandChildId = addMindMapChild(fake.api, childId)!;

    fake.select(rootId);
    deleteMindMapSelection(fake.api);

    expect(nodes(fake).map((el) => el.id)).toEqual([childId, grandChildId]);
    expect(meta(fake, childId)).toEqual({ role: 'node', rootId: childId, parentId: null, level: 0 });
    expect(meta(fake, grandChildId)).toEqual({ role: 'node', rootId: childId, parentId: childId, level: 1 });
    expect(edges(fake)).toHaveLength(1);
    expect(getMindMapMeta(edges(fake)[0])).toEqual({
      role: 'edge',
      rootId: childId,
      parentId: childId,
      childId: grandChildId,
    });
  });

  it('applies deterministic non-overlapping auto-layout and keeps bound connectors aligned', () => {
    const fake = createFakeApi();
    const rootId = createMindMapRoot(fake.api);
    const a = addMindMapChild(fake.api, rootId)!;
    const b = addMindMapChild(fake.api, rootId)!;
    const a1 = addMindMapChild(fake.api, a)!;
    // Scramble positions to prove layout recomputes them.
    fake.elements = fake.elements.map((el) =>
      el.id === a ? { ...el, x: 1200, y: -400 } as OrderedExcalidrawElement : el,
    );

    expect(layoutMindMap(fake.api, b)).toBe(true);
    const first = fake.elements.map((el) => ({ id: el.id, x: el.x, y: el.y }));

    const root = element(fake, rootId);
    const nodeA = element(fake, a);
    const nodeB = element(fake, b);
    const nodeA1 = element(fake, a1);
    expect(nodeA.x).toBe(nodeB.x);
    expect(nodeA1.x).toBeGreaterThan(nodeA.x + nodeA.width);
    expect(nodeA.y + nodeA.height).toBeLessThan(nodeB.y);
    expect(Math.abs(root.y + root.height / 2 - ((nodeA.y + nodeB.y + nodeB.height) / 2))).toBeLessThan(2);

    for (const rawEdge of edges(fake)) {
      const edgeMeta = getMindMapMeta(rawEdge);
      if (edgeMeta?.role !== 'edge') throw new Error('Expected edge metadata');
      const edge = boundArrow(fake, rawEdge.id);
      const parent = element(fake, edgeMeta.parentId);
      const child = element(fake, edgeMeta.childId);
      expect(edge.x).toBeGreaterThanOrEqual(parent.x);
      expect(edge.y + edge.points[edge.points.length - 1][1]).toBeGreaterThanOrEqual(child.y);
    }
    const label = fake.elements.find((el) => el.type === 'text' && (el as { containerId?: string }).containerId === a);
    expect(label?.x).toBe(nodeA.x + 12);

    layoutMindMap(fake.api, a1);
    expect(fake.elements.map((el) => ({ id: el.id, x: el.x, y: el.y }))).toEqual(first);
  });
});

describe('WB-4 serialization and restoration', () => {
  it('preserves mind map customData, bindings, and arrowheads across serialize/deserialize/restore', () => {
    const fake = createFakeApi();
    const rootId = createMindMapRoot(fake.api, { text: 'Research' });
    const childId = addMindMapChild(fake.api, rootId)!;
    fake.select(edges(fake)[0].id);
    applyConnectorAppearance(fake.api, { direction: 'both', shape: 'curved' });

    const serialized = serializeExcalidrawScene(fake.elements, {}, {});
    expect(serialized.elements).toHaveLength(5);
    const restored = deserializeExcalidrawScene(serialized);
    const repaired = restored.elements;

    const root = repaired.find((el) => el.id === rootId);
    const child = repaired.find((el) => el.id === childId);
    const edge = repaired.find((el) => el.type === 'arrow');
    expect(root?.customData).toEqual({ mindMap: { role: 'node', rootId, parentId: null, level: 0 } });
    expect(child?.customData).toEqual({ mindMap: { role: 'node', rootId, parentId: rootId, level: 1 } });
    expect(edge?.customData).toEqual({
      mindMap: { role: 'edge', rootId, parentId: rootId, childId },
    });
    expect(edge).toMatchObject({
      startBinding: { elementId: rootId, focus: 0, gap: 4 },
      endBinding: { elementId: childId, focus: 0, gap: 4 },
      startArrowhead: 'arrow',
      endArrowhead: 'arrow',
      roundness: { type: 2 },
    });
    expect(root?.boundElements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: edge?.id, type: 'arrow' }),
        expect.objectContaining({ type: 'text' }),
      ]),
    );
    expect(child?.boundElements).toEqual(expect.arrayContaining([expect.objectContaining({ id: edge?.id, type: 'arrow' })]));
  });
});
