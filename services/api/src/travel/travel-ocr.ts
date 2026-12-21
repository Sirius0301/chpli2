import { execFileSync } from 'node:child_process';
import { ERROR_CODES } from '@chpli2/shared';
import { unprocessableException } from '../shared/http-error';

const DEFAULT_LANGUAGES = 'chi_sim+eng';
let installedLanguageCache: string[] | null = null;

function installedLanguages(): string[] {
  if (installedLanguageCache) return installedLanguageCache;
  try {
    const output = execFileSync('tesseract', ['--list-langs'], {
      maxBuffer: 2 * 1024 * 1024,
    }).toString('utf8');
    installedLanguageCache = output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('List of available languages'));
    return installedLanguageCache;
  } catch (error) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      `Tesseract is not available: ${(error as Error).message}`,
    );
  }
}

function selectedLanguages(): string {
  const requested = (process.env.TRAVEL_OCR_LANGUAGES ?? DEFAULT_LANGUAGES)
    .split('+')
    .map((language) => language.trim())
    .filter(Boolean);
  const installed = installedLanguages();
  const available = requested.filter((language) => installed.includes(language));
  if (available.length === 0) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      'OCR language pack is not installed',
    );
  }
  return available.join('+');
}

/** Extracts text from an image via the locally installed Tesseract CLI. */
export function extractImageText(buffer: Buffer): string {
  try {
    const output = execFileSync('tesseract', ['stdin', 'stdout', '-l', selectedLanguages()], {
      input: buffer,
      maxBuffer: 20 * 1024 * 1024,
    });
    const text = output.toString('utf8').trim();
    if (!text) {
      throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'OCR found no text');
    }
    return text;
  } catch (error) {
    if (error instanceof Error && error.message === 'OCR found no text') throw error;
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      `Image OCR failed: ${(error as Error).message}`,
    );
  }
}
