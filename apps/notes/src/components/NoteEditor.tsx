import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Select, SidePanel, Tabs, type TabItem } from '@chpli2/ui';
import type { NoteBacklinkDto, NoteDto, NoteSummaryDto, NoteVersionDto } from '@chpli2/shared';
import { MEMO_IMAGE_MAX_BYTES } from '@chpli2/shared';
import type { NoteDraft, SaveState } from '../App';
import { ApiError, noteImageUrl, uploadNoteImage } from '../api';
import {
  applyTextareaTransform,
  boldTransform,
  buildTocMarkdown,
  codeBlockTransform,
  diagramTemplate,
  DIAGRAM_KINDS,
  type DiagramKind,
  EMPTY_LIST_ITEM_RE,
  inlineCodeTransform,
  linkTransform,
  listContinuation,
  noteImageIdFromSrc,
  noteImageSrc,
  orderedListTransform,
  quoteTransform,
  tableTransform,
  taskListTransform,
  texTransform,
  unorderedListTransform,
} from '../editor-utils';
import { htmlToMarkdown, markdownToEditingHtml, richModeLossWarnings } from '../rich-text';
import { buildOutlinks } from '../wiki';
import MarkdownPreview from './MarkdownPreview';
import NoteImages from './NoteImages';
import NoteReading from './NoteReading';
import VersionDiff from './VersionDiff';
import PublishForm from './PublishForm';
import {
  IconBacklinks,
  IconBold,
  IconBook,
  IconCodeBlock,
  IconFullscreen,
  IconHistory,
  IconImage,
  IconInlineCode,
  IconItalic,
  IconLink,
  IconListOl,
  IconListUl,
  IconOutlinks,
  IconQuote,
  IconSave,
  IconSplit,
  IconStrike,
  IconTable,
  IconTaskList,
  IconTex,
  IconToc,
} from './EditorIcons';

interface NoteEditorProps {
  note: NoteDto;
  draft: NoteDraft;
  saveState: SaveState;
  publishing: boolean;
  confirmingDelete: boolean;
  /** Unfiltered user notes for wiki resolution and the insert picker. */
  allNotes: NoteSummaryDto[];
  backlinks: NoteBacklinkDto[];
  /** Existing categories across the user's notes (publish-form dropdown). */
  categories: string[];
  onDraftChange: (draft: NoteDraft) => void;
  onSave: () => void;
  onDelete: () => void;
  onRetry: () => void;
  onReload: () => void;
  onOpenNote: (id: string) => void;
  onLoadVersions: (noteId: string) => Promise<NoteVersionDto[]>;
  onRestoreVersion: (seq: number) => void;
  onPublishAction: (action: 'draft' | 'publish' | 'scheduled', publishAt?: string) => void;
  /** Deep-link request: when this note opens, start in the reading view. */
  readingFor?: string | null;
  /** Close the editor back to the NotesHome browse view (flush happens in App). */
  onClose: () => void;
  /** Controlled width for the right drawer. */
  drawerWidth?: number;
  onDrawerWidthChange?: (width: number) => void;
  drawerResizeLabel?: string;
}

type Tab = 'edit' | 'preview';
type Panel = 'none' | 'outlinks' | 'backlinks' | 'versions' | 'images';

interface EditorPrefs {
  math: boolean;
  wordWrap: boolean;
  autocomplete: boolean;
  split: boolean;
  syncScroll: boolean;
  /** 'markdown' (default) or the WYSIWYG 'rich' surface (N3). */
  editorMode: 'markdown' | 'rich';
}

const PREFS_KEY = 'chpli2-notes-editor-prefs';

function readPrefs(): EditorPrefs {
  const fallback: EditorPrefs = {
    math: false,
    wordWrap: true,
    autocomplete: true,
    split: false,
    syncScroll: true,
    editorMode: 'markdown',
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<EditorPrefs>) } : fallback;
  } catch {
    return fallback;
  }
}

/**
 * cnblog-style note editor (N3): editor-mode dropdown + autosave status on
 * the hint row, 编辑/预览 tabs with a compact icon toolbar, bordered canvas
 * (source / preview / draggable split), lightweight toggles in the canvas
 * corner, drag-drop & paste image upload, localStorage draft backup, and
 * the blog publish form below. Wiki links, versions, backlinks and image
 * attachments (N2) stay available through the drawer panels.
 */
export default function NoteEditor({
  note,
  draft,
  saveState,
  publishing,
  confirmingDelete,
  allNotes,
  backlinks,
  categories,
  onDraftChange,
  onSave,
  onDelete,
  onRetry,
  onReload,
  onOpenNote,
  onLoadVersions,
  onRestoreVersion,
  onPublishAction,
  readingFor,
  onClose,
  drawerWidth,
  onDrawerWidthChange,
  drawerResizeLabel,
}: NoteEditorProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('edit');
  const [panel, setPanel] = useState<Panel>('none');
  const [versions, setVersions] = useState<NoteVersionDto[]>([]);
  const [confirmingRestore, setConfirmingRestore] = useState<number | null>(null);
  const [diffVersion, setDiffVersion] = useState<NoteVersionDto | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [reading, setReading] = useState(false);
  const [prefs, setPrefsState] = useState<EditorPrefs>(readPrefs);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [splitRatio, setSplitRatio] = useState(50);
  /** Lower title/publish drawer; collapsing gives the canvas more height. */
  const [publishCollapsed, setPublishCollapsed] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const richRef = useRef<HTMLDivElement>(null);
  /** Draft body the rich surface was last synced from (loop guard). */
  const lastRichSync = useRef<string>('');
  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const richMode = prefs.editorMode === 'rich';

  const setPrefs = (next: EditorPrefs) => {
    setPrefsState(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* preference persistence is best-effort */
    }
  };

  useEffect(() => {
    setPanel('none');
    setConfirmingRestore(null);
    setDiffVersion(null);
    setPublishCollapsed(false);
    // 深链接（首页卡片）请求阅读视图时进入阅读态；普通切换回编辑态。
    setReading(note.id === readingFor);
    dragDepth.current = 0;
    setDragOver(false);
  }, [note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (panel !== 'versions') return;
    let cancelled = false;
    onLoadVersions(note.id).then((rows) => {
      if (!cancelled) setVersions(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [panel, note.id, onLoadVersions]);

  // Esc leaves the fullscreen editor; NoteReading owns its own Esc handling.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  /** Applies a source transform at the cursor and keeps focus + selection. */
  const applyTransform = useCallback(
    (
      transform: (selected: string) => {
        text: string;
        cursorOffset: number;
        selectStart?: number;
        selectEnd?: number;
      },
    ) => {
      const area = bodyRef.current;
      const start = area?.selectionStart ?? draft.body.length;
      const end = area?.selectionEnd ?? draft.body.length;
      const result = applyTextareaTransform(draft.body, start, end, transform);
      onDraftChange({ ...draft, body: result.next });
      if (area) {
        // rAF 可能因页面负载被推迟很久：恢复选区前校验值未被后续输入
        // 改变，过期的选区恢复绝不能覆盖用户之后的新状态。
        const expected = result.next;
        const selStart = result.selectionStart;
        const selEnd = result.selectionEnd;
        requestAnimationFrame(() => {
          if (area.value !== expected) return;
          area.focus();
          area.setSelectionRange(selStart, selEnd);
        });
      }
    },
    [draft, onDraftChange],
  );

  const insertAtCursor = useCallback(
    (text: string) => {
      applyTransform((selected) => ({
        text: selected ? text.replace(/\n$/, '') : text,
        cursorOffset: text.length,
      }));
    },
    [applyTransform],
  );

  // -- rich text mode (N3): WYSIWYG surface, Markdown stays the storage ---

  /** Swap every note-image:// src in the editable surface to a blob URL. */
  const resolveRichImages = useCallback(async (root: HTMLElement) => {
    const imgs = Array.from(root.querySelectorAll<HTMLImageElement>('img[src^="note-image://"]'));
    await Promise.all(
      imgs.map(async (img) => {
        try {
          img.src = await noteImageUrl(noteImageIdFromSrc(img.getAttribute('src')!));
        } catch {
          /* broken ref marker stays visible */
        }
      }),
    );
  }, []);

  /** Enter rich mode: warn about constructs the round trip degrades. */
  const switchToRich = useCallback(() => {
    const warnings = richModeLossWarnings(draft.body);
    if (warnings.length > 0) {
      const items = warnings.map((w) => t(`notes.editor.richLoss.${w}`)).join('、');
      if (!window.confirm(t('notes.editor.richWarn', { items }))) return;
    }
    setPrefs({ ...prefs, editorMode: 'rich', split: false });
    // The draft.body effect below seeds the surface once it mounts.
  }, [draft.body, prefs, t]);

  /** Leave rich mode: the surface HTML is already synced into the draft. */
  const switchToMarkdown = useCallback(() => {
    const el = richRef.current;
    if (el) {
      const body = htmlToMarkdown(el.innerHTML);
      lastRichSync.current = body;
      onDraftChange({ ...draft, body });
    }
    setPrefs({ ...prefs, editorMode: 'markdown' });
  }, [draft, onDraftChange, prefs]);

  const onModeChange = (value: string) => {
    if (value === 'rich') switchToRich();
    else switchToMarkdown();
  };

  // Keep the rich surface in sync with every external draft change: first
  // mount, note switch, version restore, local-draft recovery. Changes the
  // surface itself produces (onRichInput) carry the same body and no-op.
  useEffect(() => {
    if (!richMode || !richRef.current || draft.body === lastRichSync.current) return;
    richRef.current.innerHTML = markdownToEditingHtml(draft.body);
    lastRichSync.current = draft.body;
    void resolveRichImages(richRef.current);
  }, [draft.body, richMode, resolveRichImages]);

  const onRichInput = useCallback(() => {
    const el = richRef.current;
    if (!el) return;
    const body = htmlToMarkdown(el.innerHTML);
    lastRichSync.current = body;
    onDraftChange({ ...draft, body });
  }, [draft, onDraftChange]);

  /** execCommand wrapper for the rich toolbar (bold/italic/lists/...). */
  const richCmd = (command: string, value?: string) => {
    const el = richRef.current;
    if (!el) return;
    el.focus();
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
    onRichInput();
  };

  /** Inline code in rich mode: wrap the current selection in <code>. */
  const richInlineCode = () => {
    const selected = window.getSelection()?.toString() ?? '';
    if (!selected) return;
    richCmd('insertHTML', `<code>${selected.replace(/</g, '&lt;')}</code>`);
  };

  const richLink = () => {
    const url = window.prompt(t('notes.editor.richLinkPrompt'));
    if (url) richCmd('createLink', url);
  };

  const handleToc = () => {
    const toc = buildTocMarkdown(draft.body);
    if (toc) insertAtCursor(`${toc}\n`);
  };

  const insertDiagram = (kind: DiagramKind) => {
    if (richMode) return;
    insertAtCursor(`\n${diagramTemplate(kind, t('notes.diagram.root'))}\n`);
  };

  // -- image upload (toolbar / drag-drop / paste) ------------------------------

  const insertImageSyntax = useCallback(
    (fileName: string, imageId: string) => {
      if (prefs.editorMode === 'rich') {
        const el = richRef.current;
        if (!el) return;
        el.focus();
        document.execCommand('insertHTML', false, `<img src="${noteImageSrc(imageId)}" alt="${fileName}">`);
        void resolveRichImages(el);
        onRichInput();
        return;
      }
      insertAtCursor(`![${fileName}](${noteImageSrc(imageId)})\n`);
    },
    [prefs.editorMode, resolveRichImages, onRichInput, insertAtCursor],
  );

  const handleFiles = useCallback(
    async (files: Iterable<File>) => {
      setUploadError(null);
      for (const file of files) {
        if (file.size > MEMO_IMAGE_MAX_BYTES) {
          setUploadError(t('notes.imageTooLarge'));
          continue;
        }
        setUploading(true);
        try {
          const uploaded = await uploadNoteImage(note.id, file);
          insertImageSyntax(uploaded.fileName, uploaded.id);
        } catch (error) {
          setUploadError(error instanceof ApiError ? error.errorCode : 'UNKNOWN');
        } finally {
          setUploading(false);
        }
      }
    },
    [note.id, insertImageSyntax, t],
  );

  const onPaste = (event: ClipboardEvent<HTMLElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (files.length) {
      event.preventDefault();
      void handleFiles(files);
    }
  };

  // -- textarea keys -----------------------------------------------------------

  const onBodyKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const area = bodyRef.current;
    if (!area) return;
    if (event.key === 'Tab') {
      event.preventDefault();
      applyTransform(() => ({ text: '  ', cursorOffset: 2 }));
      return;
    }
    if (!prefs.autocomplete || event.key !== 'Enter' || event.shiftKey) return;
    const pos = area.selectionStart;
    if (pos !== area.selectionEnd) return;
    const before = draft.body.slice(0, pos);
    const lineStart = before.lastIndexOf('\n') + 1;
    const line = before.slice(lineStart);
    if (EMPTY_LIST_ITEM_RE.test(line)) {
      // Empty item: strip the marker, caret back to a plain new line.
      event.preventDefault();
      const next = `${draft.body.slice(0, lineStart)}\n${draft.body.slice(pos)}`;
      onDraftChange({ ...draft, body: next });
      requestAnimationFrame(() => {
        area.focus();
        area.setSelectionRange(lineStart + 1, lineStart + 1);
      });
      return;
    }
    const continuation = listContinuation(line, pos - lineStart);
    if (continuation) {
      event.preventDefault();
      const next = before + continuation + draft.body.slice(pos);
      onDraftChange({ ...draft, body: next });
      requestAnimationFrame(() => {
        area.focus();
        area.setSelectionRange(pos + continuation.length, pos + continuation.length);
      });
    }
  };

  // -- split pane dragging -----------------------------------------------------

  const startDrag = (event: React.MouseEvent) => {
    event.preventDefault();
    const canvas = (event.target as HTMLElement).closest('.note-editor__canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const onMove = (move: MouseEvent) => {
      const pct = ((move.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.min(80, Math.max(20, pct)));
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  const syncPreviewScroll = () => {
    if (!prefs.syncScroll) return;
    const area = bodyRef.current;
    const preview = previewRef.current;
    if (!area || !preview) return;
    const maxSource = area.scrollHeight - area.clientHeight;
    const maxPreview = preview.scrollHeight - preview.clientHeight;
    if (maxSource > 0) preview.scrollTop = (area.scrollTop / maxSource) * maxPreview;
  };

  // -- render pieces ------------------------------------------------------------

  const pendingSaveLabel =
    saveState === 'saving' ? t('notes.editor.backingUp') : t('notes.editor.unsaved');

  const sourcePane = (
    <textarea
      ref={bodyRef}
      className="note-editor__source"
      value={draft.body}
      wrap={prefs.wordWrap ? 'soft' : 'off'}
      placeholder={t('notes.bodyPlaceholder')}
      onChange={(event) => onDraftChange({ ...draft, body: event.target.value })}
      onKeyDown={onBodyKeyDown}
      onPaste={onPaste}
      onScroll={syncPreviewScroll}
      aria-label={t('notes.bodyPlaceholder')}
    />
  );

  const previewPane = (
    <div ref={previewRef} className="note-editor__preview" data-testid="preview">
      <MarkdownPreview body={draft.body} allNotes={allNotes} math={prefs.math} onOpenNote={onOpenNote} />
    </div>
  );

  const toolButton = (
    label: string,
    onClick: () => void,
    icon: React.ReactNode,
    active = false,
  ) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={active ? 'note-editor__tool note-editor__tool--active' : 'note-editor__tool'}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {icon}
    </button>
  );

  const linkableNotes = allNotes.filter((n) => n.id !== note.id);
  const outlinks = useMemo(() => buildOutlinks(draft.body, allNotes), [draft.body, allNotes]);

  return (
    <div className={fullscreen ? 'note-editor note-editor--fullscreen' : 'note-editor'} data-note-id={note.id}>
      {/* 1. hint row: editor-mode dropdown + autosave status (right-aligned) */}
      <div className="note-editor__hint">
        <span className="note-editor__hint-text">{t('notes.editor.hint')}</span>
        <div className="note-editor__hint-actions">
          <Select
            className="note-editor__mode"
            value={prefs.editorMode}
            aria-label={t('notes.editor.mode')}
            onChange={(event) => onModeChange(event.target.value)}
          >
            <option value="markdown">{t('notes.editor.modeMarkdown')}</option>
            <option value="rich">{t('notes.editor.modeRich')}</option>
          </Select>
          {saveState !== 'saved' && (
            <button
              type="button"
              data-testid="save-state"
              className={`note-editor__savestate note-editor__savestate--${saveState}`}
              onClick={saveState === 'failed' || saveState === 'conflict' ? onRetry : undefined}
              title={saveState === 'failed' || saveState === 'conflict' ? t('notes.editor.retryBackup') : undefined}
            >
              <span className="note-editor__savestate-dot" aria-hidden />
              {pendingSaveLabel}
            </button>
          )}
        </div>
      </div>

      {/* 2+3. tabs and the compact icon toolbar */}
      <div className="note-editor__bar">
        <Tabs<Tab>
          items={
            [
              { value: 'edit', label: t('notes.editor.tabEdit') },
              {
                value: 'preview',
                label: t('notes.editor.tabPreview'),
                disabled: richMode,
                title: richMode ? t('notes.editor.previewDisabled') : undefined,
              },
            ] satisfies TabItem<Tab>[]
          }
          value={tab}
          onChange={setTab}
          variant="underline"
          size="sm"
          className="note-editor__tabs"
        />
        <div className="note-editor__tools">
          {richMode ? (
            <>
              {toolButton(t('notes.tool.bold'), () => richCmd('bold'), <IconBold />)}
              {toolButton(t('notes.tool.italic'), () => richCmd('italic'), <IconItalic />)}
              {toolButton(t('notes.tool.strike'), () => richCmd('strikeThrough'), <IconStrike />)}
              {toolButton(t('notes.tool.link'), richLink, <IconLink />)}
              {toolButton(t('notes.tool.inlineCode'), richInlineCode, <IconInlineCode />)}
              {toolButton(t('notes.tool.ul'), () => richCmd('insertUnorderedList'), <IconListUl />)}
              {toolButton(t('notes.tool.ol'), () => richCmd('insertOrderedList'), <IconListOl />)}
              {toolButton(t('notes.tool.quote'), () => richCmd('formatBlock', '<blockquote>'), <IconQuote />)}
              {toolButton(
                uploading ? t('notes.imageUploading') : t('notes.tool.uploadImage'),
                () => fileInputRef.current?.click(),
                <IconImage />,
              )}
              {toolButton(t('notes.tool.save'), onSave, <IconSave />)}
              {toolButton(t('notes.tool.reading'), () => setReading(true), <IconBook />)}
              {toolButton(t('notes.tool.fullscreen'), () => setFullscreen((f) => !f), <IconFullscreen />, fullscreen)}
            </>
          ) : (
            <>
              {toolButton(t('notes.tool.bold'), () => applyTransform(boldTransform), <IconBold />)}
              {toolButton(t('notes.tool.link'), () => applyTransform(linkTransform), <IconLink />)}
              {toolButton(t('notes.tool.inlineCode'), () => applyTransform(inlineCodeTransform), <IconInlineCode />)}
              {toolButton(t('notes.tool.codeBlock'), () => applyTransform(codeBlockTransform), <IconCodeBlock />)}
              {toolButton(t('notes.tool.table'), () => applyTransform(tableTransform), <IconTable />)}
              {toolButton(t('notes.tool.ul'), () => applyTransform(unorderedListTransform), <IconListUl />)}
              {toolButton(t('notes.tool.ol'), () => applyTransform(orderedListTransform), <IconListOl />)}
              {toolButton(t('notes.tool.quote'), () => applyTransform(quoteTransform), <IconQuote />)}
              {toolButton(t('notes.tool.taskList'), () => applyTransform(taskListTransform), <IconTaskList />)}
              {toolButton(t('notes.tool.tex'), () => applyTransform(texTransform), <IconTex />)}
              {toolButton(t('notes.tool.toc'), handleToc, <IconToc />)}
              {toolButton(t('notes.tool.save'), onSave, <IconSave />)}
              {toolButton(t('notes.tool.reading'), () => setReading(true), <IconBook />)}
              {toolButton(t('notes.tool.fullscreen'), () => setFullscreen((f) => !f), <IconFullscreen />, fullscreen)}
              {toolButton(
                uploading ? t('notes.imageUploading') : t('notes.tool.uploadImage'),
                () => fileInputRef.current?.click(),
                <IconImage />,
              )}
              {toolButton(
                t('notes.tool.split'),
                () => setPrefs({ ...prefs, split: !prefs.split }),
                <IconSplit />,
                prefs.split,
              )}
            </>
          )}
          <span className="note-editor__tools-divider" aria-hidden />
          {toolButton(
            t('notes.tool.outlinks'),
            () => setPanel(panel === 'outlinks' ? 'none' : 'outlinks'),
            <IconOutlinks />,
            panel === 'outlinks',
          )}
          {toolButton(
            t('notes.tool.backlinks'),
            () => setPanel(panel === 'backlinks' ? 'none' : 'backlinks'),
            <IconBacklinks />,
            panel === 'backlinks',
          )}
          {toolButton(
            t('notes.tool.versions'),
            () => setPanel(panel === 'versions' ? 'none' : 'versions'),
            <IconHistory />,
            panel === 'versions',
          )}
          {toolButton(
            t('notes.tool.images'),
            () => setPanel(panel === 'images' ? 'none' : 'images'),
            <IconImage />,
            panel === 'images',
          )}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="note-editor__file"
            data-testid="note-file-input"
            aria-label={t('notes.tool.uploadImage')}
            onChange={(event) => {
              if (event.target.files) void handleFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      </div>

      {/* wiki-link insert picker (N2 D1) — markdown mode only */}
      {!richMode && (
        <div className="note-editor__wikiselect">
          <Select
            value=""
            aria-label={t('notes.diagram.insert')}
            onChange={(event) => {
              if (event.target.value) insertDiagram(event.target.value as DiagramKind);
              event.target.value = '';
            }}
          >
            <option value="">{t('notes.diagram.insert')}</option>
            {DIAGRAM_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`notes.diagram.${kind}`)}
              </option>
            ))}
          </Select>
          <Select
            value=""
            aria-label={t('notes.insertLink')}
            onChange={(event) => {
              if (event.target.value) insertAtCursor(`[[${event.target.value}]]`);
              event.target.value = '';
            }}
          >
            <option value="">{t('notes.insertLink')}</option>
            {linkableNotes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </Select>
        </div>
      )}

      {/* 4. canvas: single-column source/preview or draggable split */}
      <div
        className={[
          'note-editor__canvas',
          dragOver ? 'note-editor__canvas--dragover' : '',
          prefs.split ? 'note-editor__canvas--split' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepth.current += 1;
          setDragOver(true);
        }}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragOver(false);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          dragDepth.current = 0;
          setDragOver(false);
          if (event.dataTransfer.files.length) void handleFiles(event.dataTransfer.files);
        }}
      >
        {prefs.split && !richMode ? (
          <>
            <div className="note-editor__pane" style={{ flexBasis: `${splitRatio}%` }}>
              {sourcePane}
            </div>
            <div
              className="note-editor__divider"
              role="separator"
              aria-orientation="vertical"
              aria-label={t('notes.tool.split')}
              onMouseDown={startDrag}
            />
            <div className="note-editor__pane note-editor__pane--grow">{previewPane}</div>
          </>
        ) : tab === 'edit' ? (
          richMode ? (
            <div
              ref={richRef}
              className="note-editor__rich markdown-body"
              contentEditable
              suppressContentEditableWarning
              onInput={onRichInput}
              onPaste={onPaste}
              role="textbox"
              aria-multiline="true"
              aria-label={t('notes.bodyPlaceholder')}
            />
          ) : (
            sourcePane
          )
        ) : (
          previewPane
        )}
        {dragOver && <div className="note-editor__dropmask">{t('notes.editor.dropHint')}</div>}

        {/* 5. lightweight toggles, canvas bottom-right (markdown mode only) */}
        {!richMode && (
          <div className="note-editor__toggles">
            <label>
              <input
                type="checkbox"
                checked={prefs.math}
                onChange={(event) => setPrefs({ ...prefs, math: event.target.checked })}
              />
              <span>{t('notes.toggle.math')}</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={prefs.wordWrap}
                onChange={(event) => setPrefs({ ...prefs, wordWrap: event.target.checked })}
              />
              <span>{t('notes.toggle.wordWrap')}</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={prefs.autocomplete}
                onChange={(event) => setPrefs({ ...prefs, autocomplete: event.target.checked })}
              />
              <span>{t('notes.toggle.autocomplete')}</span>
            </label>
            {prefs.split && (
              <label>
                <input
                  type="checkbox"
                  checked={prefs.syncScroll}
                  onChange={(event) => setPrefs({ ...prefs, syncScroll: event.target.checked })}
                />
                <span>{t('notes.toggle.syncScroll')}</span>
              </label>
            )}
          </div>
        )}
      </div>

      {uploadError && (
        <p className="note-editor__error" role="alert">
          {t([`error.${uploadError}`, 'error.UNKNOWN'])}
        </p>
      )}

      {/* publish form (title / category / tags / excerpt / advanced / actions) */}
      <PublishForm
        draft={draft}
        categories={categories}
        busy={publishing}
        collapsed={publishCollapsed}
        onToggleCollapsed={() => setPublishCollapsed((collapsed) => !collapsed)}
        onDraftChange={onDraftChange}
        onPublishAction={onPublishAction}
      />

      <div className="note-editor__footer">
        <Button size="sm" onClick={onClose}>
          {t('common.close')}
        </Button>
        <span className="note-editor__updated">
          {t('notes.updatedAt', {
            when: new Date(note.updatedAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            }),
          })}
        </span>
        <Button
          size="sm"
          variant={confirmingDelete ? 'danger' : 'text'}
          onClick={onDelete}
        >
          {confirmingDelete ? t('notes.deleteConfirm') : t('common.delete')}
        </Button>
      </div>

      {(saveState === 'failed' || saveState === 'conflict') && (
        <div className="note-editor__conflict" role="alert">
          <p>{t(saveState === 'conflict' ? 'notes.conflict' : 'notes.saveFailed')}</p>
          <Button size="sm" onClick={onRetry}>
            {t('notes.retry')}
          </Button>
          <Button size="sm" onClick={onReload}>
            {t('notes.reload')}
          </Button>
        </div>
      )}

      {/* drawer panels: backlinks / versions / images */}
      {panel !== 'none' && (
        <SidePanel
          contained
          title={t(`notes.tool.${panel}`)}
          ariaLabel={t(`notes.tool.${panel}`)}
          closeLabel={t('common.close')}
          onClose={() => setPanel('none')}
          width={drawerWidth}
          onWidthChange={onDrawerWidthChange}
          resizable={onDrawerWidthChange !== undefined}
          minWidth={280}
          maxWidth={560}
          resizeLabel={drawerResizeLabel}
          className="note-editor__drawer"
        >
          {panel === 'images' && <NoteImages noteId={note.id} />}
          {panel === 'outlinks' && (
            <div className="note-editor__panel" data-testid="outlinks-panel">
              {outlinks.length === 0 ? (
                <p className="note-editor__panel-empty">{t('notes.outlinksEmpty')}</p>
              ) : (
                outlinks.map((link) =>
                  link.title ? (
                    <button
                      key={link.id}
                      type="button"
                      className="note-editor__panel-item"
                      onClick={() => onOpenNote(link.id)}
                    >
                      <span className="note-editor__panel-item-title">{link.title}</span>
                      {link.snippet && (
                        <span className="note-editor__panel-item-snippet">{link.snippet}</span>
                      )}
                      {link.occurrences > 1 && (
                        <span className="note-editor__panel-item-count">
                          {t('notes.linkOccurrences', { count: link.occurrences })}
                        </span>
                      )}
                    </button>
                  ) : (
                    <div
                      key={link.id}
                      className="note-editor__panel-item note-editor__panel-item--broken"
                      title={link.id}
                    >
                      <span className="note-editor__panel-item-title">{t('notes.outlinksBroken')}</span>
                      {link.snippet && (
                        <span className="note-editor__panel-item-snippet">{link.snippet}</span>
                      )}
                    </div>
                  ),
                )
              )}
            </div>
          )}
          {panel === 'backlinks' && (
            <div className="note-editor__panel" data-testid="backlinks-panel">
              {backlinks.length === 0 ? (
                <p className="note-editor__panel-empty">{t('notes.backlinksEmpty')}</p>
              ) : (
                backlinks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="note-editor__panel-item"
                    onClick={() => onOpenNote(b.id)}
                  >
                    <span className="note-editor__panel-item-title">{b.title}</span>
                    {b.snippet && (
                      <span className="note-editor__panel-item-snippet">{b.snippet}</span>
                    )}
                    {b.occurrences > 1 && (
                      <span className="note-editor__panel-item-count">
                        {t('notes.linkOccurrences', { count: b.occurrences })}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
          {panel === 'versions' && (
            <div className="note-editor__panel" data-testid="versions-panel">
              <p className="note-editor__panel-hint">{t('notes.historyHint')}</p>
              {versions.length > 0 && (
                <p className="note-editor__panel-subtitle">
                  {t('notes.historyCount', { count: versions.length })}
                </p>
              )}
              {versions.length === 0 ? (
                <p className="note-editor__panel-empty">{t('notes.versionsEmpty')}</p>
              ) : (
                versions.map((v) => (
                  <div key={v.seq} className="note-editor__version" data-testid={`version-${v.seq}`}>
                    <span className="note-editor__version-meta">
                      v{v.seq} ·{' '}
                      {new Date(v.createdAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    <span className="note-editor__version-title">{v.title}</span>
                    <Button size="sm" variant="text" onClick={() => setDiffVersion(v)}>
                      {t('notes.diffCompare')}
                    </Button>
                    <Button
                      size="sm"
                      variant={confirmingRestore === v.seq ? 'danger' : 'default'}
                      onClick={() => {
                        if (confirmingRestore !== v.seq) {
                          setConfirmingRestore(v.seq);
                          return;
                        }
                        setConfirmingRestore(null);
                        onRestoreVersion(v.seq);
                      }}
                    >
                      {confirmingRestore === v.seq ? t('notes.restoreConfirm') : t('notes.restore')}
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}
        </SidePanel>
      )}
      {diffVersion && (
        <VersionDiff
          version={diffVersion}
          previousVersion={versions.find((v) => v.seq === diffVersion.seq - 1)}
          currentTitle={draft.title}
          currentBody={draft.body}
          onClose={() => setDiffVersion(null)}
        />
      )}
      {reading && (
        <NoteReading
          draft={draft}
          allNotes={allNotes}
          math={prefs.math}
          onOpenNote={onOpenNote}
          onClose={() => setReading(false)}
        />
      )}
    </div>
  );
}
