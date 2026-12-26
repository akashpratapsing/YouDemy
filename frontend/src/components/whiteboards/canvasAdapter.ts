import { CaptureUpdateAction, newElementWith } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState, BinaryFiles, ToolType } from '@excalidraw/excalidraw/types';
import type { WhiteboardDocument } from '@/types/api';

export type WhiteboardSceneApi = ExcalidrawImperativeAPI;

export type WhiteboardTool =
  | 'selection'
  | 'hand'
  | 'freedraw'
  | 'eraser'
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'line'
  | 'arrow'
  | 'text'
  | 'sticky-note';

export type ExcalidrawTool = ToolType;

export type FillStyle = 'hachure' | 'cross-hatch' | 'solid';
export type ConnectorShape = 'straight' | 'curved' | 'elbowed';
export type ConnectorDirection = 'end' | 'start' | 'both' | 'none';

export interface ConnectorAppearance {
  shape: ConnectorShape;
  direction: ConnectorDirection;
}

export interface ConnectorStylePatch extends Partial<ConnectorAppearance> {
  strokeColor?: string;
  strokeWidth?: number;
}

export interface MindMapNodeMeta {
  role: 'node';
  rootId: string;
  parentId: string | null;
  level: number;
}

export interface MindMapEdgeMeta {
  role: 'edge';
  rootId: string;
  parentId: string;
  childId: string;
}

export type MindMapMeta = MindMapNodeMeta | MindMapEdgeMeta;

export interface MindMapCapabilities {
  addChild: boolean;
  addSibling: boolean;
  addParent: boolean;
  autoLayout: boolean;
  connect: boolean;
}

export function getMindMapMeta(element: OrderedExcalidrawElement): MindMapMeta | null {
  const custom = (element as { customData?: { mindMap?: MindMapMeta } }).customData;
  return custom?.mindMap ?? null;
}

export interface CanvasStyleState {
  strokeColor: string;
  backgroundColor: string;
  strokeWidth: number;
  fillStyle: FillStyle;
  opacity: number;
  fontSize: number;
}

export interface CanvasSnapshot {
  activeTool: WhiteboardTool;
  selectedElementIds: string[];
  selectedElementTypes: string[];
  elementCount: number;
  zoomPercent: number;
  gridEnabled: boolean;
  style: CanvasStyleState;
  connector: ConnectorAppearance;
  mindMap: MindMapCapabilities;
}

export interface StyleCapabilities {
  strokeColor: boolean;
  fillColor: boolean;
  strokeWidth: boolean;
  fillStyle: boolean;
  opacity: boolean;
  fontSize: boolean;
  strokeColorLabel: 'Stroke' | 'Text';
  connector: boolean;
}

export const EMPTY_WHITEBOARD_DOCUMENT: WhiteboardDocument = {
  schemaVersion: 1,
  elements: [],
  appState: {},
  files: {},
};

export const DEFAULT_STICKY_COLOR = '#fef08a';
export const DEFAULT_STROKE_COLOR = '#1e293b';
export const DEFAULT_GRID_SIZE = 20;

export const STROKE_COLORS = [
  { label: 'Ink', value: '#1e293b' },
  { label: 'Slate', value: '#64748b' },
  { label: 'Red', value: '#ef4444' },
  { label: 'Orange', value: '#f97316' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Green', value: '#22c55e' },
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Violet', value: '#8b5cf6' },
] as const;

export const FILL_COLORS = [
  { label: 'Transparent', value: 'transparent' },
  { label: 'Sticky yellow', value: '#fef08a' },
  { label: 'Mint', value: '#bbf7d0' },
  { label: 'Sky', value: '#bfdbfe' },
  { label: 'Blush', value: '#fecaca' },
  { label: 'Lavender', value: '#e9d5ff' },
  { label: 'White', value: '#ffffff' },
] as const;

export const STROKE_WIDTHS = [
  { label: 'Thin', value: 1 },
  { label: 'Medium', value: 2 },
  { label: 'Bold', value: 4 },
] as const;

export const FILL_STYLES: ReadonlyArray<{ label: string; value: FillStyle }> = [
  { label: 'Solid', value: 'solid' },
  { label: 'Hachure', value: 'hachure' },
  { label: 'Cross-hatch', value: 'cross-hatch' },
];

export const OPACITY_LEVELS = [25, 50, 75, 100] as const;
export const FONT_SIZES = [16, 20, 28, 36] as const;

export type CanvasShortcut = 'undo' | 'redo' | 'zoomIn' | 'zoomOut' | 'resetZoom';

const SHORTCUT_KEYS: Record<CanvasShortcut, KeyboardEventInit> = {
  undo: { key: 'z', code: 'KeyZ', ctrlKey: true, metaKey: true },
  redo: { key: 'z', code: 'KeyZ', ctrlKey: true, metaKey: true, shiftKey: true },
  zoomIn: { key: '+', code: 'Equal', ctrlKey: true, metaKey: true },
  zoomOut: { key: '-', code: 'Minus', ctrlKey: true, metaKey: true },
  resetZoom: { key: '0', code: 'Digit0', ctrlKey: true, metaKey: true },
};

const SHAPE_TOOLS: WhiteboardTool[] = ['rectangle', 'ellipse', 'diamond', 'sticky-note'];
const LINEAR_TOOLS: WhiteboardTool[] = ['line', 'arrow', 'freedraw'];
const BINDABLE_TYPES = new Set(['rectangle', 'ellipse', 'diamond', 'text', 'image', 'iframe', 'embeddable', 'frame', 'magicframe']);

const DEFAULT_CONNECTOR: ConnectorAppearance = { shape: 'curved', direction: 'end' };

function isShapeType(type: string): boolean {
  return type === 'rectangle' || type === 'diamond' || type === 'ellipse';
}

function isLinearType(type: string): boolean {
  return type === 'line' || type === 'arrow' || type === 'freedraw';
}

export function isBindableCanvasElement(element: OrderedExcalidrawElement): boolean {
  return !element.isDeleted && BINDABLE_TYPES.has(element.type);
}

function bumpElement<T extends OrderedExcalidrawElement>(
  element: T,
  updates: Record<string, unknown>,
): T {
  return {
    ...element,
    ...updates,
    version: (element.version ?? 1) + 1,
    versionNonce: Math.floor(Math.random() * 2_000_000_000),
  } as T;
}

function readConnectorAppearance(
  arrow?: OrderedExcalidrawElement,
  appState?: Partial<AppState>,
): ConnectorAppearance {
  if (arrow) {
    const shape: ConnectorShape = (arrow as { elbowed?: boolean }).elbowed
      ? 'elbowed'
      : arrow.roundness
        ? 'curved'
        : 'straight';
    const start = (arrow as { startArrowhead?: string | null }).startArrowhead;
    const end = (arrow as { endArrowhead?: string | null }).endArrowhead;
    const direction: ConnectorDirection =
      start && end ? 'both' : start ? 'start' : end ? 'end' : 'none';
    return { shape, direction };
  }
  if (!appState) return DEFAULT_CONNECTOR;
  const arrowType = (appState as { currentItemArrowType?: string }).currentItemArrowType;
  const shape: ConnectorShape =
    arrowType === 'sharp' ? 'straight' : arrowType === 'elbow' ? 'elbowed' : DEFAULT_CONNECTOR.shape;
  const start = appState.currentItemStartArrowhead;
  const end = appState.currentItemEndArrowhead;
  const direction: ConnectorDirection =
    start === undefined && end === undefined
      ? DEFAULT_CONNECTOR.direction
      : start && end
        ? 'both'
        : start
          ? 'start'
          : end
            ? 'end'
            : 'none';
  return { shape, direction };
}

function arrowTypeFor(shape: ConnectorShape): 'sharp' | 'round' | 'elbow' {
  return shape === 'straight' ? 'sharp' : shape === 'elbowed' ? 'elbow' : 'round';
}

function arrowheadsFor(direction: ConnectorDirection): {
  startArrowhead: 'arrow' | null;
  endArrowhead: 'arrow' | null;
} {
  return {
    startArrowhead: direction === 'start' || direction === 'both' ? 'arrow' : null,
    endArrowhead: direction === 'end' || direction === 'both' ? 'arrow' : null,
  };
}

/**
 * Computes boundary attachment geometry between two bindable elements.
 * Uses a horizontal or vertical anchor based on the dominant center-to-center axis.
 */
export function computeConnectorGeometry(
  source: OrderedExcalidrawElement,
  target: OrderedExcalidrawElement,
  shape: ConnectorShape = 'curved',
): {
  x: number;
  y: number;
  width: number;
  height: number;
  points: [number, number][];
  startFixedPoint: [number, number];
  endFixedPoint: [number, number];
} {
  const sCx = source.x + source.width / 2;
  const sCy = source.y + source.height / 2;
  const tCx = target.x + target.width / 2;
  const tCy = target.y + target.height / 2;
  const dx = tCx - sCx;
  const dy = tCy - sCy;

  let startX = sCx;
  let startY = sCy;
  let endX = tCx;
  let endY = tCy;
  let startFixedPoint: [number, number] = [0.5, 0.5];
  let endFixedPoint: [number, number] = [0.5, 0.5];
  const horizontal = Math.abs(dx) >= Math.abs(dy);

  if (horizontal) {
    if (dx >= 0) {
      startX = source.x + source.width;
      endX = target.x;
      startFixedPoint = [1, 0.5];
      endFixedPoint = [0, 0.5];
    } else {
      startX = source.x;
      endX = target.x + target.width;
      startFixedPoint = [0, 0.5];
      endFixedPoint = [1, 0.5];
    }
  } else if (dy >= 0) {
    startY = source.y + source.height;
    endY = target.y;
    startFixedPoint = [0.5, 1];
    endFixedPoint = [0.5, 0];
  } else {
    startY = source.y;
    endY = target.y + target.height;
    startFixedPoint = [0.5, 0];
    endFixedPoint = [0.5, 1];
  }

  const relX = endX - startX;
  const relY = endY - startY;
  const points: [number, number][] =
    shape === 'elbowed'
      ? horizontal
        ? [[0, 0], [relX / 2, 0], [relX / 2, relY], [relX, relY]]
        : [[0, 0], [0, relY / 2], [relX, relY / 2], [relX, relY]]
      : [[0, 0], [relX, relY]];

  return {
    x: startX,
    y: startY,
    width: Math.abs(relX),
    height: Math.abs(relY),
    points,
    startFixedPoint,
    endFixedPoint,
  };
}

/**
 * Recomputes geometry for every bound arrow after programmatic node movement
 * (interactive dragging is handled by Excalidraw's own updateBoundElements).
 */
export function refreshBoundArrowGeometry<T extends OrderedExcalidrawElement>(
  elements: readonly T[],
): T[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  return elements.map((element) => {
    if (element.isDeleted || element.type !== 'arrow') return element;
    const startId = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
    const endId = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
    const source = startId ? byId.get(startId) : undefined;
    const target = endId ? byId.get(endId) : undefined;
    if (!source || !target || source.isDeleted || target.isDeleted) return element;
    const shape: ConnectorShape = (element as { elbowed?: boolean }).elbowed
      ? 'elbowed'
      : element.roundness
        ? 'curved'
        : 'straight';
    const geom = computeConnectorGeometry(source, target, shape);
    const startBinding = (element as { startBinding?: Record<string, unknown> | null }).startBinding;
    const endBinding = (element as { endBinding?: Record<string, unknown> | null }).endBinding;
    const updates: Record<string, unknown> = {
      x: geom.x,
      y: geom.y,
      width: geom.width,
      height: geom.height,
      points: geom.points,
      ...(shape === 'elbowed'
        ? {
            startBinding: startBinding
              ? { ...startBinding, fixedPoint: geom.startFixedPoint }
              : null,
            endBinding: endBinding
              ? { ...endBinding, fixedPoint: geom.endFixedPoint }
              : null,
          }
        : {}),
    };
    return bumpElement(element, updates);
  });
}

export interface BoundArrowOptions {
  id?: string;
  source: OrderedExcalidrawElement;
  target: OrderedExcalidrawElement;
  shape?: ConnectorShape;
  direction?: ConnectorDirection;
  strokeColor?: string;
  strokeWidth?: number;
  customData?: Record<string, unknown>;
}

/**
 * Creates a genuine Excalidraw bound arrow with bidirectional binding metadata.
 */
export function createBoundArrowElement(opts: BoundArrowOptions): OrderedExcalidrawElement {
  const id = opts.id ?? (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `arrow-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
  const shape = opts.shape ?? DEFAULT_CONNECTOR.shape;
  const direction = opts.direction ?? DEFAULT_CONNECTOR.direction;
  const geom = computeConnectorGeometry(opts.source, opts.target, shape);
  const arrowheads = arrowheadsFor(direction);
  const elbowed = shape === 'elbowed';
  const seed = Math.floor(Math.random() * 2_000_000_000);
  return {
    id,
    type: 'arrow',
    x: geom.x,
    y: geom.y,
    width: geom.width,
    height: geom.height,
    angle: 0,
    strokeColor: opts.strokeColor ?? DEFAULT_STROKE_COLOR,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: opts.strokeWidth ?? 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: shape === 'curved' ? { type: 2 } : null,
    seed,
    version: 1,
    versionNonce: seed,
    isDeleted: false,
    boundElements: null,
    updated: Date.now(),
    link: null,
    locked: false,
    points: geom.points,
    lastCommittedPoint: null,
    startBinding: {
      elementId: opts.source.id,
      focus: 0,
      gap: 4,
      ...(elbowed ? { fixedPoint: geom.startFixedPoint } : {}),
    },
    endBinding: {
      elementId: opts.target.id,
      focus: 0,
      gap: 4,
      ...(elbowed ? { fixedPoint: geom.endFixedPoint } : {}),
    },
    ...arrowheads,
    elbowed,
    ...(elbowed ? { fixedSegments: null, startIsSpecial: null, endIsSpecial: null } : {}),
    ...(opts.customData ? { customData: opts.customData } : {}),
  } as unknown as OrderedExcalidrawElement;
}

export function appendBoundArrow(
  element: OrderedExcalidrawElement,
  arrowId: string,
): OrderedExcalidrawElement {
  const existing = (element.boundElements ?? []) as Array<{ id: string; type: string }>;
  if (existing.some((item) => item.id === arrowId)) return element;
  return bumpElement(element, {
    boundElements: [...existing, { id: arrowId, type: 'arrow' }],
  });
}

export function removeBoundArrow(
  element: OrderedExcalidrawElement,
  arrowId: string,
): OrderedExcalidrawElement {
  const existing = element.boundElements;
  if (!existing?.some((item) => item.id === arrowId)) return element;
  return bumpElement(element, {
    boundElements: existing.filter((item) => item.id !== arrowId),
  });
}

/**
 * Connects two selected bindable shapes with an Excalidraw bound arrow.
 */
export function createBoundConnector(
  api: WhiteboardSceneApi,
  sourceId: string,
  targetId: string,
  options?: ConnectorStylePatch,
): string | null {
  if (sourceId === targetId) return null;
  const elements = api.getSceneElements();
  const source = elements.find((el) => el.id === sourceId);
  const target = elements.find((el) => el.id === targetId);
  if (!source || !target || !isBindableCanvasElement(source) || !isBindableCanvasElement(target)) {
    return null;
  }

  const defaults = readConnectorAppearance(undefined, api.getAppState());
  const arrow = createBoundArrowElement({
    source,
    target,
    ...options,
    shape: options?.shape ?? defaults.shape,
    direction: options?.direction ?? defaults.direction,
    strokeColor: options?.strokeColor ?? api.getAppState().currentItemStrokeColor,
    strokeWidth: options?.strokeWidth ?? api.getAppState().currentItemStrokeWidth,
  });
  const nextElements = elements
    .map((el) =>
      el.id === source.id
        ? appendBoundArrow(el, arrow.id)
        : el.id === target.id
          ? appendBoundArrow(el, arrow.id)
          : el,
    )
    .concat(arrow);

  api.updateScene({
    elements: nextElements,
    appState: {
      selectedElementIds: { [arrow.id]: true },
      activeTool: { type: 'selection', customType: null, locked: false, lastActiveTool: null },
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  return arrow.id;
}

/**
 * Connects the first two selected bindable shapes.
 */
export function connectSelectedCanvasElements(api: WhiteboardSceneApi): string | null {
  const selectedIds = Object.keys(api.getAppState().selectedElementIds ?? {}).filter(
    (id) => api.getAppState().selectedElementIds?.[id],
  );
  const selected = api.getSceneElements().filter(
    (el) => selectedIds.includes(el.id) && isBindableCanvasElement(el),
  );
  if (selected.length < 2) return null;
  return createBoundConnector(api, selected[0].id, selected[1].id);
}

/**
 * Updates connector appearance (shape/direction/stroke) on selected arrows,
 * or sets defaults for the next connector when nothing is selected.
 */
export function applyConnectorAppearance(
  api: WhiteboardSceneApi,
  patch: ConnectorStylePatch,
): boolean {
  const appState = api.getAppState();
  const selectedIds = appState.selectedElementIds ?? {};
  const elements = api.getSceneElements();
  const arrows = elements.filter((el) => !el.isDeleted && el.type === 'arrow' && selectedIds[el.id]);
  const current = readConnectorAppearance(arrows[0], appState);
  const shape = patch.shape ?? current.shape;
  const direction = patch.direction ?? current.direction;
  const arrowheads = arrowheadsFor(direction);

  const nextItemState: Record<string, unknown> = {
    currentItemArrowType: arrowTypeFor(shape),
    ...(patch.strokeColor !== undefined ? { currentItemStrokeColor: patch.strokeColor } : {}),
    ...(patch.strokeWidth !== undefined ? { currentItemStrokeWidth: patch.strokeWidth } : {}),
  };

  if (arrows.length === 0) {
    api.updateScene({
      appState: {
        ...nextItemState,
        currentItemStartArrowhead: arrowheads.startArrowhead,
        currentItemEndArrowhead: arrowheads.endArrowhead,
      } as AppState,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
    return true;
  }

  const arrowIds = new Set(arrows.map((arrow) => arrow.id));
  const updatedElements = refreshBoundArrowGeometry(
    elements.map((element) => {
      if (!arrowIds.has(element.id)) return element;
      const elbowed = shape === 'elbowed';
      const startBinding = (element as { startBinding?: Record<string, unknown> | null }).startBinding;
      const endBinding = (element as { endBinding?: Record<string, unknown> | null }).endBinding;
      const stripFixedPoint = (binding: Record<string, unknown> | null | undefined) => {
        if (!binding || !('fixedPoint' in binding)) return binding;
        const { fixedPoint: _fixedPoint, ...rest } = binding;
        return rest;
      };
      return bumpElement(element, {
        elbowed,
        roundness: shape === 'curved' ? { type: 2 } : null,
        ...arrowheads,
        ...(patch.strokeColor !== undefined ? { strokeColor: patch.strokeColor } : {}),
        ...(patch.strokeWidth !== undefined ? { strokeWidth: patch.strokeWidth } : {}),
        ...(elbowed
          ? { fixedSegments: null, startIsSpecial: null, endIsSpecial: null }
          : {}),
        ...(elbowed ? {} : { startBinding: stripFixedPoint(startBinding), endBinding: stripFixedPoint(endBinding) }),
      });
    }),
  );

  api.updateScene({
    elements: updatedElements,
    appState: {
      ...nextItemState,
      currentItemStartArrowhead: arrowheads.startArrowhead,
      currentItemEndArrowhead: arrowheads.endArrowhead,
    } as AppState,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  return true;
}

/**
 * Normalizes a persisted WhiteboardDocument into Excalidraw's initialData shape.
 * Strips ephemeral UI state so reopening a board starts cleanly.
 */
export function deserializeExcalidrawScene(document?: WhiteboardDocument | null) {
  const elements = Array.isArray(document?.elements)
    ? (document.elements as unknown as OrderedExcalidrawElement[])
    : [];
  const rawAppState = document?.appState ?? {};
  const persistedAppState: Partial<AppState> = {};

  if (typeof rawAppState.viewBackgroundColor === 'string') {
    persistedAppState.viewBackgroundColor = rawAppState.viewBackgroundColor;
  }
  if (typeof rawAppState.gridSize === 'number') {
    persistedAppState.gridSize = rawAppState.gridSize;
  }
  if (typeof rawAppState.gridModeEnabled === 'boolean') {
    persistedAppState.gridModeEnabled = rawAppState.gridModeEnabled;
  }
  if (typeof rawAppState.scrollX === 'number') {
    persistedAppState.scrollX = rawAppState.scrollX;
  }
  if (typeof rawAppState.scrollY === 'number') {
    persistedAppState.scrollY = rawAppState.scrollY;
  }
  const rawZoom = rawAppState.zoom as { value?: unknown } | undefined;
  if (rawZoom && typeof rawZoom.value === 'number' && rawZoom.value > 0) {
    persistedAppState.zoom = { value: rawZoom.value as AppState['zoom']['value'] };
  }

  return {
    elements,
    appState: persistedAppState,
    files: (document?.files ?? {}) as BinaryFiles,
  };
}

/**
 * Serializes the current Excalidraw scene into YouDemy's versioned WhiteboardDocument.
 */
export function serializeExcalidrawScene(
  elements: readonly OrderedExcalidrawElement[],
  appState: Partial<AppState>,
  files: BinaryFiles,
): WhiteboardDocument {
  const serializedAppState: Record<string, unknown> = {
    viewBackgroundColor: appState.viewBackgroundColor,
    gridSize: appState.gridSize,
    ...(typeof appState.gridModeEnabled === 'boolean'
      ? { gridModeEnabled: appState.gridModeEnabled }
      : {}),
    ...(typeof appState.scrollX === 'number' ? { scrollX: appState.scrollX } : {}),
    ...(typeof appState.scrollY === 'number' ? { scrollY: appState.scrollY } : {}),
    ...(typeof appState.zoom?.value === 'number' ? { zoom: { value: appState.zoom.value } } : {}),
  };

  return {
    schemaVersion: 1,
    elements: elements.filter((el) => !el.isDeleted) as unknown as Record<string, unknown>[],
    appState: serializedAppState,
    files: (files ?? {}) as unknown as Record<string, unknown>,
  };
}

/**
 * Produces a stable fingerprint of meaningful persisted board content (elements,
 * files, and canvas background/grid settings), ignoring tool/menu/selection/pan/zoom
 * UI noise so irrelevant interactions never trigger autosave.
 */
export function getDocumentContentFingerprint(document?: WhiteboardDocument | null): string {
  if (!document) return 'empty';
  const elements = Array.isArray(document.elements)
    ? document.elements.filter((el) => !(el as { isDeleted?: boolean }).isDeleted)
    : [];
  const appState = document.appState ?? {};
  return JSON.stringify({
    schemaVersion: document.schemaVersion ?? 1,
    elements,
    appState: {
      viewBackgroundColor: appState.viewBackgroundColor ?? '#ffffff',
      gridSize: typeof appState.gridSize === 'number' ? appState.gridSize : 20,
      gridModeEnabled: Boolean(appState.gridModeEnabled),
    },
    files: document.files ?? {},
  });
}

function readStyle(
  appState: Partial<AppState>,
  selectedElement?: OrderedExcalidrawElement,
): CanvasStyleState {
  return {
    strokeColor: String(selectedElement?.strokeColor ?? appState.currentItemStrokeColor ?? DEFAULT_STROKE_COLOR),
    backgroundColor: String(selectedElement?.backgroundColor ?? appState.currentItemBackgroundColor ?? 'transparent'),
    strokeWidth: Number(selectedElement?.strokeWidth ?? appState.currentItemStrokeWidth ?? 2),
    fillStyle: (selectedElement?.fillStyle ?? appState.currentItemFillStyle ?? 'hachure') as FillStyle,
    opacity: Number(selectedElement?.opacity ?? appState.currentItemOpacity ?? 100),
    fontSize: Number(
      (selectedElement as { fontSize?: number } | undefined)?.fontSize ??
        appState.currentItemFontSize ??
        20,
    ),
  };
}

/**
 * Reads lightweight UI state from Excalidraw without exposing engine types to React components.
 */
export function readCanvasSnapshot(
  appState: Partial<AppState>,
  elements: readonly OrderedExcalidrawElement[],
  stickyPresetActive = false,
): CanvasSnapshot {
  const selectedElementIds = Object.keys(appState.selectedElementIds ?? {}).filter(
    (id) => appState.selectedElementIds?.[id],
  );
  const selected = elements.filter((el) => !el.isDeleted && selectedElementIds.includes(el.id));
  const toolType = appState.activeTool?.type ?? 'selection';
  const activeTool: WhiteboardTool =
    toolType === 'rectangle' && stickyPresetActive
      ? 'sticky-note'
      : (toolType as WhiteboardTool);

  const selectedNodes = selected.filter((el) => getMindMapMeta(el)?.role === 'node');
  const nodeMeta = selectedNodes.length === 1 ? getMindMapMeta(selectedNodes[0]) : null;
  const canConnect = selected.filter(isBindableCanvasElement).length >= 2;
  const arrow = selected.find((el) => el.type === 'arrow');

  return {
    activeTool,
    selectedElementIds,
    selectedElementTypes: selected.map((el) => el.type),
    elementCount: elements.filter((el) => !el.isDeleted).length,
    zoomPercent: Math.round((appState.zoom?.value ?? 1) * 100),
    gridEnabled: Boolean(appState.gridModeEnabled),
    style: readStyle(appState, selected[0]),
    connector: readConnectorAppearance(arrow, appState),
    mindMap: {
      addChild: nodeMeta?.role === 'node',
      addSibling: nodeMeta?.role === 'node' && Boolean(nodeMeta.parentId),
      addParent: nodeMeta?.role === 'node',
      autoLayout: nodeMeta?.role === 'node',
      connect: canConnect,
    },
  };
}

export function isSameSnapshot(a: CanvasSnapshot, b: CanvasSnapshot): boolean {
  return (
    a.activeTool === b.activeTool &&
    a.elementCount === b.elementCount &&
    a.zoomPercent === b.zoomPercent &&
    a.gridEnabled === b.gridEnabled &&
    a.selectedElementIds.join(',') === b.selectedElementIds.join(',') &&
    a.selectedElementTypes.join(',') === b.selectedElementTypes.join(',') &&
    a.connector.shape === b.connector.shape &&
    a.connector.direction === b.connector.direction &&
    (Object.keys(a.mindMap) as Array<keyof MindMapCapabilities>).every(
      (key) => a.mindMap[key] === b.mindMap[key],
    ) &&
    (Object.keys(a.style) as Array<keyof CanvasStyleState>).every(
      (key) => a.style[key] === b.style[key],
    )
  );
}

/**
 * Returns which styling controls apply to the current selection or active drawing tool.
 */
export function getStyleCapabilities(
  selectedElementTypes: readonly string[],
  activeTool: WhiteboardTool,
): StyleCapabilities {
  const types = selectedElementTypes.length > 0 ? selectedElementTypes : [activeTool];
  const hasText = types.some((type) => type === 'text');
  const onlyText = types.length > 0 && types.every((type) => type === 'text');
  const hasShapes = types.some((type) => isShapeType(type) || SHAPE_TOOLS.includes(type as WhiteboardTool));
  const hasLinear = types.some((type) => isLinearType(type) || LINEAR_TOOLS.includes(type as WhiteboardTool));
  const canDraw = selectedElementTypes.length === 0 && (hasShapes || hasLinear || hasText);

  const onlyArrows = types.length > 0 && types.every((type) => type === 'arrow');

  return {
    strokeColor: canDraw || hasText || hasShapes || hasLinear,
    fillColor: hasShapes,
    strokeWidth: hasShapes || hasLinear || (canDraw && !onlyText),
    fillStyle: hasShapes,
    opacity: canDraw || hasText || hasShapes || hasLinear,
    fontSize: hasText || (selectedElementTypes.length === 0 && (activeTool === 'text' || activeTool === 'sticky-note')),
    strokeColorLabel: onlyText ? 'Text' : 'Stroke',
    connector: onlyArrows || (selectedElementTypes.length === 0 && activeTool === 'arrow'),
  };
}

export function setActiveTool(api: WhiteboardSceneApi, tool: WhiteboardTool) {
  if (tool === 'sticky-note') {
    api.setActiveTool({ type: 'rectangle' });
    setCurrentItemStyle(api, {
      backgroundColor: DEFAULT_STICKY_COLOR,
      fillStyle: 'solid',
      strokeColor: DEFAULT_STROKE_COLOR,
      strokeWidth: 1,
    });
    return;
  }
  api.setActiveTool({ type: tool as ExcalidrawTool });
}

export function setCurrentItemStyle(api: WhiteboardSceneApi, style: Partial<CanvasStyleState>) {
  const appState = {
    ...(style.strokeColor !== undefined ? { currentItemStrokeColor: style.strokeColor } : {}),
    ...(style.backgroundColor !== undefined ? { currentItemBackgroundColor: style.backgroundColor } : {}),
    ...(style.strokeWidth !== undefined ? { currentItemStrokeWidth: style.strokeWidth } : {}),
    ...(style.fillStyle !== undefined ? { currentItemFillStyle: style.fillStyle } : {}),
    ...(style.opacity !== undefined ? { currentItemOpacity: style.opacity } : {}),
    ...(style.fontSize !== undefined ? { currentItemFontSize: style.fontSize } : {}),
  };

  api.updateScene({ appState: appState as AppState, captureUpdate: CaptureUpdateAction.NEVER });
}

function elementStyleUpdates(element: OrderedExcalidrawElement, style: Partial<CanvasStyleState>) {
  const isText = element.type === 'text';
  const updates: Record<string, unknown> = {};

  if (style.strokeColor !== undefined) updates.strokeColor = style.strokeColor;
  if (style.opacity !== undefined) updates.opacity = style.opacity;
  if (!isText) {
    if (style.backgroundColor !== undefined) updates.backgroundColor = style.backgroundColor;
    if (style.strokeWidth !== undefined) updates.strokeWidth = style.strokeWidth;
    if (style.fillStyle !== undefined && isShapeType(element.type)) updates.fillStyle = style.fillStyle;
  }
  if (isText && style.fontSize !== undefined) updates.fontSize = style.fontSize;

  return updates;
}

/**
 * Applies styling to selected elements (undoable) or to defaults for newly drawn elements.
 */
export function applyCanvasStyle(api: WhiteboardSceneApi, style: Partial<CanvasStyleState>) {
  const appState = api.getAppState();
  const selectedIds = appState.selectedElementIds ?? {};
  const elements = api.getSceneElements();
  const selected = elements.filter((el) => selectedIds[el.id]);
  const styledIds = new Set(selected.map((el) => el.id));
  const labelsToStyle = elements.filter(
    (el) =>
      el.type === 'text' &&
      (el as { containerId?: string | null }).containerId &&
      styledIds.has((el as { containerId: string }).containerId),
  );

  if (selected.length === 0) {
    setCurrentItemStyle(api, style);
    return;
  }

  const updatedElements = [...selected, ...labelsToStyle].map((element) =>
    newElementWith(element, elementStyleUpdates(element, style) as never),
  );

  api.updateScene({
    elements: elements.map((element) => {
      const updated = updatedElements.find((candidate) => candidate.id === element.id);
      return updated ?? element;
    }),
    appState: {
      currentItemStrokeColor: style.strokeColor ?? appState.currentItemStrokeColor,
      currentItemBackgroundColor: style.backgroundColor ?? appState.currentItemBackgroundColor,
      currentItemStrokeWidth: style.strokeWidth ?? appState.currentItemStrokeWidth,
      currentItemFillStyle: style.fillStyle ?? appState.currentItemFillStyle,
      currentItemOpacity: style.opacity ?? appState.currentItemOpacity,
      currentItemFontSize: style.fontSize ?? appState.currentItemFontSize,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/**
 * Deletes selected elements through Excalidraw's history (undoable), including
 * bound text and bound connectors, while cleaning up dangling binding references.
 */
export function deleteSelectedCanvasElements(api: WhiteboardSceneApi) {
  const appState = api.getAppState();
  const selectedIds = new Set(
    Object.keys(appState.selectedElementIds ?? {}).filter((id) => appState.selectedElementIds?.[id]),
  );
  const elements = api.getSceneElements();
  if (!elements.some((el) => selectedIds.has(el.id))) return;

  // Remove bound text (e.g. sticky-note or shape labels) alongside its container.
  const toDelete = new Set(
    elements
      .filter((el) => {
        const containerId = (el as { containerId?: string }).containerId;
        return selectedIds.has(el.id) || (el.type === 'text' && containerId && selectedIds.has(containerId));
      })
      .map((el) => el.id),
  );

  // Removing a bound shape also removes its bound arrows so no dangling bindings remain.
  for (const element of elements) {
    if (element.type !== 'arrow' || toDelete.has(element.id)) continue;
    const startId = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
    const endId = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
    if ((startId && toDelete.has(startId)) || (endId && toDelete.has(endId))) {
      toDelete.add(element.id);
    }
  }

  const nextElements = elements
    .filter((el) => !toDelete.has(el.id))
    .map((el) => {
      let next = el;
      if (el.boundElements?.some((bound) => toDelete.has(bound.id))) {
        next = bumpElement(next, {
          boundElements: el.boundElements.filter((bound) => !toDelete.has(bound.id)),
        });
      }
      if (next.type === 'arrow') {
        const start = (next as { startBinding?: { elementId: string } | null }).startBinding;
        const end = (next as { endBinding?: { elementId: string } | null }).endBinding;
        const clearStart = start && toDelete.has(start.elementId);
        const clearEnd = end && toDelete.has(end.elementId);
        if (clearStart || clearEnd) {
          next = bumpElement(next, {
            ...(clearStart ? { startBinding: null } : {}),
            ...(clearEnd ? { endBinding: null } : {}),
          });
        }
      }
      return next;
    });

  api.updateScene({
    elements: nextElements,
    appState: { selectedElementIds: {} },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

export function toggleCanvasGrid(api: WhiteboardSceneApi) {
  const appState = api.getAppState();
  api.updateScene({
    appState: { gridModeEnabled: !appState.gridModeEnabled },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}

export function zoomCanvasToFit(
  api: WhiteboardSceneApi,
  container: HTMLElement | null,
  offsets?: { top: number; right: number; bottom: number; left: number },
) {
  const elements = api.getSceneElements();
  if (elements.length === 0) {
    dispatchCanvasShortcut(container, 'resetZoom');
    return;
  }
  api.scrollToContent(undefined, {
    fitToContent: true,
    animate: true,
    canvasOffsets: offsets,
  });
}

/**
 * Triggers Excalidraw's native keyboard actions on its canvas host so undo/redo
 * and zoom use the engine's single history stack and viewport math.
 */
export function dispatchCanvasShortcut(container: HTMLElement | null, action: CanvasShortcut): boolean {
  const host = container?.querySelector<HTMLElement>('.excalidraw');
  if (!host) return false;
  return host.dispatchEvent(
    new KeyboardEvent('keydown', {
      ...SHORTCUT_KEYS[action],
      bubbles: true,
      cancelable: true,
    }),
  );
}
