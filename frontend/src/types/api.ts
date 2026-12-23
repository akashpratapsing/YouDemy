export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string | null;
  timestamp: string;
}

export interface ApiErrorPayload {
  success: false;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  timestamp: string;
  path: string;
}

export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  user: User;
}

export interface PlaylistSummary {
  userPlaylistId: string;
  id: string;
  youtubePlaylistId: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  channelTitle: string | null;
  totalVideos: number;
  completedVideos: number;
  completionPercentage: number;
  lastAccessedAt: string | null;
  createdAt: string;
  lastWatchedVideoId: string | null;
  completed: boolean;
  inProgress: boolean;
}

export interface ImportPlaylistResponse {
  playlist: PlaylistSummary;
  alreadyImported: boolean;
}

export interface Progress {
  totalVideos: number;
  completedVideos: number;
  remainingVideos: number;
  completionPercentage: number;
}

export interface Video {
  id: string;
  youtubeVideoId: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  duration: string | null;
  durationSeconds: number;
  position: number;
  completed: boolean;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type NoteSourceType = 'STANDALONE' | 'PLAYLIST' | 'VIDEO';

export interface NoteSource {
  type: NoteSourceType;
  playlistId: string | null;
  videoId: string | null;
  playlistTitle: string | null;
  videoTitle: string | null;
  detached: boolean;
}

export interface NoteCollection {
  id: string;
  parentId: string | null;
  name: string;
  /** Notes directly assigned to this collection. */
  noteCount: number;
  /** Direct notes plus notes in all descendant collections. */
  totalNoteCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Note {
  /** Null only for the empty placeholder returned by the legacy video-note endpoint. */
  id: string | null;
  title: string;
  content: string;
  contentFormat: 'JSON' | 'HTML';
  version: number;
  position?: number | null;
  collectionId?: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  source: NoteSource;
}

export interface NoteSummary {
  id: string;
  title: string;
  preview: string;
  contentFormat: 'JSON' | 'HTML';
  version: number;
  position: number | null;
  collectionId?: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  source: NoteSource;
}

export interface NoteGroup {
  playlistId: string | null;
  playlistTitle: string;
  standalone: boolean;
  noteCount: number;
  notes: NoteSummary[];
}

export type NoteFilter = 'all' | 'standalone' | 'playlist' | 'video' | 'recent';
export type NoteSort = 'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc';

export interface DashboardStats {
  totalPlaylists: number;
  totalVideos: number;
  completedVideos: number;
  remainingVideos: number;
  overallProgress: number;
}

export interface ContinueLearning {
  playlistId: string;
  playlistTitle: string;
  playlistThumbnailUrl: string | null;
  videoId: string;
  videoTitle: string;
  videoThumbnailUrl: string | null;
  completedVideos: number;
  totalVideos: number;
  progress: number;
}

export interface LearningActivity {
  videoId: string;
  videoTitle: string;
  playlistId: string;
  playlistTitle: string;
  thumbnailUrl: string | null;
  completedAt: string;
}

export interface Dashboard {
  stats: DashboardStats;
  recentPlaylists: PlaylistSummary[];
  continueLearning: ContinueLearning[];
  recentActivity: LearningActivity[];
}

export interface WhiteboardDocument {
  schemaVersion: number;
  elements: Record<string, unknown>[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
}

export interface WhiteboardSummary {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  isFavorite: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Whiteboard extends WhiteboardSummary {
  documentData: WhiteboardDocument;
}

export type WhiteboardSort = 'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc';
