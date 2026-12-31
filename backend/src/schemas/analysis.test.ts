import { describe, expect, it } from 'vitest';
import { analysisResultSchema } from './analysis.js';

const VALID_RESULT = {
  feedback: {
    overallScore: 84,
    ATS: { score: 88, tips: [{ type: 'good', tip: 'Clear headings.' }] },
    toneAndStyle: { score: 81, tips: [{ type: 'good', tip: 'Direct tone.' }] },
    content: { score: 79, tips: [{ type: 'improve', tip: 'Add measurable results.' }] },
    structure: { score: 86, tips: [{ type: 'good', tip: 'Clear order.' }] },
    skills: { score: 83, tips: [{ type: 'good', tip: 'Relevant tools.' }] },
  },
  keywords: { matched: ['React'], missing: ['Docker'] },
  exampleRewrites: [
    {
      original: 'Worked on the app.',
      improved: 'Built [feature] using [tool].',
      note: 'Use a real result you can support.',
    },
  ],
};

describe('analysisResultSchema', () => {
  it('accepts a valid structured analysis result', () => {
    expect(analysisResultSchema.parse(VALID_RESULT)).toEqual(VALID_RESULT);
  });

  it('rejects out-of-range scores, invalid tip types and empty tip text', () => {
    const invalidScore = {
      ...VALID_RESULT,
      feedback: { ...VALID_RESULT.feedback, overallScore: 101 },
    };
    const invalidTipType = {
      ...VALID_RESULT,
      feedback: {
        ...VALID_RESULT.feedback,
        content: { score: 50, tips: [{ type: 'neutral', tip: 'Hmm.' }] },
      },
    };
    const emptyTip = {
      ...VALID_RESULT,
      feedback: {
        ...VALID_RESULT.feedback,
        content: { score: 50, tips: [{ type: 'good', tip: '   ' }] },
      },
    };

    expect(analysisResultSchema.safeParse(invalidScore).success).toBe(false);
    expect(analysisResultSchema.safeParse(invalidTipType).success).toBe(false);
    expect(analysisResultSchema.safeParse(emptyTip).success).toBe(false);
  });

  it('bounds arrays for tips, keywords and example rewrites', () => {
    const tooManyTips = {
      ...VALID_RESULT,
      feedback: {
        ...VALID_RESULT.feedback,
        skills: {
          score: 50,
          tips: Array.from({ length: 7 }, () => ({ type: 'good', tip: 'Okay.' })),
        },
      },
    };
    const tooManyRewrites = {
      ...VALID_RESULT,
      exampleRewrites: Array.from({ length: 7 }, () => VALID_RESULT.exampleRewrites[0]),
    };
    const tooManyKeywords = {
      ...VALID_RESULT,
      keywords: {
        matched: Array.from({ length: 31 }, (_, index) => `Skill ${index}`),
        missing: [],
      },
    };

    expect(analysisResultSchema.safeParse(tooManyTips).success).toBe(false);
    expect(analysisResultSchema.safeParse(tooManyRewrites).success).toBe(false);
    expect(analysisResultSchema.safeParse(tooManyKeywords).success).toBe(false);
  });
});
