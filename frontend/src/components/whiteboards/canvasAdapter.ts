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
}

export interface StyleCapabilities {
  strokeColor: boolean;
  fillColor: boolean;
  strokeWidth: boolean;
  fillStyle: boolean;
  opacity: boolean;
  fontSize: boolean;
  strokeColorLabel: 'Stroke' | 'Text';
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

function isShapeType(type: string): boolean {
  return type === 'rectangle' || type === 'diamond' || type === 'ellipse';
}

function isLinearType(type: string): boolean {
  return type === 'line' || type === 'arrow' || type === 'freedraw';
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

  return {
    activeTool,
    selectedElementIds,
    selectedElementTypes: selected.map((el) => el.type),
    elementCount: elements.filter((el) => !el.isDeleted).length,
    zoomPercent: Math.round((appState.zoom?.value ?? 1) * 100),
    gridEnabled: Boolean(appState.gridModeEnabled),
    style: readStyle(appState, selected[0]),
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

  return {
    strokeColor: canDraw || hasText || hasShapes || hasLinear,
    fillColor: hasShapes,
    strokeWidth: hasShapes || hasLinear || (canDraw && !onlyText),
    fillStyle: hasShapes,
    opacity: canDraw || hasText || hasShapes || hasLinear,
    fontSize: hasText || (selectedElementTypes.length === 0 && (activeTool === 'text' || activeTool === 'sticky-note')),
    strokeColorLabel: onlyText ? 'Text' : 'Stroke',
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

  if (selected.length === 0) {
    setCurrentItemStyle(api, style);
    return;
  }

  const updatedElements = selected.map((element) =>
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
 * Deletes only selected elements through Excalidraw's history (undoable).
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

  api.updateScene({
    elements: elements.filter((el) => !toDelete.has(el.id)),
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
