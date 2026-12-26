import { describe, expect, it, vi } from 'vitest';
vi.mock('@excalidraw/excalidraw', () => ({
  CaptureUpdateAction: { IMMEDIATELY: 'IMMEDIATELY', NEVER: 'NEVER', EVENTUALLY: 'EVENTUALLY' },
  newElementWith: (element: Record<string, unknown>, updates: Record<string, unknown>) => ({
    ...element,
    ...updates,
    version: Number(element.version ?? 1) + 1,
  }),
}));
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import {
  alignCanvasElements,
  deleteCanvasLayerById,
  deserializeExcalidrawScene,
  distributeCanvasElements,
  getCanvasElements,
  getDocumentContentFingerprint,
  hideCanvasLayers,
  isLayerHidden,
  readCanvasSnapshot,
  reorderCanvasLayer,
  renameCanvasLayer,
  serializeExcalidrawScene,
  showCanvasLayers,
  toggleCanvasLayerLock,
  groupCanvasElements,
  ungroupCanvasElements,
  type WhiteboardSceneApi,
} from '@/components/whiteboards/canvasAdapter';

function shape(id: string, x: number, y: number, width = 20, height = 20, angle = 0) {
  return {
    id,
    type: 'rectangle',
    x,
    y,
    width,
    height,
    angle,
    index: null,
    groupIds: [],
    isDeleted: false,
    locked: false,
    version: 1,
    versionNonce: 1,
    boundElements: null,
    customData: {},
  } as unknown as OrderedExcalidrawElement;
}

function fakeApi(initial: OrderedExcalidrawElement[], selectedIds: string[] = []) {
  let elements = [...initial];
  let selected = Object.fromEntries(selectedIds.map((id) => [id, true]));
  const api = {
    getSceneElements: () => elements.filter((element) => !element.isDeleted),
    getSceneElementsIncludingDeleted: () => elements,
    getAppState: () => ({ selectedElementIds: selected }),
    updateScene: (scene: {
      elements?: readonly OrderedExcalidrawElement[];
      appState?: { selectedElementIds?: Record<string, boolean> };
    }) => {
      if (scene.elements) elements = [...scene.elements];
      if (scene.appState?.selectedElementIds) selected = scene.appState.selectedElementIds;
    },
  } as unknown as WhiteboardSceneApi;
  return {
    api,
    elements: () => elements,
    selected: () => selected,
  };
}

describe('whiteboard layers and arrangement (WB-5)', () => {
  it('shows topmost layers first, renames, reorders, locks, and deletes safely', () => {
    const fake = fakeApi([shape('back', 0, 0), shape('front', 30, 0)], ['back']);
    const snapshot = readCanvasSnapshot({}, fake.elements());
    expect(snapshot.layerEntries.map((entry) => entry.elementId)).toEqual(['front', 'back']);

    expect(renameCanvasLayer(fake.api, 'back', 'Foundation')).toBe(true);
    expect(readCanvasSnapshot({}, fake.elements()).layerEntries.find((entry) => entry.elementId === 'back')?.name)
      .toBe('Foundation');
    expect(reorderCanvasLayer(fake.api, 'front')).toBe(true);
    expect(fake.elements().map((element) => element.id)).toEqual(['front', 'back']);

    expect(toggleCanvasLayerLock(fake.api)).toBe(true);
    expect(fake.elements().find((element) => element.id === 'back')?.locked).toBe(true);
    expect(deleteCanvasLayerById(fake.api, ['back'])).toBe(true);
    expect(fake.elements().map((element) => element.id)).toEqual(['front']);
  });

  it('soft-hides, serializes, reloads, and restores hidden elements without losing them', () => {
    const fake = fakeApi([shape('shape', 0, 0), shape('other', 60, 0)], ['shape']);
    expect(hideCanvasLayers(fake.api)).toBe(true);
    expect(isLayerHidden(fake.elements()[0])).toBe(true);
    expect(fake.api.getSceneElements()).toHaveLength(1);
    expect(getCanvasElements(fake.api)).toHaveLength(2);

    const snapshot = readCanvasSnapshot({}, getCanvasElements(fake.api));
    expect(snapshot.layers.hiddenCount).toBe(1);
    expect(snapshot.layerEntries.find((entry) => entry.elementId === 'shape')?.hidden).toBe(true);
    const saved = serializeExcalidrawScene(getCanvasElements(fake.api), {}, {});
    expect(saved.elements).toHaveLength(2);
    expect(getDocumentContentFingerprint(saved)).not.toEqual(
      getDocumentContentFingerprint(serializeExcalidrawScene([shape('shape', 0, 0), shape('other', 60, 0)], {}, {})),
    );
    expect(getDocumentContentFingerprint(saved)).toEqual(
      getDocumentContentFingerprint(serializeExcalidrawScene(deserializeExcalidrawScene(saved).elements as unknown as OrderedExcalidrawElement[], {}, {})),
    );
    expect(deserializeExcalidrawScene(saved).elements).toContainEqual(expect.objectContaining({
      id: 'shape',
      isDeleted: true,
      customData: { youdemyLayer: expect.objectContaining({ hidden: true }) },
    }));

    const reopened = fakeApi(deserializeExcalidrawScene(saved).elements as unknown as OrderedExcalidrawElement[]);
    expect(showCanvasLayers(reopened.api)).toBe(true);
    expect(reopened.elements().every((element) => !element.isDeleted)).toBe(true);

    const hiddenAgain = fakeApi(getCanvasElements(fake.api) as OrderedExcalidrawElement[]);
    expect(deleteCanvasLayerById(hiddenAgain.api, ['shape'])).toBe(true);
    expect(hiddenAgain.elements().map((element) => element.id)).toEqual(['other']);
  });

  it('does not treat ordinary deleted renamed elements as hidden layers', () => {
    const renamedAndDeleted = {
      ...shape('deleted', 0, 0),
      isDeleted: true,
      customData: { youdemyLayer: { name: 'Renamed' } },
    } as unknown as OrderedExcalidrawElement;
    const fake = fakeApi([renamedAndDeleted]);
    const saved = serializeExcalidrawScene(fake.elements(), {}, {});
    expect(saved.elements).toEqual([]);
    expect(showCanvasLayers(fake.api)).toBe(false);
  });

  it('groups and ungroups natively while retaining element ids and bound text', () => {
    const first = { ...shape('first', 0, 0), boundElements: [{ id: 'label', type: 'text' }] } as unknown as OrderedExcalidrawElement;
    const label = { ...shape('label', 4, 4, 12, 8), type: 'text', containerId: 'first' } as unknown as OrderedExcalidrawElement;
    const second = shape('second', 40, 0);
    const fake = fakeApi([first, label, second], ['first', 'second']);
    expect(groupCanvasElements(fake.api)).toBe(true);
    const grouped = fake.elements().filter((element) => element.groupIds?.length);
    expect(new Set(grouped.map((element) => element.groupIds.at(-1))).size).toBe(1);
    expect(grouped.map((element) => element.id)).toEqual(['first', 'label', 'second']);
    expect(ungroupCanvasElements(fake.api)).toBe(true);
    expect(fake.elements().every((element) => element.groupIds?.length === 0)).toBe(true);
    expect(fake.elements().find((element) => element.id === 'first')?.boundElements).toEqual([{ id: 'label', type: 'text' }]);
  });

  it('aligns all six edges and centers using rotated bounds while preserving bound arrows', () => {
    const first = shape('first', 0, 0, 20, 10);
    const second = shape('second', 60, 40, 10, 20);
    const arrow = {
      ...shape('connector', 20, 5, 40, 35),
      type: 'arrow',
      startBinding: { elementId: 'first' },
      endBinding: { elementId: 'second' },
    } as unknown as OrderedExcalidrawElement;
    const modes = ['left', 'center', 'right', 'top', 'middle', 'bottom'] as const;
    for (const mode of modes) {
      const fake = fakeApi([first, second, arrow], ['first', 'second']);
      expect(alignCanvasElements(fake.api, mode)).toBe(true);
      expect(fake.elements().map((element) => element.id)).toEqual(['first', 'second', 'connector']);
      expect((fake.elements()[2] as { startBinding?: { elementId: string } }).startBinding?.elementId).toBe('first');
      expect(fake.elements()[0].id).toBe('first');
      expect(fake.elements()[1].id).toBe('second');
      const bounds = fake.elements().slice(0, 2).map((element) => ({
        left: element.x,
        right: element.x + element.width,
        top: element.y,
        bottom: element.y + element.height,
        centerX: element.x + element.width / 2,
        centerY: element.y + element.height / 2,
      }));
      if (mode === 'left') expect(bounds[0].left).toBeCloseTo(bounds[1].left);
      if (mode === 'center') expect(bounds[0].centerX).toBeCloseTo(bounds[1].centerX);
      if (mode === 'right') expect(bounds[0].right).toBeCloseTo(bounds[1].right);
      if (mode === 'top') expect(bounds[0].top).toBeCloseTo(bounds[1].top);
      if (mode === 'middle') expect(bounds[0].centerY).toBeCloseTo(bounds[1].centerY);
      if (mode === 'bottom') expect(bounds[0].bottom).toBeCloseTo(bounds[1].bottom);
    }

    const rotated = fakeApi([shape('rotated', 0, 0, 20, 10, Math.PI / 4), shape('plain', 60, 40, 10, 20)], ['rotated', 'plain']);
    expect(alignCanvasElements(rotated.api, 'left')).toBe(true);
    const rotatedBounds = rotated.elements().map((element) => {
      const centerX = element.x + element.width / 2;
      const extent = (element.width * Math.SQRT1_2 + element.height * Math.SQRT1_2);
      return element.angle
        ? centerX - extent / 2
        : element.x;
    });
    expect(rotatedBounds[0]).toBeCloseTo(rotatedBounds[1]);
  });

  it('distributes horizontally and vertically and rejects too few selected objects', () => {
    const initial = [shape('a', 0, 0), shape('b', 50, 80), shape('c', 130, 20)];
    const horizontal = fakeApi(initial, ['a', 'b', 'c']);
    expect(distributeCanvasElements(horizontal.api, 'horizontal')).toBe(true);
    const xs = horizontal.elements().map((element) => element.x);
    expect(xs[1] - xs[0]).toBeCloseTo(xs[2] - xs[1]);

    const vertical = fakeApi(initial, ['a', 'b', 'c']);
    expect(distributeCanvasElements(vertical.api, 'vertical')).toBe(true);
    const ys = vertical.elements().map((element) => element.y).sort((a, b) => a - b);
    expect(ys[1] - ys[0]).toBeCloseTo(ys[2] - ys[1]);

    const tooFew = fakeApi(initial.slice(0, 2), ['a', 'b']);
    expect(distributeCanvasElements(tooFew.api, 'horizontal')).toBe(false);

    const equalSpacing = fakeApi(initial, ['a', 'b', 'c']);
    expect(distributeCanvasElements(equalSpacing.api, 'equalSpacingHorizontal')).toBe(true);
    const centers = equalSpacing.elements()
      .map((element) => element.x + element.width / 2)
      .sort((a, b) => a - b);
    expect(centers[1] - centers[0]).toBeCloseTo(centers[2] - centers[1]);
  });
});
