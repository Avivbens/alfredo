import type { FastAlfred } from 'fast-alfred';
import { describe, expect, it } from 'vitest';
import type { ProfileIssue } from '../models/profile-issue.model';
import { toIssueItem } from './issue-item.service';

const icons = { getIcon: (name: string) => `/icons/${name}.icns` } as unknown as FastAlfred['icons'];

describe('issue-item.service', () => {
  describe('toIssueItem', () => {
    it.each<ProfileIssue>([
      { kind: 'no-profiles' },
      { kind: 'no-match', term: 'work' },
      { kind: 'local-state-unreadable', message: 'EACCES' },
    ])('should show $kind as a row that does nothing on Enter', (issue) => {
      expect(toIssueItem(issue, icons).valid).toBe(false);
    });

    it('should name the search that found nothing', () => {
      expect(toIssueItem({ kind: 'no-match', term: 'work' }, icons).title).toBe('No Chrome profile matches "work"');
    });

    it('should let the user copy the read error', () => {
      const item = toIssueItem({ kind: 'local-state-unreadable', message: 'EACCES' }, icons);

      expect(item.text).toEqual({ copy: 'EACCES', largetype: 'EACCES' });
    });
  });
});
