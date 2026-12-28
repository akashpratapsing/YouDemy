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

export interface YouDemyLayerMeta {
  name?: string;
  hidden?: boolean;
}

export type LayerOrderDirection =
  | 'forward'
  | 'backward'
  | 'front'
  | 'back'
  | 'moveAbove'
  | 'moveBelow';

export type AlignmentMode =
  | 'left'
  | 'center'
  | 'right'
  | 'top'
  | 'middle'
  | 'bottom';

export type DistributionMode =
  | 'horizontal'
  | 'vertical'
  | 'equalSpacingHorizontal'
  | 'equalSpacingVertical';

export interface LayerEntry {
  /** Stable React key for this row (element id or `group:<groupId>`). */
  id: string;
  kind: 'element' | 'group';
  /** Representative element id used for selection and operations. */
  elementId: string;
  groupId?: string;
  name: string;
  canRename: boolean;
  locked: boolean;
  hidden: boolean;
  selected: boolean;
  /** All visible element ids contained in this row (including bound text). */
  elementIds: string[];
  /** Mind-map hierarchy label when this row belongs to a mind map. */
  mindMapLabel?: string;
  /** Logical parent group/root key used for indentation and grouping. */
  parentKey?: string;
  level: number;
  /** Type of the representative element, for icons/labels. */
  elementType: string;
}

export interface LayerCapabilities {
  hasSelection: boolean;
  canReorder: boolean;
  canGroup: boolean;
  canUngroup: boolean;
  canAlign: boolean;
  canDistribute: boolean;
  canLock: boolean;
  canHide: boolean;
  hiddenCount: number;
  allSelectedLocked: boolean;
  allSelectedHidden: boolean;
}

export function getMindMapMeta(element: OrderedExcalidrawElement): MindMapMeta | null {
  const custom = (element as { customData?: { mindMap?: MindMapMeta } }).customData;
  return custom?.mindMap ?? null;
}

export function getLayerMeta(element: OrderedExcalidrawElement): YouDemyLayerMeta | null {
  const custom = (element as { customData?: { youdemyLayer?: YouDemyLayerMeta } }).customData;
  return custom?.youdemyLayer ?? null;
}

function withLayerMeta(
  element: OrderedExcalidrawElement,
  patch: YouDemyLayerMeta,
): OrderedExcalidrawElement {
  const current = getLayerMeta(element) ?? {};
  return bumpElement(element, {
    customData: {
      ...((element as { customData?: Record<string, unknown> }).customData ?? {}),
      youdemyLayer: { ...current, ...patch },
    },
  }) as OrderedExcalidrawElement;
}

export function isLayerHidden(element: OrderedExcalidrawElement): boolean {
  return element.isDeleted && isSoftDeletedLayer(element);
}

function isSoftDeletedLayer(element: OrderedExcalidrawElement): boolean {
  // A renamed layer also has metadata. Only the explicit hidden flag may turn
  // Excalidraw's deleted state into a reversible visibility state.
  return getLayerMeta(element)?.hidden === true;
}

/** Excalidraw's normal getter omits deleted elements, including soft-hidden layers. */
export function getCanvasElements(api: WhiteboardSceneApi): readonly OrderedExcalidrawElement[] {
  return typeof api.getSceneElementsIncludingDeleted === 'function'
    ? api.getSceneElementsIncludingDeleted()
    : api.getSceneElements();
}

export function isLayerVisible(element: OrderedExcalidrawElement): boolean {
  return !element.isDeleted && !isLayerHidden(element);
}

function isBoundText(element: OrderedExcalidrawElement): boolean {
  return element.type === 'text' && Boolean((element as { containerId?: string | null }).containerId);
}

function boundTextIdFor(
  element: OrderedExcalidrawElement,
  byId: Map<string, OrderedExcalidrawElement>,
): string | null {
  const bound = (element.boundElements ?? []).find((item) => item.type === 'text');
  if (!bound) return null;
  const text = byId.get(bound.id);
  return text && isBoundText(text) ? text.id : null;
}

function inferLayerName(element: OrderedExcalidrawElement): string {
  const custom = getLayerMeta(element)?.name;
  if (custom && custom.trim()) return custom.trim();
  const textValue = (element as { text?: string }).text;
  if (typeof textValue === 'string' && textValue.trim()) {
    const label = textValue.trim().replace(/\s+/g, ' ');
    return label.length > 36 ? `${label.slice(0, 35)}…` : label;
  }
  switch (element.type) {
    case 'rectangle':
      return element.backgroundColor === 'transparent' ? 'Rectangle' : 'Sticky note';
    case 'ellipse':
      return 'Ellipse';
    case 'diamond':
      return 'Diamond';
    case 'arrow':
      return 'Connector';
    case 'line':
      return 'Line';
    case 'freedraw':
      return 'Freehand';
    case 'text':
      return 'Text';
    case 'image':
      return 'Image';
    case 'frame':
      return 'Frame';
    default:
      return element.type.charAt(0).toUpperCase() + element.type.slice(1);
  }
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
  layers: LayerCapabilities;
  layerEntries: LayerEntry[];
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
const LAYER_CAPTURE = CaptureUpdateAction.IMMEDIATELY;
const UI_CAPTURE = CaptureUpdateAction.NEVER;
const SELECTION_TOOL = {
  type: 'selection' as const,
  customType: null,
  locked: false,
  lastActiveTool: null,
};

const DEFAULT_CONNECTOR: ConnectorAppearance = { shape: 'curved', direction: 'end' };

function isShapeType(type: string): boolean {
  return type === 'rectangle' || type === 'diamond' || type === 'ellipse';
}

function isLinearType(type: string): boolean {
  return type === 'line' || type === 'arrow' || type === 'freedraw';
}

export function isBindableCanvasElement(element: OrderedExcalidrawElement): boolean {
  return isLayerVisible(element) && BINDABLE_TYPES.has(element.type);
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
  const visible = (element: T | undefined): element is T =>
    Boolean(element && !element.isDeleted && !isLayerHidden(element as OrderedExcalidrawElement));
  return elements.map((element) => {
    if (!isLayerVisible(element as OrderedExcalidrawElement) || element.type !== 'arrow') return element;
    const startId = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
    const endId = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
    const source = startId ? byId.get(startId) : undefined;
    const target = endId ? byId.get(endId) : undefined;
    if (!visible(source) || !visible(target)) {
      // Bound endpoints are hidden: keep the connector hidden too so it never
      // dangles in the visible scene.
      if (isLayerVisible(element as OrderedExcalidrawElement)) {
        return withLayerMeta(
          bumpElement(element, { isDeleted: true }) as OrderedExcalidrawElement,
          { hidden: true },
        ) as T;
      }
      return element;
    }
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
  const elements = getCanvasElements(api);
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
  const selected = getCanvasElements(api).filter(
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
  const elements = getCanvasElements(api);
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
function isPersistedLayerElement(element: OrderedExcalidrawElement): boolean {
  // Soft-hidden layers are flagged with `isDeleted: true` to keep Excalidraw from
  // selecting or rendering them, but must survive serialization to be restorable.
  return !element.isDeleted || isSoftDeletedLayer(element);
}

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
    elements: elements.filter(isPersistedLayerElement) as unknown as Record<string, unknown>[],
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
    ? document.elements.filter(
        (el) =>
          !(el as { isDeleted?: boolean }).isDeleted ||
      (el as { customData?: { youdemyLayer?: YouDemyLayerMeta } }).customData?.youdemyLayer?.hidden === true,
      )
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

function buildLayerEntries(
  elements: readonly OrderedExcalidrawElement[],
  selectedIds: readonly string[],
): { entries: LayerEntry[]; capabilities: LayerCapabilities } {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const selected = new Set(selectedIds);
  const visible = elements.filter(isLayerVisible);
  const visibleIds = new Set(visible.map((el) => el.id));

  // Expand a selection to include bound text labels and connectors so the panel
  // highlights and manipulates the same logical units as Excalidraw.
  const effectiveSelected = new Set(selected);
  for (const id of selected) {
    const element = byId.get(id);
    if (!element || !isLayerVisible(element)) continue;
    const boundText = boundTextIdFor(element, byId);
    if (boundText) effectiveSelected.add(boundText);
    for (const arrow of visible) {
      if (arrow.type !== 'arrow') continue;
      const start = (arrow as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
      const end = (arrow as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
      if (start === id || end === id) effectiveSelected.add(arrow.id);
    }
  }

  const allGroupIds = new Set(visible.flatMap((el) => el.groupIds ?? []));
  const groups = new Map<string, OrderedExcalidrawElement[]>();
  for (const element of visible) {
    const groupId = element.groupIds?.[element.groupIds.length - 1];
    if (!groupId) continue;
    const members = groups.get(groupId) ?? [];
    members.push(element);
    groups.set(groupId, members);
  }

  // Mind-map hierarchy: group each root's nodes/edges under a logical row in
  // the layer panel without mutating Excalidraw's real groupIds.
  const mindMapRootIds = new Set<string>();
  for (const element of visible) {
    const meta = getMindMapMeta(element);
    if (meta) mindMapRootIds.add(meta.rootId);
  }

  const rows: LayerEntry[] = [];
  const rowIds = new Set<string>();

  for (let index = visible.length - 1; index >= 0; index--) {
    const element = visible[index];
    const groupId = element.groupIds?.[element.groupIds.length - 1];
    if (groupId && groups.get(groupId)?.length) {
      const key = `group:${groupId}`;
      if (rowIds.has(key)) continue;
      const members = groups.get(groupId)!;
      const boundTexts = members
        .map((member) => boundTextIdFor(member, byId))
        .filter((id): id is string => Boolean(id && visibleIds.has(id)));
      const memberIds = [...new Set([...members.map((m) => m.id), ...boundTexts])];
      const representative = members.find((m) => effectiveSelected.has(m.id) && !isBoundText(m)) ??
        members.find((m) => !isBoundText(m)) ?? members[0];
      const customName = getLayerMeta(representative)?.name?.trim();
      const canRename = members.length === 1 && !isBoundText(representative);
      const canRenameGroup = Boolean(customName && members.every(
        (m) => getLayerMeta(m)?.name?.trim() === customName,
      ));
      rows.push({
        id: key,
        kind: 'group',
        elementId: representative.id,
        groupId,
        name: customName && canRenameGroup
          ? customName
          : `Group (${members.filter((m) => !isBoundText(m)).length})`,
        canRename: canRename || canRenameGroup,
        locked: members.every((m) => m.locked),
        hidden: false,
        selected: memberIds.some((id) => effectiveSelected.has(id)),
        elementIds: memberIds,
        level: 0,
        elementType: 'group',
      });
      rowIds.add(key);
      for (const member of members) rowIds.add(member.id);
      const text = boundTextIdFor(representative, byId);
      if (text) rowIds.add(text);
    } else {
      if (rowIds.has(element.id)) continue;
      if (isBoundText(element) && (visibleIds.has((element as { containerId: string }).containerId) || allGroupIds.has(element.id))) {
        continue;
      }
      const boundText = boundTextIdFor(element, byId);
      const elementIds = boundText ? [element.id, boundText] : [element.id];
      const meta = getMindMapMeta(element);
      const leafName = inferLayerName(element);
      const mindMapLabel = meta
        ? meta.role === 'node'
          ? meta.level === 0 ? 'Central topic' : `Level ${meta.level} node`
          : 'Connector'
        : undefined;
      rows.push({
        id: element.id,
        kind: 'element',
        elementId: element.id,
        name: leafName,
        canRename: !isBoundText(element),
        locked: Boolean(element.locked),
        hidden: false,
        selected: elementIds.some((id) => effectiveSelected.has(id)),
        elementIds,
        mindMapLabel,
        level: 0,
        elementType: element.type,
      });
      rowIds.add(element.id);
      if (boundText) rowIds.add(boundText);
    }
  }

  // Add logical mind-map groupings (root + descendants + connectors) as
  // expandable hierarchy when a scene contains mind-map metadata.
  const entries: LayerEntry[] = [];
  if (mindMapRootIds.size > 0) {
    for (const rootId of mindMapRootIds) {
      const roots = rows.filter((row) => row.elementId === rootId);
      if (roots.length === 0) continue;
      const mindMapNodes = visible.filter((el) => getMindMapMeta(el)?.rootId === rootId);
      const nodeIds = new Set(mindMapNodes.map((el) => el.id));
      const memberRows = rows.filter(
        (row) => row.kind === 'group'
          ? row.elementIds.some((id) => nodeIds.has(id))
          : nodeIds.has(row.elementId),
      );
      const allIds = [...new Set(memberRows.flatMap((row) => row.elementIds))];
      entries.push({
        id: `mindmap:${rootId}`,
        kind: 'group',
        elementId: rootId,
        name: getLayerMeta(visible.find((el) => el.id === rootId)!)?.name?.trim() ||
          inferLayerName(visible.find((el) => el.id === rootId)!) + ' mind map',
        canRename: false,
        locked: false,
        hidden: false,
        selected: memberRows.some((row) => row.selected),
        elementIds: allIds,
        level: 0,
        elementType: 'mindmap',
      });
      const byParent = new Map<string, LayerEntry[]>();
      for (const row of memberRows) {
        const meta = getMindMapMeta(byId.get(row.elementId)!);
        const parentId = meta?.role === 'node' ? (meta.parentId ?? rootId) : rootId;
        const siblings = byParent.get(parentId) ?? [];
        siblings.push(row);
        byParent.set(parentId, siblings);
      }
      const emitted = new Set<string>();
      const emitChildren = (parentId: string, level: number) => {
        for (const row of byParent.get(parentId) ?? []) {
          if (emitted.has(row.id)) continue;
          emitted.add(row.id);
          entries.push({
            ...row,
            level,
            parentKey: parentId === rootId
              ? `mindmap:${rootId}`
              : memberRows.find((candidate) => candidate.elementId === parentId || candidate.elementIds.includes(parentId))?.id,
            name: row.mindMapLabel ? `${row.name} · ${row.mindMapLabel}` : row.name,
            mindMapLabel: row.mindMapLabel,
          });
          if (row.kind === 'element' && getMindMapMeta(byId.get(row.elementId)!)?.role === 'node') {
            emitChildren(row.elementId, level + 1);
          } else if (row.kind === 'group') {
            for (const memberId of row.elementIds) {
              if (nodeIds.has(memberId)) emitChildren(memberId, level + 1);
            }
          }
        }
      };
      emitChildren(rootId, 1);
    }
  }
  for (const row of rows) {
    if (!entries.some((entry) => entry.id === row.id)) entries.push(row);
  }

  // Hidden objects remain addressable from the layer panel and can be restored
  // individually. Keep them after the visible stack so front-to-back order is clear.
  for (const element of elements) {
    if (!isLayerHidden(element) || rowIds.has(element.id)) continue;
    const hiddenText = boundTextIdFor(element, byId);
    if (isBoundText(element)) continue;
    const ids = [element.id, ...(hiddenText ? [hiddenText] : [])];
    entries.push({
      id: element.id,
      kind: 'element',
      elementId: element.id,
      name: inferLayerName(element),
      canRename: false,
      locked: Boolean(element.locked),
      hidden: true,
      selected: false,
      elementIds: ids,
      level: 0,
      elementType: element.type,
    });
    rowIds.add(element.id);
    if (hiddenText) rowIds.add(hiddenText);
  }

  const selectedElements = Array.from(effectiveSelected)
    .map((id) => byId.get(id))
    .filter((el): el is OrderedExcalidrawElement => Boolean(el && isLayerVisible(el)));
  const selectedIdsList = selectedElements.map((el) => el.id);
  const uniqueGroupIds = new Set(selectedElements.flatMap((el) => el.groupIds ?? []));
  const allInSameGroup = uniqueGroupIds.size === 1 &&
    selectedElements.every((el) => el.groupIds?.includes([...uniqueGroupIds][0]));
  const canUngroup = allInSameGroup && uniqueGroupIds.size > 0;
  // Count logical units (groups, containers with labels, standalone shapes) so
  // bound text, locked objects, and connectors don't enable arrangement controls.
  const logicalUnits = alignmentUnits(elements, effectiveSelected).length;
  const rootSelectionCount = selectedElements.filter(
    (el) => !isBoundText(el) && el.type !== 'arrow',
  ).length;

  return {
    entries,
    capabilities: {
      hasSelection: selectedIdsList.length > 0,
      canReorder: selectedIdsList.length > 0,
      canGroup: rootSelectionCount >= 2 && !canUngroup,
      canUngroup,
      canAlign: logicalUnits >= 2,
      canDistribute: logicalUnits >= 3,
      canLock: selectedIdsList.length > 0,
      canHide: selectedIdsList.length > 0,
      hiddenCount: entries.filter((entry) => entry.hidden).length,
      allSelectedLocked: selectedIdsList.length > 0 && selectedElements.every((el) => el.locked),
      allSelectedHidden: false,
    },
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
  const selected = elements.filter((el) => isLayerVisible(el) && selectedElementIds.includes(el.id));
  const toolType = appState.activeTool?.type ?? 'selection';
  const activeTool: WhiteboardTool =
    toolType === 'rectangle' && stickyPresetActive
      ? 'sticky-note'
      : (toolType as WhiteboardTool);

  const selectedNodes = selected.filter((el) => getMindMapMeta(el)?.role === 'node');
  const nodeMeta = selectedNodes.length === 1 ? getMindMapMeta(selectedNodes[0]) : null;
  const canConnect = selected.filter(isBindableCanvasElement).length >= 2;
  const arrow = selected.find((el) => el.type === 'arrow');
  const { entries: layerEntries, capabilities: layers } = buildLayerEntries(elements, selectedElementIds);

  return {
    activeTool,
    selectedElementIds,
    selectedElementTypes: selected.map((el) => el.type),
    elementCount: elements.filter(isLayerVisible).length,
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
    layers,
    layerEntries,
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
    (Object.keys(a.layers) as Array<keyof LayerCapabilities>).every(
      (key) => a.layers[key] === b.layers[key],
    ) &&
    JSON.stringify(a.layerEntries) === JSON.stringify(b.layerEntries) &&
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
  const elements = getCanvasElements(api);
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
  const elements = getCanvasElements(api);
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
  const elements = getCanvasElements(api);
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

/* -------------------------------------------------------------------------- */
/* WB-5: Layers, ordering, locking, visibility, grouping, alignment            */
/* -------------------------------------------------------------------------- */

function selectedIdsFromAppState(appState: Partial<AppState>): Set<string> {
  return new Set(
    Object.keys(appState.selectedElementIds ?? {}).filter((id) => appState.selectedElementIds?.[id]),
  );
}

/** Expands selected ids to bound text labels and associated bound arrows. */
function expandSelection(
  elements: readonly OrderedExcalidrawElement[],
  selectedIds: Set<string>,
): Set<string> {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const expanded = new Set<string>();
  for (const id of selectedIds) {
    const element = byId.get(id);
    if (!element || !isLayerVisible(element)) continue;
    expanded.add(id);
    const boundText = boundTextIdFor(element, byId);
    if (boundText && isLayerVisible(byId.get(boundText)!)) expanded.add(boundText);
    const containerId = (element as { containerId?: string | null }).containerId;
    if (containerId && byId.has(containerId)) expanded.add(containerId);
  }
  for (const element of elements) {
    if (!isLayerVisible(element) || element.type !== 'arrow') continue;
    const start = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
    const end = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
    if ((start && expanded.has(start)) || (end && expanded.has(end))) expanded.add(element.id);
  }
  return expanded;
}

/** Contiguous runs of element array indices that make up one logical layer. */
function contiguousRuns(indices: readonly number[]): number[][] {
  const sorted = [...indices].sort((a, b) => a - b);
  const runs: number[][] = [];
  for (const index of sorted) {
    const last = runs[runs.length - 1];
    if (last && last[last.length - 1] === index - 1) last.push(index);
    else runs.push([index]);
  }
  return runs;
}

function contiguousLayerRuns(
  elements: readonly OrderedExcalidrawElement[],
  selected: Set<string>,
): number[][] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const runs = contiguousRuns(
    elements.flatMap((el, index) => (selected.has(el.id) ? [index] : [])),
  );
  return runs.map((run) => {
    const groupId = elements[run[0]].groupIds?.[elements[run[0]].groupIds.length - 1];
    if (!groupId) {
      // If a run is a container with a bound text label, keep the pair together.
      const boundText = boundTextIdFor(elements[run[0]], byId);
      const textIndex = boundText ? elements.findIndex((el) => el.id === boundText) : -1;
      if (textIndex !== -1 && !run.includes(textIndex)) return [...run, textIndex].sort((a, b) => a - b);
      return run;
    }
    const groupIndices = elements.flatMap((el, index) => {
      if (el.isDeleted || !el.groupIds?.includes(groupId)) return [];
      const boundText = boundTextIdFor(el, byId);
      return selected.has(el.id) || (boundText && selected.has(boundText)) ? [index] : [];
    });
    for (const index of run) {
      if (!groupIndices.includes(index)) groupIndices.push(index);
    }
    return [...new Set(groupIndices)].sort((a, b) => a - b);
  });
}

function updateSelection(selectedIds: Set<string>): Partial<AppState> {
  const selectedElementIds: Record<string, boolean> = {};
  for (const id of selectedIds) selectedElementIds[id] = true;
  return {
    selectedElementIds,
    selectedGroupIds: {},
    activeTool: SELECTION_TOOL,
  } as Partial<AppState>;
}

function commitLayerScene(
  api: WhiteboardSceneApi,
  elements: readonly OrderedExcalidrawElement[],
  selection?: Set<string>,
) {
  // Excalidraw's updateScene() calls syncInvalidIndices() on the reordered array,
  // reassigning only the fractional indices affected by the move.
  api.updateScene({
    elements,
    ...(selection ? { appState: updateSelection(selection) as AppState } : {}),
    captureUpdate: LAYER_CAPTURE,
  });
}

/** Changes stacking order of the current selection (or an explicit element/group id). */
export function reorderCanvasLayer(
  api: WhiteboardSceneApi,
  direction: LayerOrderDirection,
  targetId?: string,
): boolean {
  const elements = getCanvasElements(api);
  const appState = api.getAppState();
  let selected = selectedIdsFromAppState(appState);
  if (targetId && !selected.has(targetId)) {
    const target = elements.find((el) => el.id === targetId);
    if (!target || !isLayerVisible(target)) return false;
    selected = new Set([targetId]);
    const boundText = boundTextIdFor(target, new Map(elements.map((el) => [el.id, el])));
    if (boundText) selected.add(boundText);
  }
  if (selected.size === 0) return false;
  const moved = expandSelection(elements, selected);
  const runs = contiguousLayerRuns(elements, moved);
  if (runs.length === 0) return false;

  const visibleIndices = elements.flatMap((el, index) => (isLayerVisible(el) ? [index] : []));
  if (visibleIndices.length === 0) return false;

  let next = [...elements];
  if (direction === 'front' || direction === 'back') {
    const front = direction === 'front';
    for (const run of [...runs].sort((a, b) => (front ? a[0] - b[0] : b[0] - a[0]))) {
      const moving = run.map((i) => next[i]);
      const remaining = next.filter((_, i) => !run.includes(i));
      const nonDeleted = remaining.flatMap((el, i) => (isLayerVisible(el) ? [i] : []));
      if (nonDeleted.length === 0) {
        next = moving.concat(remaining);
      } else if (front) {
        const lastVisible = nonDeleted[nonDeleted.length - 1];
        next = [...remaining.slice(0, lastVisible + 1), ...moving, ...remaining.slice(lastVisible + 1)];
      } else {
        const firstVisible = nonDeleted[0];
        next = [...remaining.slice(0, firstVisible), ...moving, ...remaining.slice(firstVisible)];
      }
    }
  } else if (direction === 'forward' || direction === 'backward') {
    const forward = direction === 'forward';
    for (const run of [...runs].sort((a, b) => (forward ? b[0] - a[0] : a[0] - b[0]))) {
      const moving = run.map((i) => next[i]);
      const otherVisible = next.flatMap((el, i) =>
        isLayerVisible(el) && !run.includes(i) ? [i] : [],
      );
      const boundary = forward ? run[run.length - 1] : run[0];
      let swapWith = -1;
      if (forward) {
        for (const i of otherVisible) {
          if (i > boundary) { swapWith = i; break; }
        }
      } else {
        for (const i of otherVisible) {
          if (i < boundary) swapWith = i;
        }
      }
      if (swapWith === -1) continue;
      const swapId = next[swapWith].groupIds?.[next[swapWith].groupIds.length - 1];
      const swapRun = swapId
        ? next.flatMap((el, i) => (el.groupIds?.includes(swapId) && isLayerVisible(el) ? [i] : []))
        : [swapWith];
      const swapMoving = swapRun.map((i) => next[i]);
      const replacement = forward ? [...swapMoving, ...moving] : [...moving, ...swapMoving];
      const replaceStart = Math.min(boundary, ...swapRun);
      const replaceEnd = Math.max(boundary, ...swapRun);
      // Soft-hidden layers can sit between the two visible runs. Keep them in
      // the document instead of dropping them when splicing the visible swap.
      const replaced = new Set([...run, ...swapRun]);
      const preserved = next
        .slice(replaceStart, replaceEnd + 1)
        .filter((_, offset) => !replaced.has(replaceStart + offset));
      next = [
        ...next.slice(0, replaceStart),
        ...replacement,
        ...preserved,
        ...next.slice(replaceEnd + 1),
      ];
    }
  } else if (direction === 'moveAbove' || direction === 'moveBelow') {
    if (!targetId) return false;
    const target = elements.find((el) => el.id === targetId);
    if (!target || !isLayerVisible(target) || moved.has(target.id)) return false;
    const moving = elements.filter((el) => moved.has(el.id));
    const remaining = elements.filter((el) => !moved.has(el.id));
    const targetIndex = remaining.findIndex((el) => el.id === targetId);
    if (targetIndex === -1) return false;
    const insertAt = direction === 'moveAbove' ? targetIndex + 1 : targetIndex;
    next = [...remaining.slice(0, insertAt), ...moving, ...remaining.slice(insertAt)];
  }

  if (next.every((el, i) => el.id === elements[i].id)) return false;
  commitLayerScene(api, next, selected);
  return true;
}

/** Toggles Excalidraw native `locked` on the selected elements. */
export function toggleCanvasLayerLock(api: WhiteboardSceneApi, lock?: boolean): boolean {
  const elements = getCanvasElements(api);
  const selected = expandSelection(elements, selectedIdsFromAppState(api.getAppState()));
  if (selected.size === 0) return false;
  const selectedElements = elements.filter((el) => selected.has(el.id) && isLayerVisible(el));
  if (selectedElements.length === 0) return false;
  const nextLocked = lock ?? !selectedElements.every((el) => el.locked);
  const next = elements.map((el) =>
    selected.has(el.id) && Boolean(el.locked) !== nextLocked
      ? (bumpElement(el, { locked: nextLocked }) as OrderedExcalidrawElement)
      : el,
  );
  if (next.every((el, i) => el.id === elements[i].id && el.locked === elements[i].locked)) return false;
  commitLayerScene(api, next, expandSelection(next, selected));
  return true;
}

/** Soft-hides selected layers (isDeleted + customData.youdemyLayer.hidden). */
export function hideCanvasLayers(api: WhiteboardSceneApi, ids?: readonly string[]): boolean {
  const elements = getCanvasElements(api);
  const byId = new Map(elements.map((el) => [el.id, el]));
  const raw = ids ? new Set(ids) : selectedIdsFromAppState(api.getAppState());
  const selected = expandSelection(elements, raw);
  if (selected.size === 0) return false;
  // Keep bound text labels with their container so re-showing restores both.
  for (const id of [...selected]) {
    const containerId = (byId.get(id) as { containerId?: string | null } | undefined)?.containerId;
    if (containerId && selected.has(containerId)) continue;
    const boundText = boundTextIdFor(byId.get(id)!, byId);
    if (boundText && isLayerVisible(byId.get(boundText)!)) selected.add(boundText);
  }
  let changed = false;
  const hidden = new Set<string>();
  const next = elements.map((el) => {
    if (!selected.has(el.id) || !isLayerVisible(el)) return el;
    hidden.add(el.id);
    changed = true;
    return withLayerMeta(bumpElement(el, { isDeleted: true }) as OrderedExcalidrawElement, { hidden: true });
  });
  if (!changed) return false;
  const remaining = selectedIdsFromAppState(api.getAppState());
  for (const id of hidden) remaining.delete(id);
  commitLayerScene(api, next, remaining);
  return true;
}

/** Restores soft-hidden layers, including their bound text and bound arrows. */
export function showCanvasLayers(api: WhiteboardSceneApi, ids?: readonly string[]): boolean {
  const elements = getCanvasElements(api);
  const byId = new Map(elements.map((el) => [el.id, el]));
  const targets = ids
    ? new Set(ids)
    : new Set(elements.filter((el) => el.isDeleted && isSoftDeletedLayer(el)).map((el) => el.id));
  if (targets.size === 0) return false;

  // Restore bound labels and arrows whose endpoints are being restored so no
  // binding is left pointing at a still-deleted element.
  const toRestore = new Set<string>();
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const element of elements) {
      if (toRestore.has(element.id)) continue;
      if (targets.has(element.id) && element.isDeleted && isSoftDeletedLayer(element)) {
        toRestore.add(element.id);
        expanded = true;
        continue;
      }
      if (!element.isDeleted || !isSoftDeletedLayer(element)) continue;
      const containerId = (element as { containerId?: string | null }).containerId;
      if (containerId && toRestore.has(containerId)) {
        toRestore.add(element.id);
        expanded = true;
        continue;
      }
      if (element.type === 'arrow') {
        const start = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
        const end = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
        const touchesRestoredElement = Boolean((start && toRestore.has(start)) || (end && toRestore.has(end)));
        const endpointsReady = [start, end].every((id) => {
          if (!id) return true;
          const endpoint = byId.get(id);
          return !endpoint || isLayerVisible(endpoint) || toRestore.has(id);
        });
        if (touchesRestoredElement && endpointsReady) {
          toRestore.add(element.id);
          expanded = true;
        }
      }
    }
  }
  if (toRestore.size === 0) return false;
  const restored = elements.map((el) =>
    toRestore.has(el.id) && el.isDeleted && isSoftDeletedLayer(el)
      ? withLayerMeta(bumpElement(el, { isDeleted: false }) as OrderedExcalidrawElement, { hidden: false })
      : el,
  );
  // Excalidraw's restore({ repairBindings: true }) drops boundElements entries
  // referencing deleted bound text. Re-establish those links on show so hidden
  // labels remain bound to their containers after a save/reload cycle.
  const restoredLabelsByContainer = new Map<string, string[]>();
  for (const el of restored) {
    if (!toRestore.has(el.id) || !isBoundText(el)) continue;
    const containerId = (el as { containerId?: string | null }).containerId;
    if (!containerId || !toRestore.has(containerId)) continue;
    const labels = restoredLabelsByContainer.get(containerId) ?? [];
    labels.push(el.id);
    restoredLabelsByContainer.set(containerId, labels);
  }
  const next = restored.map((el) => {
    const labelIds = restoredLabelsByContainer.get(el.id);
    if (!labelIds?.length) return el;
    const existing = el.boundElements ?? [];
    const missing = labelIds.filter((id) => !existing.some((bound) => bound.id === id));
    if (missing.length === 0) return el;
    return bumpElement(el, {
      boundElements: [...existing, ...missing.map((id) => ({ id, type: 'text' }))],
    }) as OrderedExcalidrawElement;
  });
  const selection = new Set<string>();
  for (const id of targets) {
    if (byId.has(id)) selection.add(id);
  }
  commitLayerScene(api, next, selection);
  return true;
}

/** Renames the selected/layer element via customData.youdemyLayer.name. */
export function renameCanvasLayer(api: WhiteboardSceneApi, elementId: string, name: string): boolean {
  const clean = name.trim().slice(0, 80);
  if (!clean) return false;
  const elements = getCanvasElements(api);
  const target = elements.find((el) => el.id === elementId);
  if (!target || !isLayerVisible(target)) return false;
  const next = elements.map((el) => (el.id === elementId ? withLayerMeta(el, { name: clean }) : el));
  commitLayerScene(api, next);
  return true;
}

/** Deletes an explicit layer entry (used by the layer panel's delete button). */
export function deleteCanvasLayerById(api: WhiteboardSceneApi, elementIds: readonly string[]): boolean {
  const elements = getCanvasElements(api);
  const selected = expandSelection(elements, new Set(elementIds));
  for (const id of elementIds) {
    const element = elements.find((candidate) => candidate.id === id);
    if (element && isLayerHidden(element)) selected.add(id);
  }
  if (selected.size === 0) return false;
  const toDelete = new Set<string>();
  for (const id of selected) {
    const element = elements.find((el) => el.id === id);
    if (element && (isLayerVisible(element) || isLayerHidden(element))) toDelete.add(id);
  }
  // Keep bound text and bound arrows in the same safe deletion unit even when
  // the layer was already hidden and therefore absent from Excalidraw's select state.
  for (const element of elements) {
    const containerId = (element as { containerId?: string | null }).containerId;
    const start = element.type === 'arrow'
      ? (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId
      : undefined;
    const end = element.type === 'arrow'
      ? (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId
      : undefined;
    if (
      (containerId && toDelete.has(containerId)) ||
      (element.type === 'arrow' && ((start && toDelete.has(start)) || (end && toDelete.has(end))))
    ) {
      toDelete.add(element.id);
    }
  }
  if (toDelete.size === 0) return false;
  const next = elements
    .filter((el) => !toDelete.has(el.id))
    .map((el) => {
      let updated = el;
      if (el.boundElements?.some((bound) => toDelete.has(bound.id))) {
        updated = bumpElement(updated, {
          boundElements: el.boundElements.filter((bound) => !toDelete.has(bound.id)),
        }) as OrderedExcalidrawElement;
      }
      if (updated.type === 'arrow') {
        const start = (updated as { startBinding?: { elementId: string } | null }).startBinding;
        const end = (updated as { endBinding?: { elementId: string } | null }).endBinding;
        const clearStart = start && toDelete.has(start.elementId);
        const clearEnd = end && toDelete.has(end.elementId);
        if (clearStart || clearEnd) {
          updated = bumpElement(updated, {
            ...(clearStart ? { startBinding: null } : {}),
            ...(clearEnd ? { endBinding: null } : {}),
          }) as OrderedExcalidrawElement;
        }
      }
      return updated;
    });
  commitLayerScene(api, next, new Set());
  return true;
}

/** Groups selected root elements using Excalidraw's native `groupIds`. */
export function groupCanvasElements(api: WhiteboardSceneApi): boolean {
  const elements = getCanvasElements(api);
  const appState = api.getAppState();
  const selected = expandSelection(elements, selectedIdsFromAppState(appState));
  const rootElements = elements.filter((el) => selected.has(el.id) && isLayerVisible(el) && !isBoundText(el));
  if (rootElements.length < 2) return false;
  const currentGroups = new Set(rootElements.flatMap((el) => el.groupIds ?? []));
  if (currentGroups.size === 1) {
    const groupId = [...currentGroups][0];
    const inGroup = elements.filter((el) => isLayerVisible(el) && el.groupIds?.includes(groupId));
    if (inGroup.every((el) => selected.has(el.id))) return false;
  }
  const groupId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `grp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const selectedRoots = new Set(rootElements.map((el) => el.id));
  const grouped = elements.map((el) =>
    selectedRoots.has(el.id) || (el.type === 'text' && selected.has(el.id))
      ? (bumpElement(el, { groupIds: [...(el.groupIds ?? []), groupId] }) as OrderedExcalidrawElement)
      : el,
  );
  const members = grouped.filter((el) => el.groupIds?.includes(groupId));
  const lastIndex = grouped.map((el) => el.id).lastIndexOf(members[members.length - 1].id);
  const reordered = [
    ...grouped.slice(0, lastIndex).filter((el) => !el.groupIds?.includes(groupId)),
    ...members,
    ...grouped.slice(lastIndex + 1),
  ];
  commitLayerScene(api, reordered, new Set(members.map((el) => el.id)));
  return true;
}

/** Removes the innermost group shared by the current selection. */
export function ungroupCanvasElements(api: WhiteboardSceneApi): boolean {
  const elements = getCanvasElements(api);
  const selected = expandSelection(elements, selectedIdsFromAppState(api.getAppState()));
  const selectedElements = elements.filter((el) => selected.has(el.id) && isLayerVisible(el));
  if (selectedElements.length === 0) return false;
  const sharedGroups = (selectedElements[0].groupIds ?? []).filter((groupId) =>
    selectedElements.every((el) => el.groupIds?.includes(groupId)),
  );
  const groupId = sharedGroups[sharedGroups.length - 1];
  if (!groupId) return false;
  const next = elements.map((el) =>
    el.groupIds?.includes(groupId)
      ? (bumpElement(el, { groupIds: el.groupIds.filter((id) => id !== groupId) }) as OrderedExcalidrawElement)
      : el,
  );
  commitLayerScene(api, next, selected);
  return true;
}

export interface ElementBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  midX: number;
  midY: number;
}

/** Rotation-aware axis-aligned bounding box for a single element. */
export function getCanvasElementBounds(element: OrderedExcalidrawElement): ElementBounds {
  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;
  const angle = element.angle ?? 0;
  if (!angle) {
    return {
      minX: element.x,
      minY: element.y,
      maxX: element.x + element.width,
      maxY: element.y + element.height,
      width: element.width,
      height: element.height,
      midX: cx,
      midY: cy,
    };
  }
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const width = element.width * cos + element.height * sin;
  const height = element.width * sin + element.height * cos;
  return {
    minX: cx - width / 2,
    minY: cy - height / 2,
    maxX: cx + width / 2,
    maxY: cy + height / 2,
    width,
    height,
    midX: cx,
    midY: cy,
  };
}

function unionBounds(boxes: ElementBounds[]): ElementBounds {
  const minX = Math.min(...boxes.map((b) => b.minX));
  const minY = Math.min(...boxes.map((b) => b.minY));
  const maxX = Math.max(...boxes.map((b) => b.maxX));
  const maxY = Math.max(...boxes.map((b) => b.maxY));
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    midX: (minX + maxX) / 2,
    midY: (minY + maxY) / 2,
  };
}

/** Groups logically locked elements (bound text, groups, connectors) to move together. */
function alignmentUnits(
  elements: readonly OrderedExcalidrawElement[],
  selected: Set<string>,
): OrderedExcalidrawElement[][] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const seen = new Set<string>();
  const units: OrderedExcalidrawElement[][] = [];
  const unitOf = new Map<string, number>();

  const addUnit = (members: OrderedExcalidrawElement[]) => {
    const index = units.length;
    units.push(members);
    for (const member of members) unitOf.set(member.id, index);
    for (const member of members) seen.add(member.id);
  };

  for (const element of elements) {
    // Locked objects must not move during alignment/distribution, and bound
    // arrows are handled by the binding pass below (not as standalone units).
    if (
      !selected.has(element.id) ||
      seen.has(element.id) ||
      !isLayerVisible(element) ||
      element.locked ||
      element.type === 'arrow'
    ) continue;
    const groupId = element.groupIds?.[element.groupIds.length - 1];
    if (groupId) {
      const groupMembers = elements.filter((el) => isLayerVisible(el) && el.groupIds?.includes(groupId));
      if (groupMembers.some((el) => el.locked)) continue;
      const boundTexts = groupMembers
        .map((el) => boundTextIdFor(el, byId))
        .filter((id): id is string => Boolean(id && selected.has(id)));
      addUnit([...groupMembers, ...boundTexts.map((id) => byId.get(id)!)].filter(Boolean));
      continue;
    }
    const boundText = boundTextIdFor(element, byId);
    const bound = boundText && selected.has(boundText) ? byId.get(boundText) : undefined;
    if (bound?.locked) continue;
    const containerId = (element as { containerId?: string | null }).containerId;
    if (isBoundText(element) && containerId && selected.has(containerId)) continue;
    addUnit(bound ? [element, bound] : [element]);
  }

  // Connectors bound at both ends follow the movement of their bound shapes so
  // alignment/distribution never breaks connector validity.
  for (const element of elements) {
    if (seen.has(element.id) || !isLayerVisible(element) || element.type !== 'arrow') continue;
    const start = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
    const end = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
    if (!start || !end || !unitOf.has(start) || !unitOf.has(end)) continue;
    if (unitOf.get(start) === unitOf.get(end)) {
      units[unitOf.get(start)!].push(element);
      unitOf.set(element.id, unitOf.get(start)!);
      seen.add(element.id);
    }
  }
  return units;
}

function commitAlignmentUnits(
  api: WhiteboardSceneApi,
  elements: readonly OrderedExcalidrawElement[],
  units: OrderedExcalidrawElement[][],
  offsets: Map<string, { dx: number; dy: number }>,
) {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const updated = new Map<string, OrderedExcalidrawElement>();
  for (const [id, { dx, dy }] of offsets) {
    const element = byId.get(id);
    if (!element || (dx === 0 && dy === 0)) continue;
    updated.set(id, bumpElement(element, { x: element.x + dx, y: element.y + dy }) as OrderedExcalidrawElement);
  }
  if (updated.size === 0) return false;
  const movingIds = new Set(updated.keys());
  const shifted = elements.map((el) => updated.get(el.id) ?? el);
  const next = refreshBoundArrowGeometry(shifted).map((el) => {
    if (!movingIds.has(el.id) || el.type !== 'arrow') return el;
    const start = (el as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
    const end = (el as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
    if (!start || !end || !updated.has(start) && !updated.has(end)) {
      // Keep manually positioned connectors that are not bound to aligned shapes.
      return updated.get(el.id) ?? el;
    }
    return el;
  });
  const selection = new Set<string>();
  for (const unit of units) for (const el of unit) if (updated.has(el.id) || movingIds.has(el.id)) selection.add(el.id);
  commitLayerScene(api, next, selection.size > 0 ? selection : selectedIdsFromAppState(api.getAppState()));
  return true;
}

function alignmentOffsets(
  units: OrderedExcalidrawElement[][],
  mode: AlignmentMode,
): Map<string, { dx: number; dy: number }> {
  const bounds = units.map((unit) => unionBounds(unit.map(getCanvasElementBounds)));
  const common = unionBounds(bounds);
  const offsets = new Map<string, { dx: number; dy: number }>();
  units.forEach((unit, index) => {
    const box = bounds[index];
    let dx = 0;
    let dy = 0;
    if (mode === 'left') dx = common.minX - box.minX;
    if (mode === 'center') dx = common.midX - box.midX;
    if (mode === 'right') dx = common.maxX - box.maxX;
    if (mode === 'top') dy = common.minY - box.minY;
    if (mode === 'middle') dy = common.midY - box.midY;
    if (mode === 'bottom') dy = common.maxY - box.maxY;
    offsets.set(unit[0].id, { dx, dy });
  });
  return offsets;
}

function flattenOffsets(
  units: OrderedExcalidrawElement[][],
  perUnit: Array<{ dx: number; dy: number }>,
): Map<string, { dx: number; dy: number }> {
  const offsets = new Map<string, { dx: number; dy: number }>();
  units.forEach((unit, index) => {
    for (const element of unit) offsets.set(element.id, perUnit[index]);
  });
  return offsets;
}

/**
 * Aligns or distributes the current selection using bounding boxes, preserving
 * dimensions and moving grouped/bound dependents together.
 */
export function alignCanvasElements(api: WhiteboardSceneApi, mode: AlignmentMode): boolean {
  const elements = getCanvasElements(api);
  const selected = expandSelection(elements, selectedIdsFromAppState(api.getAppState()));
  const units = alignmentUnits(elements, selected);
  if (units.length < 2) return false;
  const offsets = alignmentOffsets(units, mode);
  const perUnit = units.map((unit) => offsets.get(unit[0].id) ?? { dx: 0, dy: 0 });
  return commitAlignmentUnits(api, elements, units, flattenOffsets(units, perUnit));
}

export function distributeCanvasElements(api: WhiteboardSceneApi, mode: DistributionMode): boolean {
  const elements = getCanvasElements(api);
  const selected = expandSelection(elements, selectedIdsFromAppState(api.getAppState()));
  const units = alignmentUnits(elements, selected);
  if (units.length < 3) return false;
  const horizontal = mode === 'horizontal' || mode === 'equalSpacingHorizontal';
  const extent = horizontal ? 'width' : 'height';
  const start = horizontal ? 'minX' : 'minY';
  const boxes = units.map((unit) => unionBounds(unit.map(getCanvasElementBounds)));
  const sorted = boxes.map((box, index) => ({ box, index })).sort((a, b) => a.box[start] - b.box[start]);
  // Equal-center spacing: distribute centers evenly while preserving the
  // outermost centers so dimensions and overall span remain unchanged.
  const firstCenter = horizontal ? sorted[0].box.midX : sorted[0].box.midY;
  const lastCenter = horizontal ? sorted[sorted.length - 1].box.midX : sorted[sorted.length - 1].box.midY;
  const centerStep = (lastCenter - firstCenter) / (sorted.length - 1);
  const perUnit = new Array<{ dx: number; dy: number }>(units.length).fill({ dx: 0, dy: 0 });

  if (mode === 'horizontal' || mode === 'vertical') {
    // Equal-gap distribution: first and last items stay pinned; interior gaps align.
    const common = unionBounds(boxes);
    const totalExtent = sorted.reduce((sum, item) => sum + item.box[extent], 0);
    const gap = (common[extent] - totalExtent) / (sorted.length - 1);
    let cursor = common[start];
    for (const item of sorted) {
      const delta = cursor - item.box[start];
      perUnit[item.index] = horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta };
      cursor += item.box[extent] + gap;
    }
  } else {
    sorted.forEach((item, order) => {
      const targetCenter = firstCenter + centerStep * order;
      const center = horizontal ? item.box.midX : item.box.midY;
      const delta = targetCenter - center;
      perUnit[item.index] = horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta };
    });
  }
  return commitAlignmentUnits(api, elements, units, flattenOffsets(units, perUnit));
}

/** Moves elements into an explicit z-order position by id (used by drag/drop). */
export function moveCanvasLayerRelative(
  api: WhiteboardSceneApi,
  sourceElementId: string,
  targetElementId: string,
  position: 'above' | 'below',
): boolean {
  const elements = getCanvasElements(api);
  const byId = new Map(elements.map((el) => [el.id, el]));
  const source = byId.get(sourceElementId);
  const target = byId.get(targetElementId);
  if (!source || !target || !isLayerVisible(source) || !isLayerVisible(target)) return false;
  const selectedIds = selectedIdsFromAppState(api.getAppState());
  if (!selectedIds.has(sourceElementId)) selectedIds.clear();
  selectedIds.add(sourceElementId);
  const selected = expandSelection(elements, selectedIds);
  const moving = elements.filter((el) => selected.has(el.id) && isLayerVisible(el));
  const remaining = elements.filter((el) => !moving.includes(el));
  const targetIndex = remaining.findIndex((el) => el.id === targetElementId);
  if (targetIndex === -1) return false;
  const insertAt = position === 'above' ? targetIndex + 1 : targetIndex;
  const next = [...remaining.slice(0, insertAt), ...moving, ...remaining.slice(insertAt)];
  if (next.every((el, i) => el.id === elements[i].id)) return false;
  commitLayerScene(api, next, new Set([sourceElementId]));
  return true;
}

/** Selects the elements behind a layer panel row without triggering a save. */
export function selectCanvasLayer(api: WhiteboardSceneApi, elementIds: readonly string[]): boolean {
  const elements = getCanvasElements(api);
  const byId = new Map(elements.map((el) => [el.id, el]));
  const expanded = expandSelection(elements, new Set(elementIds.filter((id) => byId.has(id))));
  if (expanded.size === 0) return false;
  api.updateScene({
    appState: updateSelection(expanded) as AppState,
    captureUpdate: UI_CAPTURE,
  });
  return true;
}
