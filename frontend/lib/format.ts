const DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function getInitials(value: string): string {
  const parts = value
    .trim()
    .split(/[\s._@-]+/)
    .filter(Boolean);
  const first = parts[0];
  if (!first) {
    return 'RA';
  }

  const second = parts[1];
  const letters = second ? `${first[0] ?? ''}${second[0] ?? ''}` : first.slice(0, 2);
  return letters.toUpperCase();
}

export function formatSubmissionDate(isoDate: string): string {
  return DATE_FORMATTER.format(new Date(isoDate));
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}
