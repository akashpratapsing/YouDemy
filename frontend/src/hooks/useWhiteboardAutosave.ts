import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getDocumentContentFingerprint } from '@/components/whiteboards/canvasAdapter';
import { api, getErrorMessage, isConflictError, unwrap } from '@/lib/api';
import type { ApiEnvelope, Whiteboard, WhiteboardDocument } from '@/types/api';

export type WhiteboardSaveStatus =
  | 'loading'
  | 'idle'
  | 'unsaved'
  | 'saving'
  | 'saved'
  | 'error'
  | 'conflict';

export interface LocalRecoverySnapshot {
  documentData: WhiteboardDocument;
  baseVersion: number;
  savedAt: string;
}

interface UseWhiteboardAutosaveOptions {
  whiteboardId?: string;
  recoveryScope?: string | null;
  serverBoard?: Whiteboard | null;
  isLoading: boolean;
  isError: boolean;
  refetchBoard: () => Promise<unknown>;
  saveBoard: (payload: {
    id: string;
    title?: string;
    documentData?: WhiteboardDocument;
    thumbnailUrl?: string;
    expectedVersion?: number;
  }) => Promise<Whiteboard>;
  debounceMs?: number;
}

const DEFAULT_DEBOUNCE_MS = 1500;

function recoveryStorageKey(recoveryScope: string, whiteboardId: string): string {
  return `youdemy.wb.recovery.${recoveryScope}.${whiteboardId}`;
}

function readLocalRecovery(
  recoveryScope: string | null | undefined,
  whiteboardId: string,
): LocalRecoverySnapshot | null {
  if (!recoveryScope) return null;
  try {
    const raw = window.localStorage.getItem(recoveryStorageKey(recoveryScope, whiteboardId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalRecoverySnapshot>;
    if (!parsed || !parsed.documentData || typeof parsed.baseVersion !== 'number') {
      return null;
    }
    return {
      documentData: parsed.documentData,
      baseVersion: parsed.baseVersion,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeLocalRecovery(
  recoveryScope: string | null | undefined,
  whiteboardId: string,
  snapshot: LocalRecoverySnapshot,
): void {
  if (!recoveryScope) return;
  try {
    window.localStorage.setItem(
      recoveryStorageKey(recoveryScope, whiteboardId),
      JSON.stringify(snapshot),
    );
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function clearLocalRecovery(recoveryScope: string | null | undefined, whiteboardId: string): void {
  if (!recoveryScope) return;
  try {
    window.localStorage.removeItem(recoveryStorageKey(recoveryScope, whiteboardId));
  } catch {
    // Ignore storage errors.
  }
}

export function useWhiteboardAutosave({
  whiteboardId,
  recoveryScope,
  serverBoard,
  isLoading,
  isError,
  refetchBoard,
  saveBoard,
  debounceMs = DEFAULT_DEBOUNCE_MS,
}: UseWhiteboardAutosaveOptions) {
  const [status, setStatus] = useState<WhiteboardSaveStatus>(isLoading ? 'loading' : 'idle');
  const [version, setVersion] = useState<number>(0);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [restoredDocument, setRestoredDocument] = useState<WhiteboardDocument | null>(null);
  const [restorationKey, setRestorationKey] = useState(0);
  const [conflictServerBoard, setConflictServerBoard] = useState<Whiteboard | null>(null);
  const [recoveryPrompt, setRecoveryPrompt] = useState<LocalRecoverySnapshot | null>(null);

  const loadedBoardIdRef = useRef<string | null>(null);
  const restoringRef = useRef(false);
  const dirtyRef = useRef(false);
  const inFlightRef = useRef(false);
  const pendingAfterSaveRef = useRef(false);
  const statusRef = useRef<WhiteboardSaveStatus>(status);
  const versionRef = useRef<number>(0);
  const latestDocumentRef = useRef<WhiteboardDocument | null>(null);
  const lastSavedFingerprintRef = useRef<string>('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeBoardIdRef = useRef<string | undefined>(whiteboardId);

  statusRef.current = status;
  activeBoardIdRef.current = whiteboardId;

  const updateStatus = useCallback((next: WhiteboardSaveStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Reset per-board state cleanly when switching whiteboards.
  useEffect(() => {
    clearTimer();
    loadedBoardIdRef.current = null;
    restoringRef.current = false;
    dirtyRef.current = false;
    inFlightRef.current = false;
    pendingAfterSaveRef.current = false;
    versionRef.current = 0;
    latestDocumentRef.current = null;
    lastSavedFingerprintRef.current = '';
    setConflictServerBoard(null);
    setRecoveryPrompt(null);
    setRestoredDocument(null);
    setVersion(0);
    setLastSavedAt(null);
    updateStatus(whiteboardId ? 'loading' : 'idle');
  }, [whiteboardId, clearTimer, updateStatus]);

  useEffect(() => {
    if (isLoading && !loadedBoardIdRef.current) {
      updateStatus('loading');
    } else if (isError && !loadedBoardIdRef.current) {
      updateStatus('error');
    }
  }, [isLoading, isError, updateStatus]);

  const applyServerBoard = useCallback((board: Whiteboard) => {
    clearTimer();
    restoringRef.current = true;
    dirtyRef.current = false;
    pendingAfterSaveRef.current = false;
    loadedBoardIdRef.current = board.id;
    versionRef.current = board.version;
    latestDocumentRef.current = board.documentData;
    lastSavedFingerprintRef.current = getDocumentContentFingerprint(board.documentData);

    setVersion(board.version);
    setLastSavedAt(board.updatedAt ?? null);
    setRestoredDocument(board.documentData);
    setRestorationKey((prev) => prev + 1);
    setConflictServerBoard(null);
    updateStatus('idle');

    // Allow Excalidraw's initial mount onChange to settle without marking dirty.
    setTimeout(() => {
      restoringRef.current = false;
    }, 0);
  }, [clearTimer, updateStatus]);

  // Initial board restoration when fetched from the backend.
  useEffect(() => {
    if (!serverBoard || !whiteboardId || serverBoard.id !== whiteboardId) return;
    if (loadedBoardIdRef.current !== serverBoard.id) {
      applyServerBoard(serverBoard);
    } else if (!dirtyRef.current && !inFlightRef.current && serverBoard.version > versionRef.current) {
      // Sync version if metadata (e.g., title) was patched externally while clean.
      versionRef.current = serverBoard.version;
      setVersion(serverBoard.version);
      setLastSavedAt(serverBoard.updatedAt ?? null);
    }
  }, [serverBoard, whiteboardId, applyServerBoard]);

  // Check local recovery separately once both serverBoard and recoveryScope are ready.
  useEffect(() => {
    if (!serverBoard || !whiteboardId || serverBoard.id !== whiteboardId || !recoveryScope) return;
    if (dirtyRef.current) return;
    const local = readLocalRecovery(recoveryScope, serverBoard.id);
    if (
      local &&
      getDocumentContentFingerprint(local.documentData) !==
        getDocumentContentFingerprint(serverBoard.documentData)
    ) {
      setRecoveryPrompt(local);
    } else if (local) {
      clearLocalRecovery(recoveryScope, serverBoard.id);
    }
  }, [serverBoard, whiteboardId, recoveryScope]);

  const flushSave = useCallback(async (): Promise<boolean> => {
    const boardId = activeBoardIdRef.current;
    if (!boardId || !dirtyRef.current || !latestDocumentRef.current) {
      return true;
    }
    if (statusRef.current === 'conflict') {
      return false;
    }
    if (inFlightRef.current) {
      pendingAfterSaveRef.current = true;
      return true;
    }

    clearTimer();
    const docToSave = latestDocumentRef.current;
    const fingerprintToSave = getDocumentContentFingerprint(docToSave);
    const expectedVersion = versionRef.current;

    inFlightRef.current = true;
    pendingAfterSaveRef.current = false;
    updateStatus('saving');

    try {
      const saved = await saveBoard({
        id: boardId,
        documentData: docToSave,
        expectedVersion,
      });

      // Ignore result if user switched to another board while request was in flight.
      if (activeBoardIdRef.current !== boardId) {
        inFlightRef.current = false;
        return true;
      }

      inFlightRef.current = false;
      versionRef.current = saved.version;
      lastSavedFingerprintRef.current = fingerprintToSave;
      setVersion(saved.version);
      setLastSavedAt(saved.updatedAt ?? new Date().toISOString());

      const currentFingerprint = getDocumentContentFingerprint(latestDocumentRef.current);
      if (pendingAfterSaveRef.current || currentFingerprint !== fingerprintToSave) {
        dirtyRef.current = true;
        updateStatus('unsaved');
        timerRef.current = setTimeout(() => {
          void flushSave();
        }, debounceMs);
      } else {
        dirtyRef.current = false;
        clearLocalRecovery(recoveryScope, boardId);
        updateStatus('saved');
      }
      return true;
    } catch (error) {
      inFlightRef.current = false;
      if (activeBoardIdRef.current !== boardId) {
        return false;
      }

      dirtyRef.current = true;
      writeLocalRecovery(recoveryScope, boardId, {
        documentData: docToSave,
        baseVersion: expectedVersion,
        savedAt: new Date().toISOString(),
      });

      if (isConflictError(error)) {
        clearTimer();
        pendingAfterSaveRef.current = false;
        updateStatus('conflict');
        toast.error(getErrorMessage(error));
        try {
          const latest = unwrap(await api.get<ApiEnvelope<Whiteboard>>(`/whiteboards/${boardId}`));
          if (activeBoardIdRef.current === boardId) {
            setConflictServerBoard(latest);
          }
        } catch {
          // Conflict banner remains actionable even if background fetch fails.
        }
      } else {
        updateStatus('error');
        toast.error(getErrorMessage(error));
      }
      return false;
    }
  }, [clearTimer, debounceMs, recoveryScope, saveBoard, updateStatus]);

  const scheduleSave = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(() => {
      void flushSave();
    }, debounceMs);
  }, [clearTimer, debounceMs, flushSave]);

  const handleSceneChange = useCallback((document: WhiteboardDocument) => {
    if (!loadedBoardIdRef.current || statusRef.current === 'loading') {
      return;
    }
    const fingerprint = getDocumentContentFingerprint(document);

    if (restoringRef.current) {
      if (fingerprint === lastSavedFingerprintRef.current) {
        restoringRef.current = false;
        return;
      }
      restoringRef.current = false;
    }

    if (fingerprint === lastSavedFingerprintRef.current && !dirtyRef.current) {
      return;
    }

    latestDocumentRef.current = document;
    dirtyRef.current = true;

    const boardId = activeBoardIdRef.current;
    if (boardId) {
      writeLocalRecovery(recoveryScope, boardId, {
        documentData: document,
        baseVersion: versionRef.current,
        savedAt: new Date().toISOString(),
      });
    }

    if (statusRef.current === 'conflict') {
      return;
    }

    updateStatus('unsaved');
    scheduleSave();
  }, [recoveryScope, scheduleSave, updateStatus]);

  const restoreLocalRecovery = useCallback(() => {
    if (!recoveryPrompt || !activeBoardIdRef.current) return;
    restoringRef.current = true;
    latestDocumentRef.current = recoveryPrompt.documentData;
    dirtyRef.current = true;
    setRestoredDocument(recoveryPrompt.documentData);
    setRestorationKey((prev) => prev + 1);
    setRecoveryPrompt(null);
    updateStatus('unsaved');
    scheduleSave();
    setTimeout(() => {
      restoringRef.current = false;
    }, 0);
  }, [recoveryPrompt, scheduleSave, updateStatus]);

  const discardLocalRecovery = useCallback(() => {
    if (!activeBoardIdRef.current) return;
    clearLocalRecovery(recoveryScope, activeBoardIdRef.current);
    setRecoveryPrompt(null);
  }, [recoveryScope]);

  const reloadFromServer = useCallback(async () => {
    const boardId = activeBoardIdRef.current;
    if (!boardId) return;
    clearTimer();
    clearLocalRecovery(recoveryScope, boardId);
    try {
      const latest = unwrap(await api.get<ApiEnvelope<Whiteboard>>(`/whiteboards/${boardId}`));
      applyServerBoard(latest);
      await refetchBoard();
      toast.success('Loaded latest whiteboard from server.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [applyServerBoard, clearTimer, recoveryScope, refetchBoard]);

  const overwriteServerWithLocal = useCallback(async () => {
    const boardId = activeBoardIdRef.current;
    if (!boardId || !latestDocumentRef.current) return;
    try {
      const latest = conflictServerBoard ?? unwrap(await api.get<ApiEnvelope<Whiteboard>>(`/whiteboards/${boardId}`));
      versionRef.current = latest.version;
      updateStatus('unsaved');
      setConflictServerBoard(null);
      await flushSave();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [conflictServerBoard, flushSave, updateStatus]);

  // Flush pending changes when unmounting the editor (best-effort) unless in conflict.
  useEffect(() => {
    return () => {
      clearTimer();
      if (dirtyRef.current && statusRef.current === 'unsaved') {
        void flushSave();
      }
    };
  }, [clearTimer, flushSave]);

  const hasUnsavedChanges =
    status === 'unsaved' || status === 'saving' || status === 'error' || status === 'conflict';

  // Protect browser refresh / tab closing only when genuinely unsaved changes exist.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const confirmNavigation = useCallback(async (): Promise<boolean> => {
    if (!hasUnsavedChanges) return true;
    if (statusRef.current === 'unsaved') {
      const saved = await flushSave();
      if (saved) return true;
    }
    return window.confirm('You have unsaved whiteboard changes. Leave without saving?');
  }, [flushSave, hasUnsavedChanges]);

  return {
    status,
    version,
    lastSavedAt,
    restoredDocument,
    restorationKey,
    hasUnsavedChanges,
    conflictServerBoard,
    recoveryPrompt,
    handleSceneChange,
    flushSave,
    reloadFromServer,
    overwriteServerWithLocal,
    restoreLocalRecovery,
    discardLocalRecovery,
    confirmNavigation,
  };
}
