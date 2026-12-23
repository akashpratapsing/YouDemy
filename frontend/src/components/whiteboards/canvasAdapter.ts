import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
import type { WhiteboardDocument } from '@/types/api';

export type WhiteboardSceneApi = ExcalidrawImperativeAPI;

export const EMPTY_WHITEBOARD_DOCUMENT: WhiteboardDocument = {
  schemaVersion: 1,
  elements: [],
  appState: {},
  files: {},
};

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
  return {
    schemaVersion: 1,
    elements: elements.filter((el) => !el.isDeleted) as unknown as Record<string, unknown>[],
    appState: {
      viewBackgroundColor: appState.viewBackgroundColor,
      gridSize: appState.gridSize,
    },
    files: files as unknown as Record<string, unknown>,
  };
}
