import type { Feedback } from '@/lib/schemas';

export type ScoreGroupKey = 'ATS' | 'toneAndStyle' | 'content' | 'structure' | 'skills';

export interface ScoreGroupMeta {
  key: ScoreGroupKey;
  id: string;
  label: string;
  dotClass: string;
  barClass: string;
}

export const SCORE_GROUP_META: readonly ScoreGroupMeta[] = [
  {
    key: 'ATS',
    id: 'ats-readiness',
    label: 'ATS readiness',
    dotClass: 'bg-sea-green',
    barClass: 'bg-sea-green',
  },
  {
    key: 'toneAndStyle',
    id: 'tone-and-style',
    label: 'Tone & Style',
    dotClass: 'bg-marigold',
    barClass: 'bg-marigold',
  },
  {
    key: 'content',
    id: 'content',
    label: 'Content',
    dotClass: 'bg-coral',
    barClass: 'bg-coral',
  },
  {
    key: 'structure',
    id: 'structure',
    label: 'Structure',
    dotClass: 'bg-cerulean',
    barClass: 'bg-cerulean',
  },
  {
    key: 'skills',
    id: 'skills',
    label: 'Skills',
    dotClass: 'bg-raspberry',
    barClass: 'bg-raspberry',
  },
];

export const OTHER_SCORE_GROUPS = SCORE_GROUP_META.filter((group) => group.key !== 'ATS');

export function getTipSummary(feedback: Feedback): string {
  const counts = SCORE_GROUP_META.map((group) => feedback[group.key].tips.length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const first = counts[0] ?? 0;
  const allEqual = counts.every((count) => count === first);
  if (allEqual && first > 0) {
    return `${first} tips per group`;
  }
  return `${total} tips`;
}

export function getScoreMessage(score: number): string {
  if (score >= 85) {
    return 'Strong match for this role. Refine the remaining gaps below to improve it.';
  }
  if (score >= 70) {
    return 'A strong foundation for this role. Close the keyword and evidence gaps below to improve it.';
  }
  if (score >= 50) {
    return 'A workable foundation for this role. Address the priority gaps below to improve it.';
  }
  return 'Several gaps need attention. Work through the suggestions below to improve it.';
}
