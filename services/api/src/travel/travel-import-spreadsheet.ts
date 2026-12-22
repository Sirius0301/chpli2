import * as XLSX from 'xlsx';
import {
  ERROR_CODES,
  type ExpenseCategory,
  type ImportPreviewDto,
  type TripDto,
} from '@chpli2/shared';
import { unprocessableException } from '../shared/http-error';
type SpreadsheetField = 'title' | 'category' | 'amount' | 'currency' | 'date' | 'notes';

const HEADER_ALIASES: Record<SpreadsheetField, string[]> = {
  title: ['title', 'name', 'item', 'expense', '标题', '名称', '项目', '费用'],
  category: ['category', 'type', '类别', '分类', '类型'],
  amount: ['amount', 'cost', 'price', 'total', '金额', '价格', '花费'],
  currency: ['currency', '币种', '货币'],
  date: ['date', 'day', '日期'],
  notes: ['notes', 'note', 'memo', '备注', '说明'],
};

const CATEGORY_ALIASES: Record<string, ExpenseCategory> = {
  food: 'FOOD',
  '餐饮': 'FOOD',
  '食物': 'FOOD',
  '美食': 'FOOD',
  lodging: 'LODGING',
  '住宿': 'LODGING',
  '酒店': 'LODGING',
  '房费': 'LODGING',
  transport: 'TRANSPORT',
  '交通': 'TRANSPORT',
  '出行': 'TRANSPORT',
  activity: 'ACTIVITY',
  '活动': 'ACTIVITY',
  '景点': 'ACTIVITY',
  '门票': 'ACTIVITY',
  shopping: 'SHOPPING',
  '购物': 'SHOPPING',
  other: 'OTHER',
  '其他': 'OTHER',
  '其它': 'OTHER',
};

const MAX_ROWS = 1000;

export interface ParsedExpenseImport {
  kind: 'EXPENSES';
  expenses: Array<{
    title: string;
    category: ExpenseCategory;
    amountMinor: number;
    currency: string;
    date: string;
    notes: string | null;
  }>;
  preview: ImportPreviewDto;
  sourceTextPreview: string;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-()（）:：]/g, '');
}

function headerMap(row: unknown[]): Partial<Record<SpreadsheetField, number>> {
  const normalized = row.map((value) => normalizeHeader(value));
  const map: Partial<Record<SpreadsheetField, number>> = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<
    [SpreadsheetField, string[]]
  >) {
    const index = normalized.findIndex((header) =>
      aliases.some((alias) => normalizeHeader(alias) === header),
    );
    if (index >= 0) map[field] = index;
  }
  return map;
}

function parseAmount(value: unknown): number | null {
  const normalized = String(value ?? '')
    .replace(/[￥¥$€£\s]/g, '')
    .replace(/,/g, '')
    .trim();
  if (!normalized) return null;
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100);
}

function parseDate(value: unknown): string | null {
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/.exec(
    String(value ?? '').trim(),
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(
    day,
  ).padStart(2, '0')}`;
}

function parseCategory(value: unknown): ExpenseCategory {
  const normalized = String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();
  return CATEGORY_ALIASES[normalized] ?? 'OTHER';
}

function rowError(rowNumber: number, message: string): never {
  throw unprocessableException(
    ERROR_CODES.VALIDATION_ERROR,
    `spreadsheet row ${rowNumber}: ${message}`,
  );
}

/** Parses an expense spreadsheet (CSV or Excel) into previewable expenses. */
export function parseSpreadsheetImport(
  buffer: Buffer,
  trip: TripDto,
): ParsedExpenseImport {
  let rows: unknown[][];
  try {
    const workbook = XLSX.read(buffer, {
      type: 'buffer',
      cellDates: true,
      dateNF: 'yyyy-mm-dd',
      codepage: 65001,
    });
    const sheet = workbook.Sheets[workbook.SheetNames[0]!];
    if (!sheet) throw new Error('workbook has no sheet');
    rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
      dateNF: 'yyyy-mm-dd',
    });
  } catch (error) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      `Unable to read spreadsheet: ${(error as Error).message}`,
    );
  }

  let headerIndex = -1;
  let columns: Partial<Record<SpreadsheetField, number>> = {};
  for (let index = 0; index < Math.min(rows.length, 10); index += 1) {
    const candidate = headerMap(rows[index] ?? []);
    if (
      candidate.title !== undefined &&
      candidate.amount !== undefined &&
      candidate.date !== undefined
    ) {
      headerIndex = index;
      columns = candidate;
      break;
    }
  }
  if (headerIndex < 0) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      'spreadsheet must include title, amount and date header columns',
    );
  }
  const dataRows = rows.slice(headerIndex + 1).filter((row) =>
    row.some((value) => String(value ?? '').trim().length > 0),
  );
  if (dataRows.length > MAX_ROWS) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      `spreadsheet has ${dataRows.length} rows; max is ${MAX_ROWS}`,
    );
  }
  if (dataRows.length === 0) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      'spreadsheet has no expense rows',
    );
  }

  const dayKeys = new Set(trip.days.map((day) => day.date));
  const defaultCurrency = trip.budgetCurrency ?? 'CNY';
  const expenses = dataRows.map((row, index) => {
    const rowNumber = headerIndex + index + 2;
    const value = (field: SpreadsheetField): string =>
      String(row[columns[field] ?? -1] ?? '').trim();
    const title = value('title');
    if (!title) rowError(rowNumber, 'title is required');
    const amountMinor = parseAmount(value('amount'));
    if (amountMinor === null) rowError(rowNumber, 'amount must be a positive number');
    const date = parseDate(value('date'));
    if (!date) rowError(rowNumber, 'date must be yyyy-mm-dd or yyyy/mm/dd');
    if (!dayKeys.has(date)) rowError(rowNumber, `date ${date} is outside the trip`);
    const currency = (value('currency') || defaultCurrency).toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      rowError(rowNumber, 'currency must be a 3-letter code');
    }
    return {
      title,
      category: parseCategory(value('category')),
      amountMinor,
      currency,
      date,
      notes: value('notes') || null,
    };
  });

  const previewItems = expenses.slice(0, 60).map((expense) => ({
    type: 'EXPENSE' as const,
    title: expense.title,
    date: expense.date,
  }));
  const sourceTextPreview = rows
    .slice(headerIndex, headerIndex + 6)
    .map((row) => row.map((value) => String(value ?? '')).join(' | '))
    .join('\n')
    .slice(0, 1000);
  return {
    kind: 'EXPENSES',
    expenses,
    sourceTextPreview,
    preview: {
      counts: {
        places: 0,
        transports: 0,
        activities: 0,
        meals: 0,
        notes: 0,
        stays: 0,
        photos: 0,
        expenses: expenses.length,
      },
      items: previewItems,
      mapping: ['spreadsheet_expenses'],
      warnings: [],
      sourceTextPreview,
    },
  };
}
