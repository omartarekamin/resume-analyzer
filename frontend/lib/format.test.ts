import { describe, expect, it } from 'vitest';
import { formatFileSize, formatSubmissionDate, getInitials } from './format';

describe('getInitials', () => {
  it('uses the first letters of two words', () => {
    expect(getInitials('Northwind Labs')).toBe('NL');
  });

  it('handles a single word and separators', () => {
    expect(getInitials('omar.tarekamin84')).toBe('OT');
    expect(getInitials('Engineer')).toBe('EN');
  });

  it('falls back when the value has no letters', () => {
    expect(getInitials('   ')).toBe('RA');
  });
});

describe('formatSubmissionDate', () => {
  it('formats an ISO date as a short UTC date', () => {
    expect(formatSubmissionDate('2026-12-29T10:00:00.000Z')).toBe('29 Dec 2026');
  });
});

describe('formatFileSize', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(253952)).toBe('248 KB');
    expect(formatFileSize(1258291)).toBe('1.2 MB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2 MB');
  });
});
