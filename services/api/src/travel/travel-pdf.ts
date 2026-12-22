import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ERROR_CODES } from '@chpli2/shared';
import { unprocessableException } from '../shared/http-error';
import { extractImageText } from './travel-ocr';

const MAX_OCR_PAGES = 10;

function boundedPdfText(buffer: Buffer): string {
  try {
    const output = execFileSync('pdftotext', ['-layout', '-', '-'], {
      input: buffer,
      maxBuffer: 20 * 1024 * 1024,
    });
    return output.toString('utf8');
  } catch (error) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      `PDF text extraction failed: ${(error as Error).message}`,
    );
  }
}

function pdfPageCount(pdfPath: string): number {
  try {
    const info = execFileSync('pdfinfo', [pdfPath], {
      maxBuffer: 2 * 1024 * 1024,
    }).toString('utf8');
    const match = info.match(/^Pages:\s+(\d+)/m);
    return match ? Number(match[1]) : 0;
  } catch (error) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      `PDF page count failed: ${(error as Error).message}`,
    );
  }
}

function ocrPdfPages(buffer: Buffer): string {
  const directory = mkdtempSync(join(tmpdir(), 'travel-pdf-ocr-'));
  try {
    const pdfPath = join(directory, 'source.pdf');
    writeFileSync(pdfPath, buffer);
    const pageCount = pdfPageCount(pdfPath);
    if (pageCount > MAX_OCR_PAGES) {
      throw unprocessableException(
        ERROR_CODES.VALIDATION_ERROR,
        `scanned PDF has ${pageCount} pages; max OCR pages is ${MAX_OCR_PAGES}`,
      );
    }
    if (pageCount === 0) {
      throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'cannot read PDF pages');
    }
    try {
      execFileSync(
        'pdftoppm',
        ['-png', '-r', '200', '-f', '1', '-l', String(pageCount), pdfPath, join(directory, 'page')],
        { maxBuffer: 20 * 1024 * 1024 },
      );
    } catch (error) {
      throw unprocessableException(
        ERROR_CODES.VALIDATION_ERROR,
        `PDF page rendering failed: ${(error as Error).message}`,
      );
    }
    const images = readdirSync(directory)
      .filter((name) => name.endsWith('.png'))
      .sort((left, right) => {
        const leftPage = Number(left.match(/-(\d+)\.png$/)?.[1] ?? 0);
        const rightPage = Number(right.match(/-(\d+)\.png$/)?.[1] ?? 0);
        return leftPage - rightPage;
      });
    const pages: string[] = [];
    for (const image of images) {
      try {
        pages.push(extractImageText(readFileSync(join(directory, image))));
      } catch (error) {
        if ((error as Error).message === 'OCR found no text') continue;
        throw error;
      }
    }
    const text = pages.join('\n\n').trim();
    if (!text) {
      throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'PDF OCR found no text');
    }
    return text;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** Extracts text from PDFs, falling back to local OCR for scanned pages. */
export function extractPdfText(buffer: Buffer): string {
  const text = boundedPdfText(buffer);
  if (text.trim()) return text;
  return ocrPdfPages(buffer);
}
