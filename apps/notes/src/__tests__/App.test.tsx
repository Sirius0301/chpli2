import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

/** 侧栏列表已移除：打开笔记统一走 NotesHome 卡片（可访问名含标题/摘要/元信息）。 */
const noteCard = (title: string) =>
  within(screen.getByTestId('notes-home')).getByRole('button', { name: new RegExp(title) });
import i18n from '../i18n';
import App from '../App';
import type { NoteDto } from '@chpli2/shared';

function noteDto(partial: Partial<NoteDto> & Pick<NoteDto, 'id' | 'title'>): NoteDto {
  return {
    body: '',
    priority: 'none',
    tags: [],
    category: null,
    excerpt: null,
    allowComments: true,
    pinned: false,
    hasAccessPassword: false,
    showOnHome: false,
    publishStatus: 'draft',
    publishAt: null,
    publishedAt: null,
    createdAt: '2026-11-12T00:00:00.000Z',
    updatedAt: '2026-11-12T00:00:00.000Z',
    ...partial,
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface StubOptions {
  notes?: NoteDto[];
  tags?: { tag: string; count: number }[];
  categories?: { tag: string; count: number }[];
  onUpdate?: (body: Record<string, unknown>) => void;
  onDelete?: () => void;
  onList?: (url: string) => void;
  updateStatus?: number;
}

function stubFetch(options: StubOptions = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/notes/tags')) {
        return Promise.resolve(jsonResponse(options.tags ?? []));
      }
      if (url.startsWith('/api/notes/categories')) {
        return Promise.resolve(jsonResponse(options.categories ?? []));
      }
      if (url.startsWith('/api/notes') && init?.method === 'DELETE') {
        options.onDelete?.();
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (url.startsWith('/api/notes') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        if (options.updateStatus && options.updateStatus >= 400) {
          return Promise.resolve(
            jsonResponse({ errorCode: 'CONCURRENT_MODIFICATION', message: 'conflict' }, options.updateStatus),
          );
        }
        options.onUpdate?.(body);
        return Promise.resolve(jsonResponse({ ...body, id: url.split('/').pop()! }));
      }
      if (url.startsWith('/api/notes') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse({}, 201));
      }
      if (url.startsWith('/api/notes/page')) {
        options.onList?.(url);
        return Promise.resolve(
          jsonResponse({ items: options.notes ?? [], total: options.notes?.length ?? 0 }),
        );
      }
      if (url.startsWith('/api/notes')) {
        options.onList?.(url);
        return Promise.resolve(jsonResponse(options.notes ?? []));
      }
      return Promise.resolve(jsonResponse({}, 404));
    }),
  );
}

beforeEach(async () => {
  try {
    globalThis.localStorage?.clear?.();
  } catch {
    /* storage unavailable */
  }
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Notes app (N1)', () => {
  it('lists notes and opens the editor (A70)', async () => {
    stubFetch({ notes: [noteDto({ id: 'n1', title: '第一笔记' })] });
    render(<App />);
    await waitFor(() => expect(noteCard('第一笔记')).toBeTruthy());
    fireEvent.click(noteCard('第一笔记'));
    await waitFor(() =>
      expect((screen.getByPlaceholderText('输入标题') as HTMLInputElement).value).toBe('第一笔记'),
    );
    expect(screen.queryByTestId('save-state')).toBeNull();
  });

  it('shows tag and category totals next to the sidebar headings', async () => {
    stubFetch({
      notes: [],
      tags: [
        { tag: 'work', count: 2 },
        { tag: 'home', count: 1 },
      ],
      categories: [{ tag: '技术', count: 3 }],
    });
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('notes-tag-total').textContent).toBe('2'));
    expect(screen.getByTestId('notes-category-total').textContent).toBe('1');
  });

  it('autosaves the draft after the debounce (A70/D4, fake timers)', async () => {
    let saved: Record<string, unknown> | undefined;
    stubFetch({
      notes: [noteDto({ id: 'n1', title: '自动保存', updatedAt: '2026-11-12T10:00:00.000Z' })],
      onUpdate: (body) => (saved = body),
    });
    // shouldAdvanceTime keeps RTL's waitFor working while the debounce is controllable.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<App />);
    await waitFor(() => expect(noteCard('自动保存')).toBeTruthy());
    fireEvent.click(noteCard('自动保存'));
    await waitFor(() => expect(screen.getByPlaceholderText('输入标题')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText('以 Markdown 记录…'), {
      target: { value: '# 标题内容' },
    });
    expect(saved).toBeUndefined(); // not saved before the debounce fires
    await vi.advanceTimersByTimeAsync(1600);
    expect(saved).toBeTruthy();
    expect(saved!.body).toBe('# 标题内容');
    expect(saved!.updatedAt).toBe('2026-11-12T10:00:00.000Z'); // optimistic lock sent
  });

  it('renders Markdown in preview and escapes raw HTML (A71/E82)', async () => {
    stubFetch({
      notes: [
        noteDto({ id: 'n1', title: 'MD', body: '# 大标题\n\n**加粗** <img src=x onerror="globalThis.__xss=1">' }),
      ],
    });
    render(<App />);
    await waitFor(() => expect(noteCard('MD')).toBeTruthy());
    fireEvent.click(noteCard('MD'));
    fireEvent.click(screen.getByRole('tab', { name: '预览' }));
    const preview = screen.getByTestId('preview');
    expect(preview.querySelector('h1')?.textContent).toBe('大标题');
    expect(preview.querySelector('strong')?.textContent).toBe('加粗');
    expect(preview.querySelector('img')).toBeNull(); // raw HTML never becomes DOM
    expect(
      (globalThis as unknown as { __xss?: boolean }).__xss,
    ).toBeUndefined();
  });

  it('sends the selected filters to the list API (A72)', async () => {
    const seen: string[] = [];
    stubFetch({
      tags: [{ tag: 'work', count: 2 }],
      notes: [noteDto({ id: 'n1', title: '筛选我', tags: ['work'] })],
      onList: (url) => seen.push(url),
    });
    render(<App />);
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'work 2' })).toBeTruthy());
    fireEvent.click(screen.getByRole('checkbox', { name: 'work 2' }));
    await waitFor(() => expect(seen.some((u) => u.includes('tags=work'))).toBe(true));
    fireEvent.click(screen.getByText('高'));
    await waitFor(() =>
      expect(seen.some((u) => u.includes('tags=work') && u.includes('priorities=high'))).toBe(true),
    );
  });

  it('sends category and publish-status filters to the list API (N3)', async () => {
    const seen: string[] = [];
    stubFetch({
      categories: [{ tag: '技术', count: 1 }],
      notes: [noteDto({ id: 'n1', title: '分类笔记', category: '技术' })],
      onList: (url) => seen.push(url),
    });
    render(<App />);
    // 分类名同时出现在筛选框与 NotesHome 卡片 chip 上：筛选用 checkbox 定位。
    const techFilter = await screen.findByRole('checkbox', { name: /技术/ });
    fireEvent.click(techFilter);
    await waitFor(() => expect(seen.some((u) => u.includes('categories='))).toBe(true));
    fireEvent.click(screen.getByText('草稿'));
    await waitFor(() =>
      expect(seen.some((u) => u.includes('categories=') && u.includes('publishStatuses=draft'))).toBe(
        true,
      ),
    );
  });

  it('card mode shows title, excerpt, category, tags and updated date', async () => {
    stubFetch({
      notes: [
        noteDto({
          id: 'card-details',
          title: 'Card details',
          body: 'A short summary for the card',
          category: '技术',
          tags: ['alpha', 'beta'],
          updatedAt: '2026-11-12T10:00:00.000Z',
        }),
      ],
    });
    render(<App />);
    const card = await waitFor(() => noteCard('Card details'));
    expect(within(card).getByText('A short summary for the card')).toBeTruthy();
    expect(within(card).getByText('技术')).toBeTruthy();
    expect(within(card).getByText('alpha')).toBeTruthy();
    expect(within(card).getByText('beta')).toBeTruthy();
    expect(within(card).getByTitle(/更新于/)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '列表' }));
    const row = await waitFor(() => noteCard('Card details'));
    expect(within(row).getByText('A short summary for the card')).toBeTruthy();
    expect(within(row).getByText('技术')).toBeTruthy();
    expect(within(row).getByText('alpha')).toBeTruthy();
    expect(within(row).getByText('beta')).toBeTruthy();
    expect(within(row).getByTitle(/更新于/)).toBeTruthy();
  });

  it('shows the conflict state on a 409 (E78)', async () => {
    stubFetch({
      notes: [noteDto({ id: 'n1', title: '冲突笔记', updatedAt: '2026-11-12T10:00:00.000Z' })],
      updateStatus: 409,
    });
    render(<App />);
    await waitFor(() => expect(noteCard('冲突笔记')).toBeTruthy());
    fireEvent.click(noteCard('冲突笔记'));
    fireEvent.change(screen.getByPlaceholderText('输入标题'), { target: { value: '改名' } });
    await waitFor(() => expect(screen.getByTestId('save-state').textContent).toContain('未保存'), { timeout: 5000 });
    await waitFor(() => expect(screen.getByText('该笔记已在别处修改，请刷新后重试')).toBeTruthy());
  });

  it('collapses and expands the search/tag sidebar from the toolbar', async () => {
    stubFetch({ notes: [noteDto({ id: 'n1', title: '侧栏抽屉' })] });
    render(<App />);
    await waitFor(() => expect(noteCard('侧栏抽屉')).toBeTruthy());
    expect(screen.getByTestId('notes-sidebar')).toBeTruthy();
    const collapse = screen.getByRole('button', { name: '收起搜索与标签' });
    expect(collapse.textContent).toBe('☰');
    expect(collapse.getAttribute('title')).toBeNull();

    fireEvent.click(collapse);
    expect(screen.queryByTestId('notes-sidebar')).toBeNull();
    const expand = screen.getByRole('button', { name: '展开搜索与标签' });
    expect(expand.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(expand);
    expect(screen.getByTestId('notes-sidebar')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '收起搜索与标签' }).getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('collapses the title/publish drawer downward and expands it again', async () => {
    stubFetch({ notes: [noteDto({ id: 'n1', title: '发布抽屉' })] });
    render(<App />);
    await waitFor(() => expect(noteCard('发布抽屉')).toBeTruthy());
    fireEvent.click(noteCard('发布抽屉'));
    await waitFor(() => expect(screen.getByPlaceholderText('输入标题')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: '收起标题与详情' }));
    expect(screen.queryByPlaceholderText('输入标题')).toBeNull();
    expect(screen.getByPlaceholderText('以 Markdown 记录…')).toBeTruthy();
    const expand = screen.getByRole('button', { name: '展开标题与详情' });
    expect(expand.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(expand);
    expect(screen.getByPlaceholderText('输入标题')).toBeTruthy();
  });

  it('deleting a note requires a second click (A18)', async () => {
    let deleted = false;
    stubFetch({
      notes: [noteDto({ id: 'n1', title: '待删除' })],
      onDelete: () => (deleted = true),
    });
    render(<App />);
    await waitFor(() => expect(noteCard('待删除')).toBeTruthy());
    fireEvent.click(noteCard('待删除'));
    const deleteButton = screen.getByRole('button', { name: '删除' });
    fireEvent.click(deleteButton);
    expect(deleted).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: '再次点击确认删除' }));
    await waitFor(() => expect(deleted).toBe(true));
  });
});
