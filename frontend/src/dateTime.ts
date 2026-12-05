export function parseUtcDate(value?: string | null): Date | null {
  if (!value) return null;
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

const DATE_LOCALES: Record<string, string> = {
  az: 'az-AZ',
  tr: 'tr-TR',
  kk: 'kk-KZ',
  ky: 'ky-KG',
  uz: 'uz-UZ',
  tk: 'tk-TM',
};

export function resolveDateLocale(language?: string): string {
  const activeLanguage =
    language ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('th_lang') : null) ||
    'AZ';
  const code = activeLanguage.trim().toLowerCase().split(/[-_]/, 1)[0];
  return DATE_LOCALES[code] || 'az-AZ';
}

export function exactDateTime(value?: string | null, locale?: string): string {
  const date = parseUtcDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat(resolveDateLocale(locale), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function hybridTimestamp(value?: string | null, locale?: string): string {
  const date = parseUtcDate(value);
  if (!date) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  const activeLocale = resolveDateLocale(locale);
  const relativeTime = new Intl.RelativeTimeFormat(activeLocale, { numeric: 'auto', style: 'short' });
  if (seconds < 60) return relativeTime.format(-seconds, 'second');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return relativeTime.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relativeTime.format(-hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days < 7) return relativeTime.format(-days, 'day');
  return exactDateTime(value, activeLocale);
}
