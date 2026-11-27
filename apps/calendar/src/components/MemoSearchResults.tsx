import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Loading, OverflowTooltip } from '@chpli2/ui';
import type { MemoDto } from '@chpli2/shared';

interface MemoSearchResultsProps {
  query: string;
  results: MemoDto[] | null;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onOpen: (memo: MemoDto) => void;
  onClear: () => void;
}

function isCompleted(memo: MemoDto): boolean {
  return memo.repeat === 'none' ? memo.completedAt !== null : memo.completions.length > 0;
}

/**
 * Global search results (M-01). Shown in the calendar's main area while a
 * query is active; selecting a result jumps to that memo's day and editor.
 */
export default function MemoSearchResults({
  query,
  results,
  error,
  hasMore,
  loadingMore,
  onLoadMore,
  onOpen,
  onClear,
}: MemoSearchResultsProps) {
  const { t, i18n } = useTranslation();
  const sentinelRef = useRef<HTMLDivElement>(null);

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

  return (
    <div className="memo-search" data-testid="memo-search">
      <div className="memo-search__head">
        <div>
          <h2 className="memo-search__title">
            {t('memo.searchTitle')}
            {results && <span className="memo-search__count">{results.length}</span>}
          </h2>
          <p className="memo-search__query">{t('memo.searchFor', { query })}</p>
        </div>
        <Button size="sm" onClick={onClear}>
          {t('memo.searchClear')}
        </Button>
      </div>

      {error && (
        <Alert tone="danger">
          {t([`error.${error}`, 'error.UNKNOWN'])}
        </Alert>
      )}
      {results === null && !error && <Loading label={t('common.loading')} />}
      {results?.length === 0 && <p className="memo-search__empty">{t('memo.searchEmpty')}</p>}

      {!!results?.length && (
        <div className="memo-search__list">
          {results.map((memo) => {
            const completed = isCompleted(memo);
            return (
              <button
                key={memo.id}
                type="button"
                className={
                  completed
                    ? 'memo-search__item memo-search__item--completed'
                    : 'memo-search__item'
                }
                data-testid="memo-search-item"
                data-completed={completed}
                onClick={() => onOpen(memo)}
              >
                <span className="memo-search__item-main">
                  <span className="memo-search__item-title">
                    <OverflowTooltip text={memo.title} />
                    {completed && (
                      <span className="memo-search__completed">{t('memo.searchCompleted')}</span>
                    )}
                  </span>
                  {memo.note && <span className="memo-search__note">{memo.note}</span>}
                </span>
                <span className="memo-search__meta">
                  <time>
                    {new Date(`${memo.date}T00:00:00`).toLocaleDateString(i18n.language, {
                      dateStyle: 'medium',
                    })}
                  </time>
                  {memo.tags.map((tag) => (
                    <span key={tag} className="memo-search__tag">
                      {tag}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div ref={sentinelRef} aria-hidden />
      {hasMore && (
        <Button size="sm" onClick={onLoadMore} disabled={loadingMore}>
          {loadingMore ? t('common.loading') : t('memo.searchLoadMore')}
        </Button>
      )}
    </div>
  );
}
