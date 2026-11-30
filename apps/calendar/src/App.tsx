import './i18n';
import './styles.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal, Workspace, useStoredWidth } from '@chpli2/ui';
import type { MemoDto, MemoPriority, NoteDto, TagCountDto } from '@chpli2/shared';
import {
  ApiError,
  createMemo,
  deleteMemo,
  deleteMemoInstance,
  deleteMemoTag,
  listMemoTags,
  listMemos,
  listNotesCreatedBetween,
  renameMemoTag,
  searchMemos,
  setMemoCompletion,
  updateMemo,
} from './api';
import { addDays, addMonths, dateFromKey, dayKey, monthGrid, startOfDay, startOfWeek } from './dates';
import { buildInstances, type DisplayMemoInstance } from './view-model';
import { DUE_POLL_MS, dueFromKey, dueInstances, dueToExclusiveKey, dueToKey, dueTodayKeys } from './due';
import {
  markNotified,
  notificationSupport,
  pendingNotifications,
  requestNotificationPermission,
  type NotificationSupport,
} from './notifications';
import Toolbar, { type ViewMode } from './components/Toolbar';
import Sidebar, { type MemoFilters } from './components/Sidebar';
import DayNotes from './components/DayNotes';
import MonthView from './components/MonthView';
import WeekView, { DayView } from './components/WeekView';
import DetailPanel, { type DetailPanelHandle, type MemoFormValues } from './components/DetailPanel';
import MemoTagModal from './components/MemoTagModal';
import MemoSearchResults from './components/MemoSearchResults';

/** View-mode preference persistence (M1 D5). */
const VIEW_STORAGE_KEY = 'chpli2-memo-view';
const ANCHOR_STORAGE_KEY = 'chpli2-memo-anchor';
/** Two-level filter persistence (M2 D6). */
const FILTERS_STORAGE_KEY = 'chpli2-memo-filters';
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_PAGE_SIZE = 20;

const VIEW_MODES: readonly ViewMode[] = ['month', 'week', 'day'];

function readStoredView(): ViewMode {
  try {
    const raw = localStorage.getItem(VIEW_STORAGE_KEY);
    return VIEW_MODES.includes(raw as ViewMode) ? (raw as ViewMode) : 'week';
  } catch {
    return 'week';
  }
}

function readStoredAnchor(): Date | null {
  try {
    const raw = localStorage.getItem(ANCHOR_STORAGE_KEY);
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y!, m! - 1, d!);
  } catch {
    return null;
  }
}

function readStoredFilters(): MemoFilters {
  try {
    const raw = localStorage.getItem(FILTERS_STORAGE_KEY);
    if (!raw) return { tags: [], priorities: [] };
    const parsed = JSON.parse(raw) as { tags?: unknown; priorities?: unknown };
    return {
      tags: Array.isArray(parsed.tags) ? parsed.tags.filter((x) => typeof x === 'string') : [],
      priorities: Array.isArray(parsed.priorities)
        ? parsed.priorities.filter((x): x is MemoPriority =>
            ['none', 'low', 'medium', 'high'].includes(x as string),
          )
        : [],
    };
  } catch {
    return { tags: [], priorities: [] };
  }
}

type PanelState =
  | { kind: 'create'; date: string }
  | { kind: 'edit'; instance: DisplayMemoInstance }
  | null;

/** Due-soon snapshot for the sidebar card, badges and notifications (M4). */
interface DueState {
  todayKey: string;
  /** Uncompleted instances inside the due window, oldest first. */
  due: DisplayMemoInstance[];
  /** All expanded instances in the window (notification candidate pool). */
  window: DisplayMemoInstance[];
}

const EMPTY_DUE: DueState = { todayKey: '', due: [], window: [] };

function windowFor(view: ViewMode, anchor: Date): { days: Date[]; from: string; to: string } {
  const days =
    view === 'month'
      ? monthGrid(anchor)
      : Array.from(
          { length: view === 'week' ? 7 : 1 },
          (_, i) => addDays(view === 'week' ? startOfWeek(anchor) : startOfDay(anchor), i),
        );
  const from = dayKey(days[0]!);
  // API `to` is exclusive; the last grid day itself must be included.
  const to = dayKey(addDays(days[days.length - 1]!, 1));
  return { days, from, to };
}

/** Local-day [from, to) ISO window for the Notes rail. */
function localDayWindow(day: Date): { from: string; to: string } {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export default function CalendarApp() {
  const { t, i18n } = useTranslation();
  const memoSidebar = useStoredWidth('chpli2-memo-sidebar-width', {
    defaultWidth: 200,
    min: 160,
    max: 360,
  });
  const memoPanel = useStoredWidth('chpli2-memo-panel-width', {
    defaultWidth: 300,
    min: 280,
    max: 560,
  });
  const [view, setViewState] = useState<ViewMode>(() => readStoredView());
  const [anchor, setAnchor] = useState<Date>(() => readStoredAnchor() ?? new Date());
  const [memos, setMemos] = useState<MemoDto[] | null>(null);
  const [tagCounts, setTagCounts] = useState<TagCountDto[]>([]);
  const [filters, setFiltersState] = useState<MemoFilters>(() => readStoredFilters());
  const [filtersOpen, setFiltersOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth > 720,
  );
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MemoDto[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [searchLoadingMore, setSearchLoadingMore] = useState(false);
  const [panel, setPanel] = useState<PanelState>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dayNotes, setDayNotes] = useState<NoteDto[] | null>(null);
  const [dayNotesError, setDayNotesError] = useState<string | null>(null);

  // Unsaved-edit guard (bugfix): switching memos with a dirty edit panel
  // asks whether to save first; `pendingOpen` holds the deferred action.
  const panelRef = useRef<DetailPanelHandle>(null);
  /** Notification click handlers outlive a Host view switch; don't set
   *  state on an unmounted Calendar remote (the mailbox handles remount). */
  const mountedRef = useRef(true);
  const [panelDirty, setPanelDirty] = useState(false);
  const [pendingOpen, setPendingOpen] = useState<{ run: () => void } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tagEdit, setTagEdit] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const guardDirty = useCallback(
    (run: () => void) => {
      if (panel && panelDirty) {
        setPendingOpen({ run });
        return;
      }
      run();
    },
    [panel, panelDirty],
  );

  const requestPanel = useCallback(
    (next: NonNullable<PanelState>) => {
      guardDirty(() => setPanel(next));
    },
    [guardDirty],
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      setFiltersOpen(true);
      return;
    }
    const mq = window.matchMedia('(max-width: 720px)');
    const sync = () => setFiltersOpen(!mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const setFilters = useCallback((next: MemoFilters) => {
    setFiltersState(next);
    try {
      localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable; filters just won't persist */
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!searchQuery) {
      setSearchResults(null);
      setSearchError(null);
      return;
    }
    let cancelled = false;
    setSearchResults(null);
    setSearchError(null);
    searchMemos(searchQuery, filters, SEARCH_PAGE_SIZE, 0)
      .then((rows) => {
        if (!cancelled) {
          setSearchResults(rows);
          setSearchHasMore(rows.length === SEARCH_PAGE_SIZE);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setSearchError(error instanceof ApiError ? error.errorCode : 'UNKNOWN');
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, filters]);

  const setView = useCallback((next: ViewMode) => {
    setViewState(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      /* storage unavailable; preference just won't persist */
    }
  }, []);

  const { days, from, to } = useMemo(() => windowFor(view, anchor), [view, anchor]);
  const dayViewKey = view === 'day' ? dayKey(days[0]!) : null;

  const loadDayNotes = useCallback(async () => {
    if (!dayViewKey) return;
    const day = days[0]!;
    const window = localDayWindow(day);
    setDayNotes(null);
    setDayNotesError(null);
    try {
      setDayNotes(await listNotesCreatedBetween(window.from, window.to));
    } catch (error) {
      setDayNotesError(error instanceof ApiError ? error.errorCode : 'UNKNOWN');
    }
  }, [dayViewKey, days]);

  useEffect(() => {
    if (!dayViewKey) {
      setDayNotes(null);
      setDayNotesError(null);
      return;
    }
    void loadDayNotes();
  }, [dayViewKey, loadDayNotes]);

  const rangeKey = `${from}/${to}`;
  const lastDayKey = dayKey(days[days.length - 1]!);
  const filtersKey = `${filters.tags.join(',')}|${filters.priorities.join(',')}`;

  const reload = useCallback(async () => {
    const [rows, tags] = await Promise.all([listMemos(from, to, filters), listMemoTags()]);
    setMemos(rows);
    setTagCounts(tags);
  }, [from, to, filters]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, tags] = await Promise.all([listMemos(from, to, filters), listMemoTags()]);
        if (!cancelled) {
          setMemos(rows);
          setTagCounts(tags);
          setLoadError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof ApiError ? error.errorCode : 'UNKNOWN');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [rangeKey, filtersKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const instances = useMemo(
    () => (memos ? buildInstances(memos, from, lastDayKey) : []),
    [memos, from, lastDayKey],
  );

  // -- Due-soon polling (M4 D5/D6) ---------------------------------------------

  const [dueState, setDueState] = useState<DueState>(EMPTY_DUE);
  const [notifySupport, setNotifySupport] = useState<NotificationSupport>(() =>
    notificationSupport(),
  );

  const refreshDue = useCallback(async () => {
    const tk = dayKey(new Date());
    const fromKey = dueFromKey(tk);
    const toExclusive = dueToExclusiveKey(tk);
    const rows = await listMemos(fromKey, toExclusive);
    const windowInstances = buildInstances(rows, fromKey, dueToKey(tk));
    setDueState({
      todayKey: tk,
      due: dueInstances(windowInstances, tk),
      window: windowInstances,
    });
  }, []);

  useEffect(() => {
    const run = () => {
      refreshDue().catch(() => {
        /* due data degrades silently; the views keep working */
      });
    };
    run();
    const timer = setInterval(run, DUE_POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [refreshDue]);

  const openDueInstance = useCallback(
    (instance: DisplayMemoInstance) => {
      guardDirty(() => {
        // The due card is a global reminder, while the day view loads the
        // filtered memo set. If the current filters/search exclude this
        // instance, clear them so the target is visible instead of opening
        // an editor over an empty day.
        const tagsMatch = filters.tags.every((tag) => instance.source.tags.includes(tag));
        const priorityMatches =
          filters.priorities.length === 0 || filters.priorities.includes(instance.source.priority);
        if (!tagsMatch || !priorityMatches) {
          setFilters({ tags: [], priorities: [] });
        }
        setSearchInput('');
        setSearchQuery('');
        setSearchResults(null);
        setSearchError(null);
        setSearchHasMore(false);
        setSearchLoadingMore(false);
        setAnchor(dateFromKey(instance.date));
        setView('day');
        setPanel({ kind: 'edit', instance });
      });
    },
    [setView, guardDirty, filters, setFilters],
  );

  const loadMoreSearch = useCallback(async () => {
    if (!searchQuery || searchLoadingMore || !searchHasMore || searchResults === null) return;
    setSearchLoadingMore(true);
    try {
      const rows = await searchMemos(
        searchQuery,
        filters,
        SEARCH_PAGE_SIZE,
        searchResults.length,
      );
      setSearchResults((current) => [...(current ?? []), ...rows]);
      setSearchHasMore(rows.length === SEARCH_PAGE_SIZE);
    } finally {
      setSearchLoadingMore(false);
    }
  }, [searchQuery, filters, searchLoadingMore, searchHasMore, searchResults]);

  const openSearchResult = useCallback(
    (memo: MemoDto) => {
      const instance = buildInstances([memo], memo.date, memo.date)[0];
      if (!instance) return;
      guardDirty(() => {
        setSearchInput('');
        setSearchQuery('');
        setSearchResults(null);
        setSearchError(null);
        setAnchor(dateFromKey(memo.date));
        setView('day');
        setPanel({ kind: 'edit', instance });
      });
    },
    [guardDirty, setView],
  );

  const clearSearch = useCallback(() => {
    setSearchInput('');
    setSearchQuery('');
    setSearchResults(null);
    setSearchError(null);
    setSearchHasMore(false);
    setSearchLoadingMore(false);
  }, []);

  // Notifications fire once per due instance per session (M4 D2/D3/D4).
  useEffect(() => {
    if (!dueState.todayKey) return;
    let storage: Storage | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      return;
    }
    const pending = pendingNotifications(dueState.window, dueState.todayKey, storage);
    for (const instance of pending) {
      markNotified(storage, instance.key);
      if (notifySupport === 'granted') {
        try {
          const notice = new Notification(t('memo.notifyTitle'), {
            body: t('memo.notifyBody', {
              title: instance.title,
              date: new Date(`${instance.date}T00:00:00`).toLocaleDateString(i18n.language, {
                month: 'short',
                day: 'numeric',
              }),
            }),
            // Clicking the notification should open this exact instance, not
            // just focus the window (M-03).
            data: { memoId: instance.memoId, date: instance.date },
          });
          notice.onclick = () => {
            window.focus();
            try {
              sessionStorage.setItem(
                'chpli2-pending-open',
                JSON.stringify({ module: 'memos', id: instance.memoId, date: instance.date }),
              );
            } catch {
              /* mailbox unavailable; in-page navigation still works */
            }
            // If Calendar is mounted, open directly; otherwise the Host
            // switches here and the mount mailbox opens it.
            window.dispatchEvent(new CustomEvent('chpli2-navigate', { detail: { view: 'calendar' } }));
            if (mountedRef.current) {
              openDueInstance(instance);
              try {
                sessionStorage.removeItem('chpli2-pending-open');
              } catch {
                /* ignore */
              }
            }
            notice.close();
          };
        } catch {
          /* some platforms throw on construction; the card still shows it */
        }
      }
    }
  }, [dueState, notifySupport, t, i18n.language, openDueInstance]);

  const enableNotify = useCallback(() => {
    void requestNotificationPermission().then(setNotifySupport);
  }, []);

  const dueBadges = useMemo(
    () => dueTodayKeys(dueState.window, dueState.todayKey || dayKey(new Date())),
    [dueState],
  );

  // -- Navigation -------------------------------------------------------------

  const navigate = (direction: -1 | 1) => {
    setAnchor((prev) => {
      if (view === 'month') return addMonths(prev, direction);
      return addDays(prev, direction * (view === 'week' ? 7 : 1));
    });
  };

  const goToday = () => setAnchor(new Date());

  const jumpToDate = useCallback(
    (key: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
      guardDirty(() => {
        setAnchor(dateFromKey(key));
        setPanel(null);
        setSearchInput('');
        setSearchQuery('');
        setSearchResults(null);
        setSearchError(null);
      });
    },
    [guardDirty],
  );

  useEffect(() => {
    try {
      localStorage.setItem(ANCHOR_STORAGE_KEY, dayKey(anchor));
    } catch {
      /* non-persistent anchor is acceptable */
    }
  }, [anchor]);

  // -- Mutations ---------------------------------------------------------------

  const applyUpdatedMemo = useCallback((updated: MemoDto) => {
    setMemos((prev) =>
      prev ? prev.map((m) => (m.id === updated.id ? updated : m)) : prev,
    );
  }, []);

  const handleToggle = async (instance: DisplayMemoInstance) => {
    try {
      const updated = await setMemoCompletion(instance.memoId, {
        date: instance.date,
        completed: !instance.completed,
      });
      applyUpdatedMemo(updated);
      await refreshDue();
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.errorCode : 'UNKNOWN');
    }
  };

  const handleSubmit = async (values: MemoFormValues) => {
    if (panel?.kind === 'edit') {
      const updated = await updateMemo(panel.instance.memoId, {
        ...values,
        updatedAt: panel.instance.source.updatedAt,
      });
      applyUpdatedMemo(updated);
    } else {
      const created = await createMemo({ id: crypto.randomUUID(), ...values });
      setMemos((prev) => (prev ? [...prev, created] : prev));
    }
    setPanel(null);
    await reload();
    await refreshDue();
  };

  const handleDelete = async () => {
    if (panel?.kind !== 'edit') return;
    await deleteMemo(panel.instance.memoId);
    setPanel(null);
    await reload();
    await refreshDue();
  };

  /** Deletes only the open instance's day from a repeating memo. */
  const handleDeleteInstance = async () => {
    if (panel?.kind !== 'edit') return;
    const updated = await deleteMemoInstance(panel.instance.memoId, panel.instance.date);
    applyUpdatedMemo(updated);
    setPanel(null);
    await reload();
    await refreshDue();
  };

  // -- Tag management (sidebar rename/delete) ----------------------------------

  const handleRenameTag = async (from: string, to: string) => {
    const counts = await renameMemoTag(from, to);
    setTagCounts(counts);
    // Keep active filters pointing at the renamed tag.
    if (filters.tags.includes(from)) {
      setFilters({
        ...filters,
        tags: [...new Set(filters.tags.map((tag) => (tag === from ? to : tag)))],
      });
    }
    await reload();
  };

  const handleDeleteTag = async (tag: string) => {
    const counts = await deleteMemoTag(tag);
    setTagCounts(counts);
    if (filters.tags.includes(tag)) {
      setFilters({ ...filters, tags: filters.tags.filter((x) => x !== tag) });
    }
    await reload();
  };

  // -- Render ------------------------------------------------------------------

  if (memos === null && loadError) {
    return (
      <section>
        <Alert
          tone="danger"
          action={
            <Button size="sm" onClick={() => window.location.reload()}>
              {t('common.retry')}
            </Button>
          }
        >
          <p>{t([`error.${loadError}`, 'error.UNKNOWN'])}</p>
        </Alert>
      </section>
    );
  }

  const title =
    view === 'month'
      ? anchor.toLocaleString(i18n.language, { year: 'numeric', month: 'long' })
      : view === 'week'
        ? `${days[0]!.toLocaleString(i18n.language, { month: 'short', day: 'numeric' })} – ${days[6]!.toLocaleString(i18n.language, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}`
        : days[0]!.toLocaleString(i18n.language, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          });

  const openCreate = (day: Date) => {
    requestPanel({ kind: 'create', date: dayKey(day) });
  };

  // Cross-module deep link (G2 D7): a review link asks us to open a memo.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = sessionStorage.getItem('chpli2-pending-open');
        if (!raw) return;
        const pending = JSON.parse(raw) as { module?: string; id?: string };
        if (pending.module !== 'memos' || !pending.id) return;
        sessionStorage.removeItem('chpli2-pending-open');
        // Wide but bounded window around today (scheduled reviews are near-term).
        const pad2 = (v: number) => String(v).padStart(2, '0');
        const shift = (days: number) => {
          const d = new Date();
          d.setDate(d.getDate() + days);
          return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        };
        const rows = await listMemos(shift(-730), shift(731));
        const memo = rows.find((m) => m.id === pending.id);
        if (!memo || cancelled) return;
        setAnchor(dateFromKey(memo.date));
        setView('day');
        const instance = buildInstances([memo], memo.date, memo.date)[0];
        if (instance) setPanel({ kind: 'edit', instance });
      } catch {
        /* mailbox unavailable or memo gone */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setView]);

  const openInstance = (instance: DisplayMemoInstance) => {
    requestPanel({ kind: 'edit', instance });
  };

  // Dirty-panel switch resolution: save first (then toast), discard, or stay.
  const resolveSwitchSave = async () => {
    const pending = pendingOpen;
    const saved = (await panelRef.current?.submit()) ?? false;
    setPendingOpen(null);
    if (saved && pending) {
      pending.run();
      setToast(t('memo.savedToast'));
    }
    // On validation/save failure the panel stays open showing its error.
  };

  const resolveSwitchDiscard = () => {
    const pending = pendingOpen;
    setPendingOpen(null);
    pending?.run();
  };

  const openNote = useCallback((noteId: string) => {
    try {
      sessionStorage.setItem(
        'chpli2-pending-open',
        JSON.stringify({ module: 'notes', id: noteId, mode: 'edit' }),
      );
    } catch {
      /* mailbox unavailable; navigation still happens */
    }
    window.dispatchEvent(new CustomEvent('chpli2-navigate', { detail: { view: 'notes' } }));
  }, []);

  const detailPanel =
    panel?.kind === 'create' ? (
      <DetailPanel
        key={`create:${panel.date}`}
        ref={panelRef}
        mode="create"
        initialDate={panel.date}
        width={memoPanel.width}
        onWidthChange={memoPanel.setWidth}
        minWidth={280}
        maxWidth={560}
        resizeLabel={t('memo.resizePanel')}
        onSubmit={handleSubmit}
        onClose={() => setPanel(null)}
        onDirtyChange={setPanelDirty}
      />
    ) : panel?.kind === 'edit' ? (
      <DetailPanel
        key={`edit:${panel.instance.memoId}`}
        ref={panelRef}
        mode="edit"
        initialDate={panel.instance.date}
        memo={panel.instance.source}
        width={memoPanel.width}
        onWidthChange={memoPanel.setWidth}
        minWidth={280}
        maxWidth={560}
        resizeLabel={t('memo.resizePanel')}
        onSubmit={handleSubmit}
        onDelete={() => handleDelete()}
        onDeleteInstance={() => handleDeleteInstance()}
        onClose={() => setPanel(null)}
        onDirtyChange={setPanelDirty}
      />
    ) : null;

  return (
    <>
      <Workspace
        className="cal-app"
        testId="calendar-app"
        toolbar={
          <Toolbar
            title={title}
            view={view}
            anchorKey={dayKey(anchor)}
            onViewChange={setView}
            onJumpDate={jumpToDate}
            onNavigate={navigate}
            onToday={goToday}
            filtersOpen={filtersOpen}
            onToggleFilters={() => setFiltersOpen((open) => !open)}
          />
        }
        banner={
          loadError ? (
            <Alert
              tone="danger"
              action={
                <Button size="sm" onClick={() => void reload().then(() => setLoadError(null))}>
                  {t('common.retry')}
                </Button>
              }
            >
              <p>{t([`error.${loadError}`, 'error.UNKNOWN'])}</p>
            </Alert>
          ) : null
        }
        sidebar={
          filtersOpen ? (
            <Sidebar
              search={searchInput}
              onSearchChange={setSearchInput}
              tags={tagCounts}
              filters={filters}
              onChange={setFilters}
              due={dueState.due}
              onOpenDue={openDueInstance}
              notifySupport={notifySupport}
              onEnableNotify={enableNotify}
              onEditTag={setTagEdit}
            />
          ) : undefined
        }
        aside={detailPanel}
        sidebarWidth={memoSidebar.width}
        sidebarResizable
        sidebarMinWidth={160}
        sidebarMaxWidth={360}
        sidebarResizeLabel={t('memo.resizeSidebar')}
        onSidebarWidthChange={memoSidebar.setWidth}
        mainScroll="hidden"
        mainClassName="cal-main"
      >
        {searchQuery ? (
          <MemoSearchResults
            query={searchQuery}
            results={searchResults}
            error={searchError}
            hasMore={searchHasMore}
            loadingMore={searchLoadingMore}
            onLoadMore={() => void loadMoreSearch()}
            onOpen={openSearchResult}
            onClear={clearSearch}
          />
        ) : (
          <>
        {view === 'month' && (
          <MonthView
            days={days}
            anchor={anchor}
            instances={instances}
            dueBadges={dueBadges}
            onDayClick={openCreate}
            onOpen={openInstance}
            onToggle={(instance) => void handleToggle(instance)}
            onShowDay={(day) => {
              setAnchor(day);
              setView('day');
            }}
          />
        )}
        {view === 'week' && (
          <WeekView
            days={days}
            instances={instances}
            dueBadges={dueBadges}
            onDayClick={openCreate}
            onOpen={openInstance}
            onToggle={(instance) => void handleToggle(instance)}
          />
        )}
        {view === 'day' && (
          <DayView
            days={days}
            instances={instances}
            dueBadges={dueBadges}
            onDayClick={openCreate}
            onOpen={openInstance}
            onToggle={(instance) => void handleToggle(instance)}
            aside={
              <DayNotes
                date={days[0]!}
                notes={dayNotes}
                error={dayNotesError}
                onOpen={openNote}
                onRetry={() => void loadDayNotes()}
              />
            }
          />
        )}
          </>
        )}
      </Workspace>

      {pendingOpen && (
        <Modal
          open
          onClose={() => setPendingOpen(null)}
          title={t('memo.unsavedTitle')}
          role="alertdialog"
          closeLabel={t('common.close')}
          width={360}
          footer={
            <>
              <Button variant="primary" size="sm" onClick={() => void resolveSwitchSave()}>
                {t('memo.unsavedSave')}
              </Button>
              <Button size="sm" onClick={resolveSwitchDiscard}>
                {t('memo.unsavedDiscard')}
              </Button>
              <Button variant="text" size="sm" onClick={() => setPendingOpen(null)}>
                {t('common.cancel')}
              </Button>
            </>
          }
        >
          <p>{t('memo.unsavedMessage')}</p>
        </Modal>
      )}

      {tagEdit && (
        <MemoTagModal
          tag={tagEdit}
          onClose={() => setTagEdit(null)}
          onSave={handleRenameTag}
          onDelete={() => handleDeleteTag(tagEdit)}
        />
      )}

      {toast && (
        <div className="cal-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
