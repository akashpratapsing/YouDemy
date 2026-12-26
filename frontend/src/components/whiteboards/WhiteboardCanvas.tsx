import '@excalidraw/excalidraw/index.css';
import { Excalidraw } from '@excalidraw/excalidraw';
import type { AppState } from '@excalidraw/excalidraw/types';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { useCallback, useMemo, type KeyboardEvent, type RefObject } from 'react';
import {
  deserializeExcalidrawScene,
  readCanvasSnapshot,
  serializeExcalidrawScene,
  type CanvasSnapshot,
  type WhiteboardSceneApi,
} from '@/components/whiteboards/canvasAdapter';
import { useTheme } from '@/theme/ThemeProvider';
import type { WhiteboardDocument } from '@/types/api';

interface WhiteboardCanvasProps {
  boardKey?: string;
  initialDocument?: WhiteboardDocument | null;
  onSceneChange?: (document: WhiteboardDocument) => void;
  onStateChange?: (snapshot: CanvasSnapshot) => void;
  onApiReady?: (api: WhiteboardSceneApi) => void;
  containerRef?: RefObject<HTMLDivElement>;
  stickyPresetActive?: boolean;
  onCanvasKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Excalidraw canvas isolated behind canvasAdapter.ts.
 * Zen mode suppresses Excalidraw's duplicate toolbars/welcome screen; YouDemy
 * provides the editor chrome in WhiteboardEditorPage.
 */
export function WhiteboardCanvas({
  boardKey,
  initialDocument,
  onSceneChange,
  onStateChange,
  onApiReady,
  containerRef,
  stickyPresetActive = false,
  onCanvasKeyDown,
}: WhiteboardCanvasProps) {
  const { theme } = useTheme();
  const initialData = useMemo(() => deserializeExcalidrawScene(initialDocument), [initialDocument]);
  const uiOptions = useMemo(
    () => ({
      canvasActions: {
        changeViewBackgroundColor: false,
        clearCanvas: false,
        export: false as const,
        loadScene: false,
        saveToActiveFile: false,
        saveAsImage: false,
        toggleTheme: false,
      },
      tools: { image: false },
    }),
    [],
  );
  const handleApi = useCallback((api: WhiteboardSceneApi) => onApiReady?.(api), [onApiReady]);
  const handleChange = useCallback(
    (elements: readonly OrderedExcalidrawElement[], appState: AppState, files: Parameters<typeof serializeExcalidrawScene>[2]) => {
      onStateChange?.(readCanvasSnapshot(appState, elements, stickyPresetActive));
      onSceneChange?.(serializeExcalidrawScene(elements, appState, files));
    },
    [onSceneChange, onStateChange, stickyPresetActive],
  );

  return (
    <div
      ref={containerRef}
      onKeyDown={onCanvasKeyDown}
      className="youdemy-whiteboard-canvas h-full w-full overflow-hidden rounded-xl border bg-background"
    >
      <Excalidraw
        key={boardKey}
        initialData={initialData}
        theme={theme === 'dark' ? 'dark' : 'light'}
        zenModeEnabled
        handleKeyboardGlobally={false}
        UIOptions={uiOptions}
        excalidrawAPI={handleApi}
        onChange={handleChange}
      />
    </div>
  );
}
