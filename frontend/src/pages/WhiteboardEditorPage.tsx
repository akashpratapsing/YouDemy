import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, History, PenTool, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useOptionalAuth } from '@/auth/AuthContext';
import {
  DEFAULT_STICKY_COLOR,
  DEFAULT_STROKE_COLOR,
  applyCanvasStyle,
  applyConnectorAppearance,
  connectSelectedCanvasElements,
  deleteSelectedCanvasElements,
  dispatchCanvasShortcut,
  getStyleCapabilities,
  isSameSnapshot,
  readCanvasSnapshot,
  setActiveTool,
  toggleCanvasGrid,
  zoomCanvasToFit,
  type CanvasSnapshot,
  type ConnectorStylePatch,
  type WhiteboardSceneApi,
  type WhiteboardTool,
} from '@/components/whiteboards/canvasAdapter';
import { WhiteboardCanvas } from '@/components/whiteboards/WhiteboardCanvas';
import { WhiteboardMindMapBar } from '@/components/whiteboards/WhiteboardMindMapBar';
import { WhiteboardPropertiesPanel } from '@/components/whiteboards/WhiteboardPropertiesPanel';
import {
  addMindMapChild,
  addMindMapParent,
  addMindMapSibling,
  createMindMapRoot,
  deleteMindMapSelection,
  getSelectedMindMapNodeId,
  layoutMindMap,
} from '@/components/whiteboards/mindMapService';
import { WhiteboardToolbar } from '@/components/whiteboards/WhiteboardToolbar';
import { WhiteboardToolPalette } from '@/components/whiteboards/WhiteboardToolPalette';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { usePatchWhiteboard, useUpdateWhiteboard, useWhiteboard } from '@/hooks/useApi';
import { useWhiteboardAutosave } from '@/hooks/useWhiteboardAutosave';
import { getErrorMessage } from '@/lib/api';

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
  connector: { shape: 'curved', direction: 'end' },
  mindMap: {
    addChild: false,
    addSibling: false,
    addParent: false,
    autoLayout: false,
    connect: false,
  },
};

/**
 * WB-2/WB-3 canvas editor: YouDemy chrome around Excalidraw with debounced
 * autosave, version conflict recovery, and local unsaved snapshot protection.
 */
export function WhiteboardEditorPage() {
  const { whiteboardId } = useParams<{ whiteboardId: string }>();
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { data: whiteboard, isLoading, isError, refetch } = useWhiteboard(whiteboardId);
  const { mutateAsync: renameWhiteboard } = usePatchWhiteboard();
  const { mutateAsync: updateWhiteboard } = useUpdateWhiteboard();

  const recoveryScope = auth
    ? (auth.isLoading || !auth.user?.id ? null : auth.user.id)
    : 'anon';

  const autosave = useWhiteboardAutosave({
    whiteboardId,
    recoveryScope,
    serverBoard: whiteboard,
    isLoading,
    isError,
    refetchBoard: refetch,
    saveBoard: updateWhiteboard,
  });

  const apiRef = useRef<WhiteboardSceneApi | null>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const stickyPresetActiveRef = useRef(false);

  const [snapshot, setSnapshot] = useState<CanvasSnapshot>(INITIAL_SNAPSHOT);
  const [stickyPresetActive, setStickyPresetActive] = useState(false);

  // Reset transient tool/selection UI when switching between boards.
  useEffect(() => {
    stickyPresetActiveRef.current = false;
    setStickyPresetActive(false);
    setSnapshot(INITIAL_SNAPSHOT);
  }, [whiteboardId]);

  const handleStateChange = useCallback((next: CanvasSnapshot) => {
    setSnapshot((previous) => (isSameSnapshot(previous, next) ? previous : next));
  }, []);

  const handleApiReady = useCallback((api: WhiteboardSceneApi) => {
    apiRef.current = api;
    const next = readCanvasSnapshot(api.getAppState(), api.getSceneElements(), stickyPresetActiveRef.current);
    setSnapshot((previous) => (isSameSnapshot(previous, next) ? previous : next));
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
    const api = apiRef.current;
    if (!api) return;
    if (!deleteMindMapSelection(api)) deleteSelectedCanvasElements(api);
  }, []);

  const handleStartMindMap = useCallback(() => {
    if (apiRef.current) createMindMapRoot(apiRef.current);
  }, []);

  const handleAddChild = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const nodeId = getSelectedMindMapNodeId(api);
    if (nodeId) {
      addMindMapChild(api, nodeId);
    } else {
      toast.info('Select a mind map node first.');
    }
  }, []);

  const handleAddSibling = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const nodeId = getSelectedMindMapNodeId(api);
    if (nodeId) {
      if (!addMindMapSibling(api, nodeId)) {
        toast.info('A central topic cannot have a sibling. Add a parent first.');
      }
    } else {
      toast.info('Select a mind map node first.');
    }
  }, []);

  const handleAddParent = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const nodeId = getSelectedMindMapNodeId(api);
    if (nodeId) {
      addMindMapParent(api, nodeId);
    } else {
      toast.info('Select a mind map node first.');
    }
  }, []);

  const handleAutoLayout = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const nodeId = getSelectedMindMapNodeId(api);
    if (nodeId) {
      layoutMindMap(api, nodeId);
    } else {
      toast.info('Select a mind map node to arrange.');
    }
  }, []);

  const handleConnect = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    if (!connectSelectedCanvasElements(api)) {
      toast.info('Select two shapes to connect.');
    }
  }, []);

  const handleConnectorChange = useCallback((patch: ConnectorStylePatch) => {
    if (apiRef.current) applyConnectorAppearance(apiRef.current, patch);
    setSnapshot((previous) => ({
      ...previous,
      connector: {
        shape: patch.shape ?? previous.connector.shape,
        direction: patch.direction ?? previous.connector.direction,
      },
    }));
  }, []);

  /**
   * Tab adds a child, Enter adds a sibling — suppressed while editing text or
   * interacting with any input/textarea/editable element.
   */
  const handleCanvasKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' && event.key !== 'Enter') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target as HTMLElement | null;
    if (
      target?.isContentEditable ||
      target?.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')
    ) {
      return;
    }
    const api = apiRef.current;
    if (!api || api.getAppState().editingTextElement) return;
    const nodeId = getSelectedMindMapNodeId(api);
    if (!nodeId) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Tab') {
      handleAddChild();
    } else {
      handleAddSibling();
    }
  }, [handleAddChild, handleAddSibling]);

  const handleRename = useCallback(async (title: string) => {
    if (!whiteboardId) return;
    try {
      await renameWhiteboard({ id: whiteboardId, title });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [renameWhiteboard, whiteboardId]);

  const handleBack = useCallback(async () => {
    const allowed = await autosave.confirmNavigation();
    if (allowed) navigate('/whiteboards');
  }, [autosave, navigate]);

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
      capabilities.fontSize ||
      capabilities.connector,
  );
  const showBlankGuidance =
    snapshot.elementCount === 0 && (snapshot.activeTool === 'selection' || snapshot.activeTool === 'hand');

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[540px] flex-col gap-3 animate-fade-in">
      <WhiteboardToolbar
        title={whiteboard.title}
        version={autosave.version || whiteboard.version}
        zoomPercent={snapshot.zoomPercent}
        gridEnabled={snapshot.gridEnabled}
        saveStatus={autosave.status}
        lastSavedAt={autosave.lastSavedAt}
        hasUnsavedChanges={autosave.hasUnsavedChanges}
        onBack={() => void handleBack()}
        onRetrySave={() => void autosave.flushSave()}
        onReloadFromServer={() => void autosave.reloadFromServer()}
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

      {autosave.status === 'conflict' ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm"
        >
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Version conflict: this board changed on the server
              {autosave.conflictServerBoard ? ` (server is at v${autosave.conflictServerBoard.version})` : ''}.
              Your local edits are preserved.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => void autosave.reloadFromServer()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />Reload server version
            </Button>
            <Button size="sm" variant="destructive" onClick={() => void autosave.overwriteServerWithLocal()}>
              Save my version anyway
            </Button>
          </div>
        </div>
      ) : null}

      {autosave.recoveryPrompt && autosave.status !== 'conflict' ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm"
        >
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <History className="h-4 w-4 shrink-0" />
            <span>Unsaved local changes from a previous session were found for this board.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={autosave.discardLocalRecovery}>
              Discard local draft
            </Button>
            <Button size="sm" onClick={autosave.restoreLocalRecovery}>
              Restore local changes
            </Button>
          </div>
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        <WhiteboardCanvas
          boardKey={`${whiteboard.id}:${autosave.restorationKey}`}
          initialDocument={autosave.restoredDocument ?? whiteboard.documentData}
          containerRef={canvasHostRef}
          stickyPresetActive={stickyPresetActive}
          onApiReady={handleApiReady}
          onStateChange={handleStateChange}
          onSceneChange={autosave.handleSceneChange}
          onCanvasKeyDown={handleCanvasKeyDown}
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
            connector={snapshot.connector}
            hasSelection={snapshot.selectedElementIds.length > 0}
            onChange={changeStyle}
            onConnectorChange={handleConnectorChange}
          />
        ) : null}
        <WhiteboardMindMapBar
          capabilities={snapshot.mindMap}
          onStartMindMap={handleStartMindMap}
          onAddChild={handleAddChild}
          onAddSibling={handleAddSibling}
          onAddParent={handleAddParent}
          onAutoLayout={handleAutoLayout}
          onConnect={handleConnect}
        />
        {showBlankGuidance ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="max-w-sm rounded-xl border bg-background/90 p-6 text-center shadow-sm backdrop-blur">
              <PenTool className="mx-auto h-6 w-6 text-muted-foreground" />
              <h3 className="mt-3 text-sm font-semibold">Start sketching</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Pick a tool on the left to draw shapes, arrows, text, or sticky notes, or start a mind
                map below. Select two shapes to connect them; Tab adds a child and Enter adds a
                sibling.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
