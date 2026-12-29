import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('merges class names and drops falsy values', () => {
    expect(cn('base', false && 'hidden', 'extra')).toBe('base extra');
  });
});
