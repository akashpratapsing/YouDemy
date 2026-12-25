import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type {
  ApiEnvelope,
  ContinueLearning,
  Dashboard,
  ImportPlaylistResponse,
  LearningActivity,
  Note,
  NoteCollection,
  NoteFilter,
  NoteSort,
  NoteSummary,
  PagedResponse,
  PlaylistSummary,
  Progress,
  Video,
  Whiteboard,
  WhiteboardDocument,
  WhiteboardSort,
  WhiteboardSummary,
} from '@/types/api';

export const queryKeys = {
  playlists: ['playlists'] as const,
  playlist: (id?: string) => ['playlist', id] as const,
  videos: (id: string, page: number, size: number) => ['videos', id, page, size] as const,
  progress: (id?: string) => ['progress', id] as const,
  /** Legacy video-note cache (the learning page loads by video, not by note id). */
  note: (videoId?: string) => ['videoNote', videoId] as const,
  notes: (filter: NoteFilter | string, q: string, sort: NoteSort | string, page: number, size: number) =>
    ['notes', filter, q, sort, page, size] as const,
  noteCollections: ['noteCollections'] as const,
  noteCollectionNotes: (id: string, q: string, sort: string, page: number, size: number) =>
    ['noteCollectionNotes', id, q, sort, page, size] as const,
  noteDetail: (id?: string) => ['noteDetail', id] as const,
  playlistNotes: (playlistId: string, q: string, sort: string, page: number, size: number) =>
    ['playlistNotes', playlistId, q, sort, page, size] as const,
  dashboard: ['dashboard'] as const,
  recentlyWatched: ['recentlyWatched'] as const,
  completedVideos: ['completedVideos'] as const,
  whiteboards: (q: string, sort: WhiteboardSort | string) => ['whiteboards', q, sort] as const,
  whiteboard: (id?: string) => ['whiteboard', id] as const,
};

function useInvalidateLearningData() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.playlists });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    void queryClient.invalidateQueries({ queryKey: queryKeys.recentlyWatched });
    void queryClient.invalidateQueries({ queryKey: queryKeys.completedVideos });
  };
}

export function usePlaylists() {
  return useQuery({
    queryKey: queryKeys.playlists,
    queryFn: async () => unwrap(await api.get<ApiEnvelope<PlaylistSummary[]>>('/user/playlists')),
  });
}

export function usePlaylist(playlistId?: string) {
  return useQuery({
    queryKey: queryKeys.playlist(playlistId),
    enabled: Boolean(playlistId),
    queryFn: async () => unwrap(await api.get<ApiEnvelope<PlaylistSummary>>(`/playlists/${playlistId}`)),
  });
}

export function useVideos(playlistId: string, page = 0, size = 200) {
  return useQuery({
    queryKey: queryKeys.videos(playlistId, page, size),
    enabled: Boolean(playlistId),
    queryFn: async () =>
      unwrap(await api.get<ApiEnvelope<PagedResponse<Video>>>(`/playlists/${playlistId}/videos`, {
        params: { page, size },
      })),
  });
}

export function useProgress(playlistId?: string) {
  return useQuery({
    queryKey: queryKeys.progress(playlistId),
    enabled: Boolean(playlistId),
    queryFn: async () => unwrap(await api.get<ApiEnvelope<Progress>>(`/playlists/${playlistId}/progress`)),
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: async () => unwrap(await api.get<ApiEnvelope<Dashboard>>('/user/dashboard')),
  });
}

export function useRecentlyWatched() {
  return useQuery({
    queryKey: queryKeys.recentlyWatched,
    queryFn: async () =>
      unwrap(await api.get<ApiEnvelope<PlaylistSummary[]>>('/user/recently-watched')),
  });
}

export function useCompletedVideos() {
  return useQuery({
    queryKey: queryKeys.completedVideos,
    queryFn: async () =>
      unwrap(await api.get<ApiEnvelope<LearningActivity[]>>('/user/completed-videos')),
  });
}

export function useContinueLearning() {
  const dashboard = useDashboard();
  const data: ContinueLearning[] = dashboard.data?.continueLearning ?? [];
  return { ...dashboard, data };
}

export function useNote(videoId?: string) {
  return useQuery({
    queryKey: queryKeys.note(videoId),
    enabled: Boolean(videoId),
    queryFn: async () => unwrap(await api.get<ApiEnvelope<Note>>(`/videos/${videoId}/notes`)),
  });
}

interface NotesQuery {
  filter?: NoteFilter | string;
  q?: string;
  sort?: NoteSort | string;
  page?: number;
  size?: number;
}

function useInvalidateNoteLists() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['notes'] });
    void queryClient.invalidateQueries({ queryKey: ['noteCollections'] });
    void queryClient.invalidateQueries({ queryKey: ['noteCollectionNotes'] });
    void queryClient.invalidateQueries({ queryKey: ['playlistNotes'] });
  };
}

function useInvalidateNotes() {
  const queryClient = useQueryClient();
  const invalidateLists = useInvalidateNoteLists();
  return () => {
    invalidateLists();
    void queryClient.invalidateQueries({ queryKey: ['noteDetail'] });
    void queryClient.invalidateQueries({ queryKey: ['videoNote'] });
  };
}

export function useNotes({ filter = 'all', q = '', sort = 'updated_desc', page = 0, size = 50, enabled = true }: NotesQuery & { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.notes(filter, q, sort, page, size),
    enabled,
    queryFn: async () =>
      unwrap(await api.get<ApiEnvelope<PagedResponse<NoteSummary>>>('/notes', {
        params: { filter, q, sort, page, size },
      })),
  });
}

export function useNoteCollections() {
  return useQuery({
    queryKey: queryKeys.noteCollections,
    queryFn: async () => unwrap(await api.get<ApiEnvelope<NoteCollection[]>>('/note-collections')),
  });
}

export function useCollectionNotes(collectionId?: string, {
  q = '', sort = 'updated_desc', page = 0, size = 50, enabled = true,
}: Omit<NotesQuery, 'filter'> & { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.noteCollectionNotes(collectionId ?? '', q, sort, page, size),
    enabled: enabled && Boolean(collectionId),
    queryFn: async () => unwrap(await api.get<ApiEnvelope<PagedResponse<NoteSummary>>>(
      `/note-collections/${collectionId}/notes`, { params: { q, sort, page, size } },
    )),
  });
}

export function useUnorganizedNotes({
  q = '', sort = 'updated_desc', page = 0, size = 50, enabled = true,
}: Omit<NotesQuery, 'filter'> & { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['noteCollectionNotes', 'unorganized', q, sort, page, size] as const,
    enabled,
    queryFn: async () => unwrap(await api.get<ApiEnvelope<PagedResponse<NoteSummary>>>(
      '/note-collections/unorganized/notes', { params: { q, sort, page, size } },
    )),
  });
}

export function usePlaylistNotes(playlistId: string, {
  q = '',
  sort = 'position_asc',
  page = 0,
  size = 50,
}: Omit<NotesQuery, 'filter'> = {}) {
  return useQuery({
    queryKey: queryKeys.playlistNotes(playlistId, q, sort, page, size),
    enabled: Boolean(playlistId),
    queryFn: async () =>
      unwrap(await api.get<ApiEnvelope<PagedResponse<NoteSummary>>>(`/playlists/${playlistId}/notes`, {
        params: { q, sort, page, size },
      })),
  });
}

export function useNoteDetail(noteId?: string) {
  return useQuery({
    queryKey: queryKeys.noteDetail(noteId),
    enabled: Boolean(noteId),
    queryFn: async () => unwrap(await api.get<ApiEnvelope<Note>>(`/notes/${noteId}`)),
  });
}

export function useCreateNote() {
  const invalidate = useInvalidateNotes();
  return useMutation({
    mutationFn: async (request: {
      title?: string;
      content: string;
      sourceType: 'STANDALONE' | 'PLAYLIST' | 'VIDEO';
      videoId?: string;
      playlistId?: string;
      collectionId?: string;
    }) =>
      unwrap(await api.post<ApiEnvelope<Note>>('/notes', request)),
    onSuccess: invalidate,
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();
  const invalidateLists = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async ({ noteId, title, content, version }: {
      noteId: string;
      title: string;
      content: string;
      version: number;
    }) => unwrap(await api.put<ApiEnvelope<Note>>(`/notes/${noteId}`, { title, content, version })),
    onSuccess: (note) => {
      // Set the detail cache directly: refetching here could overwrite the version we just saved.
      queryClient.setQueryData(queryKeys.noteDetail(note.id ?? undefined), note);
      invalidateLists();
      void queryClient.invalidateQueries({ queryKey: ['videoNote'] });
    },
  });
}

export function useDeleteNote() {
  const invalidate = useInvalidateNotes();
  return useMutation({
    mutationFn: async (noteId: string) => {
      await api.delete(`/notes/${noteId}`);
    },
    onSuccess: invalidate,
  });
}

export function useDetachNote() {
  const queryClient = useQueryClient();
  const invalidateLists = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async (noteId: string) => unwrap(await api.patch<ApiEnvelope<Note>>(`/notes/${noteId}/source`)),
    onSuccess: (note) => {
      queryClient.setQueryData(queryKeys.noteDetail(note.id ?? undefined), note);
      invalidateLists();
      void queryClient.invalidateQueries({ queryKey: ['videoNote'] });
    },
  });
}

export function useMoveNoteToCollection() {
  const queryClient = useQueryClient();
  const invalidateLists = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async ({ noteId, collectionId }: { noteId: string; collectionId: string | null }) =>
      unwrap(await api.patch<ApiEnvelope<Note>>(`/notes/${noteId}/collection`, { collectionId })),
    onSuccess: (note) => {
      queryClient.setQueryData(queryKeys.noteDetail(note.id ?? undefined), note);
      invalidateLists();
    },
  });
}

export function useCreateNoteCollection() {
  const invalidate = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async ({ name, parentId }: { name: string; parentId?: string | null }) =>
      unwrap(await api.post<ApiEnvelope<NoteCollection>>('/note-collections', { name, parentId })),
    onSuccess: invalidate,
  });
}

export function useRenameNoteCollection() {
  const invalidate = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) =>
      unwrap(await api.put<ApiEnvelope<NoteCollection>>(`/note-collections/${id}`, { name })),
    onSuccess: invalidate,
  });
}

export function useMoveNoteCollection() {
  const invalidate = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async ({ id, parentId }: { id: string; parentId: string | null }) =>
      unwrap(await api.patch<ApiEnvelope<NoteCollection>>(`/note-collections/${id}/parent`, { parentId })),
    onSuccess: invalidate,
  });
}

export function useDeleteNoteCollection() {
  const invalidate = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/note-collections/${id}`);
    },
    onSuccess: invalidate,
  });
}

export function useImportPlaylist() {
  const invalidate = useInvalidateLearningData();
  return useMutation({
    mutationFn: async (url: string) =>
      unwrap(await api.post<ApiEnvelope<ImportPlaylistResponse>>('/playlists/import', { url })),
    onSuccess: invalidate,
  });
}

export function useRemovePlaylist() {
  const invalidate = useInvalidateLearningData();
  return useMutation({
    mutationFn: async (playlistId: string) => {
      await api.delete(`/playlists/${playlistId}/remove`);
    },
    onSuccess: invalidate,
  });
}

export function useResyncPlaylist() {
  const invalidate = useInvalidateLearningData();
  return useMutation({
    mutationFn: async (playlistId: string) => {
      await api.post(`/playlists/${playlistId}/resync`);
    },
    onSuccess: invalidate,
  });
}

interface CompletionVariables {
  videoId: string;
  playlistId: string;
  completed: boolean;
}

export function useSetCompletion() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLearningData();
  return useMutation({
    mutationFn: async ({ videoId, completed }: CompletionVariables) => {
      const path = completed ? 'complete' : 'uncomplete';
      await api.post(`/videos/${videoId}/${path}`);
    },
    onMutate: async ({ videoId, playlistId, completed }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.videos(playlistId, 0, 200) });
      const previous = queryClient.getQueryData<PagedResponse<Video>>(queryKeys.videos(playlistId, 0, 200));
      queryClient.setQueryData<PagedResponse<Video>>(queryKeys.videos(playlistId, 0, 200), (old) => {
        if (!old) return old;
        return {
          ...old,
          content: old.content.map((video) =>
            video.id === videoId ? { ...video, completed } : video),
        };
      });
      queryClient.setQueryData<Progress>(queryKeys.progress(playlistId), (old) => {
        if (!old) return old;
        const delta = completed ? 1 : -1;
        const completedVideos = Math.max(0, Math.min(old.totalVideos, old.completedVideos + delta));
        return {
          ...old,
          completedVideos,
          remainingVideos: old.totalVideos - completedVideos,
          completionPercentage: old.totalVideos === 0 ? 0 : Math.round((completedVideos / old.totalVideos) * 100),
        };
      });
      return { previous };
    },
    onError: (_error, variables, context) => {
      queryClient.setQueryData(queryKeys.videos(variables.playlistId, 0, 200), context?.previous);
      invalidate();
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.videos(variables.playlistId, 0, 200) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.progress(variables.playlistId) });
      invalidate();
    },
  });
}

export function useUpdateLastWatched() {
  return useMutation({
    mutationFn: async ({ playlistId, videoId }: { playlistId: string; videoId: string }) => {
      await api.put(`/playlists/${playlistId}/last-watched`, { videoId });
    },
  });
}

export function useSaveNote() {
  const queryClient = useQueryClient();
  const invalidateLists = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async ({ videoId, title, content, version }: {
      videoId: string;
      title?: string;
      content: string;
      version: number;
    }) => {
      const body: Record<string, unknown> = { content, version };
      if (title !== undefined) body.title = title;
      return unwrap(await api.put<ApiEnvelope<Note>>(`/videos/${videoId}/notes`, body));
    },
    onSuccess: (note, variables) => {
      queryClient.setQueryData(queryKeys.note(variables.videoId), note);
      invalidateLists();
    },
  });
}

export function useReorderPlaylistNotes(playlistId: string) {
  const invalidateLists = useInvalidateNoteLists();
  return useMutation({
    mutationFn: async (items: { noteId: string; position: number }[]) => {
      await api.put(`/playlists/${playlistId}/notes/reorder`, { items });
    },
    onSuccess: invalidateLists,
  });
}

export function useWhiteboards({ q = '', sort = 'updated_desc' }: { q?: string; sort?: WhiteboardSort } = {}) {
  return useQuery({
    queryKey: queryKeys.whiteboards(q, sort),
    queryFn: async () =>
      unwrap(await api.get<ApiEnvelope<WhiteboardSummary[]>>('/whiteboards', {
        params: { q, sort },
      })),
  });
}

export function useWhiteboard(id?: string) {
  return useQuery({
    queryKey: queryKeys.whiteboard(id),
    enabled: Boolean(id),
    refetchOnMount: 'always',
    queryFn: async () => unwrap(await api.get<ApiEnvelope<Whiteboard>>(`/whiteboards/${id}`)),
  });
}

export function useCreateWhiteboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title?: string) =>
      unwrap(await api.post<ApiEnvelope<Whiteboard>>('/whiteboards', title ? { title } : {})),
    onSuccess: (board) => {
      queryClient.setQueryData(queryKeys.whiteboard(board.id), board);
      void queryClient.invalidateQueries({ queryKey: ['whiteboards'] });
    },
  });
}

export function useUpdateWhiteboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, title, documentData, thumbnailUrl, expectedVersion }: {
      id: string;
      title?: string;
      documentData?: WhiteboardDocument;
      thumbnailUrl?: string;
      expectedVersion?: number;
    }) =>
      unwrap(await api.put<ApiEnvelope<Whiteboard>>(`/whiteboards/${id}`, {
        title,
        documentData,
        thumbnailUrl,
        expectedVersion,
      })),
    onSuccess: (board) => {
      queryClient.setQueryData(queryKeys.whiteboard(board.id), board);
      void queryClient.invalidateQueries({ queryKey: ['whiteboards'] });
    },
  });
}

export function usePatchWhiteboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, title, isFavorite, thumbnailUrl }: {
      id: string;
      title?: string;
      isFavorite?: boolean;
      thumbnailUrl?: string;
    }) =>
      unwrap(await api.patch<ApiEnvelope<Whiteboard>>(`/whiteboards/${id}`, {
        title,
        isFavorite,
        thumbnailUrl,
      })),
    onSuccess: (board) => {
      queryClient.setQueryData(queryKeys.whiteboard(board.id), board);
      void queryClient.invalidateQueries({ queryKey: ['whiteboards'] });
    },
  });
}

export function useDuplicateWhiteboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.post<ApiEnvelope<Whiteboard>>(`/whiteboards/${id}/duplicate`)),
    onSuccess: (board) => {
      queryClient.setQueryData(queryKeys.whiteboard(board.id), board);
      void queryClient.invalidateQueries({ queryKey: ['whiteboards'] });
    },
  });
}

export function useDeleteWhiteboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/whiteboards/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.whiteboard(id) });
      void queryClient.invalidateQueries({ queryKey: ['whiteboards'] });
    },
  });
}