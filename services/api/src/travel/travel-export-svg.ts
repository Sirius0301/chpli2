import type { TripDto } from '@chpli2/shared';

export interface ExportSvgDayItem {
  kind: string;
  title: string;
  detail: string | null;
}

export interface ExportSvgDay {
  date: string;
  title: string | null;
  items: ExportSvgDayItem[];
}

export interface ExportSvgPhoto {
  id: string;
  fileName: string;
  caption: string | null;
  mimeType: string;
  dataBase64: string;
}

export interface RenderTripSvgOptions {
  language?: string;
  includePhotos: boolean;
  includeExpenses: boolean;
  hidePrices: boolean;
}

type Language = 'zh' | 'en' | 'de';

const LABELS: Record<
  Language,
  {
    status: Record<string, string>;
    travelers: string;
    budget: string;
    noItems: string;
    expenses: string;
    photos: string;
    kinds: Record<string, string>;
    categories: Record<string, string>;
  }
> = {
  zh: {
    status: { PLANNED: '计划中', ONGOING: '进行中', ENDED: '已结束' },
    travelers: '同行人',
    budget: '预算',
    noItems: '—',
    expenses: '费用',
    photos: '照片',
    kinds: { 交通: '交通', 活动: '活动', 餐饮: '餐饮', 住宿: '住宿', 笔记: '笔记' },
    categories: {
      FOOD: '餐饮',
      LODGING: '住宿',
      TRANSPORT: '交通',
      ACTIVITY: '活动',
      SHOPPING: '购物',
      OTHER: '其他',
    },
  },
  en: {
    status: { PLANNED: 'Planned', ONGOING: 'Ongoing', ENDED: 'Ended' },
    travelers: 'Travelers',
    budget: 'Budget',
    noItems: '—',
    expenses: 'Expenses',
    photos: 'Photos',
    kinds: {
      交通: 'Transport',
      活动: 'Activity',
      餐饮: 'Meal',
      住宿: 'Stay',
      笔记: 'Note',
    },
    categories: {
      FOOD: 'Food',
      LODGING: 'Lodging',
      TRANSPORT: 'Transport',
      ACTIVITY: 'Activity',
      SHOPPING: 'Shopping',
      OTHER: 'Other',
    },
  },
  de: {
    status: { PLANNED: 'Geplant', ONGOING: 'Laufend', ENDED: 'Beendet' },
    travelers: 'Reisende',
    budget: 'Budget',
    noItems: '—',
    expenses: 'Ausgaben',
    photos: 'Fotos',
    kinds: {
      交通: 'Transport',
      活动: 'Aktivität',
      餐饮: 'Mahlzeit',
      住宿: 'Unterkunft',
      笔记: 'Notiz',
    },
    categories: {
      FOOD: 'Essen',
      LODGING: 'Unterkunft',
      TRANSPORT: 'Transport',
      ACTIVITY: 'Aktivität',
      SHOPPING: 'Einkaufen',
      OTHER: 'Sonstiges',
    },
  },
};

const WIDTH = 960;
const PADDING = 48;
const CONTENT_WIDTH = WIDTH - PADDING * 2;
const INK = '#13233a';
const MUTED = '#5d6b82';
const BORDER = '#d8e0ea';
const ACCENT = '#1677ff';
const ACCENT_SOFT = '#e8f2ff';
const FONT_FAMILY = "'Noto Sans CJK SC','PingFang SC','Microsoft YaHei','Arial',sans-serif";

function languageOf(value: string | undefined): Language {
  if (value?.toLowerCase().startsWith('de')) return 'de';
  if (value?.toLowerCase().startsWith('zh')) return 'zh';
  return value ? 'en' : 'zh';
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unitsOf(char: string): number {
  return char.codePointAt(0)! > 0x2e80 ? 2 : 1;
}

function wrapText(value: string, maxUnits: number): string[] {
  const lines: string[] = [];
  for (const paragraph of value.replace(/\r/g, '').split('\n')) {
    let line = '';
    let units = 0;
    for (const char of paragraph) {
      const width = unitsOf(char);
      if (line && units + width > maxUnits) {
        lines.push(line);
        line = '';
        units = 0;
      }
      line += char;
      units += width;
    }
    lines.push(line);
  }
  return lines.length > 0 ? lines : [''];
}

function formatMoney(amountMinor: number, currency: string): string {
  return `${(amountMinor / 100).toFixed(2)} ${currency}`;
}

/** Builds a self-contained itinerary SVG that can be converted to PDF or PNG. */
export function renderTripSvg(
  trip: TripDto,
  days: ExportSvgDay[],
  photos: ExportSvgPhoto[],
  options: RenderTripSvgOptions,
): string {
  const language = languageOf(options.language);
  const labels = LABELS[language];
  const parts: string[] = [];
  const text = (
    x: number,
    y: number,
    value: string,
    size: number,
    fill = INK,
    weight = '400',
    anchor = 'start',
  ) =>
    parts.push(
      `<text x="${x}" y="${y}" fill="${fill}" font-family="${FONT_FAMILY}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(value)}</text>`,
    );
  const rect = (x: number, y: number, width: number, height: number, fill: string, rx = 0) =>
    parts.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}"/>`);
  const line = (x1: number, y: number, x2: number, stroke = BORDER) =>
    parts.push(`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${stroke}" stroke-width="1"/>`);

  const titleLines = wrapText(trip.title, 88);
  const headerHeight = 150 + Math.max(0, titleLines.length - 1) * 32;
  parts.push(`<rect x="0" y="0" width="${WIDTH}" height="${headerHeight}" fill="${ACCENT_SOFT}"/>`);
  let titleY = 66;
  for (const titleLine of titleLines) {
    text(PADDING, titleY, titleLine, 32, INK, '700');
    titleY += 34;
  }
  const meta = [`${trip.startDate} – ${trip.endDate}`, labels.status[trip.status] ?? trip.status];
  if (trip.travelers.length > 0) {
    meta.push(`${labels.travelers}: ${trip.travelers.join(', ')}`);
  }
  text(PADDING, headerHeight - 48, meta.join(' · '), 14, MUTED);
  if (!options.hidePrices && trip.budgetMinor != null && trip.budgetCurrency) {
    text(
      PADDING,
      headerHeight - 24,
      `${labels.budget}: ${formatMoney(trip.budgetMinor, trip.budgetCurrency)}`,
      14,
      MUTED,
    );
  }
  let y = headerHeight + 34;

  for (const day of days) {
    const heading = day.title ? `${day.date} · ${day.title}` : day.date;
    text(PADDING, y + 20, heading, 22, INK, '700');
    line(PADDING, y + 34, WIDTH - PADDING);
    y += 52;
    if (day.items.length === 0) {
      text(PADDING + 16, y + 4, labels.noItems, 14, MUTED);
      y += 32;
    }
    for (const item of day.items) {
      const kind = labels.kinds[item.kind] ?? item.kind;
      rect(PADDING, y - 12, 74, 26, ACCENT_SOFT, 6);
      text(PADDING + 37, y + 5, kind, 12, ACCENT, '600', 'middle');
      const titleLines = wrapText(item.title, 64);
      const detailLines = item.detail ? wrapText(item.detail, 88) : [];
      let itemY = y + 8;
      for (const titleLine of titleLines) {
        text(PADDING + 94, itemY, titleLine, 16, INK, '600');
        itemY += 20;
      }
      for (const detailLine of detailLines) {
        text(PADDING + 94, itemY, detailLine, 12, MUTED);
        itemY += 18;
      }
      y = Math.max(itemY, y + 28) + 14;
    }
    y += 8;
  }

  if (options.includeExpenses && !options.hidePrices && trip.expenses.length > 0) {
    y += 8;
    text(PADDING, y + 20, labels.expenses, 22, INK, '700');
    line(PADDING, y + 34, WIDTH - PADDING);
    y += 52;
    for (const expense of trip.expenses) {
      const category = labels.categories[expense.category] ?? expense.category;
      const value = `${expense.date} · ${expense.title} · ${category} · ${formatMoney(
        expense.amountMinor,
        expense.currency,
      )}`;
      for (const detailLine of wrapText(value, 100)) {
        text(PADDING + 16, y, detailLine, 13, MUTED);
        y += 20;
      }
      y += 8;
    }
  }

  if (options.includePhotos && photos.length > 0) {
    y += 8;
    text(PADDING, y + 20, labels.photos, 22, INK, '700');
    line(PADDING, y + 34, WIDTH - PADDING);
    y += 52;
    const gap = 24;
    const thumbWidth = (CONTENT_WIDTH - gap * 2) / 3;
    const thumbHeight = 168;
    for (const [index, photo] of photos.entries()) {
      const column = index % 3;
      const x = PADDING + column * (thumbWidth + gap);
      parts.push(
        `<image x="${x}" y="${y}" width="${thumbWidth}" height="${thumbHeight}" preserveAspectRatio="xMidYMid slice" href="data:${photo.mimeType};base64,${photo.dataBase64}"/>`,
      );
      const caption = wrapText(photo.caption ?? photo.fileName, 36).slice(0, 2);
      let captionY = y + thumbHeight + 18;
      for (const captionLine of caption) {
        text(x, captionY, captionLine, 12, MUTED);
        captionY += 16;
      }
      if (column === 2 || index === photos.length - 1) {
        y += thumbHeight + 18 + 32 + 22;
      }
    }
    y += 8;
  }

  const height = Math.max(420, Math.ceil(y + 24));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">\n  <rect width="${WIDTH}" height="${height}" fill="#ffffff"/>\n  ${parts.join('\n  ')}\n</svg>\n`;
}
