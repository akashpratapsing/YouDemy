import { useCallback, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PenTool } from 'lucide-react';
import { toast } from 'sonner';
import {
  DEFAULT_STICKY_COLOR,
  DEFAULT_STROKE_COLOR,
  applyCanvasStyle,
  deleteSelectedCanvasElements,
  dispatchCanvasShortcut,
  getStyleCapabilities,
  isSameSnapshot,
  readCanvasSnapshot,
  setActiveTool,
  toggleCanvasGrid,
  zoomCanvasToFit,
  type CanvasSnapshot,
  type WhiteboardSceneApi,
  type WhiteboardTool,
} from '@/components/whiteboards/canvasAdapter';
import { WhiteboardCanvas } from '@/components/whiteboards/WhiteboardCanvas';
import { WhiteboardPropertiesPanel } from '@/components/whiteboards/WhiteboardPropertiesPanel';
import { WhiteboardToolbar } from '@/components/whiteboards/WhiteboardToolbar';
import { WhiteboardToolPalette } from '@/components/whiteboards/WhiteboardToolPalette';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { usePatchWhiteboard, useWhiteboard } from '@/hooks/useApi';
import { getErrorMessage } from '@/lib/api';
import type { WhiteboardDocument } from '@/types/api';

const INITIAL_SNAPSHOT: CanvasSnapshot = {
  activeTool: 'selection',
  selectedElementIds: [],
  selectedElementTypes: [],
  elementCount: 0,
  zoomPercent: 100,
  gridEnabled: false,
  style: {
    strokeColor: DEFAULT_STROKE_COLOR,
    backgroundColor: 'transparent',
    strokeWidth: 2,
    fillStyle: 'hachure',
    opacity: 100,
    fontSize: 20,
  },
};

/**
 * WB-2 core canvas editor: YouDemy chrome around the Excalidraw engine.
 * Document autosave/persistence is deliberately deferred to WB-3.
 */
export function WhiteboardEditorPage() {
  const { whiteboardId } = useParams<{ whiteboardId: string }>();
  const { data: whiteboard, isLoading, isError, refetch } = useWhiteboard(whiteboardId);
  const { mutateAsync: renameWhiteboard } = usePatchWhiteboard();

  const apiRef = useRef<WhiteboardSceneApi | null>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const latestDocumentRef = useRef<WhiteboardDocument | null>(null);
  const stickyPresetActiveRef = useRef(false);

  const [snapshot, setSnapshot] = useState<CanvasSnapshot>(INITIAL_SNAPSHOT);
  const [stickyPresetActive, setStickyPresetActive] = useState(false);

  const handleStateChange = useCallback((next: CanvasSnapshot) => {
    setSnapshot((previous) => (isSameSnapshot(previous, next) ? previous : next));
  }, []);

  const handleApiReady = useCallback((api: WhiteboardSceneApi) => {
    apiRef.current = api;
    const next = readCanvasSnapshot(api.getAppState(), api.getSceneElements(), stickyPresetActiveRef.current);
    setSnapshot((previous) => (isSameSnapshot(previous, next) ? previous : next));
  }, []);

  const handleSceneChange = useCallback((document: WhiteboardDocument) => {
    latestDocumentRef.current = document;
  }, []);

  const selectTool = useCallback((tool: WhiteboardTool) => {
    const sticky = tool === 'sticky-note';
    stickyPresetActiveRef.current = sticky;
    setStickyPresetActive(sticky);
    if (apiRef.current) setActiveTool(apiRef.current, tool);
    setSnapshot((previous) => ({
      ...previous,
      activeTool: tool,
      style: sticky
        ? {
            ...previous.style,
            backgroundColor: DEFAULT_STICKY_COLOR,
            fillStyle: 'solid',
            strokeColor: DEFAULT_STROKE_COLOR,
            strokeWidth: 1,
          }
        : previous.style,
    }));
  }, []);

  const changeStyle = useCallback((style: Partial<CanvasSnapshot['style']>) => {
    if (apiRef.current) applyCanvasStyle(apiRef.current, style);
    setSnapshot((previous) => ({ ...previous, style: { ...previous.style, ...style } }));
  }, []);

  const dispatch = useCallback((action: Parameters<typeof dispatchCanvasShortcut>[1]) => {
    dispatchCanvasShortcut(canvasHostRef.current, action);
  }, []);

  const handleUndo = useCallback(() => dispatch('undo'), [dispatch]);
  const handleRedo = useCallback(() => dispatch('redo'), [dispatch]);
  const handleZoomIn = useCallback(() => {
    dispatch('zoomIn');
    setSnapshot((previous) => ({ ...previous, zoomPercent: Math.min(2000, previous.zoomPercent + 10) }));
  }, [dispatch]);
  const handleZoomOut = useCallback(() => {
    dispatch('zoomOut');
    setSnapshot((previous) => ({ ...previous, zoomPercent: Math.max(10, previous.zoomPercent - 10) }));
  }, [dispatch]);
  const handleResetZoom = useCallback(() => {
    dispatch('resetZoom');
    setSnapshot((previous) => ({ ...previous, zoomPercent: 100 }));
  }, [dispatch]);

  const handleToggleGrid = useCallback(() => {
    if (apiRef.current) toggleCanvasGrid(apiRef.current);
  }, []);

  const handleDeleteSelection = useCallback(() => {
    if (apiRef.current) deleteSelectedCanvasElements(apiRef.current);
  }, []);

  const handleRename = useCallback(async (title: string) => {
    if (!whiteboardId) return;
    try {
      await renameWhiteboard({ id: whiteboardId, title });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [renameWhiteboard, whiteboardId]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-[520px] w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !whiteboard) {
    return (
      <EmptyState
        icon={<PenTool className="h-5 w-5" />}
        title="Couldn't load this whiteboard"
        description="It may have been deleted, or the server is unavailable."
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  const capabilities = getStyleCapabilities(snapshot.selectedElementTypes, snapshot.activeTool);
  const showProperties = Boolean(
    capabilities.strokeColor ||
      capabilities.fillColor ||
      capabilities.strokeWidth ||
      capabilities.fillStyle ||
      capabilities.opacity ||
      capabilities.fontSize,
  );
  const showBlankGuidance =
    snapshot.elementCount === 0 && (snapshot.activeTool === 'selection' || snapshot.activeTool === 'hand');

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[540px] flex-col gap-3 animate-fade-in">
      <WhiteboardToolbar
        title={whiteboard.title}
        version={whiteboard.version}
        zoomPercent={snapshot.zoomPercent}
        gridEnabled={snapshot.gridEnabled}
        onRename={(title) => void handleRename(title)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onZoomToFit={() => {
          if (apiRef.current) {
            zoomCanvasToFit(apiRef.current, canvasHostRef.current, {
              top: 16,
              right: showProperties ? 228 : 16,
              bottom: 16,
              left: 68,
            });
          }
        }}
        onToggleGrid={handleToggleGrid}
      />

      <div className="relative min-h-0 flex-1">
        <WhiteboardCanvas
          initialDocument={whiteboard.documentData}
          containerRef={canvasHostRef}
          stickyPresetActive={stickyPresetActive}
          onApiReady={handleApiReady}
          onStateChange={handleStateChange}
          onSceneChange={handleSceneChange}
        />
        <WhiteboardToolPalette
          activeTool={snapshot.activeTool}
          hasSelection={snapshot.selectedElementIds.length > 0}
          onSelectTool={selectTool}
          onDeleteSelection={handleDeleteSelection}
        />
        {showProperties ? (
          <WhiteboardPropertiesPanel
            capabilities={capabilities}
            style={snapshot.style}
            hasSelection={snapshot.selectedElementIds.length > 0}
            onChange={changeStyle}
          />
        ) : null}
        {showBlankGuidance ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="max-w-sm rounded-xl border bg-background/90 p-6 text-center shadow-sm backdrop-blur">
              <PenTool className="mx-auto h-6 w-6 text-muted-foreground" />
              <h3 className="mt-3 text-sm font-semibold">Start sketching</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Pick a tool on the left to draw shapes, arrows, text, or sticky notes. Scroll to zoom,
                drag with Pan to move around, and Ctrl+Z to undo.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
