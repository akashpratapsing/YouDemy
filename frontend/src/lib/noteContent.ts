import type { Note } from '@/types/api';

type JsonDocument = Record<string, unknown>;

/** Converts stored note content into something TipTap's setContent accepts. */
export function noteContentToEditorInput(content: string | null | undefined, format: Note['contentFormat'] | string): string | JsonDocument {
  if (!content) return '';
  const trimmed = content.trim();
  if (!trimmed) return '';

  if (format === 'JSON' || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as JsonDocument;
      if (parsed && typeof parsed === 'object' && 'type' in parsed) return parsed;
    } catch {
      // Legacy rows may contain HTML even when the format hint is missing.
    }
  }
  return content;
}

/** Serializes TipTap's structured JSON for autosave. */
export function serializeNoteContent(content: JsonDocument): string {
  return JSON.stringify(content);
}

function plainTextFromJson(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const value = node as JsonDocument;
  if (typeof value.text === 'string') return value.text;
  const attrs = value.attrs as JsonDocument | undefined;
  const titleText = value.type === 'toggleBlock' && typeof attrs?.title === 'string' ? attrs.title : '';
  const children = value.content;
  const childText = Array.isArray(children)
    ? children.map(plainTextFromJson).filter(Boolean).join(' ')
    : '';
  return [titleText, childText].filter(Boolean).join(' ');
}

export function isBlankNoteContent(content: string | null | undefined, format: Note['contentFormat'] | string = 'JSON'): boolean {
  if (!content || !content.trim()) return true;
  const trimmed = content.trim();
  if (format === 'JSON' || trimmed.startsWith('{')) {
    try {
      return plainTextFromJson(JSON.parse(trimmed)).trim().length === 0;
    } catch {
      return false;
    }
  }
  return trimmed.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim().length === 0;
}

export function sourceLabel(source: Note['source']): string {
  if (source.type === 'VIDEO') return source.detached ? 'Detached video note' : 'Video note';
  if (source.type === 'PLAYLIST') return 'Playlist note';
  return source.detached ? 'Detached note' : 'Standalone';
}
