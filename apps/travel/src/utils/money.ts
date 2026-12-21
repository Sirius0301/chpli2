/** Formats an integer minor-unit amount using the browser locale and currency. */
export function formatMoney(amountMinor: number, currency: string, language: string): string {
  const value = amountMinor / 100;
  try {
    return new Intl.NumberFormat(language, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}
