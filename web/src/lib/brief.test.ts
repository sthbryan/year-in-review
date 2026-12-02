import { describe, expect, it } from 'vitest';
import type { PR } from '../api';
import { projectBrief } from './brief';

const t = (k: string, v?: Record<string, string>) =>
  (v ? { briefOne: '{prs}|{commits}|{merged}|{add}|{del}|{files}', briefDay: 'day {d} x{n}' }[k] ?? k : k)
    .replace(/\{(\w+)\}/g, (_, key) => v?.[key] ?? '');

const pr = (number: number, createdAt: string, add: number, del: number, files: number): PR => ({
  number, title: `pr ${number}`, url: '', createdAt, mergedAt: createdAt, state: 'MERGED',
  additions: add, deletions: del, changedFiles: files, repository: { nameWithOwner: 'acme/x', isPrivate: false },
} as PR);

describe('projectBrief', () => {
  it('says nothing without pull requests', () => {
    expect(projectBrief({ prs: 0, commits: 0 }, [], 'en', t)).toBe('');
  });

  it('counts the month and names the busiest day', () => {
    const list = [
      pr(1, '2025-03-04T10:00:00Z', 100, 20, 5),
      pr(2, '2025-03-04T18:00:00Z', 40, 10, 3),
      pr(3, '2025-03-09T09:00:00Z', 10, 2, 1),
    ];
    expect(projectBrief({ prs: 3, commits: 77 }, list, 'en', t)).toBe('3|77|3|150|32|9 day 4th x2');
  });

  it('drops the day sentence when no day repeats', () => {
    const list = [pr(1, '2025-03-04T10:00:00Z', 1, 1, 1), pr(2, '2025-03-05T10:00:00Z', 1, 1, 1)];
    expect(projectBrief({ prs: 2, commits: 2 }, list, 'en', t)).toBe('2|2|2|2|2|2');
  });
});
