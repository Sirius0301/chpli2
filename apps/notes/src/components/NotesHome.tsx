import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, OverflowTooltip, Select } from '@chpli2/ui';
import type { NoteDto } from '@chpli2/shared';
import { searchSnippet } from '../search';
import SearchHighlight from './SearchHighlight';

const PREFS_KEY = 'chpli2-notes-home-prefs';

type ViewMode = 'card' | 'list';
type SortMode = 'date' | 'name' | 'category';

const SORTS: readonly SortMode[] = ['date', 'name', 'category'];

interface HomePrefs {
  view: ViewMode;
  sort: SortMode;
}

function readPrefs(): HomePrefs {
  const fallback: HomePrefs = { view: 'card', sort: 'date' };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HomePrefs>;
    return {
      view: parsed.view === 'list' ? 'list' : 'card',
      sort: SORTS.includes(parsed.sort as SortMode) ? (parsed.sort as SortMode) : 'date',
    };
  } catch {
    return fallback;
  }
}

interface NotesHomeProps {
  /**
   * Filtered note set (sidebar search + tag/category/status/priority filters
   * 联动） — displayed and sorted here.
   */
  notes: NoteDto[];
  /** Unfiltered total: distinguishes "no notes" from "no match". */
  total: number;
  /** Filtered count for the section badge. */
  count: number;
  /** Active debounced search query, used for highlighting/snippets. */
  searchQuery?: string;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onOpen: (note: NoteDto) => void;
}

/**
 * 笔记模块首页（N3）：未选中笔记时的浏览门面。顶部固定置顶栏（无置顶
 * 则不渲染）；「全部笔记」带数量徽标，支持卡片/列表视图与
 * 按日期/按名称/按分类排序（书签主页同款交互，偏好持久化），
 * 卡片点击进入编辑视图。
 */
export default function NotesHome({
  notes,
  total,
  count,
  searchQuery = '',
  hasMore,
  loadingMore,
  onLoadMore,
  onOpen,
}: NotesHomeProps) {
  const { t, i18n } = useTranslation();
  const [prefs, setPrefs] = useState<HomePrefs>(readPrefs);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const setPref = <K extends keyof HomePrefs>(key: K, value: HomePrefs[K]) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* preference persistence is best-effort */
    }
  };

  useEffect(() => {
    if (!hasMore || !sentinelRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore();
      },
      { rootMargin: '200px' },
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore]);

  const { pinned, rest } = useMemo(() => {
    const byUpdated = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return {
      pinned: byUpdated.filter((n) => n.pinned),
      rest: byUpdated.filter((n) => !n.pinned),
    };
  }, [notes]);

  const sorted = useMemo(() => {
    const rows = [...rest];
    if (prefs.sort === 'name') {
      rows.sort((a, b) => a.title.localeCompare(b.title, i18n.language));
    } else if (prefs.sort === 'category') {
      rows.sort((a, b) => {
        const ac = a.category ?? '￿';
        const bc = b.category ?? '￿';
        return ac.localeCompare(bc, i18n.language) || b.updatedAt.localeCompare(a.updatedAt);
      });
    }
    // 'date'：rest 本身即 updatedAt 降序
    return rows;
  }, [rest, prefs.sort, i18n.language]);

  if (total === 0) {
    return <p className="notes-home__empty" data-testid="notes-home-empty">{t('notes.home.empty')}</p>;
  }
  if (notes.length === 0) {
    return <p className="notes-home__empty" data-testid="notes-home-empty">{t('notes.home.noMatch')}</p>;
  }

  const meta = (note: NoteDto, includeMatchedTags = true) => {
    const matchedTags =
      includeMatchedTags && searchQuery
        ? note.tags.filter((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()))
        : [];
    return (
      <span className="notes-home__card-meta">
        {note.category && <span className="notes-home__chip">{note.category}</span>}
        {matchedTags.map((tag) => (
          <span key={tag} className="notes-home__match-tag">
            <SearchHighlight text={tag} query={searchQuery} />
          </span>
        ))}
        {note.publishStatus !== 'draft' && (
          <span className={`notes-list__status notes-list__status--${note.publishStatus}`} data-testid="note-status">
            {t(`notes.filter.status.${note.publishStatus}`)}
          </span>
        )}
        <time
          title={t('notes.home.updatedAt', {
            when: new Date(note.updatedAt).toLocaleString(i18n.language, {
              dateStyle: 'medium',
              timeStyle: 'short',
            }),
          })}
        >
          {new Date(note.updatedAt).toLocaleDateString(i18n.language, {
            dateStyle: 'medium',
          })}
        </time>
      </span>
    );
  };

  const card = (note: NoteDto) => (
    <button type="button" key={note.id} className="notes-home__card" data-testid="note-card" onClick={() => onOpen(note)}>
      <OverflowTooltip text={note.title} className="notes-home__card-title">
        <SearchHighlight text={note.title} query={searchQuery} />
      </OverflowTooltip>
      <span className="notes-home__card-excerpt">
        <SearchHighlight text={searchSnippet(note.body, searchQuery, 100) || '—'} query={searchQuery} />
      </span>
      {note.tags.length > 0 && (
        <span className="notes-home__card-tags">
          {note.tags.map((tag) => (
            <span key={tag} className="notes-home__tag">
              <SearchHighlight text={tag} query={searchQuery} />
            </span>
          ))}
        </span>
      )}
      {meta(note, false)}
    </button>
  );

  const row = (note: NoteDto) => (
    <button type="button" key={note.id} className="notes-home__row-item" data-testid="note-row" onClick={() => onOpen(note)}>
      <span className="notes-home__row-main">
        <span className="notes-home__row-title">
          <OverflowTooltip text={note.title} className="notes-home__card-title">
            <SearchHighlight text={note.title} query={searchQuery} />
          </OverflowTooltip>
        </span>
        <span className="notes-home__row-excerpt">
          <SearchHighlight
            text={searchSnippet(note.body, searchQuery, 160) || '—'}
            query={searchQuery}
          />
        </span>
        {note.tags.length > 0 && (
          <span className="notes-home__row-tags">
            {note.tags.map((tag) => (
              <span key={tag} className="notes-home__tag">
                <SearchHighlight text={tag} query={searchQuery} />
              </span>
            ))}
          </span>
        )}
      </span>
      {meta(note, false)}
    </button>
  );

  return (
    <div className="notes-home" data-testid="notes-home">
      {pinned.length > 0 && (
        <section className="notes-home__section" data-testid="notes-home-section">
          <h3 className="notes-home__heading">{t('notes.home.pinned')}</h3>
          <div className="notes-home__row">{pinned.map(card)}</div>
        </section>
      )}
      <section className="notes-home__section" data-testid="notes-home-section">
        <div className="notes-home__toolbar">
          <h3 className="notes-home__heading">
            {t('notes.home.all')}
            <span className="notes-home__count" data-testid="notes-home-count">
              {count}
            </span>
          </h3>
          <div className="notes-home__controls">
            <div className="notes-home__views" role="tablist">
              {(['card', 'list'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  role="tab"
                  aria-selected={prefs.view === view}
                  className={
                    prefs.view === view
                      ? 'notes-home__view notes-home__view--active'
                      : 'notes-home__view'
                  }
                  onClick={() => setPref('view', view)}
                >
                  {t(`notes.home.view.${view}`)}
                </button>
              ))}
            </div>
            <label className="notes-home__sort">
              <Select
                value={prefs.sort}
                aria-label={t('notes.home.sortLabel')}
                onChange={(event) => setPref('sort', event.target.value as SortMode)}
              >
                {SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {t(`notes.home.sort.${sort}`)}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>
        <div
          className={prefs.view === 'card' ? 'notes-home__grid' : 'notes-home__list'}
          data-testid="notes-home-list"
        >
          {sorted.map(prefs.view === 'card' ? card : row)}
        </div>
        <div ref={sentinelRef} className="notes-home__sentinel" aria-hidden />
        {hasMore && (
          <Button size="sm" onClick={onLoadMore} disabled={loadingMore}>
            {loadingMore ? t('common.loading') : t('notes.home.loadMore')}
          </Button>
        )}
      </section>
    </div>
  );
}
