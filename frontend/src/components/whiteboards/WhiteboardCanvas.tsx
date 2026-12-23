import '@excalidraw/excalidraw/index.css';
import { Excalidraw } from '@excalidraw/excalidraw';
import { useMemo } from 'react';
import {
  deserializeExcalidrawScene,
  serializeExcalidrawScene,
} from '@/components/whiteboards/canvasAdapter';
import { useTheme } from '@/theme/ThemeProvider';
import type { WhiteboardDocument } from '@/types/api';

interface WhiteboardCanvasProps {
  initialDocument?: WhiteboardDocument | null;
  onSceneChange?: (document: WhiteboardDocument) => void;
}

/**
 * Minimal WB-0 Excalidraw wrapper isolated behind canvasAdapter.ts.
 */
export function WhiteboardCanvas({ initialDocument, onSceneChange }: WhiteboardCanvasProps) {
  const { theme } = useTheme();
  const initialData = useMemo(
    () => deserializeExcalidrawScene(initialDocument),
    [initialDocument],
  );

  return (
    <div className="h-full w-full min-h-[480px] overflow-hidden rounded-xl border bg-background">
      <Excalidraw
        initialData={initialData}
        theme={theme === 'dark' ? 'dark' : 'light'}
        onChange={(elements, appState, files) => {
          onSceneChange?.(serializeExcalidrawScene(elements, appState, files));
        }}
      />
    </div>
  );
}
