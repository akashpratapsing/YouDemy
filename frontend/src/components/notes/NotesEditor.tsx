import { useCallback, useEffect, useRef, useState } from 'react';
import { RichTextEditor } from '@/components/notes/RichTextEditor';
import { SaveStatusIndicator, type SaveStatus } from '@/components/notes/SaveStatusIndicator';
import { Skeleton } from '@/components/ui/skeleton';
import { useNote, useSaveNote } from '@/hooks/useApi';
import { isConflictError } from '@/lib/api';

const DEBOUNCE_MS = 800;

export function NotesEditor({ videoId }: { videoId: string }) {
  const { data: note, isLoading, refetch } = useNote(videoId);
  const { mutateAsync: saveNote } = useSaveNote();
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  const versionRef = useRef<number>(0);
  const appliedVersionRef = useRef<number>(-1);
  const latestContentRef = useRef<string>('');
  const dirtyRef = useRef(false);
  const sequenceRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const scheduleRef = useRef<() => void>(() => {});

  const flushSave = useCallback(async () => {
    if (!dirtyRef.current) return;
    const content = latestContentRef.current;
    const version = versionRef.current;
    const sequence = ++sequenceRef.current;
    dirtyRef.current = false;
    setStatus('saving');
    try {
      const saved = await saveNote({ videoId, content, version });
      if (sequence !== sequenceRef.current) return;
      versionRef.current = saved.version;
      appliedVersionRef.current = saved.version;
      setLastSaved(saved.updatedAt ? new Date(saved.updatedAt) : new Date());
      setStatus('saved');
    } catch (error) {
      if (sequence !== sequenceRef.current) return;
      dirtyRef.current = true;
      setStatus(isConflictError(error) ? 'conflict' : 'error');
    }
  }, [saveNote, videoId]);

  useEffect(() => {
    flushRef.current = flushSave;
  }, [flushSave]);

  useEffect(() => {
    scheduleRef.current = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void flushRef.current();
      }, DEBOUNCE_MS);
    };
  }, []);

  useEffect(() => {
    if (!note || note.version === appliedVersionRef.current) return;
    if (dirtyRef.current) return;
    latestContentRef.current = note.content ?? '';
    appliedVersionRef.current = note.version;
    versionRef.current = note.version;
    setLastSaved(note.updatedAt ? new Date(note.updatedAt) : null);
    setStatus('idle');
  }, [note]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (dirtyRef.current) void flushRef.current();
    };
  }, [videoId]);

  const handleChange = useCallback((content: string) => {
    latestContentRef.current = content;
    dirtyRef.current = true;
    setStatus('unsaved');
    scheduleRef.current();
  }, []);

  const reload = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    dirtyRef.current = false;
    sequenceRef.current += 1;
    await refetch();
    setStatus('idle');
  };

  if (isLoading || !note) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const contentFormat = note.contentFormat ?? (note.content?.trim().startsWith('<') ? 'HTML' : 'JSON');

  return (
    <div className="space-y-3">
      <RichTextEditor
        key={`${videoId}:${note.version}`}
        initialContent={note.content ?? ''}
        contentFormat={contentFormat}
        placeholder="Write your notes for this video…"
        ariaLabel="Video notes editor"
        onChange={handleChange}
      />
      <SaveStatusIndicator
        status={status}
        lastSaved={lastSaved}
        onRetry={() => void flushSave()}
        onReload={() => void reload()}
      />
    </div>
  );
}
