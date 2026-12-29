import type { MemoImageMime, MemoPriority } from './memo.js';

/**
 * Notes module (N1) contract. Mature Memo patterns are reused deliberately
 * (M5' D5): same priority enum, same tag constraints, same idempotent-create
 * and isolation semantics.
 */

export type NotePriority = MemoPriority;

export const NOTE_TITLE_MAX_LENGTH = 256;

/** Markdown body size cap (N1 E77). */
export const NOTE_BODY_MAX_BYTES = 100_000;

/** Blog-publish form constraints (N3 cnblog-style editor). */
export const NOTE_CATEGORY_MAX_LENGTH = 32;
export const NOTE_EXCERPT_MAX_LENGTH = 500;
export const NOTE_ACCESS_PASSWORD_MAX_LENGTH = 64;

/** Publish lifecycle of a note: draft / published / scheduled (N3). */
export type NotePublishStatus = 'draft' | 'published' | 'scheduled';
export const NOTE_PUBLISH_STATUSES: readonly NotePublishStatus[] = [
  'draft',
  'published',
  'scheduled',
];

export interface NoteDto {
  id: string;
  title: string;
  /** Markdown source. */
  body: string;
  priority: NotePriority;
  tags: string[];
  /** Free-form blog category (null = uncategorized). */
  category: string | null;
  /** Blog excerpt/summary (null = none). */
  excerpt: string | null;
  allowComments: boolean;
  pinned: boolean;
  /** True when an access password is set (the hash never leaves the API). */
  hasAccessPassword: boolean;
  showOnHome: boolean;
  publishStatus: NotePublishStatus;
  /** Scheduled publish time (status === 'scheduled'). */
  publishAt: string | null;
  /** Actual publish time of the latest publish action. */
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteDto {
  /** Client-generated UUID, submitted for idempotent create (E79). */
  id: string;
  title: string;
  body?: string;
  priority?: NotePriority;
  tags?: string[];
  category?: string | null;
  excerpt?: string | null;
  allowComments?: boolean;
  pinned?: boolean;
  accessPassword?: string | null;
  showOnHome?: boolean;
}

export interface UpdateNoteDto {
  title?: string;
  body?: string;
  priority?: NotePriority;
  tags?: string[];
  category?: string | null;
  excerpt?: string | null;
  allowComments?: boolean;
  pinned?: boolean;
  accessPassword?: string | null;
  showOnHome?: boolean;
  publishStatus?: NotePublishStatus;
  /** Required (and must be in the future) when publishStatus === 'scheduled'. */
  publishAt?: string | null;
  /** Current updatedAt of the note being edited; mismatch -> 409 (E78). */
  updatedAt?: string;
}

/** Versions kept per note before pruning (N2 D4). */
export const NOTE_VERSIONS_KEEP = 50;

/** A historical snapshot of a note (N2). */
export interface NoteVersionDto {
  /** Per-note increasing version number (1 = creation). */
  seq: number;
  title: string;
  body: string;
  priority: NotePriority;
  tags: string[];
  createdAt: string;
}

/** Lightweight note reference for backlinks (N2 D2). */
export interface NoteSummaryDto {
  id: string;
  title: string;
}

/** Backlink with the context where it links to the current note (N-05). */
export interface NoteBacklinkDto extends NoteSummaryDto {
  /** Plain-text excerpt around the first link occurrence. */
  snippet: string;
  /** Number of `[[id]]` occurrences in the source note. */
  occurrences: number;
}

/** Outlink from the current note to a target (N-05). */
export interface NoteOutlinkDto {
  id: string;
  /** Target title, or null when the target is missing/deleted. */
  title: string | null;
  /** Plain-text excerpt around the first link occurrence. */
  snippet: string;
  /** Number of `[[id]]` occurrences in the current note. */
  occurrences: number;
}

/** A soft-deleted note in the recycle-bin view (N-01). */
/** One paginated slice of the NotesHome feed (server-side infinite scroll). */
export interface NotePageDto {
  items: NoteDto[];
  total: number;
}

export interface TrashNoteDto {
  id: string;
  title: string;
  body: string;
  tags: string[];
  category: string | null;
  createdAt: string;
  updatedAt: string;
  /** When the note was moved to the recycle bin. */
  deletedAt: string;
}

/** Metadata for an uploaded note image; the file itself lives in object storage (N2 D6). */
export interface NoteImageDto {
  id: string;
  noteId: string;
  fileName: string;
  mimeType: MemoImageMime;
  sizeBytes: number;
  createdAt: string;
}

/** Card payload for the Host home page (N3 首页展示). */
export interface NoteHomeCardDto {
  id: string;
  title: string;
  excerpt: string;
  category: string | null;
  publishedAt: string;
  /** First inline note image id, used as the home card thumbnail (null when absent). */
  coverImageId: string | null;
}

/** First note-image id referenced in markdown, for home card thumbnails. */
export function firstNoteImageId(markdown: string): string | null {
  const match = /!\[[^\]]*\]\(note-image:\/\/([0-9a-f-]{36})\)/.exec(markdown);
  return match?.[1] ?? null;
}

/** Wiki-link token syntax shared by the server and the Notes editor (N2/N-05). */
export const NOTE_WIKI_LINK_RE =
  /\[\[([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\]\]/g;

/** Strip common markdown syntax and collapse whitespace. */
export function notePlainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`>|-]+/g, ' ')
    .replace(/\$\$?[\s\S]*?\$\$?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Plain-text excerpt: strip common markdown syntax, collapse, cap length. */
export function noteExcerpt(markdown: string, max = 100): string {
  const text = notePlainText(markdown);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Unique wiki-link target ids in first-appearance order (lower-cased). */
export function noteWikiLinkIds(markdown: string): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const match of markdown.matchAll(NOTE_WIKI_LINK_RE)) {
    const id = (match[1] ?? '').toLowerCase();
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

/** Number of literal `[[id]]` occurrences (case-insensitive id). */
export function countNoteWikiLinks(markdown: string, noteId: string): number {
  const token = `[[${noteId.toLowerCase()}]]`;
  const haystack = markdown.toLowerCase();
  let count = 0;
  let at = 0;
  while ((at = haystack.indexOf(token, at)) >= 0) {
    count += 1;
    at += token.length;
  }
  return count;
}

/** Maximum plain-text snippet length returned around a wiki link (N-05). */
export const NOTE_LINK_SNIPPET_MAX = 120;

/**
 * Plain-text snippet around the first `[[noteId]]` occurrence (N-05).
 * Wiki tokens inside the window are rendered as `[[title]]` when the target
 * title is known, otherwise `[[broken]]`. Returns '' when the link is absent.
 */
export function noteLinkSnippet(
  markdown: string,
  noteId: string,
  titles: ReadonlyMap<string, string>,
  max = NOTE_LINK_SNIPPET_MAX,
): string {
  const token = `[[${noteId.toLowerCase()}]]`;
  const at = markdown.toLowerCase().indexOf(token);
  if (at < 0) return '';
  const half = Math.max(20, Math.floor(max / 2));
  const start = Math.max(0, at - half);
  const end = Math.min(markdown.length, at + token.length + half);
  const raw = markdown.slice(start, end).replace(NOTE_WIKI_LINK_RE, (_match, id: string) => {
    const title = titles.get(id.toLowerCase());
    if (!title) return '[[broken]]';
    return `[[${title.length > 40 ? `${title.slice(0, 40)}…` : title}]]`;
  });
  const text = notePlainText(raw);
  return `${start > 0 ? '…' : ''}${text}${end < markdown.length ? '…' : ''}`;
}
