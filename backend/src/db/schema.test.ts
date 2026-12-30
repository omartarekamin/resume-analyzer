import { getTableName } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { analysisResults, submissions } from './schema.js';

describe('database schema', () => {
  it('defines the submissions table with indexes and checks', () => {
    const config = getTableConfig(submissions);

    expect(getTableName(submissions)).toBe('submissions');
    expect(config.columns).toHaveLength(14);
    expect(config.indexes.map((item) => item.config.name)).toEqual([
      'submissions_user_created_idx',
      'submissions_user_company_idx',
      'submissions_user_job_title_idx',
      'submissions_file_key_idx',
    ]);
    expect(config.checks.map((item) => item.name)).toEqual([
      'submissions_status_check',
      'submissions_failure_code_check',
    ]);
  });

  it('defines the analysis_results table with its relation and check', () => {
    const config = getTableConfig(analysisResults);

    expect(getTableName(analysisResults)).toBe('analysis_results');
    expect(config.columns).toHaveLength(8);
    expect(config.foreignKeys).toHaveLength(1);
    expect(config.checks.map((item) => item.name)).toEqual([
      'analysis_results_overall_score_check',
    ]);
  });
});
