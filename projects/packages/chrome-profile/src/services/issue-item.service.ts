import type { AlfredListItem, FastAlfred } from 'fast-alfred';
import type { ProfileIssue } from '../models/profile-issue.model';

type Icons = FastAlfred['icons'];

export function toIssueItem(issue: ProfileIssue, icons: Icons): AlfredListItem {
  switch (issue.kind) {
    case 'no-profiles':
      return {
        title: 'No Chrome profiles found',
        subtitle: 'Open Chrome once, and its profiles show up here',
        valid: false,
        icon: { path: icons.getIcon('warning') },
      };

    case 'no-match':
      return {
        title: `No Chrome profile matches "${issue.term}"`,
        subtitle: 'Search by profile name, account name, email or organization',
        valid: false,
        icon: { path: icons.getIcon('info') },
      };

    case 'local-state-unreadable':
      return {
        title: "⚠️ Couldn't read your Chrome profiles",
        subtitle: issue.message,
        valid: false,
        text: { copy: issue.message, largetype: issue.message },
        icon: { path: icons.getIcon('error') },
      };
  }
}
