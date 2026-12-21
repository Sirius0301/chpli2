import { execFileSync } from 'node:child_process';
import { unprocessableException } from '../shared/http-error';
import { ERROR_CODES } from '@chpli2/shared';

/** Extracts text from a PDF via the locally installed Poppler `pdftotext`. */
export function extractPdfText(buffer: Buffer): string {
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
